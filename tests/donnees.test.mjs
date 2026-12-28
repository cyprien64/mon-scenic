import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import * as T from '../js/etat.js';
import * as St from '../js/stats.js';
import { SOURCES, appliquer, synchroniser } from '../js/sources.js';
const proche = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const v25 = C.voiture({ version: 'v25' });

test('migration : une ancienne sauvegarde garde tout', () => {
  const vieux = { pret: true, version: 'v26', soc: 44, charges: [{ date: '2026-12-01', kwh: 40, euros: 8, odo: 1000, lieu: 'Maison' }, { date: '2026-12-01', kwh: 40, euros: 8, odo: 1000, lieu: 'Maison' }], trajets: [{ date: '2026-12-02', conso: 20, temp: 5, allure: 'auto' }], favoris: [{ lat: 1, lon: 2, nom: 'x' }], trajet: { quand: '2026-12-30T08:00' }, coches: { '0-1': true } };
  const s = T.charger(vieux);
  assert.equal(s.charges.length, 2); assert.notEqual(s.charges[0].id, s.charges[1].id); assert.equal(s.charges[0].ou, 'maison');
  assert.equal(s.trajets[0].conso, 20); assert.equal(s.soc, 44); assert.equal(s.version, 'v26'); assert.ok(s.trajet.programme && s.coches['0-1']); assert.equal(s.favoris.length, 1);
  assert.deepEqual(T.charger(JSON.parse(JSON.stringify(s))), s); // relire ne change rien
});
test('un fichier abîmé ne casse rien', () => {
  const s = T.charger({ charges: [null, 3, { date: '2026-99-99', kwh: 1, euros: 1 }, { date: '2026-01-01', kwh: 'x' }], trajets: 'zut', theme: 'rose', soc: 900, trajet: { strategie: 'x', surPlace: 'y' }, releves: { soc: { v: -4 }, autre: { v: 1 } }, vehicule: { saison: 3 }, kms: [1], notes: [{ date: '2026-01-01', texte: '  ' }] });
  assert.equal(s.charges.length + s.trajets.length + s.notes.length, 0); assert.equal(s.theme, 'auto'); assert.equal(s.soc, 100); assert.equal(s.trajet.strategie, 'rapide'); assert.deepEqual(s.releves, {}); assert.equal(s.kms.length, 7);
  T.charger(JSON.parse('{"coches":{"__proto__":{"pirate":1}}}')); assert.equal({}.pirate, undefined);
});
test('réunir iPhone et Mac : rien de perdu, rien en double', () => {
  const l = (id, maj, kwh) => ({ id, maj, date: '2026-12-01', kwh, euros: 1 });
  const tel = { maj: '2026-12-05', soc: 30, charges: [l('a', '1', 10), l('b', '3', 25), l('c', '1', 5)], supprimes: { d: '9' }, releves: { km: { v: 900, date: '2026-12-05', type: 'm' } } };
  const mac = { maj: '2026-12-04', charges: [l('a', '1', 10), l('b', '2', 20), l('d', '1', 7), l('e', '1', 8)], theme: 'clair', releves: { km: { v: 800, date: '2026-12-01', type: 'm' } } };
  for (const s of [T.fusionner(tel, mac), T.fusionner(mac, tel)]) { assert.deepEqual(s.charges.map(c => [c.id, c.kwh]).sort(), [['a', 10], ['b', 25], ['c', 5], ['e', 8]]); assert.equal(s.theme, 'auto'); assert.equal(s.releves.km.v, 900); }
  const une = { charges: [{ date: '2026-12-01', kwh: 9, euros: 2 }] }; assert.equal(T.fusionner(une, une).charges.length, 1);
});
test('sources : la plus récente gagne, une panne ne perd rien', async () => {
  const r = appliquer({}, { cle: 'soc', v: 50, date: '2026-12-02', type: 'm', source: 'x' });
  assert.equal(appliquer(r, { cle: 'soc', v: 60, date: '2026-12-01', type: 's' }).soc.v, 50); assert.equal(appliquer(r, { cle: 'soc', v: 160, type: 's' }), r);
  const casse = { nom: 'Panne', type: 's', lire() { throw 0; } }, s = await synchroniser(r, { recherche: '?soc=63&km=12000' }, [casse, ...SOURCES]);
  assert.deepEqual(s.erreurs, ['Panne']); assert.equal(s.releves.soc.v, 63); assert.equal(s.releves.km.v, 12000); assert.equal(s.releves.soc.type, 's');
  assert.equal((await synchroniser(r, { recherche: '?soc=abc&km=-3' })).nb, 0);
});
test('simulateur de recharge', () => {
  const ac = C.simule({ car: v25, de: 20, a: 80, kw: 22, prix: 0.2 }); assert.equal(ac.max, 11); proche(ac.batterie, 52.2); proche(ac.kwh, 52.2 / 0.88); proche(ac.minutes, 52.2 / 0.88 / 11 * 60, .1); proche(ac.euros, ac.kwh * .2);
  const dc = C.simule({ car: v25, de: 15, a: 80, kw: 150, dc: true }); proche(dc.minutes, C.minutesDC(v25, 15, 80), .5); assert.ok(dc.moyenne < 150 && dc.moyenne > 80);
  proche(C.simule({ car: v25, de: 0, a: 50, kw: 100, dc: true, moyenne: 50, rend: 1 }).minutes, 43.5 / 50 * 60); assert.equal(C.simule({ car: v25, de: 80, a: 20, kw: 11 }).minutes, 0);
  assert.equal(C.voiture({ version: 'v25', vehicule: { cap: '80' } }).cap, 80); assert.equal(C.voiture({ version: 'v25', vehicule: { cap: '5' } }).cap, 87);
});
const prof = Array.from({ length: 600 }, (_, i) => ({ km: i + 1, e: (i + 1) * .28, t: (i + 1) * .5 }));
const b = (km, kwh, kw = 150) => ({ km, kw, n: 6, ecart: 0, px: { kwh, fixe: 0, heure: 0 } });
test('stratégies : chacune gagne sur son terrain', () => {
  const bornes = [b(150, .7), b(200, .3, 100), b(260, .7), b(330, .3, 100), b(400, .7), b(480, .7)], o = { soc: 90, max: 80 }, p = {};
  for (const [k, s] of Object.entries(C.STRATEGIES)) p[k] = C.planArrets(prof, v25, bornes, { ...o, ...s.regle(o) });
  const prix = x => x.arrets.reduce((s, a) => s + a.kwh * a.px.kwh, 0);
  assert.ok(p.rapide.total <= p.eco.total + .01 && p.rapide.total <= p.arrets.total + .01); assert.ok(prix(p.eco) < prix(p.rapide)); assert.ok(p.arrets.arrets.length <= p.rapide.arrets.length);
  const c = C.courbeBatterie(prof, p.rapide.arrets, 90); assert.deepEqual(c[0], [0, 90]); assert.ok(c.every(x => x[1] >= 5 && x[1] <= 100)); proche(c.at(-1)[1], p.rapide.socFin, 4);
});
test('semaine avec recharge au travail', () => {
  const o = { car: v25, soc: 60, kms: [100, 100, 100, 100, 100], consoMoy: 18 }, nb = x => x.filter(j => j.branche).length, sans = C.planSemaine(o), avec = C.planSemaine({ ...o, travail: [50, 50, 50, 50, 50] });
  assert.ok(nb(sans) > 0); assert.equal(nb(avec), 0); assert.ok(avec.every(j => j.fin <= 80));
});
const R = { essenceL: 7, essencePrix: 2 }, ch = (date, kwh, euros, odo, ou = 'maison') => ({ date, kwh, euros, odo, ou });
test('statistiques : distance, coût, économies', () => {
  const j = { charges: [ch('2026-11-01', 40, 8, 1000), ch('2026-11-11', 40, 8, 1200), ch('2026-12-01', 60, 30, 1500, 'borne')], trajets: [{ date: '2026-11-05', km: 100, conso: 20, allure: 'auto' }, { date: '2026-11-06', km: 300, conso: 16, allure: 'route' }, { date: '2026-11-07', km: 50, conso: 40, allure: 'route', estime: true }], entretien: [], pneus: [], releves: {} };
  const r = St.resume(j, { debut: '2026-11-01', fin: '2026-12-31' }, R); assert.equal(r.km, 500); proche(r.conso, 17); proche(r.cout100, 38 / 5); proche(r.economie, 70 - 38); assert.equal(r.lieux.borne.euros, 30);
  proche(St.kmEntre(St.compteur(j), '2026-11-02', '2026-11-06'), 100); assert.equal(St.kmEntre(St.compteur(j), '2027-01-01', '2027-02-01'), null);
  assert.equal(St.compteur({ ...j, charges: [...j.charges, ch('2026-12-02', 1, 1, 12)] }).length, 3);
  const t = St.parTranche(j, { debut: '2026-10-15', fin: '2026-12-31' }, R); assert.equal(t.length, 3); proche(t.reduce((s, x) => s + x.km, 0), 500); assert.equal(St.parRoute(j.trajets)[1].conso, 16);
  const v = St.resume({ charges: [], trajets: [], entretien: [], pneus: [], releves: {} }, { debut: '2026-01-01', fin: '2026-12-31' }, R); assert.equal(v.km, 0); assert.equal(v.cout100, null); assert.equal(v.economie, null);
});
test('périodes et échéances', () => {
  assert.deepEqual(St.periode({ p: '7j' }, '2026-03-03'), { debut: '2026-02-25', fin: '2026-03-03' }); assert.deepEqual(St.periode({ p: '12m' }, '2026-12-27'), { debut: '2026-01-01', fin: '2026-12-27' });
  assert.deepEqual(St.periode({ p: 'libre', de: '2026-05-01', a: '2026-04-01' }), { debut: '2026-04-01', fin: '2026-05-01' }); assert.equal(St.tranches({ debut: '2026-01-01', fin: '2026-12-27' }).length, 12); assert.equal(St.tranches({ debut: '2026-01-01', fin: '2026-01-07' }).length, 7);
  const e = St.echeances({ circulation: '2026-06-01', revision: { date: '2026-06-01', km: 10 }, km: 25000 }, '2027-05-01'); assert.equal(e[0].nom, 'Révision'); assert.equal(e[0].jours, 31); assert.equal(e[0].reste, 5010); assert.equal(e.find(x => /technique/.test(x.nom)).date, '2030-06-01');
});

