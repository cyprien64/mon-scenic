// Ce que le site a appris de ta conduite, et les pages que tu ouvres. Le compteur reste dans cet appareil, hors des sauvegardes.
import { $, S, actions, avis, cal, ico, menu, n, nav, rang } from '../noyau.js';
import { FONCTIONS } from '../contenu.js';

const vrais = () => S.trajets.filter(t => t.conso > 0 && !t.estime);
const etapes = () => [
  ['Trajets avec leur consommation', vrais().length, 5, 'noter-trajet', 'route', 'Noter un trajet'],
  ['Recharges avec leurs niveaux', S.charges.filter(c => c.de != null && c.a != null).length, 3, 'noter-charge', 'battery-charging', 'Noter une recharge'],
  ['Kilométrage du compteur', S.releves.km ? 1 : 0, 1, 'noter-km', 'gauge', 'Noter le compteur'],
];
const reglage = () => { const l = vrais(), e = Math.round((cal() - 1) * 100); return !l.length ? 'Pour l’instant, les calculs suivent une conduite moyenne.' : e ? `D’après ${l.length} trajet${l.length > 1 ? 's' : ''}, tu consommes environ ${n(Math.abs(e))}\u00a0% de ${e > 0 ? 'plus' : 'moins'} que le calcul de départ. Les autonomies et les trajets en tiennent compte.` : 'Ta conduite correspond au calcul de départ.'; };
const barres = () => etapes().map(([t, a, b]) => `${rang(t, a >= b ? '<span class="ok">fait</span>' : `${a} sur ${b}`)}<span class="barre" aria-hidden="true"><i style="width:${Math.min(1, a / b) * 100}%"></i></span>`).join('');
// Accueil : affiché tant qu'il manque quelque chose, avec le bouton de la prochaine étape
export function htmlApprend() {
  const s = etapes().find(([, a, b]) => a < b); if (!s || nav.demo) return '';
  return `<h2>Le site apprend ta conduite</h2><p>${reglage()}</p>${barres()}<div class="boutons"><button data-a="${s[3]}">${ico(s[4])}${s[5]}</button></div>`;
}

const CLE = 'mon-scenic-usage';
const lire = () => { try { const x = JSON.parse(localStorage.getItem(CLE)); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { return {}; } };
const PAGES = [...new Map([...FONCTIONS].reverse().map(f => [f[0], f])).values()].reverse();
let derniere = '';
export function compter() { // une visite par changement de page
  const k = [nav.nom + '/' + (nav.arg || ''), nav.nom].find(x => PAGES.some(p => p[0] === x)); if (!k || k === derniere) return; derniere = k;
  const u = lire(); u[k] = (+u[k] || 0) + 1; try { localStorage.setItem(CLE, JSON.stringify(u)); } catch { /* mémoire pleine : tant pis pour le compteur */ }
}
export function htmlUsage() {
  const u = lire(), l = PAGES.map(p => [p, +u[p[0]] || 0]), vues = l.filter(x => x[1]).sort((a, b) => b[1] - a[1]), jamais = l.filter(x => !x[1]);
  return `<div class="bloc"><h2>Ce que le site a appris</h2><p>${reglage()}</p>${barres()}</div><div class="bloc"><h2>Ce que tu utilises</h2>${vues.slice(0, 6).map(([p, k]) => rang(p[2], `${n(k)} fois`)).join('') || '<p>Rien pour l’instant.</p>'}${jamais.length ? `<details><summary>Jamais ouvertes (${jamais.length})</summary>${jamais.map(([p]) => menu(p[0], p[1], p[2], p[3])).join('')}</details>` : ''}<p class="petit">Compté dans cet appareil seulement, jamais envoyé ni sauvegardé.</p><div class="boutons"><button data-a="usage-zero">Remettre à zéro</button></div></div>`;
}
export const oublierUsage = () => { try { localStorage.removeItem(CLE); } catch { /* rien à retirer */ } };
actions['usage-zero'] = () => { oublierUsage(); nav.afficher(); avis('Compteur remis à zéro.'); };
