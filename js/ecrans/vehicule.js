import { $, C, E, J, S, actions, agenda, bandeau, car, champ, dateFr, esc, eur, ico, liste, coche, menu, n, nav, onglets, prov, provReleve, rang, titre, tuile, vide } from '../noyau.js';
import { echeances, habitudes, resume, periode, sante } from '../stats.js';
import { lignes, tri } from './saisie.js';
export const formVoiture = () => `${liste('version', 'Ma voiture', Object.fromEntries(Object.entries(C.VERSIONS).map(([k, v]) => [k, v.nom])))}${coche('ac22', 'Option chargeur 22 kW')}`;
const PARTIES = { fiche: 'Fiche', batterie: 'Batterie', entretien: 'Entretien', pneus: 'Pneus', notes: 'Notes' };
actions['ics-revision'] = () => { const d = new Date(S.revision.date + 'T09:00'); d.setFullYear(d.getFullYear() + 1); d.setDate(d.getDate() - 30); agenda('Prendre rendez-vous pour la révision du Scenic', d, new Date(+d + 18e5), 'À faire dans le mois.', 0); };
const HTML = {
  fiche: () => `<div class="grille"><a class="bloc photo" href="#/voiture"><img src="img/scenic.webp" alt="Renault Scenic E-Tech noir" width="1200" height="560"><span class="bouton">${ico('box')}Voir en 3D</span></a><div class="bloc" id="carac"></div>
<div class="bloc"><h2>Identité</h2>${champ('vehicule.nom', 'Nom', 'text', 'maxlength="60"')}${champ('vehicule.finition', 'Finition et couleur', 'text', 'maxlength="60"')}${champ('vehicule.circulation', 'Mise en circulation', 'date')}</div>
<div class="bloc"><h2>Batterie et consommation</h2>${formVoiture()}<div class="deux">${champ('vehicule.cap', 'Capacité utile (kWh)', 'number', `placeholder="${C.VERSIONS[S.version].cap}"`)}${champ('vehicule.consoRef', 'Conso de référence', 'number', 'placeholder="kWh/100 km"')}</div><p class="petit">La consommation de référence sert tant que tu n’as noté aucun trajet.</p></div></div>`,
  batterie: () => `${bandeau()}<div class="grille"><div class="bloc" id="sante"></div><div class="bloc" id="habitudes"></div></div>`,
  entretien: () => `${bandeau()}<div class="grille"><div class="bloc"><h2>Prochaines échéances</h2><div id="ech"></div></div><div class="bloc"><h2>Dernière révision</h2><div class="deux">${champ('revision.date', 'Révision ou livraison', 'date')}${champ('revision.km', 'Kilométrage ce jour-là')}</div><div id="revision"></div></div></div><div class="bloc"><div class="entete"><h2>Carnet d’entretien</h2><button data-a="noter-entretien">${ico('plus')}Noter</button></div><div id="depenses"></div><div id="histo"></div></div><div class="boutons"><button data-a="csv" data-q="entretien">${ico('download')}Tableur</button></div>`,
  pneus: () => `<div class="grille"><div class="bloc"><h2>Mes pneus</h2>${champ('vehicule.pneus', 'Dimension et modèle', 'text', 'maxlength="60" placeholder="écrite sur le flanc"')}<div class="deux">${champ('vehicule.pAv', 'Pression avant conseillée (bar)', 'number', 'max="6"')}${champ('vehicule.pAr', 'Pression arrière conseillée (bar)', 'number', 'max="6"')}</div>${liste('vehicule.saison', 'Montés en ce moment', { ete: 'Été', hiver: 'Hiver', '4s': 'Toutes saisons' })}<p class="petit">Recopie l’étiquette collée dans l’ouverture de la portière conducteur : elle seule fait foi.</p></div><div class="bloc" id="etat-pneus"></div></div><div class="bloc"><div class="entete"><h2>Contrôles</h2><button data-a="noter-pneus">${ico('plus')}Noter</button></div><div id="histo"></div></div>`,
  notes: () => `<div class="boutons"><button data-a="noter-note">${ico('plus')}Ajouter une note</button></div><div id="notes" class="grille"></div>`,
};
const MAJ = {
  fiche() {
    const v = car(), km = S.releves.km;
    $('#carac').innerHTML = `<h2>${esc(S.vehicule.nom)}</h2><p class="petit">${esc(S.vehicule.finition)}</p>${rang('Kilométrage', km ? `${n(km.v)} km` : '–')}<div class="fin">${km ? provReleve('km') : ''}<button class="lien" data-a="noter-km">Mettre à jour</button></div>${rang('Capacité utile', `${n(v.cap, v.cap % 1 ? 1 : 0)} kWh`)}${rang('Autonomie annoncée (WLTP)', `${v.wltp} km`)}${rang('Recharge lente', `${n(v.ac, v.ac % 1 ? 1 : 0)} kW au plus`)}${rang('Recharge rapide', '150 kW au plus')}${S.vehicule.circulation ? rang('En circulation depuis', dateFr(S.vehicule.circulation)) : ''}`;
  },
  batterie() {
    const l = J().charges, neuve = C.VERSIONS[S.version].cap, s = sante(l, neuve), h = habitudes(l);
    $('#sante').innerHTML = `<h2>Capacité estimée</h2>${s.cap ? `<div class="grand">${n(s.cap)} kWh</div>${prov('e', `${s.nb} recharges`)}${rang('Batterie neuve', `${n(neuve)} kWh`)}${rang('Part restante', `environ ${n(Math.min(100, s.pct))} %`)}${rang('La plupart des mesures', `${n(s.bas)} à ${n(s.haut)} kWh`)}<p class="petit">C’est un ordre de grandeur : les pertes de recharge sont supposées et le froid les augmente. Regarde l’évolution sur plusieurs mois. Seul un contrôle du garage fait foi pour la garantie.</p>` : `<p>Encore ${3 - s.nb} recharge${s.nb < 2 ? 's' : ''} à noter pour avoir une première estimation.</p><p class="petit">Il faut le niveau de départ, le niveau d’arrivée et les kWh, avec au moins 30 % ajoutés.</p><button data-a="noter-charge">Noter une recharge</button>`}`;
    $('#habitudes').innerHTML = `<h2>Tes habitudes</h2>${h.nb ? `${rang('Recharges finies au-dessus de 95 %', `${n(h.pleines)} %`)}${rang('Recharges commencées sous 10 %', `${n(h.basses)} %`)}${rang('Énergie prise aux bornes publiques', `${n(h.dehors)} %`)}<p class="${h.pleines > 40 || h.basses > 30 ? 'alerte' : 'ok'}">${h.pleines > 40 ? 'Tu charges souvent à fond. Au quotidien, 80 % suffit : garde les 100 % pour les longs trajets.' : h.basses > 30 ? 'Tu descends souvent sous 10 %. Brancher un peu plus tôt ménage la batterie et te laisse une marge.' : 'Bonnes habitudes pour la batterie.'}</p>` : '<p>Note tes recharges avec leurs niveaux pour voir tes habitudes.</p>'}<a class="menu" href="#/guide/batterie">${ico('book-open')}<div><b>Prendre soin de la batterie</b><span class="petit">Dans le guide</span></div></a>`;
  },
  entretien() {
    const r = S.revision, l = echeances({ circulation: S.vehicule.circulation, revision: r, km: S.releves.km?.v });
    $('#ech').innerHTML = l.map(e => `<div class="rang"><span><b>${e.nom}</b><br><span class="petit">${dateFr(e.date)}${e.km ? ` ou ${n(e.km)} km` : ''}</span></span><b class="${e.jours < 0 || e.reste < 0 && e.reste !== null ? 'erreur' : e.jours < 60 ? 'alerte' : ''}">${e.jours < 0 || (e.reste !== null && e.reste < 0) ? 'dépassée' : e.jours > 90 ? `${n(e.jours / 30.4)} mois` : `${e.jours} j`}</b></div>`).join('') || vide('calendar-plus', 'Aucune échéance connue', 'Indique la date de livraison ici et la mise en circulation dans la fiche.');
    $('#revision').innerHTML = r.date ? `<button data-a="ics-revision">${ico('calendar-plus')}Ajouter à mon agenda</button><p class="petit">Rythme annoncé par Renault : un an ou 30 000 km, à confirmer dans ton carnet d’entretien. Contrôle technique : 4 ans, puis tous les 2 ans.</p>` : '<p class="petit">La date de livraison suffit au début.</p>';
    const j = J().entretien, t = j.reduce((s, e) => s + e.euros, 0);
    $('#depenses').innerHTML = t ? rang('Total dépensé', eur(t)) : '';
    $('#histo').innerHTML = lignes('entretien') || vide('wrench', 'Carnet vide', 'Révisions, pneus, lavages : garde la trace et le prix de chaque opération.');
  },
  pneus() {
    const d = tri(S.pneus)[0], w = S.vehicule, jours = d ? Math.round((Date.now() - new Date(d.date + 'T12:00')) / 864e5) : null;
    const ec = (m, c, nom) => m && +c ? `<div class="rang"><span>${nom}</span><b class="${m < +c - .15 ? 'alerte' : 'ok'}">${n(m, 1)} bar${m < +c - .15 ? `, il manque ${n(+c - m, 1)}` : ', correct'}</b></div>` : m ? rang(nom, `${n(m, 1)} bar`) : '';
    $('#etat-pneus').innerHTML = d ? `<h2>Dernier contrôle</h2><p class="${jours > 35 ? 'alerte' : 'petit'}">${dateFr(d.date)}${jours > 35 ? ' : un contrôle par mois est conseillé' : ''}</p>${ec(d.av, w.pAv, 'Avant')}${ec(d.ar, w.pAr, 'Arrière')}${d.usure ? `<div class="rang"><span>Profondeur</span><b class="${d.usure <= 1.6 ? 'erreur' : d.usure <= 3 ? 'alerte' : 'ok'}">${n(d.usure, 1)} mm</b></div>` : ''}${prov('m')}` : vide('circle-dot', 'Aucun contrôle noté', 'Une pression trop basse use les pneus et réduit l’autonomie. Un contrôle par mois suffit.');
    $('#histo').innerHTML = lignes('pneus') || '<p class="petit">Rien pour l’instant.</p>';
  },
  notes() {
    $('#notes').innerHTML = tri(S.notes).map(m => `<div class="bloc"><p class="petit">${dateFr(m.date)}</p><p class="texte">${esc(m.texte)}</p><div class="fin"><button class="croix" data-a="modifier" data-q="notes" data-id="${esc(m.id)}" aria-label="Modifier la note">${ico('pencil')}</button><button class="croix" data-a="effacer" data-q="notes" data-id="${esc(m.id)}" aria-label="Effacer la note">${ico('trash-2')}</button></div></div>`).join('') || `<div class="bloc">${vide('notebook-pen', 'Aucune note', 'Code de la borne de l’immeuble, réglage préféré, question pour le garage…')}</div>`;
  },
};
E.vehicule = {
  html(p) { p = nav.arg = PARTIES[p] ? p : 'fiche'; return `${titre('Mon véhicule', 'Sa fiche, son entretien, ses pneus et tes notes.')}${onglets('vehicule', PARTIES, p)}${HTML[p]()}`; },
  maj() { MAJ[nav.arg](); },
};
