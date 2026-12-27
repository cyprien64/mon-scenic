import { $, C, E, J, S, actions, bandeau, champ, choix, conso, duree, eur, ico, n, nav, prov, rang, titre, tuile, vide, montrerExemple, liste } from '../noyau.js';
import { tracer } from '../graphes.js';
import { parRoute, parTranche, periode, resume } from '../stats.js';
actions.exemple = () => montrerExemple(true); actions['fin-exemple'] = () => montrerExemple(false);
const g = (id, t, sous = '') => `<div class="bloc"><h2>${t}</h2>${sous ? `<p class="petit">${sous}</p>` : ''}<div id="${id}"></div></div>`;
E.statistiques = {
  html: () => `${titre('Statistiques', 'Ce que ta voiture consomme et coûte vraiment.')}${bandeau()}${choix('stats.p', 'Période', { '7j': '7 j', '30j': '30 j', '3m': '3 mois', '12m': '12 mois', libre: 'Dates' })}<div class="deux" id="dates" hidden>${champ('stats.de', 'Du', 'date')}${champ('stats.a', 'Au', 'date')}</div><div id="analyse"></div>`,
  maj() {
    $('#dates').hidden = S.stats.p !== 'libre';
    const j = J(), p = periode(S.stats), r = resume(j, p, S), z = $('#analyse');
    if (!j.charges.length && !j.trajets.length) { z.innerHTML = `<div class="bloc">${vide('chart-column', 'Pas encore de données', 'Note tes recharges et tes trajets : les graphiques se remplissent tout seuls.', '<button data-a="noter-charge">Noter une recharge</button><button data-a="noter-trajet">Noter un trajet</button><button data-a="exemple">Voir un exemple</button>')}</div>`; return; }
    if (!r.charges.length && !r.trajets.length) { z.innerHTML = `<div class="bloc">${vide('chart-column', 'Rien sur cette période', 'Choisis une période plus longue.')}</div>`; return; }
    const t = parTranche(j, p, S), noms = t.map(x => x.nom), routes = parRoute(r.trajets), essai = conso(20).replace(/^[\d,]+ /, '');
    const km = S.uconso === 'kmkwh', cv = x => x == null ? null : km ? 100 / x : x;
    z.innerHTML = `<div class="tuiles quatre">${tuile('gauge', 'Distance', `${n(r.km)} <small>km</small>`, prov('c', r.kmSource))}${tuile('zap', 'Consommation', r.conso ? `${n(cv(r.conso), 1)} <small>${essai}</small>` : '–', r.conso ? prov('c', r.consoSource) : 'Note un trajet')}${tuile('euro', 'Dépenses électriques', eur(r.euros), `${n(r.kwh)} kWh`)}${tuile('route', 'Coût au kilomètre', r.cout100 != null ? `${n(r.cout100, 1)} <small>c€/km</small>` : '–', r.cout100 != null ? prov(r.coutMesure ? 'c' : 'e') : 'Note le kilométrage')}</div>
<div class="grille">${g('g-conso', 'Consommation', r.consoSource === 'trajets' ? 'Moyenne affichée par la voiture.' : 'D’après les recharges, pertes comprises.')}${g('g-km', 'Kilomètres parcourus')}${g('g-euros', 'Dépenses de recharge')}<div class="bloc"><h2>Face à l’essence</h2>${r.economie == null ? '<p>Note le kilométrage à chaque recharge pour comparer.</p>' : `<span class="petit">${r.economie >= 0 ? 'Économisés' : 'Dépensés en plus'} sur ${n(r.km)} km</span><div class="grand">${n(Math.abs(r.economie))} €</div>${prov(r.coutMesure ? 'c' : 'e')}${rang('Ton Scenic', `${eur(r.cout100)} aux 100 km`)}${rang('Voiture à essence', `${eur(r.essence100)} aux 100 km`)}`}${r.entretien ? rang('Entretien sur la période', eur(r.entretien)) : ''}<p class="petit">Essence : ${n(S.essenceL, 1)} L/100 km à ${n(S.essencePrix, 2)} €. <a href="#/parametres">Modifier</a></p></div>
<div class="bloc"><h2>Ville, route, autoroute</h2><div id="routes"></div></div>${g('g-evo', 'Évolution trajet par trajet')}</div>`;
    const fc = x => n(x, 1), u = ' ' + essai;
    const barres = (id, o) => tracer($('#' + id), { type: 'barres', cats: noms, ...o });
    if (t.some(x => x.conso)) barres('g-conso', { titre: 'Consommation par période', u, f: fc, series: [{ nom: 'Consommation', c: 'var(--s1)', v: t.map(x => cv(x.conso)) }], reperes: r.conso ? [{ y: cv(r.conso), nom: 'moyenne' }] : [] }); else $('#g-conso').innerHTML = '<p>Aucune consommation notée.</p>';
    if (t.some(x => x.km)) barres('g-km', { titre: 'Kilomètres par période', u: ' km', f: x => n(x), series: [{ nom: 'Distance', c: 'var(--s2)', v: t.map(x => x.km || 0) }] }); else $('#g-km').innerHTML = '<p>Note la distance ou le kilométrage.</p>';
    const ou = [['maison', 'Maison', 'var(--s1)'], ['travail', 'Travail', 'var(--s2)'], ['borne', 'Borne publique', 'var(--s3)']].filter(([k]) => r.lieux[k].kwh);
    if (ou.length) barres('g-euros', { titre: 'Dépenses par lieu', u: ' €', f: x => n(x, 2), series: ou.map(([k, nom, c]) => ({ nom, c, v: t.map(x => x.lieux[k].euros) })) }); else $('#g-euros').innerHTML = '<p>Aucune recharge notée.</p>';
    const mx = Math.max(...routes.map(x => x.conso || 0));
    $('#routes').innerHTML = mx ? routes.map(x => `<div class="hbarre"><span>${x.nom}</span><span class="barre"><i style="width:${(x.conso || 0) / mx * 100}%"></i></span><b>${x.conso ? n(cv(x.conso), 1) : '–'}</b><span class="petit">${x.nb ? `${x.nb} trajet${x.nb > 1 ? 's' : ''}${x.km ? `, ${n(x.km)} km` : ''}` : 'aucun trajet'}</span></div>`).join('') + `<p class="petit">En ${essai}. Le froid et la vitesse expliquent l’essentiel des écarts.</p>` : '<p>Note des trajets pour comparer.</p>';
    const ev = r.trajets.filter(x => x.conso && !x.estime).sort((a, b) => a.date.localeCompare(b.date)), base = ev.length ? +new Date(ev[0].date + 'T12:00') : 0;
    if (ev.length > 1 && ev.at(-1).date > ev[0].date) tracer($('#g-evo'), { type: 'courbe', titre: 'Consommation de chaque trajet', u, f: fc, series: [{ nom: 'Consommation', c: 'var(--s1)', points: ev.length < 25, pts: ev.map(x => [(new Date(x.date + 'T12:00') - base) / 864e5, cv(x.conso)]) }], xf: x => new Date(base + x * 864e5).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) }); else $('#g-evo').innerHTML = '<p>Il faut au moins deux trajets, à des dates différentes.</p>';
  },
};
