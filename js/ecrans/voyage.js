// En route : suivi d'un voyage, rayon d'action, liste de départ. Suivi d'une recharge en cours.
import { $, A, C, D, E, S, T, actions, agenda, avis, cal, car, choix, curseur, duree, esc, eur, garder, heure, ico, lien, liste, ll, n, nav, nouvelleCarte, ouvrir, prov, punaise, rang, relever, tempIci, vide } from '../noyau.js';
import { VOYAGE } from '../contenu.js';
import { creerVoyage, enCours, suivi, surLaRoute } from '../voyage.js';
import { etatTexte, lireDirect, tesla, versVoiture } from './bornes.js';
import { saisir } from './saisie.js';

const court = l => esc(l.nom.split(',')[0]), nomB = b => esc(b.reseau || b.nom), actif = () => !!S.voyage.pts, brancher = () => !!S.enCharge.debut;
const confirme = t => confirm(t);

// ---------- Voyage ----------
export function demarrerVoyage(P, o) { // P : plan affiché, avec un ou deux sens
  if (S.voyage.debut && !confirme('Un voyage est déjà en cours. Le remplacer ?')) return;
  const vieux = S.voyage.suivant, l = P.sens.map(X => { const moy = X.fin.km / X.fin.t * 60; return creerVoyage(X, o, moy > 100 ? 'auto' : moy > 85 ? 'voie' : moy > 45 ? 'route' : 'ville', Math.round(X.fixe ?? X.ms.find(Boolean)?.temp ?? 15)); });
  S.voyage = { ...l[0], debut: new Date().toISOString(), suivant: l[1] || (vieux && ll(vieux.de) === ll(l[0].a) ? vieux : null) };
  garder(); location.hash = '#/trajet/route';
}
export const htmlRoute = () => {
  const v = S.voyage;
  if (!actif()) return `<div class="bloc">${vide('navigation', 'Aucun voyage en cours', 'Prépare ton trajet, puis touche « Démarrer le voyage ». Tu pourras suivre ta batterie, même sans réseau.', '<a class="bouton" href="#/trajet/prevoir">Préparer un trajet</a>')}</div>`;
  if (!v.debut) return `<div class="bloc"><h2>Retour vers ${court(v.a)}</h2><p>${n(v.pts.at(-1)[0])} km, ${v.arrets.length ? `${v.arrets.length} arrêt${v.arrets.length > 1 ? 's' : ''} de recharge` : 'sans recharge'}. Prévu avec ${n(v.base.soc)} % au départ.</p><p class="alerte">Si la météo ou ta batterie a changé, refais plutôt le calcul.</p><button class="plein" data-a="partir-retour">Commencer le retour</button><div class="boutons"><button data-a="refaire-route">Refaire le calcul</button><button class="danger" data-a="oublier-voyage">Abandonner</button></div></div>`;
  return `<div class="grille"><div class="bloc"><h2>${court(v.de)} → ${court(v.a)}</h2><p class="petit">À remplir à l’arrêt, ou par un passager.</p>${curseur('voyage.pos.km', 'Kilomètres parcourus', 0, Math.ceil(v.pts.at(-1)[0]), 1, ' km')}<div class="boutons"><button data-a="ou-suis-je">${ico('locate-fixed')}Trouver ma position</button></div>${curseur('voyage.pos.soc', 'Batterie affichée par la voiture', 0, 100, 1, ' %')}</div><div class="bloc" id="suivi" aria-live="polite"></div></div>
<div class="bloc"><h2>Étapes</h2><div id="reste"></div></div><div class="boutons"><button data-a="refaire-route">${ico('refresh-cw')}Refaire le calcul d’ici</button><button data-a="voyage-arrive">${ico('map-pin')}Je suis arrivé</button><button class="danger" data-a="oublier-voyage">Abandonner</button></div>`;
};
export function majRoute() {
  const v = S.voyage; if (!v.debut || !$('#suivi')) return;
  if (v.pos.km <= v.base.km + .5) v.base.soc = v.pos.soc; // pas encore parti : le niveau lu devient le point de départ
  const s = suivi(v), but = s.stop ? nomB(s.stop) : court(v.a), eco = 1 - C.conso(110, { temp: v.temp }) / C.conso(130, { temp: v.temp });
  const texte = { ok: `Tu arrives avec ta marge de ${n(s.mini)} %.`, juste: `C’est sous ta marge de ${n(s.mini)} %. Ralentis : passer de 130 à 110 km/h fait baisser la consommation d’environ ${n(eco * 100)} %.`, non: 'La batterie risque de ne pas suffire. Ralentis et cherche une borne plus proche.' }[s.etat];
  $('#suivi').innerHTML = `<span class="petit">Batterie prévue ${s.stop ? 'à la prochaine borne' : 'à l’arrivée'}</span><div class="grand ${{ ok: '', juste: 'alerte', non: 'erreur' }[s.etat]}">${n(Math.max(0, s.arrivee))} %</div>${prov('e', s.mesure ? 'corrigée avec ta consommation' : 'd’après le plan')}<p class="${{ ok: 'ok', juste: 'alerte', non: 'erreur' }[s.etat]}">${texte}</p>
${rang(but, `dans ${n(s.km)} km, ${duree(s.minutes)}`)}${s.mesure ? rang('Par rapport au plan', `${s.ecart >= 0 ? '+' : '−'}${n(Math.abs(s.ecart))} %`) : ''}${s.stop ? `${rang('Repartir avec', `${n(s.jusqua)} %`)}<div id="direct-stop">${rang('En ce moment', etatTexte(s.stop) || 'état inconnu')}</div>${s.trop ? '<p class="alerte">À ce rythme, une charge complète ne suffira pas pour la suite : refais le calcul.</p>' : ''}${s.depasse ? '<p class="alerte">Tu as dépassé cet arrêt.</p>' : ''}<div class="boutons"><button data-a="charge-voyage">${ico('zap')}Je charge ici</button><button data-a="stop-voiture">Vers ma voiture</button><button data-a="borne-panne">Borne en panne</button>${s.depasse ? '<button data-a="sauter-stop">Je n’ai pas chargé</button>' : ''}</div>` : ''}${s.etat === 'non' ? '<button class="plein" data-a="refaire-route">Chercher une borne d’ici</button>' : ''}<div class="boutons"><a class="bouton" ${lien(suite(v))}>Suite dans Google Maps</a></div>`;
  $('#reste').innerHTML = v.arrets.map((a, i) => rang(`${i < v.fait ? ico('list-checks') + ' ' : ''}${nomB(a)}<br><span class="petit">au km ${n(a.km)}, ${esc(a.adresse || a.nom)}</span>`, i < v.fait ? '<span class="ok">passé</span>' : `${n(a.arrivee)} → ${n(a.depart)} %<br><span class="petit">${duree(a.minutes)}, prévu</span>`)).join('') + rang(`${court(v.a)}<br><span class="petit">au km ${n(v.pts.at(-1)[0])}</span>`, `${n(v.socFin)} %<br><span class="petit">prévu</span>`);
}
const suite = v => { const l = [...v.arrets.slice(v.fait), ...(v.via && v.via.km > v.pos.km ? [v.via] : [])].sort((a, b) => a.km - b.km); return `https://www.google.com/maps/dir/?api=1&destination=${ll(v.a)}${l.length ? '&waypoints=' + l.map(ll).join('%7C') : ''}&travelmode=driving`; };
export const apresRoute = () => { if (S.voyage.debut) lireDirect().then(() => { if (nav.nom === 'trajet') majRoute(); }); };
async function refaire(evite = '') {
  const v = S.voyage, i = v.pts.findIndex(p => p[0] >= v.pos.km), p = v.pts[i < 0 ? v.pts.length - 1 : i], stop = v.arrets[v.fait];
  let de = !v.debut ? v.de : { nom: 'En route', lat: p[4], lon: p[3] };
  if (v.debut) try { de = await nav.position(); } catch { avis(`Position introuvable : calcul depuis le km ${n(v.pos.km)} de ton trajet.`); }
  nav.recalculer({ de, a: v.a, via: v.via && v.via.km > v.pos.km + 1 ? { nom: v.via.nom, lat: v.via.lat, lon: v.via.lon } : null, soc: v.debut ? v.pos.soc : S.soc, evite: evite && stop ? ll(stop) : '' });
}
nav.clore = {
  voyage: () => { S.voyage = S.voyage.suivant ? { ...S.voyage.suivant } : {}; garder(); },
  charge: d => {
    const c = S.enCharge, v = S.voyage;
    if (c.voyage && v.debut && v.arrets[v.fait]) { const s = v.arrets[v.fait]; v.use += Math.max(0, v.base.soc - c.de); v.base = { km: s.km, soc: d.a ?? c.a }; v.pos = { ...v.base }; v.fait++; }
    S.enCharge = {}; garder(); if (c.voyage) location.hash = '#/trajet/route';
  },
};
Object.assign(actions, {
  async 'ou-suis-je'() {
    try { const p = await nav.position(), v = S.voyage, r = surLaRoute(v.pts, p, C.km); if (r.ecart > 8) return avis(`Tu es à ${n(r.ecart)} km de la route prévue : refais le calcul d’ici.`); v.pos.km = Math.round(r.km); garder(); nav.afficher(); avis(`Tu es vers le km ${n(r.km)}.`); } catch (e) { avis(e.message); }
  },
  'partir-retour': () => { S.voyage.debut = new Date().toISOString(); S.voyage.pos.soc = S.voyage.base.soc = S.soc; garder(); nav.afficher(); },
  'oublier-voyage': () => { if (confirme('Abandonner ce voyage ? Le suivi sera effacé.')) { S.voyage = {}; garder(); nav.afficher(); } },
  'refaire-route': () => refaire(), 'eviter-stop': () => refaire('oui'),
  'sauter-stop': () => { S.voyage.fait++; garder(); nav.majEcran(); },
  'stop-voiture': () => { const b = S.voyage.arrets[S.voyage.fait]; versVoiture(b.reseau || b.nom, `https://www.google.com/maps/dir/?api=1&destination=${ll(b)}&travelmode=driving`, b); },
  'secours-voiture': () => { const b = S.voyage.arrets[S.voyage.fait].secours; versVoiture(b.reseau || b.nom, `https://www.google.com/maps/dir/?api=1&destination=${ll(b)}&travelmode=driving`, b); },
  'borne-panne': () => {
    const b = S.voyage.arrets[S.voyage.fait], s = b.secours, e = s && etatTexte(s), x = suivi(S.voyage), la = s ? Math.floor(x.arrivee - (b.arrivee - s.soc) * x.f) : 0; // avec la consommation mesurée
    ouvrir('Borne en panne', `<p>Essaie d’abord un autre point de la station, puis appelle le numéro écrit sur la borne.</p>${s ? `<h3>Borne de secours prévue</h3>${rang(`${nomB(s)}<br><span class="petit">${esc(s.adresse || s.nom)}, ${n(s.kw)} kW</span>`, `${n(s.loin)} km plus loin`)}${rang('Batterie en y arrivant', la >= 3 ? `environ ${n(la)} %` : '<span class="erreur">pas assez</span>')}${e ? rang('En ce moment', e) : ''}${tesla(s) ? '<p class="alerte">Vérifie dans l’appli Tesla que cette station accepte les autres marques.</p>' : ''}<p class="petit">Estimé depuis le dernier niveau que tu as indiqué. Vérifie la batterie affichée avant de repartir.</p><button class="plein" data-a="secours-voiture">Vers ma voiture</button>` : '<p class="alerte">Aucune autre borne rapide n’était atteignable plus loin avec la batterie prévue. Cherche autour de toi, même une borne lente.</p>'}<div class="boutons"><button data-a="eviter-stop">Refaire le calcul sans cette borne</button><a class="bouton" href="#/bornes">Bornes autour de moi</a><a class="bouton" href="#/guide/panne">Aide</a></div>`);
  },
  'charge-voyage': () => { const v = S.voyage, s = suivi(v), b = s.stop; demarrerCharge(deBorne(b, v.pos.soc, Math.max(s.jusqua, Math.min(100, v.pos.soc + 1)), true)); },
  'voyage-arrive': () => {
    const v = S.voyage, total = v.pts.at(-1)[0], use = v.use + Math.max(0, v.base.soc - v.pos.soc); relever('soc', v.pos.soc); garder();
    // En dessous de 20 % utilisés, un niveau arrondi donne une consommation trop imprécise pour être proposée.
    saisir('trajets', { de: v.de.nom.split(',')[0], a: v.a.nom.split(',')[0], km: Math.round(total), conso: use >= 20 ? +(use / 100 * car().cap / total * 100).toFixed(1) : '', minutes: Math.round((Date.now() - new Date(v.debut)) / 6e4), temp: v.temp, allure: v.allure, cloture: 'voyage' });
    $('#feuille-corps form').insertAdjacentHTML('beforeend', '<button type="button" data-a="finir-sans-noter">Terminer sans noter</button>');
  },
  'finir-sans-noter': () => { nav.clore.voyage(); actions.fermer(); nav.afficher(); },
});

