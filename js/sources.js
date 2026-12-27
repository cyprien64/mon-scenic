// Sources de données de la voiture. Chaque source est indépendante : si l'une échoue, les autres et la saisie manuelle continuent.
// Pour en ajouter une : un objet { id, nom, d, etat, lire(contexte) } où lire renvoie [{ cle: 'soc' | 'km', v, date? }].
export const TYPES = { m: 'Manuelle', s: 'Synchronisée', c: 'Calculée', e: 'Estimée' };
const LIMITES = { soc: 100, km: 2e6 };
export const SOURCES = [
  { id: 'manuel', nom: 'Saisie manuelle', type: 'm', icone: 'pencil', etat: 'Active', d: 'Toujours disponible, même hors connexion.' },
  { id: 'raccourci', nom: 'Raccourci iPhone', type: 's', icone: 'smartphone', etat: 'Prête', d: 'Un raccourci Siri envoie la batterie et le kilométrage.',
    lire({ recherche = '' }) { const q = new URLSearchParams(recherche); return ['soc', 'km'].filter(k => /^\d{1,7}$/.test(q.get(k) || '')).map(cle => ({ cle, v: +q.get(cle) })); } },
  { id: 'voiture', nom: 'Ma voiture', type: 's', icone: 'car', etat: 'À relier', d: 'Batterie et kilométrage lus par Smartcar, avec ton autorisation.',
    lire({ voiture }) { return ['soc', 'km'].filter(k => voiture?.r?.[k]).map(cle => ({ cle, ...voiture.r[cle] })); } },
];
// Garde le relevé le plus récent. Renvoie les relevés inchangés si la valeur est impossible ou plus ancienne.
export function appliquer(releves, { cle, v, date = new Date().toISOString(), type, source }) {
  if (!(cle in LIMITES) || !Number.isFinite(v) || v < 0 || v > LIMITES[cle] || !TYPES[type]) return releves;
  if (releves[cle] && releves[cle].date > date) return releves;
  return { ...releves, [cle]: { v, date, type, source } };
}
export async function synchroniser(releves, contexte, sources = SOURCES) {
  const erreurs = []; let nb = 0;
  for (const s of sources) if (s.lire) {
    try { for (const r of await s.lire(contexte)) { const x = appliquer(releves, { ...r, type: s.type, source: s.nom }); if (x !== releves) nb++; releves = x; } }
    catch { erreurs.push(s.nom); }
  }
  return { releves, nb, erreurs };
}
