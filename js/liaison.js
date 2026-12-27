// Liaison avec la voiture : ce qui est commun au site et à la tâche GitHub (outils/voiture.mjs).
// Le relevé publié est chiffré (AES-GCM) : sans la clé, gardée sur tes appareils, il est illisible.
const b64 = o => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const octets = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const nouvelleCle = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export const estCle = t => /^[\w-]{43}$/.test(t || '');
const importer = c => { if (!estCle(c)) throw new Error('clé invalide'); return crypto.subtle.importKey('raw', octets(c), 'AES-GCM', false, ['encrypt', 'decrypt']); };
export async function chiffrer(o, cle) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), t = JSON.stringify(o).padEnd(600); // taille fixe : la longueur ne dit rien
  return { v: 1, iv: b64(iv), d: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importer(cle), new TextEncoder().encode(t)))) };
}
export async function dechiffrer(p, cle) { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: octets(p.iv) }, await importer(cle), octets(p.d)))); }

// Signaux Smartcar -> relevé court. Un signal absent, en erreur ou impossible est ignoré.
const SIGNAUX = { 'tractionbattery-stateofcharge': ['soc', 100], 'odometer-traveleddistance': ['km', 2e6], 'tractionbattery-range': ['aut', 1500], 'charge-ischarging': ['charge'], 'charge-ischargingcableconnected': ['branche'], 'charge-timetocomplete': ['fin', 6000] };
export function extraire(reponse, maintenant = new Date()) {
  const r = {};
  for (const { id, attributes: a, meta } of reponse?.data || []) {
    const [cle, max] = SIGNAUX[id] || []; let v = a?.body?.value;
    if (!cle || (a.status?.value && a.status.value !== 'SUCCESS')) continue;
    if (max ? !Number.isFinite(v) : typeof v !== 'boolean') continue;
    if (max) { if (/^mi(le|$)/i.test(a.body.unit || '')) v *= 1.609344; v = Math.round(v); if (v < 0 || v > max) continue; }
    const d = new Date(meta?.oemUpdatedAt || meta?.retrievedAt || maintenant);
    r[cle] = { v, date: (Number.isNaN(+d) || d > maintenant ? maintenant : d).toISOString() };
  }
  return r;
}
