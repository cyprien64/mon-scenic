// Lit la voiture chez Smartcar et écrit un relevé chiffré. Lancé par .github/workflows/voiture.yml.
// Rien de personnel dans les journaux (ils sont publics) : seulement des codes d'état.
import { writeFileSync } from 'node:fs';
import { chiffrer, extraire } from '../js/liaison.js';
const { SMARTCAR_CLIENT_ID: id, SMARTCAR_CLIENT_SECRET: secret, CLE_LIAISON: cle, SMARTCAR_AUTH = 'https://iam.smartcar.com', SMARTCAR_API = 'https://vehicle.api.smartcar.com/v3' } = process.env;
if (!id || !secret || !cle) { console.error('Réglage incomplet : il faut SMARTCAR_CLIENT_ID, SMARTCAR_CLIENT_SECRET et CLE_LIAISON.'); process.exit(1); }
async function json(url, o, quoi) {
  const r = await fetch(url, { ...o, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${quoi} ${r.status}`);
  return r.json();
}
const paquet = { date: new Date().toISOString() };
try {
  const { access_token } = await json(SMARTCAR_AUTH + '/oauth2/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }) }, 'identification');
  console.log(`::add-mask::${access_token}`);
  const h = { Authorization: `Bearer ${access_token}` };
  let c;
  for (const mode of ['live', 'simulated']) { // sans vraie voiture, une voiture simulée permet d'essayer la liaison
    c = (await json(`${SMARTCAR_API}/connections?filter[vehicle.mode]=${mode}`, { headers: h }, 'connexions')).data?.[0];
    if (c) { if (mode === 'simulated') paquet.simule = true; break; }
  }
  if (!c) throw new Error('aucune voiture autorisée');
  const u = c.relationships.user.data.id, v = c.relationships.vehicle.data.id;
  paquet.r = extraire(await json(`${SMARTCAR_API}/vehicles/${encodeURIComponent(v)}/signals?page[size]=100`, { headers: { ...h, 'sc-user-id': u } }, 'signaux'));
  if (!paquet.r.soc) throw new Error('batterie non fournie');
  console.log('Relevé reçu.');
} catch (e) { paquet.erreur = e instanceof TypeError ? 'réponse inattendue' : e.message; console.log('::warning::' + paquet.erreur); }
writeFileSync(process.argv[2], JSON.stringify(await chiffrer(paquet, cle)));
