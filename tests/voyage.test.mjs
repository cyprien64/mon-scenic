import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import * as V from '../js/voyage.js';
import * as T from '../js/etat.js';
const car = C.voiture({ version: 'v25' }), borne = (km, x = {}) => ({ km, lat: 45 + km / 100, lon: 0, kw: 300, n: 6, ccs: true, nom: 'B' + km, reseau: 'R', ecart: 0, ...x });
const prof = Array.from({ length: 500 }, (_, i) => ({ km: i + 1, e: (i + 1) * .25, t: (i + 1) * .5, b: [0, 45 + (i + 1) / 100] })); // 25 % aux 100 km
const de = { nom: 'A', lat: 45, lon: 0 }, a = { nom: 'B', lat: 50, lon: 0 };
const X = { de, a, soc: 90, prof, p: { socFin: 15, arrets: [borne(250, { arrivee: 27, depart: 78, minutes: 30, cout: { euros: 25 } })] } };
const neuf = () => V.creerVoyage(X, { minArret: 10, minFin: 15 }, 'auto', 10);
test('voyage : au départ, le suivi redonne le plan', () => {
  const v = neuf(), s = V.suivi(v);
  assert.ok(v.pts.length <= 303 && v.pts.at(-1)[0] === 500);
  assert.ok(Math.abs(s.arrivee - 27.5) < .3 && s.etat === 'ok' && !s.mesure && s.jusqua === 78, JSON.stringify(s));
});
test('voyage : une consommation plus forte corrige la suite', () => {
  const v = neuf(); v.pos = { km: 100, soc: 55 }; // 35 % utilisés au lieu de 25
  let s = V.suivi(v);
  assert.ok(Math.abs(s.f - 1.4) < .02 && Math.abs(s.ecart + 10) < .3 && s.etat === 'non' && s.arrivee < 3, JSON.stringify(s));
  assert.ok(s.trop && s.jusqua === 100); // 62,5 % x 1,4 + 15 : impossible en une charge
  v.pos.soc = 57; assert.equal(V.suivi(v).etat, 'juste');
  v.pos = { km: 260, soc: 20 }; assert.ok(V.suivi(v).depasse);
  v.fait = 1; v.base = { km: 250, soc: 80 }; v.pos = { km: 300, soc: 67 }; s = V.suivi(v); assert.ok(s.stop === null && s.km === 200 && s.etat === 'ok');
});
test('voyage : borne de secours atteignable, sinon rien', () => {
  const s = { ...X.p.arrets[0] }, l = [borne(200), s, borne(270), borne(280)];
  assert.equal(V.secours(l, s, prof).nom, 'B270'); assert.equal(V.secours(l, s, prof).soc, 22);
  assert.equal(V.secours([borne(200), s, borne(400)], s, prof), null);
});
test('voyage : position sur la route', () => { const r = V.surLaRoute(neuf().pts, { lat: 47, lon: .001 }, C.km); assert.ok(Math.abs(r.km - 200) < 3 && r.ecart < 3); });
test('recharge en cours : rapide, lente, recalée', () => {
  const t0 = Date.parse('2026-12-27T10:00:00Z'), c = { dc: true, kw: 300, prix: .5, fixe: 1, heure: 0, de: 15, a: 80, debut: new Date(t0).toISOString(), ref: { date: new Date(t0).toISOString(), soc: 15 } }, m = x => t0 + x * 6e4;
  assert.ok(Math.abs(V.enCours(c, car, t0).reste - C.minutesDC(car, 15, 80)) < .01); assert.ok(Math.abs(V.enCours(c, car, t0).soc - 15) < .01);
  const mi = V.enCours(c, car, m(15)); assert.ok(mi.soc > 40 && mi.soc < 60 && !mi.finie, String(mi.soc));
  const f = V.enCours(c, car, m(90)); assert.ok(f.finie && f.soc === 80 && Math.abs(f.euros - (.65 * 87 / .95 * .5 + 1)) < .01);
  const l = { ...c, dc: false, kw: 7.4, ref: { ...c.ref, soc: 15 } }; assert.ok(Math.abs(V.enCours(l, car, m(60)).soc - 15 - 7.4 * .88 / 87 * 100) < .01);
  assert.ok(V.enCours({ ...c, ref: { date: new Date(m(10)).toISOString(), soc: 30 } }, car, m(10)).soc < 30.01);
  assert.equal(V.enCours({ ...c, a: 100 }, car, m(600)).soc, 100);
});
test('état : voyage et recharge gardés, ou abandonnés si abîmés', () => {
  const v = { ...neuf(), suivant: neuf() }, s = T.charger(JSON.parse(JSON.stringify({ schema: 3, voyage: v })));
  assert.equal(s.voyage.arrets.length, 1); assert.ok(s.voyage.suivant.pts); assert.deepEqual(T.charger(JSON.parse(JSON.stringify(s))).voyage, s.voyage);
  assert.deepEqual(T.charger({ schema: 3, voyage: { ...v, pts: [[1]] }, enCharge: { debut: 'x' } }).voyage, {}); assert.deepEqual(T.charger({ schema: 3 }).enCharge, {});
  const b = T.charger({ schema: 3, avis: [{ id: T.cleBorne(a), date: '2026-12-01', nom: 'x', bon: false, lat: 50, lon: 0 }] }); assert.equal(b.avis[0].id, 'b500000_0');
});
