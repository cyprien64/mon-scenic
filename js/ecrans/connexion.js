// Relier le site à la vraie voiture : marche à suivre, clé de cet appareil, dernier relevé.
import { $, C, E, S, actions, avis, garder, esc, heure, ico, ilYA, n, nav, titre } from '../noyau.js';
import { synchroniser } from '../sources.js';
import { dechiffrer, estCle, nouvelleCle } from '../liaison.js';
const DEPOT = 'cyprien64/mon-scenic', CLE = 'mon-scenic-cle', DERNIER = 'mon-scenic-voiture'; // à part des données : jamais dans une sauvegarde
const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } };
export const cleVoiture = () => mem(CLE);
export function dernier() { try { return cleVoiture() ? JSON.parse(mem(DERNIER)) : null; } catch { return null; } }
let etat = '';
export async function lireVoiture() { // renvoie vrai si un nouveau relevé est arrivé
  const cle = cleVoiture(); if (!cle) return false;
  let p;
  try {
    const r = await fetch(`https://raw.githubusercontent.com/${DEPOT}/liaison/voiture.json`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (r.status === 404) { etat = 'Aucun relevé pour l’instant. Le premier arrive dans la demi-heure qui suit le réglage.'; return false; }
    if (!r.ok) throw 0; p = await r.json();
  } catch { etat = 'Relevé injoignable. Vérifie ta connexion internet.'; return false; }
  try { p = await dechiffrer(p, cle); } catch { etat = 'La clé de cet appareil n’est pas la même que celle de GitHub.'; return false; }
  if (p.erreur) { etat = `Smartcar n’a pas pu lire la voiture (${p.erreur}). Le dernier bon relevé est gardé.`; return false; }
  if (p.simule) { etat = 'Liaison réussie avec une voiture simulée. Ses chiffres ne sont pas repris dans le site.'; return false; }
  etat = ''; const neuf = dernier()?.date !== p.date; mem(DERNIER, JSON.stringify(p));
  const { releves, nb } = await synchroniser(S.releves, { voiture: p });
  if (nb) { S.releves = releves; S.soc = releves.soc?.v ?? S.soc; if (!S.trajet.programme) S.trajet.soc = C.borne(S.soc, 10, 100); garder(); }
  return neuf;
}
// Phrase du tableau de bord. Au-delà de 12 h, l'état de charge n'est plus sûr : on ne l'affiche plus.
export function phraseVoiture(maintenant = Date.now()) {
  const r = dernier()?.r; if (!r?.soc || maintenant - new Date(r.soc.date) > 432e5) return '';
  const t = []; if (r.aut) t.push(`La voiture affiche ${n(r.aut.v)} km.`);
  if (r.charge?.v) { const f = r.fin?.v ? new Date(+new Date(r.fin.date) + r.fin.v * 6e4) : null; t.push(f > maintenant ? `En charge, fin vers ${heure(f)}.` : 'En charge.'); } else if (r.branche) t.push(r.branche.v ? 'Branchée, sans charger.' : 'Débranchée.');
  return t.join(' ');
}
const etape = (t, d) => `<li><b>${t}</b><p>${d}</p></li>`, ext = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
E.connexion = {
  html: () => `${titre('Connecter ma voiture', 'Batterie, autonomie, kilométrage et charge, sans rien noter.')}<div class="grille">
<div class="bloc"><h2>Cet appareil</h2><div id="liaison"></div></div>
<div class="bloc"><h2>Comment ça marche</h2><p>Smartcar est un service américain spécialisé, compatible avec le Scenic électrique en Europe. Tu l’autorises une fois. GitHub lui demande ensuite l’état de la voiture toutes les 30 minutes environ, et publie un relevé chiffré que seuls tes appareils peuvent lire.</p><p class="petit">Ce site ne voit jamais ton mot de passe Renault. La position n’est pas utilisée : ne la coche pas chez Smartcar. Tu peux tout couper en retirant l’autorisation chez Smartcar.</p></div>
<div class="bloc large"><h2>À faire une seule fois</h2><ol class="etapes">
${etape('1. Voiture et My Renault', 'À la livraison : accepte le partage de données sur l’écran de la voiture, puis ajoute-la dans l’appli My Renault.')}
${etape('2. Compte Smartcar gratuit', `Ouvre ${ext('https://dashboard.smartcar.com', 'dashboard.smartcar.com')}. L’offre gratuite couvre une voiture, avec des données limitées : vérifie que la batterie en fait partie. Dans Vehicle Access, coche seulement la batterie, la charge et le kilométrage.`)}
${etape('3. Autoriser le Scenic', 'Dans Smartcar, touche « Share Connect Link », ouvre le lien, choisis Renault et connecte-toi.')}
${etape('4. Clé de cet appareil', 'Crée-la dans l’encadré du haut, puis copie-la.')}
${etape('5. Réglages GitHub', `Dans Smartcar, onglet API Credentials, touche « Create Secret ». Puis ajoute sur GitHub la variable SMARTCAR_CLIENT_ID (${ext(`https://github.com/${DEPOT}/settings/variables/actions/new`, 'ici')}), et deux secrets, SMARTCAR_CLIENT_SECRET et CLE_LIAISON (${ext(`https://github.com/${DEPOT}/settings/secrets/actions/new`, 'ici')}).`)}
${etape('6. Premier relevé', `Lance la tâche avec « Run workflow » (${ext(`https://github.com/${DEPOT}/actions/workflows/voiture.yml`, 'ici')}), attends une minute, puis touche « Lire maintenant ».`)}
${etape('7. Autre appareil', 'Ouvre cette page sur ton Mac et colle la même clé.')}</ol></div>
<div class="bloc"><h2>Tes données chez Renault</h2><p>La loi européenne te donne aussi droit à une copie gratuite de toutes les données de ta voiture, au format JSON.</p><div class="boutons">${ext('https://www.renault.fr/faq-data-act.html', 'Voir la démarche Renault').replace('<a', '<a class="bouton"')}</div></div></div>`,
  maj() {
    const c = cleVoiture(), d = dernier(), z = $('#liaison');
    z.innerHTML = c ? `<p>${d ? `Dernier relevé ${ilYA(d.date)} : <b>${n(d.r.soc.v)} %</b>${d.r.km ? `, ${n(d.r.km.v)} km au compteur` : ''}. ${phraseVoiture()}` : 'Clé enregistrée.'}</p>${etat ? `<p class="alerte">${esc(etat)}</p>` : ''}<div class="boutons"><button class="plein" data-a="lire-voiture">${ico('refresh-cw')}Lire maintenant</button><button data-a="copier" data-t="${esc(c)}">Copier la clé</button><button class="danger" data-a="oublier-cle">Déconnecter</button></div>`
      : `<p>Pas encore reliée.</p><div class="boutons"><button class="plein" data-a="creer-cle">Créer ma clé</button></div><form data-cle><label>Ou coller la clé de mon autre appareil<input name="cle" autocomplete="off" autocapitalize="off" spellcheck="false" required></label><button>Enregistrer</button></form>`;
    const f = $('form', z); if (f) f.onsubmit = e => { e.preventDefault(); const k = f.cle.value.trim(); if (!estCle(k)) return avis('Cette clé n’est pas complète.'); mem(CLE, k); actions['lire-voiture'](); };
  },
};
Object.assign(actions, {
  'creer-cle'() { mem(CLE, nouvelleCle()); if (!cleVoiture()) return avis('Mémoire du navigateur bloquée.'); nav.majEcran(); avis('Clé créée. Copie-la dans GitHub.'); },
  'oublier-cle'() { if (!confirm('Déconnecter cet appareil ? Tes données restent.')) return; mem(CLE, null); mem(DERNIER, null); etat = ''; nav.majEcran(); },
  async 'lire-voiture'() { const ok = await lireVoiture(); if (nav.nom === 'connexion') nav.majEcran(); avis(ok ? 'Relevé à jour.' : etat || 'Pas de nouveau relevé.'); },
});
