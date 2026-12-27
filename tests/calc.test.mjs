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