// ---------- Jusqu'où puis-je aller ----------
let cercle = null, carteR = null;
export const htmlRayon = () => `<div class="partage"><div class="bloc">${curseur('soc', 'Batterie', 0, 100, 1, ' %')}${curseur('rayon.reserve', 'Réserve à garder', 0, 50, 5, ' %')}${liste('rayon.allure', 'Surtout', { ville: 'En ville', route: 'Sur route', voie: 'Sur voie rapide', auto: 'Sur autoroute' })}${choix('rayon.retour', 'Trajet', { false: 'Aller simple', true: 'Aller-retour' })}<div id="portee"></div></div><div>${S.ville ? '<div class="carte" id="carte" role="region" aria-label="Zone atteignable sans recharger"></div>' : `<div class="bloc">${vide('map-pin', 'D’où pars-tu ?', 'Choisis ta ville pour voir la zone sur la carte.', '<button data-a="ville">Choisir ma ville</button>')}</div>`}<p class="petit">Le cercle est approximatif : les routes sont comptées 25 % plus longues qu’à vol d’oiseau, sans le relief ni le vent. Pour une vraie destination, prépare le trajet.</p></div></div>`;
export function majRayon() {
  const { reserve, allure, retour } = S.rayon, t = tempIci(), x = temp => C.autonomie(car().cap, Math.max(0, S.soc - reserve), C.conso(C.ALLURES[allure], { temp, calage: cal() })) / (retour ? 2 : 1), km = x(t);
  $('#portee').innerHTML = `<span class="petit">Sans recharger, tu peux aller à</span><div class="grand">${n(km)} km</div>${prov('e', D.meteo ? `${n(t)} °C` : '15 °C supposés')}${rang('Avec −5 °C', `${n(x(-5))} km`)}${rang('Avec 20 °C', `${n(x(20))} km`)}`;
  if (carteR && carteR === nav.carte) { cercle.setRadius(km / 1.25 * 1000); if (km > 1) carteR.fitBounds(cercle.getBounds(), { padding: [10, 10], animate: false }); }
}
export function apresRayon() {
  if (!S.ville) return;
  const m = nouvelleCarte('carte'); if (!m) return;
  carteR = m; const c = getComputedStyle(document.documentElement).getPropertyValue('--s1').trim();
  cercle = L.circle([S.ville.lat, S.ville.lon], { radius: 1000, color: c, weight: 2, fillOpacity: .15 }).addTo(m); punaise(S.ville, '•', '', 20).addTo(m); majRayon();
}

