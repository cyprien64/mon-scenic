import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/calc.js';
const v24 = c.voiture({ version: 'v24' }), v25 = c.voiture({ version: 'v25' }), v26 = c.voiture({ version: 'v26' });
const entre = (x, a, b, m) => assert.ok(x >= a && x <= b, `${m}: ${x} hors de [${a}, ${b}]`);

test('consommation proche des essais publiés', () => {
  entre(c.conso(90), 14, 16.5, '90');
  entre(c.conso(110), 17.5, 21, '110');
  entre(c.conso(130), 22.3, 25.5, '130');
  entre(c.conso(40), 11.5, 14.5, 'ville');
  entre(c.conso(110, { temp: -10 }), 23, 26.5, '110 à -10 °C');
  entre(c.conso(40, { temp: -10 }), 17, 21, 'ville à -10 °C');
});
test('recharge rapide 15-80 % : temps Renault', () => {
  entre(c.minutesDC(v25, 15, 80), 35, 39, '87 kWh');
  entre(c.minutesDC(v26, 15, 80), 26.5, 29.5, '89 kWh');
  assert.ok(c.minutesDC(v25, 15, 80, 50) > 60);
  assert.equal(c.minutesDC(v25, 80, 40), 0);
});
const tarif = { contrat: 'hphc', hp: 0.2142, hc: 0.1589, plages: [['23:00', '07:00']] };
const plan = o => c.planMaison({ car: v24, maintenant: new Date(2026, 11, 28, 18, 0), depart: new Date(2026, 11, 29, 8, 0), soc: 40, cible: 80, kw: 7.4, prix: c.prixMaison(tarif), ...o });
test('charge complète : durées connues', () => {
  const loin = { depart: new Date(2027, 0, 2), soc: 0, cible: 100 };
  entre(plan({ ...loin }).minutes / 60, 12.9, 14, '7,4 kW');
  entre(plan({ ...loin, kw: 2.3 }).minutes / 60, 41, 44.5, '2,3 kW');
  entre(plan({ ...loin, car: v25, kw: 11 }).minutes / 60, 8.7, 9.5, '11 kW');
  assert.equal(plan({ ...loin, kw: 22 }).kw, 7.4);
});
test('heures creuses à cheval sur minuit', () => {
  const p = plan({});
  assert.equal(p.debut.getHours(), 23);
  assert.ok(p.assez && p.economie > 0);
  entre(p.euros, p.kwh * 0.1588, p.kwh * 0.159, 'tout en heures creuses');
});
test('heures creuses de l’après-midi', () => {
  const p = plan({ maintenant: new Date(2026, 5, 1, 9, 0), depart: new Date(2026, 5, 1, 18, 0), soc: 70, prix: c.prixMaison({ ...tarif, plages: [['02:00', '07:00'], ['13:00', '16:00']] }) });
  assert.equal(p.debut.getHours(), 13);
});
test('départ trop tôt, cible déjà atteinte, départ passé', () => {
  const p = plan({ depart: new Date(2026, 11, 28, 20, 0), kw: 2.3 });
  assert.equal(p.assez, false); entre(p.socFin, 44, 45.5, 'charge partielle');
  assert.ok(plan({ soc: 85 }).rien);
  assert.ok(plan({ depart: new Date(2026, 11, 28, 17, 0) }).erreur);
});
test('Tempo : la nuit garde la couleur de la veille', () => {
  const prix = c.prixMaison({ contrat: 'tempo', tempo: [[1, 2], [3, 4], [5, 6]] }, { '2026-12-28': 3, '2026-12-29': 1 });
  assert.equal(prix(new Date(2026, 11, 28, 12)), 6);
  assert.equal(prix(new Date(2026, 11, 29, 3)), 5);
  assert.equal(prix(new Date(2026, 11, 29, 7)), 2);
});
test('semaine', () => {
  const j = c.planSemaine({ car: v25, soc: 50, kms: [40, 200, 40, 40, 380, 0, 0], consoMoy: 18 });
  assert.equal(j[0].branche, null);
  assert.equal(j[1].branche.a, 80);
  assert.ok(j[4].branche.a > 80 && j[4].branche.a <= 100);
  assert.ok(j.every(d => d.fin >= 0));
  assert.ok(c.planSemaine({ car: v25, soc: 50, kms: [600], consoMoy: 18 })[0].borneEnRoute);
});
// Trajet plat de 580 km à 125 km/h
const plat = L => Array.from({ length: L }, (_, i) => ({ leg: 0, d: 1, v: 125, a: [0, 45], b: [0, 45.009], km: i + 1 }));
const bornes = Array.from({ length: 27 }, (_, i) => ({ km: 20 * (i + 1), kw: 300, n: 8, ecart: 0.2 }));
test('long trajet : arrêts possibles et réserve respectée', () => {
  const prof = c.profil(plat(580), v25, { vitesse: 130, temp: 0 });
  const p = c.planArrets(prof, v25, bornes, { soc: 90 });
  entre(p.arrets.length, 1, 3, 'arrêts');
  assert.ok(p.arrets.every(a => a.arrivee >= 10 && a.depart <= 80 && a.depart > a.arrivee));
  assert.ok(p.socFin >= 15);
  assert.deepEqual(c.planArrets(prof.slice(0, 100), v25, bornes, { soc: 90 }).arrets, []);
  assert.equal(c.planArrets(prof, v25, [], { soc: 90 }), null);
  const f = c.planArrets(prof, v25, p.arrets, { soc: 90, tous: true });
  assert.equal(f.arrets.length, p.arrets.length);
});
test('pause repas : une borne à la bonne heure, la charge dure le repas', () => {
  const prof = c.profil(plat(580), v25, { vitesse: 130, temp: 0 }), o = { soc: 90, minArret: 10, minFin: 15, max: 80 }, r = { vers: 120, duree: 45 };
  const p = c.planRepas(prof, v25, bornes, o, r), i = p.arrets.findIndex(a => a.repas), a = p.arrets[i];
  assert.equal(p.arrets.filter(x => x.repas).length, 1);
  assert.ok(Math.abs(a.minutes + a.pause - 45) < 1 || a.minutes > 45);
  const avant = p.arrets.slice(0, i).reduce((s, x) => s + x.minutes + 6, 0) + c.au(prof, a.km, 't');
  entre(avant, 60, 180, 'heure du repas');
  assert.ok(p.arrets.every(x => x.arrivee >= 10 && x.depart <= 80) && p.socFin >= 15);
  assert.ok(p.arrets.every((x, j) => !j || x.km > p.arrets[j - 1].km));
  assert.ok(p.total >= c.planArrets(prof, v25, bornes, o).total);
  assert.ok(p.arrets.length <= c.planArrets(prof, v25, bornes, o).arrets.length + 1, 'pas de mini-arrêt juste avant le repas');
  for (const vers of [110, 130, 150]) { const z = c.planRepas(prof, v25, bornes, o, { vers, duree: 45 }); assert.ok(z.arrets.every((x, j) => !j || x.km - z.arrets[j - 1].km > 50), `arrêts trop proches pour ${vers} min`); }
  const q = c.planRepas(prof, v25, p.arrets, { ...o, tous: true }, r); // vérification avec les mêmes arrêts
  assert.equal(q.arrets.length, p.arrets.length); assert.ok(q.arrets[i].repas);
  assert.equal(c.planRepas(prof, v25, [], o, r), null);
  const sans = c.planRepas(prof, v25, bornes.map(b => ({ ...b, resto: b.km === a.km ? false : true })), o, r);
  assert.ok(sans.arrets.find(x => x.repas).resto, 'préfère une borne avec restaurant');
});
test('relief et vent', () => {
  const o = { vitesse: 130, temp: 15 }, e = (m, a) => c.profil(plat(50), v25, o, m, a).at(-1).e, plat0 = e();
  assert.ok(e(undefined, x => x * 20) > plat0 && e(undefined, x => -x * 10) < plat0);
  assert.ok(e(() => ({ vent: 10, dir: 0 })) > plat0 && e(() => ({ vent: 10, dir: 180 })) < plat0);
});
test('bornes publiques : watts, booléens et doublons', () => {
  const l = { consolidated_latitude: 44.8, consolidated_longitude: -0.5, nom_enseigne: 'X', n: 2, p: 160000, prise_type_combo_ccs: 'TRUE', maj: '2026' };
  const b = c.nettoieBornes([l, { ...l, n: 3, prise_type_combo_ccs: 'False' }, { ...l, consolidated_latitude: null }]);
  assert.equal(b.length, 1); assert.equal(b[0].n, 5); assert.equal(b[0].kw, 160); assert.ok(b[0].ccs);
});
test('carnet', () => {
  const b = c.bilan([{ kwh: 50, euros: 10, odo: 1000 }, { kwh: 40, euros: 8, odo: 1200 }], { essenceL: 7, essencePrix: 2 });
  assert.equal(b.conso, 20); assert.equal(b.euros100, 4); assert.equal(b.economie, 20);
  // Une recharge sans kilométrage compte quand même entre deux relevés
  assert.equal(c.bilan([{ date: '2027-01-01', kwh: 9, euros: 1, odo: 1000 }, { date: '2027-01-02', kwh: 10, euros: 1 }, { date: '2027-01-03', kwh: 10, euros: 1, odo: 1100 }], { essenceL: 7, essencePrix: 2 }).conso, 20);
  assert.equal(c.calage([]), 1);
});

