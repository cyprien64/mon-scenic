// Où partir et quand : idées de sorties à portée de batterie, meilleure heure de départ.
import { $, A, C, D, S, actions, attente, avis, cal, car, duree, esc, garder, heure, jour, n, nav, tempIci } from '../noyau.js';
import { IDEES } from '../contenu.js';

// ---------- Idées de sorties ----------
let routes = null, pour = '', meteos = {}, genre = '';
const GENRES = { '': 'Tout', mer: 'Mer', montagne: 'Montagne', ville: 'Ville', nature: 'Nature' };
export const htmlIdees = () => S.ville ? `<div class="bloc"><h2>Idées de sorties</h2><div class="choix" role="group" aria-label="Genre de sortie">${Object.entries(GENRES).map(([k, t]) => `<button data-a="genre-idees" data-v="${k}" aria-pressed="${k === genre}">${t}</button>`).join('')}</div><div id="idees">${attente('Calcul des distances')}</div></div>` : '';
export async function apresIdees() {
  if (!S.ville) return; const cle = S.ville.lat + ',' + S.ville.lon;
  if (pour !== cle) { routes = null; meteos = {}; }
  if (!routes) try { const r = await A.distances(S.ville, IDEES); if (cle !== S.ville?.lat + ',' + S.ville?.lon) return; routes = r; pour = cle; } catch { if ($('#idees')) $('#idees').innerHTML = '<p class="erreur">Le calcul des distances ne répond pas.</p><button data-a="relire-idees">Réessayer</button>'; return; }
  majIdees();
}
// Le week-end qui vient : samedi, ou aujourd'hui si on y est déjà
const samedi = () => { const d = new Date(); d.setHours(12, 0, 0, 0); if (d.getDay() % 6) d.setDate(d.getDate() + 6 - d.getDay()); return d; };
let vues = [];
export function majIdees() {
  const z = $('#idees'); if (!z || !routes) return;
  const { reserve, allure } = S.rayon, conso = C.conso(C.ALLURES[allure], { temp: tempIci(), calage: cal() }), dispo = Math.max(0, S.soc - reserve), pris = km => km * conso / car().cap;
  vues = IDEES.map((l, i) => ({ ...l, ...routes[i] })).filter(l => l.km > 15 && (!genre || l.genre === genre)).map(l => ({ ...l, pct: pris(l.km) })).sort((a, b) => a.km - b.km).slice(0, 12);
  z.innerHTML = vues.map((l, i) => { const m = meteos[l.nom], r = l.pct * 2 <= dispo ? ['ok', 'aller-retour sans recharger'] : l.pct <= dispo ? ['ok', 'aller sans recharger'] : ['', 'recharge en route'];
    return `<div class="rang"><span><b>${esc(l.nom)}</b><br><span class="petit">${n(l.km)} km, ${duree(l.min)}</span><br><span class="${r[0] || 'petit'}">${r[1]}</span>${m ? `<br><span class="petit">${jour(samedi())} : ${n(m.temp)} °C, ${m.pluie > .2 ? 'pluie prévue' : 'sec'}</span>` : ''}</span><span><b>${n(l.pct)} %</b><br><button data-a="idee" data-i="${i}" aria-label="Préparer le trajet vers ${esc(l.nom)}">Y aller</button></span></div>`; }).join('') + `<div class="boutons"><button data-a="meteo-idees">Météo de ${jour(samedi())}</button></div><p class="petit">Pourcentage de batterie estimé pour l’aller, sans le relief ni le vent. Distances par la route, sans trafic.</p>`;
}
Object.assign(actions, {
  'relire-idees': () => { $('#idees').innerHTML = attente('Calcul des distances'); apresIdees(); },
  'genre-idees': b => { genre = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); majIdees(); },
  async 'meteo-idees'(b) {
    b.disabled = true; const d = samedi(), l = vues.slice();
    const r = await Promise.allSettled(l.map(x => A.meteo(x)));
    r.forEach((x, i) => { if (x.status === 'fulfilled') { const h = x.value.filter(m => Math.abs(m.t - d) <= 5 * 36e5); if (h.length) meteos[l[i].nom] = { temp: A.aLHeure(h, d).temp, pluie: Math.max(...h.map(m => m.pluie)) }; } });
    if (r.every(x => x.status === 'rejected')) avis('Météo indisponible pour le moment.'); majIdees();
  },
  idee: b => { const l = vues[+b.dataset.i]; Object.assign(S.trajet, { de: { ...S.ville }, a: { nom: l.nom, lat: l.lat, lon: l.lon }, via: null }); garder(); location.hash = '#/trajet/prevoir'; avis('Destination prête : vérifie tes réglages, puis calcule.'); },
});

// ---------- Meilleure heure de départ ----------
export const htmlHeures = () => '<div class="bloc"><h2>Quand partir ?</h2><p>Compare les 24 heures qui suivent : le vent, le froid et la pluie changent la consommation.</p><div id="heures"><button data-a="heures">Comparer les heures</button></div></div>';
export async function comparerHeures(X) {
  const z = $('#heures'); if (!z) return; z.innerHTML = attente('Lecture de la météo');
  const t0 = new Date(Math.max(Date.now(), +X.quand)); if (t0.getMinutes() || t0.getSeconds()) t0.setHours(t0.getHours() + 1, 0, 0, 0);
  const l = (await Promise.all(Array.from({ length: 13 }, (_, i) => X.essai(new Date(+t0 + i * 72e5)).catch(() => null)))).filter(Boolean);
  if (!z.isConnected) return;
  if (!l.length) { z.innerHTML = '<p class="erreur">Pas de prévision pour ces heures.</p><button data-a="heures">Réessayer</button>'; return; }
  const min = f => Math.min(...l.map(f)), max = f => Math.max(...l.map(f)), top = l.reduce((a, b) => b.total < a.total - 1 || (Math.abs(b.total - a.total) <= 1 && b.e < a.e - .5) ? b : a), pareil = max(x => x.total) - min(x => x.total) < 5 && max(x => x.e) - min(x => x.e) < 3;
  z.innerHTML = `<p>${pareil ? 'La météo change très peu : pars quand tu veux.' : `Le mieux : <b>${jour(top.t)} à ${heure(top.t)}</b>, avec ${n(max(x => x.e) - top.e)} % de batterie de moins que la pire heure.`}</p>${pareil ? '<details><summary>Voir les heures</summary>' : ''}${l.map(x => `<div class="rang"><span>${x === top && !pareil ? '<b class="ok">' : '<b>'}${jour(x.t)} ${heure(x.t)}</b><br><span class="petit">${n(x.temp)} °C${x.pluie ? ', pluie' : ''}${x.face > 2 ? `, vent de face ${n(x.face * 3.6)} km/h` : x.face < -2 ? `, vent dans le dos ${n(-x.face * 3.6)} km/h` : ''}</span></span><span><b>${x.total === Infinity ? 'recharge à prévoir' : duree(x.total)}</b><br><span class="petit">${n(x.e / 100 * car().cap)} kWh</span><br><button data-a="choisir-heure" data-v="${C.jourLocal(x.t)}T${String(x.t.getHours()).padStart(2, '0')}:00" aria-label="Partir ${jour(x.t)} à ${heure(x.t)}">Choisir</button></span></div>`).join('')}${pareil ? '</details>' : ''}<p class="petit">Estimation rapide avec les mêmes bornes, sans le trafic ni la pause repas. Choisir une heure refait le vrai calcul.</p>`;
}
