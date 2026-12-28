// Une fois arrivé : bornes lentes près de la destination, et place où la voiture est garée.
import { $, A, C, D, S, actions, attente, avis, car, champ, duree, esc, eur, garder, heure, ico, jour, lien, ll, n, nav, rang } from '../noyau.js';
import { avisDe, detail, dispo, etatTexte, lireDirect } from './bornes.js';

// ---------- Recharge à destination ----------
let vues = [], ctx = null;
// Ne garde que les prises lentes : une station mixte a aussi une partie rapide, inutile pour une nuit.
export function partieLente(b) {
  if (!b.ccs) return b.kw && b.kw < 3 ? null : { ...b, kw: b.kw || 7.4 };
  const l = (b.prises || []).filter(p => !p[1] && !(p[0] && p[0] < 3)); if (!l.length) return null;
  return { ...b, ccs: false, kw: Math.max(...l.map(p => p[0])) || 7.4, n: l.reduce((s, p) => s + p[2], 0), tarif: '' }; // le tarif publié est souvent celui de la partie rapide
}
export const htmlDestination = P => { const X = P.sens[0], heures = +S.trajet.reste; return `<div class="bloc"><h2>Recharger à destination</h2><p>Tu arrives avec environ ${n(X.p.socFin)} %. Cherche une borne lente pour charger ${P.sens[1] ? `pendant tes ${duree(heures * 60)} sur place` : 'pendant la nuit'}.</p><div id="destination"><button data-a="destination">${ico('map-pin')}Bornes près de l’arrivée</button></div></div>`; };
export async function chercherDestination(P) {
  const X = P.sens[0], z = $('#destination'), v = car(); if (!z) return;
  z.innerHTML = attente('Recherche des bornes');
  // Sans retour prévu, on compte jusqu'au prochain 8 h
  const fin = new Date(X.arrivee); if (P.sens[1]) fin.setTime(+P.sens[1].quand); else { fin.setHours(8, 0, 0, 0); if (fin <= X.arrivee) fin.setDate(fin.getDate() + 1); }
  const h = (fin - X.arrivee) / 36e5;
  try {
    const [l] = await Promise.all([A.bornesAutour(X.a, 3, 3), lireDirect()]);
    if (!z.isConnected) return;
    vues = l.filter(b => b.ouvert !== 0 && avisDe(b)?.bon !== false).map(partieLente).filter(Boolean).filter(b => !((dispo(b)?.pannes || 0) >= b.n))
      .map(b => { const kw = Math.min(v.ac, b.kw), a = Math.min(100, Math.floor(X.p.socFin + kw * h * C.REND_AC / v.cap * 100)); return { ...b, dist: C.km([X.a.lon, X.a.lat], [b.lon, b.lat]), soc: a, plein: new Date(+X.arrivee + (100 - X.p.socFin) / 100 * v.cap / C.REND_AC / kw * 36e5), c: C.charge(b, v, X.p.socFin, a, S.reseaux) }; })
      .filter(b => b.dist <= 3).sort((x, y) => x.dist - y.dist).slice(0, 8);
    ctx = { de: X.p.socFin, retour: !!P.sens[1] };
    z.innerHTML = vues.map((b, i) => rang(`<b>${esc(b.reseau || b.nom)}</b><br><span class="petit">${esc(b.adresse || b.nom)}<br>${n(b.kw, b.kw % 1 ? 1 : 0)} kW, à ${b.dist < 1 ? `${n(b.dist * 1000)} m` : `${n(b.dist, 1)} km`} à vol d’oiseau</span>${etatTexte(b) ? `<br>${etatTexte(b)}` : ''}`, `${n(b.soc)} % ${jour(fin)} à ${heure(fin)}<br><span class="petit">${b.plein <= fin ? `pleine à ${heure(b.plein)}<br>` : ''}${b.c.sur ? '' : '≈ '}${eur(b.c.euros)}</span><br><button data-a="voir-destination" data-i="${i}" aria-label="Détails de ${esc(b.reseau || b.nom)}">Voir</button>${ctx.retour ? ` <button data-a="compter-destination" data-i="${i}">Compter au retour</button>` : ''}`)).join('') + (vues.length ? '<p class="petit">Niveaux et prix estimés. Une place libre maintenant peut être prise à ton arrivée. Prends ton câble Type 2 et vérifie la durée de stationnement permise.</p>' : '<p>Aucune borne lente connue à moins de 3 km. Demande à ton logement s’il a une prise ou une borne.</p>');
  } catch { if (z.isConnected) z.innerHTML = '<p class="erreur">Le service des bornes ne répond pas.</p><button data-a="destination">Réessayer</button>'; }
}
Object.assign(actions, {
  'voir-destination': d => { const b = vues[+d.dataset.i]; detail(b, ctx.de, b.soc); },
  'compter-destination': d => { // la prise connue la plus proche, sans dépasser la puissance de la borne
    const b = vues[+d.dataset.i]; S.trajet.surPlace = Object.entries(C.PRISES).filter(([, p]) => p.kw <= b.kw + .5).at(-1)?.[0] || 'p23';
    garder(); nav.afficher(); actions.calculer(); avis('Le retour compte maintenant cette recharge.');
  },
});

// ---------- Où je suis garé ----------
export const htmlGaree = () => {
  const g = S.garee; if (!g.date) return '';
  return `<div class="bloc"><h2>${ico('map-pin')} Voiture garée</h2><p>${jour(new Date(g.date))} à ${heure(new Date(g.date))}${g.prec ? `, à ${n(g.prec)} m près` : ''}.${g.prec > 50 ? ' <span class="alerte">Position peu précise : ajoute un repère.</span>' : ''}</p>${champ('garee.note', 'Repère', 'text', 'maxlength="80" placeholder="étage, allée, rue"')}<div class="boutons"><a class="bouton" ${lien(`https://maps.apple.com/?daddr=${ll(g)}&dirflg=w`)}>Y aller avec Plans</a><a class="bouton" ${lien(`https://www.google.com/maps/dir/?api=1&destination=${ll(g)}&travelmode=walking`)}>Google Maps</a><button class="danger" data-a="degarer">Effacer</button></div></div>`;
};
Object.assign(actions, {
  async garer() {
    if (S.garee.date && !confirm('Remplacer la place déjà retenue ?')) return;
    try { const p = await nav.position(true); S.garee = { lat: p.lat, lon: p.lon, prec: Math.round(p.prec || 0), date: new Date().toISOString(), note: '' }; garder(); nav.afficher(); scrollTo(0, 0); avis('Place retenue, dans cet appareil seulement.'); } catch (e) { avis(e.message); }
  },
  degarer: () => { S.garee = {}; garder(); nav.afficher(); },
});
