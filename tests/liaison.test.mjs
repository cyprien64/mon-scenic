// Liaison avec la voiture, de bout en bout, avec un faux Smartcar (forme des réponses : documentation v3).
import test from 'node:test'; import assert from 'node:assert/strict';
import http from 'node:http'; import { execFile } from 'node:child_process'; import { mkdtempSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { promisify } from 'node:util';
import { chiffrer, dechiffrer, estCle, extraire, nouvelleCle } from '../js/liaison.js';
const signal = (id, body, status = 'SUCCESS', oemUpdatedAt = '2026-12-20T10:00:00Z') => ({ id, type: 'signal', attributes: { code: id, status: { value: status }, body }, meta: { oemUpdatedAt } });
const SIGNAUX = { data: [signal('tractionbattery-stateofcharge', { value: 78, unit: 'percent' }), signal('odometer-traveleddistance', { value: 1234.4, unit: 'km' }), signal('tractionbattery-range', { type: 'DEFAULT', value: 402, unit: 'km' }), signal('charge-ischarging', { value: true }), signal('charge-timetocomplete', { value: 100, unit: 'min' }), signal('location-preciselocation', { latitude: 1, longitude: 2 })] };
test('clé et chiffrement', async () => {
  const c = nouvelleCle(), p = await chiffrer({ r: { soc: { v: 78 } } }, c);
  assert.ok(estCle(c)); assert.ok(!estCle('abc')); assert.ok(!JSON.stringify(p).includes('soc')); assert.equal((await dechiffrer(p, c)).r.soc.v, 78);
  await assert.rejects(dechiffrer(p, nouvelleCle())); assert.equal((await chiffrer({}, c)).d.length, p.d.length);
});
test('signaux : unités, erreurs, dates', () => {
  const r = extraire(SIGNAUX); assert.deepEqual([r.soc.v, r.km.v, r.aut.v, r.charge.v, r.fin.v], [78, 1234, 402, true, 100]); assert.equal(Object.keys(r).length, 5); // jamais la position
  assert.equal(extraire({ data: [signal('odometer-traveleddistance', { value: 100, unit: 'miles' })] }).km.v, 161);
  assert.deepEqual(extraire({ data: [signal('tractionbattery-stateofcharge', { value: 178 }), signal('odometer-traveleddistance', undefined, 'ERROR'), signal('charge-ischarging', { value: 'oui' })] }), {});
  const m = new Date('2026-12-20T00:00:00Z'); assert.equal(extraire(SIGNAUX, m).soc.date, m.toISOString()); assert.deepEqual(extraire(null), {});
});
test('tâche GitHub : vraie voiture, voiture simulée, panne', async () => {
  let cas = 'live'; const vus = [];
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), j = (o, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }; vus.push(u.pathname);
    if (u.pathname === '/oauth2/token') return cas === 'refus' ? j({ error: 'invalid_client' }, 401) : j({ access_token: 'jeton', expires_in: 3600 });
    if (q.headers.authorization !== 'Bearer jeton') return j({}, 401);
    if (u.pathname === '/connections') return j({ data: u.searchParams.get('filter[vehicle.mode]') === cas ? [{ relationships: { user: { data: { id: 'u1' } }, vehicle: { data: { id: 'v1' } } } }] : [] });
    if (u.pathname === '/vehicles/v1/signals' && q.headers['sc-user-id'] === 'u1') return j(SIGNAUX);
    j({}, 404);
  }); await new Promise(f => srv.listen(0, '127.0.0.1', f));
  const b = `http://127.0.0.1:${srv.address().port}`, cle = nouvelleCle(), f = mkdtempSync(tmpdir() + '/liaison-') + '/v.json';
  const lance = async () => { const s = await promisify(execFile)(process.execPath, ['outils/voiture.mjs', f], { env: { ...process.env, SMARTCAR_CLIENT_ID: 'i', SMARTCAR_CLIENT_SECRET: 'secret-x', CLE_LIAISON: cle, SMARTCAR_AUTH: b, SMARTCAR_API: b } }); assert.ok(!/secret-x|78|u1/.test(s.stdout + s.stderr) && !s.stdout.includes(cle)); return dechiffrer(JSON.parse(readFileSync(f)), cle); };
  try {
    let p = await lance(); assert.equal(p.r.soc.v, 78); assert.ok(!p.simule && !p.erreur);
    cas = 'simulated'; assert.equal((await lance()).simule, true);
    cas = 'aucune'; assert.equal((await lance()).erreur, 'aucune voiture autorisée'); cas = 'refus'; assert.equal((await lance()).erreur, 'identification 401');
  } finally { srv.close(); }
});
