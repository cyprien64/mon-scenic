import { $, C, E, S, actions, attente, cal, car, champ, curseur, duree, esc, eur, garder, ico, lien, menu, n, nav, prixNuit, retour, titre } from '../noyau.js';
import { FONCTIONS, GUIDE, LISTES, LIENS, VOITURE, TECHNO, APPLIS } from '../contenu.js';

const lienExt = l => `<a class="menu" ${lien(l.u)}>${ico('smartphone')}<div><b>${l.nom}</b><span class="petit">${l.d}</span></div></a>`;
// Recherche dans tout le site : fonctions, guide et notes
const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').toLowerCase();
E.chercher = {
  html: () => `${titre('Rechercher', 'Une fonction, une question, une de tes notes.')}<label>Que veux-tu faire ?<input type="search" id="cherche" placeholder="péage, garé, borne en panne…" autocomplete="off"></label><div class="bloc" id="trouve" aria-live="polite"></div>`,
  maj() {
    const mots = simple($('#cherche').value).split(/\s+/).filter(Boolean), va = t => { const s = simple(t); return mots.every(m => s.includes(m)); };
    const f = FONCTIONS.filter(([, , t, d, c]) => va(`${t} ${d} ${c}`)), g = mots.length ? GUIDE.filter(x => va(x.titre + ' ' + x.intro + ' ' + x.html.replace(/<[^>]+>/g, ' '))) : [], m = mots.length ? S.notes.filter(x => va(x.texte)) : [];
    $('#trouve').innerHTML = f.map(([h, i, t, d]) => menu(h, i, t, d)).join('') + g.map(x => menu('guide/' + x.id, 'book-open', x.titre, x.intro)).join('') + m.map(x => menu('vehicule/notes', 'notebook-pen', 'Ta note', esc(x.texte.slice(0, 80)))).join('') || '<p>Rien trouvé. Essaie un seul mot, plus court.</p>';
  },
  apres() { if (matchMedia('(hover:hover)').matches) $('#cherche').focus(); },
};
E.plus = {
  html: () => `${titre('Plus', 'Tout le reste de ta voiture.')}<div class="bloc">${menu('chercher', 'search', 'Rechercher', 'Trouver une fonction, une réponse ou une note')}</div><div class="grille"><div class="bloc">${menu('statistiques', 'chart-column', 'Statistiques', 'Consommation, dépenses, économies')}${menu('vehicule', 'car', 'Mon véhicule', 'Fiche, entretien, pneus, notes')}${menu('voiture', 'box', 'Ma voiture en 3D', 'Tourne autour, vois-la chez toi')}${menu('parametres', 'settings', 'Paramètres', 'Tarif, thème, sauvegarde')}</div>
<div class="bloc">${menu('guide', 'book-open', 'Guide', 'Apprendre, dépanner, entretenir')}${menu('livraison', 'list-checks', 'Jour de la livraison', 'Les points à vérifier')}${menu('couts', 'piggy-bank', 'Budget', 'Combien tu gagnes face à l’essence')}${menu('abos', 'credit-card', 'Abonnements de recharge', 'Lequel vaut le coup')}${menu('v2l', 'plug', 'Brancher un appareil', 'Combien de temps la batterie tient')}</div>
<div class="bloc"><h2>Applis de recharge</h2>${APPLIS.map(lienExt).join('')}</div><div class="bloc"><h2>Sites utiles</h2>${LIENS.map(lienExt).join('')}</div></div><p class="petit">Site personnel, sans lien avec Renault. Tes données restent dans ce navigateur. Tes lieux sont envoyés aux services de carte, météo et bornes quand tu les cherches. Sources : MET Norway, © contributeurs OpenStreetMap (ODbL), Photon, OSRM, IGN, base nationale des bornes (transport.data.gouv.fr), supercharge.info, ODRÉ, RTE. Icônes Lucide (ISC), police Inter (OFL).</p>`,
};
const texte = h => { const v = car(); return h.replace(/\{(v24|v2l):([^}]*)\}/g, (_, k, t) => (k === 'v2l' ? v.v2l : S.version === k) ? t : '').replaceAll('{ac}', n(v.ac, v.ac % 1 ? 1 : 0)).replaceAll('{cap}', v.cap).replaceAll('{wltp}', v.wltp); };
E.voiture = {
  html: () => `${retour('vehicule', 'Mon véhicule')}${titre('Ma voiture en 3D', 'Scenic E-Tech techno, noir, caméra 360°.')}<div class="scene" id="scene" role="group" aria-label="Maquette 3D de la voiture">${attente('Chargement de la maquette')}</div>
<div class="boutons"><button data-a="v3d" data-v="">Vue d’ensemble</button><button data-a="v3d" data-v="dessus">Vue de dessus</button><button data-a="nuit3d" aria-pressed="false">Nuit</button><a class="bouton" id="ar" rel="ar" href="3d/voiture.usdz" hidden><img src="icons/icone-180.png" alt="" width="24" height="24"> Voir chez moi</a></div>
<div class="bloc" id="point" aria-live="polite"></div>
<div class="bloc"><h2>Rentre-t-elle chez toi ?</h2><p class="petit">Dimensions intérieures du garage ou de la place, en mètres.</p><div class="trois">${champ('garage.l', 'Longueur')}${champ('garage.w', 'Largeur')}${champ('garage.h', 'Hauteur')}</div><div id="garage"></div></div>
<div class="bloc"><h2>Ce que la techno t’apporte</h2>${TECHNO.map(([t, l]) => `<h3>${t}</h3><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`).join('')}<p class="petit">D’après la fiche techno 2026. Ton bon de commande fait foi.</p></div><p class="petit">Maquette faite pour ce site à partir des dimensions officielles et de photos. Ce n’est pas un fichier Renault : les détails sont approchés.</p>`,
  maj() {
    const g = S.garage, long = g.l - 4.47, cote = (g.w - 1.864) / 2, haut = g.h - 1.571, cm = x => `${n(x * 100)} cm`;
    const r = (t, ok, x) => `<div class="rang"><span>${t}</span><b class="${ok ? 'ok' : 'alerte'}">${x}</b></div>`;
    $('#garage').innerHTML = r('En longueur', long > .5, long < 0 ? `trop court de ${cm(-long)}` : `${cm(long)} de reste`) + r('En largeur', cote > .35, cote < 0 ? `trop étroit de ${cm(-2 * cote)}` : `${cm(cote)} de chaque côté`) + r('En hauteur', haut > .1, haut < 0 ? `trop bas de ${cm(-haut)}` : `${cm(haut)} de reste`) + `<p>${long < 0 || cote < 0 || haut < 0 ? 'Elle ne rentre pas.' : cote < .35 ? 'Elle rentre, mais il faut la serrer d’un côté pour ouvrir ta portière.' : 'Elle rentre.'}</p><p class="petit">Voiture : 4,47 m de long, 1,86 m de large (2,09 m avec les rétroviseurs), 1,57 m de haut.${g.w < 2.085 ? ' Rabats les rétroviseurs avant d’entrer.' : ''} La porte d’entrée peut être plus étroite que l’intérieur.</p>`;
  },
  async apres() {
    if (document.createElement('a').relList.supports?.('ar')) $('#ar').hidden = false;
    pointer('');
    const z = $('#scene');
    try { const m = await import('../voiture3d.js'); if (z !== $('#scene')) return; const s = await m.monter(z, { choisi: pointer, calme: matchMedia('(prefers-reduced-motion:reduce)').matches }); if (z !== $('#scene')) return s.fini(); nav.v3d = s; if (document.documentElement.dataset.theme === 'sombre') $('[data-a=nuit3d]').click(); }
    catch { if (z === $('#scene')) z.innerHTML = '<p class="erreur">La 3D n’est pas disponible sur cet appareil ou hors connexion.</p>'; }
  },
};
function pointer(id) {
  nav.v3d?.vers(id); const p = VOITURE[id];
  $('#point').innerHTML = `${p ? `<h2>${p[0]}</h2><p>${p[1]}</p>` : id === 'dessus' ? '<h2>Vue de dessus</h2><p>C’est ce que ton écran affiche avec la caméra 360° : la voiture vue du ciel, avec les lignes de la place autour. Elle apparaît en marche arrière et à très basse vitesse.</p>' : '<h2>Touche un numéro</h2><p>Fais tourner la voiture avec le doigt.</p>'}<div class="boutons">${Object.entries(VOITURE).map(([k, x], i) => `<button data-a="v3d" data-v="${k}" aria-pressed="${k === id}" aria-label="${x[0]}">${i + 1}</button>`).join('')}</div>`;
}
E.guide = {
  html(id) {
    const g = GUIDE.find(x => x.id === id);
    if (g) return `${retour('guide', 'Guide')}${titre(g.titre, g.intro)}<article class="bloc article">${texte(g.html)}</article>`;
    return `${retour('plus', 'Plus')}${titre('Guide', 'Des réponses courtes, sans jargon.')}<label>Chercher<input type="search" id="cherche" placeholder="câble, hiver, autoroute…"></label><div class="bloc" id="sujets"></div>`;
  },
  maj() {
    if (!$('#sujets')) return;
    const p = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = p($('#cherche').value.trim());
    $('#sujets').innerHTML = GUIDE.filter(g => p(g.titre + g.intro + g.html.replace(/<[^>]+>/g, ' ')).includes(q)).map(g => `<a class="menu" href="#/guide/${g.id}">${ico('book-open')}<div><b>${g.titre}</b><span class="petit">${g.intro}</span></div></a>`).join('') || '<p>Aucun sujet trouvé.</p>';
  },
};
E.livraison = {
  html: () => `${retour('plus', 'Plus')}${titre('Jour de la livraison', 'Coche au fur et à mesure, c’est gardé.')}${LISTES.map((l, i) => `<div class="bloc"><h2>${l.titre}</h2>${l.points.map((p, j) => `<label class="case"><input type="checkbox" data-coche="${i}-${j}" ${S.coches[`${i}-${j}`] ? 'checked' : ''}>${p}</label>`).join('')}</div>`).join('')}`,
};