// ---------- Avant de partir ----------
export const htmlListe = () => `<div class="grille">${VOYAGE.map((l, i) => `<div class="bloc"><h2>${l.titre}</h2>${l.points.map((p, j) => `<label class="case"><input type="checkbox" data-coche="v${i}-${j}" ${S.coches[`v${i}-${j}`] ? 'checked' : ''}>${p}</label>`).join('')}</div>`).join('')}</div><div class="boutons"><button data-a="vider-liste">Tout décocher</button><a class="bouton" ${lien('https://www.bison-fute.gouv.fr/')}>Trafic : Bison Futé</a></div>`;
actions['vider-liste'] = () => { for (const k of Object.keys(S.coches)) if (k[0] === 'v') S.coches[k] = false; garder(); nav.afficher(); };

// ---------- Recharge en cours ----------
export const deBorne = (b, de, a, voyage = false) => { const c = C.charge(b, car(), de, a, S.reseaux), p = C.tarifBorne(b, S.reseaux); return { nom: b.reseau || b.nom, dc: !!b.ccs, kw: c.kw, prix: p.kwh, fixe: p.fixe, heure: p.heure, sur: p.sur, de, a, ou: 'borne', voyage }; };
export function demarrerCharge(c) {
  if (brancher() && !confirme('Une recharge est déjà suivie. La remplacer ?')) return;
  const t = new Date().toISOString(); S.enCharge = { fixe: 0, heure: 0, sur: true, voyage: false, ...c, debut: t, ref: { date: t, soc: c.de }, lu: c.de };
  garder(); document.querySelector('dialog[open]')?.close(); location.hash = '#/recharge/direct';
}
export const htmlDirect = () => !brancher() ? `<div class="bloc">${vide('battery-charging', 'Aucune recharge en cours', 'Choisis ta borne dans « Calcul », ou ouvre une station dans « Bornes », puis touche « Je branche ».', '<a class="bouton" href="#/recharge/calcul">Calcul</a><a class="bouton" href="#/bornes">Bornes</a>')}</div>`
  : `<div class="grille"><div class="bloc" id="direct"></div><div class="bloc"><h2>Corriger</h2><p class="petit">Le site ne lit pas la voiture. Recopie le niveau affiché pour recaler le calcul.</p>${curseur('enCharge.lu', 'Batterie affichée', 0, 100, 1, ' %')}<button data-a="recaler">Recaler</button>${curseur('enCharge.a', 'Je m’arrête à', 10, 100, 1, ' %')}</div></div><div class="boutons"><button class="plein" data-a="debrancher">Débranchée : noter la recharge</button></div><div class="boutons"><button data-a="rappel-charge">${ico('calendar-plus')}Me prévenir à la fin</button><button class="danger" data-a="oublier-charge">Abandonner le suivi</button></div>`;