test('prix lu dans le texte des opérateurs', () => {
  const p = t => { const x = c.prixTarif(t); return x && +x.kwh.toFixed(3); };
  assert.equal(p('0,29€ / kWh'), 0.29); assert.equal(p('HPC 49cts/Kwh '), 0.49); assert.equal(p('0,54 € TTC / kWh'), 0.54); assert.equal(p('0.39€ par kwh de charge'), 0.39);
  assert.equal(p('par défaut : 0.4167€ par kwh de charge'), 0.5); assert.equal(p('0.30916667€ par kwh de charge'), 0.371); assert.equal(p('0,204 € TTC/kWh (0,17 € HT)'), 0.204); assert.equal(p('0.4916'), 0.59); assert.equal(p('0.49 EUR/1 kWh'), 0.49); assert.equal(p('0.40 GBP/kWh'), null); assert.equal(p('0,54 \x80 TTC / kWh'), 0.54);
  for (const t of ['', null, 'PAYANT', 'Inconnu', '-', 'https://www.e-vadea.fr/fr/tarifs', 'true', 'Au kWh', 'Tarif au 01-01-2025']) assert.equal(p(t), null, t);
  assert.equal(p('Gratuit'), 0);
  const o = c.prixTarif('par défaut : 0.4667€ par kwh de charge, par défaut : 6.6667€ par heure de charge, 6.6667€ par heure d\'occupation hors charge'); assert.ok(Math.abs(o.heure - 8) < 0.01 && Math.abs(o.kwh - 0.56) < 0.001);
  assert.equal(c.prixTarif('Bornes rapides: 2€ + 0.59€ / kWh').fixe, 2);
});
const st = c.decode([44, 0, [[150, 1, 2, ['A', 'B']], [22, 0, 1, ['C']]], 'x', 'Test', '', '0,50 € / kWh', '24/7', 1, 1, '', 'irve', null]);
test('borne, état en direct et paiement', () => {
  assert.equal(st.kw, 150); assert.equal(st.n, 2); assert.ok(st.ccs);
  const e = c.lireEtats('id,etat,occ,date,x\nA,en_service,libre,2026-12-27 10:00,,\nB,hors_service,inconnu,2026-12-27 09:00,,\nC,en_service,occupe,2026-12-27 11:00,,\n');
  assert.deepEqual(c.enDirect(st, e), { libres: 1, occupes: 0, pannes: 1, connus: 2, total: 2, date: '2026-12-27 10:00' }); assert.equal(c.enDirect({ ...st, prises: [] }, e), null);
  assert.equal(c.paiement(st).cb, 'oui'); assert.equal(c.paiement({ pay: 38 }).cb, 'probable'); assert.equal(c.paiement({ pay: 6 }).cb, 'non'); assert.equal(c.paiement({ pay: 0 }).cb, 'inconnu');
});
test('coût et durée d’une charge publique', () => {
  const v = c.voiture({ version: 'v25' }), r = [{ nom: 'Autre borne rapide', prix: 0.59 }];
  const dc = c.charge(st, v, 20, 80, r); assert.ok(dc.sur && Math.abs(dc.euros - 0.6 * 87 / 0.95 * 0.5) < 0.01 && dc.minutes > 20 && dc.minutes < 45);
  const ac = c.charge({ ...st, ccs: false, kw: 22, tarif: '' }, v, 20, 80, r); assert.equal(ac.kw, 11); assert.ok(!ac.sur && ac.minutes > 300 && ac.minutes < 340);
  assert.equal(c.charge(st, v, 80, 20, r).minutes, 0);
});

test('réglage sur la conduite : amorti au début, pondéré par la distance', () => {
  const t = (km, f, x = {}) => ({ km, allure: 'route', temp: 15, conso: c.conso(c.ALLURES.route, { temp: 15 }) * f, ...x });
  assert.ok(c.calage([t(5, 1.3)]) < 1.06, 'un petit trajet ne change presque rien');
  assert.ok(Math.abs(c.calage([t(150, 1.2), t(150, 1.2), t(150, 1.2)]) - 1.2) < 0.02);
  assert.ok(c.calage([t(200, 1.1), t(5, 1.3)]) < 1.12);
  assert.equal(c.calage([t(100, 1.3, { estime: true })]), 1);
});
