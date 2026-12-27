import { $, A, C, D, E, S, T, actions, attente, avis, car, choix, coche, curseur, duree, esc, eur, garder, lien, noter, liste, ll, n, nav, nouvelleCarte, ouvrir, punaise, titre, vide } from '../noyau.js';

// Superchargeurs : les fermés aux autres marques sont écartés ; quand on ne sait pas, on les évite un peu et on prévient.
export const tesla = b => b.ouvert == null && /tesla/i.test(`${b.reseau} ${b.nom}`);
export const dispo = b => { try { return D.etats ? C.enDirect(b, D.etats) : null; } catch { return null; } };
export const lireDirect = () => A.etats().then(e => { D.etats = e; }, () => { D.etats = null; });
const depuis = d => { const m = (Date.now() - new Date(d.replace(' ', 'T'))) / 6e4; return m < 0 || !Number.isFinite(m) ? '' : m < 60 ? `il y a ${n(Math.max(1, m))} min` : m < 1440 ? `il y a ${n(m / 60)} h` : `il y a ${n(m / 1440)} j`; };
export function etatTexte(b) {
  const e = dispo(b); if (!e) return '';
  const t = [e.libres && `${e.libres} libre${e.libres > 1 ? 's' : ''}`, e.occupes && `${e.occupes} occupé${e.occupes > 1 ? 's' : ''}`, e.pannes && `${e.pannes} en panne`].filter(Boolean).join(', ');
  return `<span class="${e.libres ? 'ok' : 'alerte'}">${t}</span>`;
}
// Envoi vers le Google Maps de la voiture : passe par l'appli Google Maps du téléphone (fonction officielle de Google et Renault).
const fiche = b => `https://www.google.com/maps/search/${encodeURIComponent('borne de recharge ' + (b.reseau || b.nom))}/@${ll(b)},17z`;
export function versVoiture(nom, u, b) {
  ouvrir('Vers ma voiture', `<p><b>${esc(nom)}</b></p><ol class="article"><li>Ouvre ${b ? 'la borne' : 'le trajet'} dans Google Maps sur ton téléphone.</li><li>Touche <b>Partager</b>, ou le menu à trois points, puis <b>Envoyer à la voiture</b>.</li><li>Dans la voiture, accepte la destination affichée par Google Maps.</li></ol>
<div class="boutons">${b ? `<a class="bouton" ${lien(fiche(b))}>Trouver la fiche de la borne</a>` : ''}<a class="bouton" ${lien(u)}>${b ? 'Itinéraire exact' : 'Ouvrir le trajet'}</a><button data-a="copier" data-t="${esc(b ? (b.adresse || ll(b)) : u)}">Copier ${b ? 'l’adresse' : 'le lien'}</button></div>
<div class="note">Il faut le <b>même compte Google</b> dans la voiture et dans Google Maps sur le téléphone. ${b ? 'Choisis de préférence la fiche de la borne : la voiture reconnaît une recharge et prépare la batterie.' : 'Sur un long trajet, la voiture peut raccourcir la liste des arrêts : envoie alors les bornes une par une.'}</div><p class="petit">Le nom exact du bouton peut changer selon la version de Google Maps.</p>`);
}
// Ton avis sur une borne : le planificateur évite celles que tu notes « à éviter ».
export const avisDe = b => S.avis.find(a => a.id === T.cleBorne(b));
const avisTexte = b => { const a = avisDe(b); return a ? `<span class="${a.bon ? 'ok' : 'alerte'}">${a.bon ? 'A bien marché' : 'À éviter'}, noté le ${new Date(a.date + 'T12:00').toLocaleDateString('fr-FR')}</span>` : ''; };
let B = null, tBornes;
E.bornes = {
  html: () => `${titre('Bornes de recharge', 'Toutes les bornes où ton Scenic peut se brancher.')}<div class="partage"><div><div class="bloc"><label for="l-b">Où</label><div class="lieu-champ"><input id="l-b" type="search" data-lieu="borne" autocomplete="off" placeholder="Ville ou adresse" value="${esc(B?.nom || '')}"></div><div class="boutons"><button data-a="ici" data-v="borne">Autour de moi</button>${S.ville ? '<button data-a="borne-ville">Autour de chez moi</button>' : ''}</div>
<p class="petit">Puissance minimum</p>${choix('bornes.kw', 'Puissance minimum', { 3: 'Toutes', 22: '22 kW', 50: '50 kW', 150: '150 kW' })}${choix('bornes.prise', 'Connecteur', { toutes: 'Toutes', ccs: 'Combo CCS', t2: 'Type 2' })}${curseur('bornes.rayon', 'Distance', 2, 50, 1, ' km')}<details><summary>Plus de filtres</summary><label>Opérateur<select id="operateur"><option value="">Tous</option></select></label>${liste('bornes.tri', 'Classer par', { dist: 'Distance', prix: 'Prix', temps: 'Durée de charge' })}<div class="deux">${curseur('bornes.de', 'J’arrive avec', 0, 90, 5, ' %')}${curseur('bornes.a', 'Je repars avec', 20, 100, 5, ' %')}</div>${coche('bornes.cb', 'Paiement par carte bancaire')}${coche('bornes.libre', 'Au moins un point libre maintenant')}</details><button class="plein" data-a="chercher-bornes">Chercher</button></div>${S.favoris.length ? `<div class="bloc"><h2>Mes favorites</h2>${S.favoris.map((f, i) => `<div class="rang"><span>${esc(f.nom)}</span><button data-a="favori" data-i="${i}">Voir</button></div>`).join('')}</div>` : ''}<p class="petit" id="base"></p></div><div id="stations">${vide('map-pin', 'Où veux-tu charger ?', 'Cherche une ville, ou touche « Autour de moi ».')}</div></div>`,
  maj() { if (B?.l) { clearTimeout(tBornes); tBornes = setTimeout(() => nav.nom === 'bornes' && (S.bornes.kw < B.pour.kw || S.bornes.rayon > B.pour.rayon ? chercherBornes() : dessinerBornes()), 250); } },
  apres() {
    if (!B?.l && B) chercherBornes();
    A.infosBornes().then(i => { if ($('#base')) $('#base').textContent = `${n(i.stations)} stations en France et ${n(i.rapides)} stations rapides en Europe de l’Ouest, mises à jour le ${new Date(i.date).toLocaleDateString('fr-FR')}.`; }, () => {});
  },
};
async function chercherBornes() {
  if (!B) return avis('Choisis un endroit ou touche « Autour de moi ».');
  const moi = B, { kw, rayon } = S.bornes;
  $('#stations').innerHTML = `<div class="bloc">${attente('Recherche des bornes')}</div>`;
  try {
    const [l] = await Promise.all([A.bornesAutour(moi, S.bornes.rayon, S.bornes.kw), lireDirect()]);
    if (moi !== B) return;
    B.pour = { kw, rayon };
    operateur = ''; B.l = l.map(b => ({ ...b, dist: C.km([B.lon, B.lat], [b.lon, b.lat]) })).filter(b => b.dist <= S.bornes.rayon).sort((a, b) => a.dist - b.dist);
    dessinerBornes();
  } catch { if (moi === B && $('#stations')) $('#stations').innerHTML = '<div class="bloc"><p class="erreur">Le service des bornes ne répond pas.</p><button data-a="chercher-bornes">Réessayer</button></div>'; }
}
const cout = b => C.charge(b, car(), S.bornes.de, S.bornes.a, S.reseaux);
let operateur = '';
const watts = b => b.kw ? `${n(b.kw)} kW` : 'puissance inconnue';
function dessinerBornes() {
  if (!$('#stations')) return;
  const { de, a, cb, libre, kw } = S.bornes;
  const ops = {}; for (const b of B.l) if (b.reseau) ops[b.reseau] = (ops[b.reseau] || 0) + 1;
  $('#operateur').innerHTML = '<option value="">Tous</option>' + Object.entries(ops).sort((x, y) => y[1] - x[1]).slice(0, 60).map(([o, k]) => `<option value="${esc(o)}" ${o === operateur ? 'selected' : ''}>${esc(o)} (${k})</option>`).join('');
  const { prise, tri } = S.bornes, l = B.l.filter(b => (!operateur || b.reseau === operateur) && (prise === 'toutes' || (prise === 'ccs') === !!b.ccs) && (b.kw >= kw || (kw < 22 && !b.kw)) && b.dist <= S.bornes.rayon && b.ouvert !== 0 && (!cb || ['oui', 'probable'].includes(C.paiement(b).cb)) && (!libre || dispo(b)?.libres));
  for (const b of l) b.c = cout(b);
  if (tri !== 'dist') l.sort((x, y) => tri === 'prix' ? x.c.euros - y.c.euros : x.c.minutes - y.c.minutes);
  B.vues = l;
  $('#stations').innerHTML = `<div class="carte" id="carte" role="region" aria-label="Carte des bornes"></div><div class="bloc"><h2>${n(l.length)} station${l.length > 1 ? 's' : ''}</h2>${a <= de ? '<p class="alerte">« Je repars avec » doit être plus haut que « J’arrive avec ».</p>' : `<p class="petit">Prix et durée pour passer de ${de} à ${a} %.</p>`}${l.slice(0, 40).map((b, i) => { const c = b.c, e = etatTexte(b); return `<div class="rang"><span><b>${esc(b.reseau || b.nom)}</b><br><span class="petit">${esc(b.adresse || b.nom)}<br>${watts(b)}, ${b.n} point${b.n > 1 ? 's' : ''}, à ${n(b.dist, 1)} km</span>${e ? `<br>${e}` : ''}${avisDe(b) ? `<br>${avisTexte(b)}` : ''}<br><span class="petit">${C.paiement(b).court}</span></span><span><b>${c.sur ? '' : '≈ '}${eur(c.euros)}</b><br><span class="petit">${duree(c.minutes)}</span><br><button data-a="station" data-i="${i}" aria-label="Détails de ${esc(b.reseau || b.nom)}">Voir</button></span></div>`; }).join('') || '<p>Rien dans cette zone avec ces choix. Agrandis la distance ou retire un filtre.</p>'}<p class="petit">${l.length > 40 ? 'Les 40 premières sont listées, les autres sont sur la carte. ' : ''}≈ : l’opérateur ne publie pas son prix, il est estimé. Points libres selon les opérateurs, quand ils le déclarent.</p></div>`;
  const m = nouvelleCarte('carte'); if (!m) return;
  punaise(B, '•', '', 20).addTo(m);
  l.slice(0, 400).forEach((b, i) => punaise(b, Math.round(b.kw) || '?', b.ccs ? 'rapide' : '', 32).on('click', () => station(i)).addTo(m));
  m.fitBounds(L.latLngBounds([[B.lat, B.lon], ...l.slice(0, 40).map(b => [b.lat, b.lon])]), { padding: [30, 30], maxZoom: 15 });
}
let vue; // station affichée dans la fenêtre
export function detail(b, de, a, froid = 1) {
  const c = C.charge(b, car(), de, a, S.reseaux, froid), e = dispo(b), p = C.paiement(b), rang = (x, y) => `<div class="rang"><span>${x}</span><b>${y}</b></div>`; vue = b;
  const aime = S.favoris.some(f => f.lat === b.lat && f.lon === b.lon);
  ouvrir(esc(b.reseau || b.nom), `<p>${esc(b.nom)}<br>${esc(b.adresse)}</p>${tesla(b) ? '<p class="alerte">Vérifie dans l’appli Tesla que cette station accepte les autres marques.</p>' : ''}${b.acces === 0 ? '<p class="alerte">Accès réservé selon l’opérateur : client, résident ou parking payant.</p>' : ''}
<div class="tuiles"><div class="tuile"><b>${c.sur ? '' : '≈ '}${eur(c.euros)}</b><span>de ${n(de)} à ${n(a)} %</span></div><div class="tuile"><b>${duree(c.minutes)}</b><span>à ${n(c.kw, c.kw % 1 ? 1 : 0)} kW au plus pour toi</span></div></div>
${rang('Énergie', `${n(c.kwh)} kWh à ${c.sur ? '' : '≈ '}${eur(c.prix)}`)}${e ? rang('En ce moment', `${etatTexte(b)}<br><span class="petit">sur ${e.total} points, dernier changement ${depuis(e.date)}</span>`) : rang('En ce moment', 'état non publié')}${rang('Prises', b.prises?.length ? b.prises.map(x => `${x[2]} × ${x[1] ? 'Combo' : 'Type 2'}${x[0] ? ` ${n(x[0])} kW` : ''}`).join('<br>') : `${b.n} × ${watts(b)}`)}${rang('Câble', b.ccs ? 'sur la borne' : 'apporte ton câble Type 2')}${rang('Horaires', esc(/^24\/7$|24 ?h/i.test(b.horaires || '') ? 'jour et nuit' : b.horaires || 'non indiqués'))}
<div class="note"><b>${p.court}</b><br>${p.texte}</div>${b.tarif ? `<details><summary>Tarif écrit par l’opérateur</summary><p class="petit">${esc(b.tarif)}</p></details>` : '<p class="petit">L’opérateur ne publie pas son prix : le montant est une estimation.</p>'}
<p id="mon-avis">${avisTexte(b)}</p><button class="plein" data-a="vers-voiture">Vers ma voiture</button><div class="boutons"><button data-a="brancher-ici">Je branche</button><button data-a="avis-borne" data-v="1">A bien marché</button><button data-a="avis-borne" data-v="0">À éviter</button></div><div class="boutons"><a class="bouton" ${lien(`https://waze.com/ul?ll=${ll(b)}&navigate=yes`)}>Waze</a><a class="bouton" ${lien(`https://maps.apple.com/?daddr=${ll(b)}`)}>Plans</a><button data-a="services" data-lat="${b.lat}" data-lon="${b.lon}">Autour</button><button data-a="aimer">${aime ? 'Retirer des favorites' : 'Mettre en favorite'}</button></div><p class="petit">${b.maj ? `Fiche mise à jour le ${new Date(b.maj).toLocaleDateString('fr-FR')}. ` : ''}${{ osm: 'Source : OpenStreetMap.', supercharge: 'Source : supercharge.info.' }[b.src] || 'Source : base nationale des bornes.'}</p>`);
}
const station = i => detail(B.vues[i], S.bornes.de, S.bornes.a);
async function montrerServices(d) {
  ouvrir('À pied autour de la borne', attente('Recherche'));
  const z = $('#feuille-corps');
  const noms = { toilets: 'Toilettes', restaurant: 'Restaurants', fast_food: 'Restauration rapide', cafe: 'Cafés', bakery: 'Boulangeries', supermarket: 'Supermarchés', playground: 'Aires de jeux' };
  try {
    const s = await A.services({ lat: +d.lat, lon: +d.lon }), k = Object.keys(noms).filter(x => s[x]);
    z.innerHTML = k.map(x => `<div class="rang"><b>${noms[x]}</b><span>${esc([...new Set(s[x].filter(Boolean))].slice(0, 4).join(', ') || s[x].length)}</span></div>`).join('') || '<p>Rien de connu à moins de 400 m.</p>';
    z.innerHTML += '<p class="petit">À moins de 400 m, selon OpenStreetMap.</p>';
  } catch { z.innerHTML = '<p class="erreur">Service indisponible, réessaie dans un instant.</p>'; }
}

Object.assign(actions, {
  'borne-ville': () => { B = { ...S.ville }; $('#l-b').value = B.nom; chercherBornes(); },
  'brancher-ici': () => { const a = S.bornes.a > S.soc ? S.bornes.a : 100; import('./voyage.js').then(m => m.demarrerCharge(m.deBorne(vue, Math.min(S.soc, 99), a))); },
  'avis-borne': d => { noter('avis', { id: T.cleBorne(vue), lat: vue.lat, lon: vue.lon, nom: vue.reseau || vue.nom, bon: d.dataset.v === '1', date: C.jourLocal(new Date()) }); $('#mon-avis').innerHTML = avisTexte(vue); avis(d.dataset.v === '1' ? 'C’est noté.' : 'C’est noté : tes prochains trajets l’éviteront.'); },
  'chercher-bornes': () => chercherBornes(),
  station: b => station(+b.dataset.i),
  'vers-voiture': d => { const b = d.dataset.s ? nav.arretDe(d) : vue; versVoiture(b.reseau || b.nom, `https://www.google.com/maps/dir/?api=1&destination=${ll(b)}&travelmode=driving`, b); },
  aimer: b => { const i = S.favoris.findIndex(f => f.lat === vue.lat && f.lon === vue.lon); if (i >= 0) S.favoris.splice(i, 1); else { const { km, ecart, detour, arrivee, depart, minutes, kwh, cout, dist, c, px, ...f } = vue; S.favoris.push({ ...f, nom: vue.reseau || vue.nom }); } garder(); b.textContent = i >= 0 ? 'Mettre en favorite' : 'Retirer des favorites'; avis(i >= 0 ? 'Retirée.' : 'Ajoutée à tes favorites.'); },
  favori: async b => { await lireDirect(); detail(S.favoris[+b.dataset.i], S.bornes.de, S.bornes.a); },
  services: b => montrerServices(b.dataset),
});
document.addEventListener('change', e => { if (e.target.id === 'operateur') { operateur = e.target.value; if (B?.l) dessinerBornes(); } });
export function autourDe(l) { B = l; chercherBornes(); }