export function majDirect() {
  const c = S.enCharge; if (!$('#direct')) return;
  const x = enCours(c, car()), paliers = [50, 60, 70, 80, 90, 100].filter(p => p > x.soc + 1 && p !== c.a).slice(0, 4), app = c.sur ? '' : '≈ ';
  $('#direct').innerHTML = `<span class="petit">${esc(c.nom)}, ${n(c.kw, c.kw % 1 ? 1 : 0)} kW</span><div class="grand">${n(Math.floor(x.soc))} %</div>${prov('e', 'recale avec la voiture')}<div class="pile" aria-hidden="true"><i style="width:${c.a}%;opacity:.35"></i><i style="width:${x.soc}%"></i></div>
${x.finie ? `<p class="ok">Elle devrait être à ${n(Math.max(c.a, c.ref.soc))} %. ${c.ou === 'borne' ? 'Vérifie et libère la place : certains réseaux font payer l’occupation.' : 'Tu peux débrancher.'}</p>` : `<p><b>${n(c.a)} % à ${heure(x.fin)}</b>, dans ${duree(x.reste)}.</p>`}
${rang('Coût jusqu’ici', app + eur(x.euros))}${rang('Coût à la fin', app + eur(x.eurosFin))}${rang('Énergie facturée', `${n(x.kwh, 1)} kWh`)}${rang('Commencée à', heure(new Date(c.debut)))}${paliers.length ? `<h3>Si tu restes</h3>${paliers.map(p => rang(`${p} %`, heure(x.quand(p)))).join('')}` : ''}`;
}
setInterval(() => { if (brancher() && !document.hidden && ((nav.nom === 'recharge' && nav.arg === 'direct') || nav.nom === 'dashboard')) nav.majEcran(); }, 20000);
Object.assign(actions, {
  recaler: () => { const c = S.enCharge; c.ref = { date: new Date().toISOString(), soc: c.lu }; c.de = Math.min(c.de, c.lu); if (c.a < c.lu) c.a = c.lu; relever('soc', c.lu); garder(); nav.afficher(); avis('Calcul recalé.'); },
  debrancher: () => { const c = S.enCharge, x = enCours(c, car()); saisir('charges', { ou: c.ou, lieu: c.nom, de: c.de, a: Math.floor(x.soc), kwh: +x.kwh.toFixed(1), euros: +x.euros.toFixed(2), minutes: Math.round((Math.min(Date.now(), Math.max(+x.fin, +new Date(c.debut))) - new Date(c.debut)) / 6e4), cloture: 'charge' }); },
  'rappel-charge': () => { const c = S.enCharge, x = enCours(c, car()); if (x.finie) return avis('La recharge devrait déjà être finie.'); agenda('Débrancher le Scenic', x.fin, new Date(+x.fin + 10 * C.MIN), `${c.nom} : ${n(c.a)} % prévus. Heure estimée.`, 5); },
  'oublier-charge': () => { if (confirme('Arrêter le suivi sans rien noter ?')) { S.enCharge = {}; garder(); nav.afficher(); } },
});

// Rappel en haut de l'accueil
export function rappels() {
  let h = '';
  if (brancher()) { const x = enCours(S.enCharge, car()); h += `<a class="menu" href="#/recharge/direct">${ico('battery-charging')}<div><b>Recharge en cours, environ ${n(Math.floor(x.soc))} %</b><span class="petit">${x.finie ? 'Elle devrait être finie' : `${n(S.enCharge.a)} % vers ${heure(x.fin)}`}</span></div></a>`; }
  if (actif()) h += `<a class="menu" href="#/trajet/route">${ico('navigation')}<div><b>${S.voyage.debut ? 'Voyage' : 'Retour prévu'} vers ${court(S.voyage.a)}</b><span class="petit">${S.voyage.debut ? 'Suivre ma batterie' : 'Quand tu veux'}</span></div></a>`;
  return h && `<div class="bloc raccourcis">${h}</div>`;
}
