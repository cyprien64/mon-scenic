// Fenêtres de saisie (recharge, trajet, entretien, pneus, note, kilométrage) et lignes d'historique.
import { $, C, S, T, J, D, actions, avis, car, conso, dateFr, duree, esc, eur, feuille, garder, ico, n, nav, noter, oublier, ouvrir, plan, prixNuit, relever, tempIci } from '../noyau.js';

const auj = () => C.jourLocal(new Date());
const f = (nom, lab, type, v, att = '') => `<label>${lab}<input name="${nom}" type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any"' + (att.includes('min=') ? '' : ' min="0"') : ''} value="${esc(v ?? '')}" ${att}></label>`;
const sel = (nom, lab, o, v) => `<label>${lab}<select name="${nom}">${Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const plus = (ouvert, h) => `<details ${ouvert ? 'open' : ''}><summary>Plus de détails</summary>${h}</details>`; // le nécessaire d'abord
export const OPERATIONS = ['Révision', 'Pneus', 'Freins', 'Essuie-glaces', 'Batterie 12 V', 'Filtre d’habitacle', 'Mise à jour', 'Carrosserie', 'Lavage', 'Contrôle technique', 'Autre'];
const FORMES = {
  charges: ['recharge', p => `${sel('ou', 'Où', T.LIEUX, p.ou || tri(S.charges)[0]?.ou || 'maison')}<div class="deux">${f('de', 'Batterie au début (%)', 'number', p.de, 'max="100"')}${f('a', 'Batterie à la fin (%)', 'number', p.a, 'max="100"')}${f('kwh', 'Énergie (kWh)', 'number', p.kwh, 'placeholder="calculée"')}${f('euros', 'Prix payé (€)', 'number', p.euros, 'placeholder="calculé"')}</div>${f('odo', 'Kilométrage', 'number', p.odo || '')}${plus(p.id || p.cloture, `<div class="deux">${f('date', 'Date', 'date', p.date || auj(), 'required')}${f('minutes', 'Durée (minutes)', 'number', p.minutes)}</div>${f('lieu', 'Nom du lieu', 'text', p.lieu, 'maxlength="60"')}`)}<p class="petit">Laisse vides l’énergie et, hors borne publique, le prix : le site les calcule. Le kilométrage donne ton vrai coût aux 100 km.</p>`],
  trajets: ['trajet', p => `<div class="deux">${f('km', 'Distance (km)', 'number', p.km)}${f('conso', 'Consommation (kWh/100 km)', 'number', p.conso, 'max="60"')}</div>${sel('allure', 'Surtout', { ville: 'En ville', route: 'Sur route', voie: 'Voie rapide (110)', auto: 'Autoroute (130)' }, p.allure || 'route')}${plus(p.id || p.de, `<div class="deux">${f('de', 'Départ', 'text', p.de, 'maxlength="60"')}${f('a', 'Arrivée', 'text', p.a, 'maxlength="60"')}${f('date', 'Date', 'date', p.date || auj(), 'required')}${f('minutes', 'Durée (minutes)', 'number', p.minutes)}${f('temp', 'Température (°C)', 'number', p.temp ?? Math.round(tempIci()), 'min="-30" max="50" required')}</div>`)}${p.estime ? '<label class="case"><input type="checkbox" name="estime" checked>Valeurs prévues par le planificateur</label>' : ''}<p class="petit">${p.estime ? 'Décoche la case après avoir recopié les vraies valeurs. ' : ''}Recopie la moyenne affichée par la voiture : toutes les autonomies s’ajustent à ta conduite.</p>`],
  entretien: ['opération', p => `<div class="deux">${sel('type', 'Opération', Object.fromEntries(OPERATIONS.map(o => [o, o])), p.type)}${f('date', 'Date', 'date', p.date || auj(), 'required')}${f('km', 'Kilométrage', 'number', p.km)}${f('euros', 'Prix payé (€)', 'number', p.euros)}</div>${f('note', 'Détail', 'text', p.note, 'maxlength="500"')}`],
  pneus: ['contrôle des pneus', p => `<div class="deux">${f('date', 'Date', 'date', p.date || auj(), 'required')}${f('km', 'Kilométrage', 'number', p.km)}${f('av', 'Pression avant (bar)', 'number', p.av, 'max="6"')}${f('ar', 'Pression arrière (bar)', 'number', p.ar, 'max="6"')}${f('usure', 'Profondeur mini (mm)', 'number', p.usure, 'max="12"')}</div><p class="petit">Mesure à froid. La limite légale de profondeur est de 1,6 mm.</p>`],
  notes: ['note', p => `<input type="hidden" name="date" value="${p.date || auj()}"><label>Texte<textarea name="texte" rows="6" maxlength="2000" required>${esc(p.texte ?? '')}</textarea></label>`],
};
export function saisir(q, p = {}) {
  if (nav.demo) { nav.demo = null; nav.afficher(); }
  const [nom, corps] = FORMES[q], fem = q !== 'trajets' && q !== 'pneus';
  ouvrir(p.id ? `Modifier ${q === 'entretien' ? 'l’opération' : `${fem ? 'la' : 'le'} ${nom}`}` : `Noter un${fem ? 'e' : ''} ${nom}`, `<form data-form="${q}" data-id="${esc(p.id || '')}">${p.cloture ? `<input type="hidden" name="cloture" value="${esc(p.cloture)}">` : ''}${corps(p)}<button class="plein">Enregistrer</button></form>`);
}
document.addEventListener('invalid', e => { const d = e.target.closest?.('details'); if (d) d.open = true; }, true); // un champ refusé doit se voir
document.addEventListener('submit', e => {
  const z = e.target, q = z.dataset.form, d = Object.fromEntries(new FormData(z)); e.preventDefault();
  if (q === 'km') { relever('km', +d.km); garder(); }
  else {
    for (const k of ['kwh', 'euros', 'odo', 'de', 'a', 'minutes', 'km', 'conso', 'temp', 'av', 'ar', 'usure']) if (k in d && !(q === 'trajets' && (k === 'de' || k === 'a'))) d[k] = d[k] === '' ? null : +d[k];
    if (q === 'charges') {
      if (!d.kwh) { if (!(d.a > d.de)) return avis('Indique l’énergie, ou la batterie au début et à la fin.'); d.kwh = +((d.a - d.de) / 100 * car().cap / (d.ou === 'borne' ? C.REND_DC : C.REND_AC)).toFixed(1); }
      if (d.euros == null) { // chez toi et au travail, le tarif est connu
        if (d.ou === 'borne') return avis('Indique le prix payé à la borne (0 si c’est gratuit).');
        d.euros = +(d.kwh * (d.ou === 'travail' ? S.travail.prix : prixNuit())).toFixed(2);
      }
      if (d.date === auj() && d.a != null && !z.dataset.id) relever('soc', d.a);
      if (d.odo > (S.releves.km?.v || 0)) relever('km', d.odo);
    }
    if (q === 'trajets' && !d.km && !d.conso) return avis('Indique au moins la distance ou la consommation.');
    if ((q === 'entretien' || q === 'pneus') && d.km > (S.releves.km?.v || 0)) relever('km', d.km);
    if (q === 'entretien' && d.type === 'Révision' && d.date >= (S.revision.date || '')) S.revision = { date: d.date, km: d.km || 0 };
    if (q === 'trajets') d.estime = d.estime === 'on';
    if (z.dataset.id) d.id = z.dataset.id;
    const { cloture, ...ligne } = d; noter(q, ligne); if (cloture) nav.clore[cloture](d);
  }
  feuille.close(); nav.afficher(); avis('Enregistré.');
});

const LIGNE = {
  charges: c => [`${esc(c.lieu || T.LIEUX[c.ou])}`, `${n(c.kwh, 1)} kWh${c.de != null && c.a != null ? `, de ${n(c.de)} à ${n(c.a)} %` : ''}${c.minutes ? `, ${duree(c.minutes)}` : ''}${c.odo ? `, ${n(c.odo)} km` : ''}`, eur(c.euros), c.ou === 'borne' ? 'zap' : 'plug'],
  trajets: t => [t.de || t.a ? `${esc(t.de || '?')} → ${esc(t.a || '?')}` : { ville: 'En ville', route: 'Sur route', voie: 'Voie rapide', auto: 'Autoroute' }[t.allure], `${t.minutes ? duree(t.minutes) + ', ' : ''}${t.conso ? conso(t.conso) + ', ' : ''}${n(t.temp)} °C${t.estime ? ', valeurs estimées' : ''}`, t.km ? n(t.km) + ' km' : '', 'route'],
  entretien: e => [esc(e.type), `${e.km ? n(e.km) + ' km' : ''}${e.km && e.note ? ', ' : ''}${esc(e.note)}`, e.euros ? eur(e.euros) : '', 'wrench'],
  pneus: p => [`${p.av ? n(p.av, 1) : '–'} bar avant, ${p.ar ? n(p.ar, 1) : '–'} bar arrière`, `${p.usure ? `${n(p.usure, 1)} mm${p.usure <= 1.6 ? ', à remplacer' : p.usure <= 3 ? ', à surveiller' : ''}` : ''}${p.km ? ` à ${n(p.km)} km` : ''}`, '', 'circle-dot'],
};
export const tri = l => [...l].sort((a, b) => b.date.localeCompare(a.date) || (b.maj || '').localeCompare(a.maj || ''));
export function lignes(q, max = 100) {
  return tri(J()[q]).slice(0, max).map(x => { const [t, d, v, i] = LIGNE[q](x); return `<div class="ligne">${ico(i)}<div><b>${t}</b><span class="petit">${dateFr(x.date, { day: 'numeric', month: 'short', year: x.date.slice(0, 4) === auj().slice(0, 4) ? undefined : 'numeric' })}${d ? ', ' + d : ''}</span></div><b class="val">${v}</b>${nav.demo ? '' : `<button class="croix" data-a="modifier" data-q="${q}" data-id="${esc(x.id)}" aria-label="Modifier cette ligne">${ico('pencil')}</button><button class="croix" data-a="effacer" data-q="${q}" data-id="${esc(x.id)}" aria-label="Effacer cette ligne">${ico('trash-2')}</button>`}</div>`; }).join('');
}
Object.assign(actions, {
  'noter-charge': () => { const p = nav.nom === 'recharge' && nav.arg === 'maison' ? plan() : {}; saisir('charges', p.kwh ? { kwh: +p.kwh.toFixed(1), euros: +p.euros.toFixed(2), de: S.soc, a: Math.round(p.socFin), minutes: Math.round(p.minutes), ou: 'maison' } : {}); },
  'noter-trajet': () => saisir('trajets'), 'noter-entretien': () => saisir('entretien'), 'noter-pneus': () => saisir('pneus'), 'noter-note': () => saisir('notes'),
  'noter-km': () => ouvrir('Kilométrage', `<form data-form="km">${f('km', 'Compteur de la voiture (km)', 'number', S.releves.km?.v, 'required max="2000000" autofocus')}<button class="plein">Enregistrer</button></form>`),
  modifier: b => saisir(b.dataset.q, S[b.dataset.q].find(x => x.id === b.dataset.id)),
  effacer: b => { if (confirm('Effacer cette ligne ?')) { oublier(b.dataset.q, b.dataset.id); nav.afficher(); avis('Ligne effacée.'); } },
});