E.couts = {
  html: () => `${retour('plus', 'Plus')}${titre('Budget', 'Ton Scenic face à une voiture à essence.')}<div class="bloc">${curseur('kmAn', 'Kilomètres par an', 2000, 50000, 1000, ' km')}${curseur('partMaison', 'Recharges à la maison', 0, 100, 5, ' %')}<div class="deux">${champ('prixRoute', 'Prix du kWh dehors (€)')}${champ('essenceL', 'Essence (L/100 km)')}${champ('essencePrix', 'Prix du litre (€)')}</div><button data-a="essence">Prendre le prix moyen du jour</button></div><div class="bloc" id="budget"></div>`,
  maj() {
    const c = C.conso(90, { temp: 12, calage: cal() }), e = S.kmAn / 100 * c, m = S.partMaison / 100;
    const elec = e * m / C.REND_AC * prixNuit() + e * (1 - m) / C.REND_DC * S.prixRoute, ess = S.kmAn / 100 * S.essenceL * S.essencePrix;
    $('#budget').innerHTML = `<p class="petit">${ess >= elec ? 'Tu économises chaque année' : 'Surcoût chaque année'}</p><div class="grand">${n(Math.abs(ess - elec))} €</div><div class="rang"><span>Électricité</span><b>${n(elec)} € par an</b></div><div class="rang"><span>Essence</span><b>${n(ess)} € par an</b></div><div class="rang"><span>Aux 100 km</span><b>${eur(elec / S.kmAn * 100)} contre ${eur(ess / S.kmAn * 100)}</b></div><p class="petit">Énergie seulement : ni achat, ni assurance, ni entretien. Moyenne sur l’année de ${n(c, 1)} kWh/100 km.</p>`;
  },
};
E.abos = {
  html: () => `${retour('plus', 'Plus')}${titre('Abonnements', 'À partir de combien de recharges ça vaut le coup.')}<div class="bloc">${curseur('kwhRoute', 'Recharge rapide par mois', 0, 500, 10, ' kWh')}<p class="petit">Un arrêt de 15 à 80 % fait environ ${n(0.65 * car().cap / C.REND_DC)} kWh.</p><div id="abos"></div></div><div class="bloc"><h2>Mes prix</h2><p class="petit">Relevés indicatifs de décembre 2026. Vérifie dans l’appli du réseau et corrige ici.</p>${S.reseaux.map((r, i) => `<h3>${esc(r.nom)}</h3><div class="deux">${['prix', 'abo', 'prixAbo'].map((k, j) => `<label>${['Prix du kWh', 'Abonnement / mois', 'kWh avec abonnement'][j]}<input type="number" inputmode="decimal" step="any" min="0" data-res="${i}.${k}" value="${r[k] ?? ''}"></label>`).join('')}</div>`).join('')}</div>`,
  maj() {
    $('#abos').innerHTML = S.reseaux.map(r => { const s = r.prix * S.kwhRoute, a = r.abo > 0 && r.prixAbo > 0 ? r.abo + r.prixAbo * S.kwhRoute : null; return { r, s, a, m: a === null ? s : Math.min(s, a) }; }).sort((x, y) => x.m - y.m).map(({ r, s, a, m }) => `<div class="rang"><span><b>${esc(r.nom)}</b><br><span class="petit">${a === null ? 'sans abonnement' : r.prix <= r.prixAbo ? 'abonnement inutile' : `abonnement utile dès ${n(Math.ceil(r.abo / (r.prix - r.prixAbo)))} kWh par mois`}</span></span><span><b>${eur(m)}</b><br><span class="petit">${a !== null && a < s ? 'avec abonnement' : 'sans abonnement'}</span></span></div>`).join('');
  },
};
E.v2l = {
  html: () => `${retour('plus', 'Plus')}${titre('Brancher un appareil', 'La voiture comme grosse batterie.')}${car().v2l ? '' : '<div class="note">Ta version n’est pas annoncée compatible. Vérifie auprès du garage.</div>'}<div class="bloc"><div class="boutons">${[['Ordinateur', 80], ['Glacière', 60], ['Plancha', 2200], ['Vélo élec.', 200], ['Perceuse', 700], ['Cafetière', 1200]].map(([t, w]) => `<button data-a="watt" data-v="${w}">${t}</button>`).join('')}</div>${curseur('v2l.w', 'Puissance branchée', 20, 3700, 10, ' W')}${curseur('v2l.h', 'Durée', 1, 48, 1, ' h')}${curseur('soc', 'Batterie maintenant', 0, 100, 1, ' %')}${curseur('v2l.reserve', 'À garder pour rentrer', 10, 80, 5, ' %')}</div><div class="bloc" id="tient"></div>`,
  maj() {
    const v = car(), w = S.v2l.w / 1000 / 0.9, u = w * S.v2l.h / v.cap * 100, max = Math.max(0, S.soc - S.v2l.reserve) / 100 * v.cap / w;
    $('#tient').innerHTML = `<div class="grand">${n(u, 1)} %</div><p>de batterie utilisés, soit ${n(C.autonomie(v.cap, u, C.conso(80)))} km de route.</p><p>${max < S.v2l.h ? `<span class="alerte">Trop long : tu passerais sous ta réserve après ${duree(max * 60)}.</span>` : `Tu pourrais tenir ${max > 72 ? n(max / 24) + ' jours' : duree(max * 60)} avant d’atteindre ta réserve.`}</p>`;
  },
};
Object.assign(actions, {
  v3d: b => { const v = b.dataset.v; pointer(v); $(`#point [data-v="${v}"]`)?.focus({ preventScroll: true }); },
  nuit3d: b => { const x = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', x); $('#scene').classList.toggle('nuit', x); nav.v3d?.nuit(x); },
  watt: b => { S.v2l.w = +b.dataset.v; garder(); nav.afficher(); },
});