test('santé de la batterie : médiane, bornes rapides reconnues, trop peu de mesures', async () => {
  const { sante, habitudes } = await import('../js/stats.js');
  const m = (a, kwh, x = {}) => ({ date: `2026-0${a}-10`, de: 20, a: 80, kwh, ou: 'maison', ...x });
  const l = [m(1, 60 / 100 * 85 / .88), m(2, 60 / 100 * 85 / .88), m(3, 60 / 100 * 85 / .95, { ou: 'borne', minutes: 35 }), m(4, 5), m(5, 60, { de: 70 }), m(6, 50, { ou: 'borne' })];
  const s = sante(l, 87); assert.equal(s.nb, 3); assert.ok(Math.abs(s.cap - 85) < .01 && s.pct < 100);
  assert.deepEqual(sante(l.slice(0, 2), 87), { nb: 2 }); assert.equal(sante([], 87).nb, 0);
  const h = habitudes([m(1, 40, { a: 100 }), m(2, 40, { de: 5 }), m(3, 20, { ou: 'borne' })]);
  assert.ok(Math.abs(h.pleines - 100 / 3) < .1 && Math.abs(h.basses - 100 / 3) < .1 && h.dehors === 20);
});
test('lien de trajet : aller et retour, valeurs hors limites et liens abîmés', async () => {
  const T = await import('../js/etat.js'), t = { ...structuredClone(T.DEFAUT.trajet), de: { nom: 'Bègles / « été »', lat: 44.8, lon: -.5 }, a: { nom: 'Paris', lat: 48.8, lon: 2.3 }, vitesse: 110, repas: true, repasH: '13:00' };
  const r = T.lireLien(T.lienTrajet(t)); assert.deepEqual(r.de, t.de); assert.equal(r.vitesse, 110); assert.equal(r.repasH, '13:00'); assert.equal(r.via, null); assert.ok(!('peage' in r));
  assert.ok(!T.lienTrajet(t).includes('/'));
  const x = o => T.lireLien(encodeURIComponent(JSON.stringify({ de: t.de, a: t.a, ...o })));
  assert.equal(x({ vitesse: 900 }).vitesse, 130); assert.equal(x({ vitesse: 'zut' }).vitesse, 130); assert.equal(x({ soc: -5 }).soc, 10); assert.equal(x({ conduite: 'pirate' }).conduite, 'normale');
  for (const k of ['', '%', 'null', '{}', encodeURIComponent('{"de":1,"a":2}')]) assert.equal(T.lireLien(k), null);
});
