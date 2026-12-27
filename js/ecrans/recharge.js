import { $, C, D, E, J, S, actions, agenda, bandeau, cal, car, champ, choix, coche, curseur, depart, duree, esc, eur, garder, heure, ico, jour, liste, n, nav, onglets, plan, prix, prixNuit, prov, rang, tempIci, titre, tuile, vide } from '../noyau.js';
import { tracer } from '../graphes.js';
import { lignes } from './saisie.js';
import { demarrerCharge, htmlDirect, majDirect } from './voyage.js';

const PARTIES = { calcul: 'Calcul', direct: 'En cours', maison: 'Cette nuit', semaine: 'Semaine', rapide: 'Rapide', historique: 'Historique' };
const semaine = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
const PRESETS = { maison: () => ['Borne maison', false, 7.4, prixNuit()], prise: () => ['Prise simple', false, 2.3, prixNuit()], travail: () => ['Travail', false, C.PRISES[S.travail.prise].kw, S.travail.prix], rapide: () => ['Borne rapide', true, 150, S.prixRoute] };
const simu = o => C.simule({ car: car(), de: S.sim.de, a: S.sim.a, kw: S.sim.kw, dc: S.sim.dc, prix: S.sim.prix, rend: C.borne(+(S.sim.dc ? S.sim.rendDC : S.sim.rendAC) || 90, 50, 100) / 100, moyenne: +S.sim.moyenne || 0, ...o });
actions.preset = b => { const [, dc, kw, prix] = PRESETS[b.dataset.v](); Object.assign(S.sim, { lieu: b.dataset.v, dc, kw, prix, moyenne: '' }); garder(); nav.afficher(); };
actions['noter-sim'] = () => { const r = simu(); import('./saisie.js').then(m => m.saisir('charges', { kwh: +r.kwh.toFixed(1), euros: +r.euros.toFixed(2), de: S.sim.de, a: S.sim.a, minutes: Math.round(r.minutes), ou: S.sim.dc ? 'borne' : S.sim.lieu === 'travail' ? 'travail' : 'maison' })); };
actions['ics-charge'] = () => { const p = plan(); agenda('Recharge du Scenic', p.debut, p.fin, `De ${S.soc} à ${n(p.socFin)} %, environ ${eur(p.euros)}. Brancher la voiture.`); };

actions['demarrer-sim'] = () => { const s = S.sim; demarrerCharge({ nom: PRESETS[s.lieu]?.()[0] || (s.dc ? 'Borne rapide' : 'Borne lente'), dc: s.dc, kw: s.kw, prix: s.prix, de: s.de, a: s.a, ou: s.dc ? 'borne' : s.lieu === 'travail' ? 'travail' : s.lieu === 'libre' ? 'borne' : 'maison' }); };

const HTML = {
  direct: htmlDirect,
  calcul: () => `<div class="rapides quatre">${Object.entries(PRESETS).map(([k, f]) => `<button data-a="preset" data-v="${k}" aria-pressed="${S.sim.lieu === k}">${ico({ maison: 'cable', prise: 'plug', travail: 'map-pin', rapide: 'zap' }[k])}${f()[0]}</button>`).join('')}</div>
<div class="grille"><div class="bloc">${curseur('sim.de', 'Batterie au début', 0, 100, 1, ' %')}${curseur('sim.a', 'Batterie voulue', 0, 100, 1, ' %')}${choix('sim.dc', 'Type de borne', { false: 'Lente (AC)', true: 'Rapide (DC)' })}<div class="deux">${champ('sim.kw', 'Puissance de la borne (kW)')}${champ('sim.prix', 'Prix du kWh (€)')}</div>
<details><summary>Réglages avancés</summary><div class="deux">${champ('sim.rendAC', 'Rendement lent (%)', 'number', 'max="100"')}${champ('sim.rendDC', 'Rendement rapide (%)', 'number', 'max="100"')}${champ('sim.moyenne', 'Puissance moyenne (kW)', 'number', 'placeholder="automatique"')}${champ('vehicule.cap', 'Capacité utile (kWh)', 'number', `placeholder="${C.VERSIONS[S.version].cap}"`)}</div><p class="petit">Laisse la puissance moyenne vide pour suivre la courbe de charge de la voiture.</p></details></div><div class="bloc" id="sim"></div></div>
<div class="grille"><div class="bloc"><h2>Puissance pendant la charge</h2><div id="g-courbe"></div></div><div class="bloc"><h2>Selon la puissance</h2><div class="defile"><table class="table" id="puissances"></table></div><p class="petit">Mêmes niveaux de batterie. Prix : ta maison en lent, ton prix moyen dehors en rapide.</p></div></div>`,
  maison: () => `<div class="grille"><div><div class="bloc">${curseur('soc', 'Batterie maintenant', 0, 100, 1, ' %')}${curseur('cible', 'Batterie voulue', 20, 100, 5, ' %')}<div class="deux">${liste('prise', 'Prise utilisée', Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])))}${champ('heureDepart', 'Prête à', 'time')}</div>${coche('eco', 'Attendre les heures les moins chères')}</div><div class="bloc"><h2>Selon la prise</h2><div id="compare"></div></div></div><div id="plan"></div></div>`,
  semaine: () => `<div class="grille"><div class="bloc"><h2>Mes kilomètres</h2><div class="deux">${semaine().map(d => champ('kms.' + d.getDay(), d.toLocaleDateString('fr-FR', { weekday: 'long' }))).join('')}</div>${liste('allure', 'Surtout', { ville: 'En ville', route: 'Sur route', voie: 'Sur voie rapide', auto: 'Sur autoroute' })}${curseur('soc', 'Batterie maintenant', 0, 100, 1, ' %')}
${coche('travail.actif', 'Je peux brancher au travail')}<div id="travail" hidden><div class="deux">${liste('travail.prise', 'Prise au travail', Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])))}${champ('travail.heures', 'Heures branchée')}${champ('travail.prix', 'Prix du kWh (€)')}</div><div class="jours-choix" role="group" aria-label="Jours travaillés">${[1, 2, 3, 4, 5, 6, 0].map(j => `<button type="button" data-a="jour-travail" data-v="${j}" aria-pressed="${S.travail.jours.includes(j)}" aria-label="${['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][j]}">${'DLMMJVS'[j]}</button>`).join('')}</div></div></div><div class="bloc" id="semaine"></div></div>`,
  rapide: () => `<div class="grille"><div class="bloc">${curseur('dc.de', 'J’arrive avec', 0, 90, 1, ' %')}${curseur('dc.a', 'Je repars avec', 20, 100, 1, ' %')}<div class="deux">${liste('dc.kw', 'Puissance de la borne', { 50: '50 kW', 100: '100 kW', 150: '150 kW ou plus' })}${champ('dc.prix', 'Prix du kWh (€)')}</div></div><div class="bloc" id="rapide"></div><div class="bloc"><h2>Pourquoi repartir vers 80 %</h2><div id="courbe"></div><div id="courbe-txt"></div></div><div class="bloc"><h2>Même recharge, autres réseaux</h2><div id="resx"></div><p class="petit">Prix indicatifs de décembre 2026, variables selon la station et l’heure. <a href="#/abos">Les modifier</a></p></div></div>`,
  historique: () => `${bandeau()}<div class="tuiles" id="htuiles"></div><div class="bloc"><div class="entete"><h2>Recharges</h2><button data-a="noter-charge">${ico('plus')}Noter</button></div><div id="histo"></div></div><div class="boutons"><button data-a="csv" data-q="charges">${ico('download')}Tableur</button></div>`,
};
actions['jour-travail'] = b => { const j = +b.dataset.v, l = S.travail.jours, i = l.indexOf(j); if (i >= 0) l.splice(i, 1); else l.push(j); garder(); b.setAttribute('aria-pressed', i < 0); nav.majEcran(); };

const MAJ = {
  direct: majDirect,
  calcul() {
    const s = S.sim, v = car(), r = simu(), ok = s.a > s.de && s.kw > 0;
    $('#sim').innerHTML = !ok ? vide('battery-charging', 'Rien à charger', 'La batterie voulue doit être plus haute que celle du début, avec une puissance supérieure à zéro.') : `<span class="petit">Temps estimé</span><div class="grand">${duree(r.minutes)}</div>${prov('e')}<div class="pile" aria-hidden="true"><i style="width:${s.a}%;opacity:.35"></i><i style="width:${s.de}%"></i></div>
${rang('Coût', eur(r.euros))}${rang('Énergie dans la batterie', `${n(r.batterie, 1)} kWh`)}${rang('Énergie facturée', `${n(r.kwh, 1)} kWh`)}${rang('Perdue en chaleur', `${n(r.pertes, 1)} kWh`)}${rang('Puissance moyenne', `${n(r.moyenne, 1)} kW`)}${rang('Autonomie gagnée sur route', `${n(r.batterie / C.conso(80, { temp: tempIci(), calage: cal() }) * 100)} km`)}${r.max < s.kw ? `<p class="petit">Ta voiture se limite à ${n(r.max, r.max % 1 ? 1 : 0)} kW.</p>` : ''}<div class="boutons"><button data-a="demarrer-sim">${ico('zap')}Je branche</button><button data-a="noter-sim">Noter cette recharge</button></div>`;
    const moy = +s.moyenne || 0, pts = Array.from({ length: 101 }, (_, x) => [x, moy ? Math.min(moy, r.max) : s.dc ? C.puissanceDC(v.courbe, x, r.max) : r.max]);
    if (s.kw > 0) tracer($('#g-courbe'), { type: 'courbe', titre: 'Puissance selon le niveau de batterie', series: [{ nom: 'Puissance', c: 'var(--s1)', pts, aire: true }], xf: x => `${n(x)} %`, pasX: 25, u: ' kW' });
    const l = [2.3, 3.7, 7.4, 11, 22, 50, 100, 150].map(kw => { const dc = kw >= 50, x = simu({ kw, dc, moyenne: 0, prix: dc ? S.prixRoute : prixNuit(), rend: C.borne(+(dc ? s.rendDC : s.rendAC) || 90, 50, 100) / 100 }); return `<tr><th>${n(kw, kw % 1 ? 1 : 0)} kW ${dc ? 'rapide' : 'lente'}</th><td>${duree(x.minutes)}</td><td>${eur(x.euros)}</td></tr>`; });
    $('#puissances').innerHTML = `<tr><th>Borne</th><th>Durée</th><th>Coût</th></tr>${ok ? l.join('') : ''}`;
  },
  maison() {
    const v = car(), p = plan(), d = depart();
    if (p.rien) $('#plan').innerHTML = `<div class="bloc">${vide('battery-charging', 'Rien à faire', 'La batterie est déjà au niveau voulu.')}</div>`;
    else {
      const t0 = Date.now(), Tt = d - t0, x = t => (t - t0) / Tt * 100, creux = [], tarif = prix(), pas = 15 * C.MIN, prixs = [];
      for (let t = t0; t < +d; t += pas) prixs.push(tarif(new Date(t)));
      const mini = Math.min(...prixs), varie = Math.max(...prixs) > mini;
      if (varie) prixs.forEach((y, i) => y === mini && creux.push(`<i class="creux" style="left:${x(t0 + i * pas)}%;width:${pas / Tt * 100 + .3}%"></i>`));
      $('#plan').innerHTML = `<div class="bloc"><p class="petit">${p.debut - t0 < 6e5 ? 'À lancer maintenant' : `Début ${jour(p.debut)} à`}</p><div class="grand">${heure(p.debut)}</div><p>Fin ${jour(p.fin)} à <b>${heure(p.fin)}</b>, à ${n(p.socFin)} %.</p>
${p.assez ? '' : `<p class="alerte">Pas assez de temps pour ${S.cible} % : il faudrait une prise plus puissante ou partir plus tard.</p>`}
<div class="barre grosse" aria-hidden="true">${creux.join('')}<i style="left:${x(+p.debut)}%;width:${(p.fin - p.debut) / Tt * 100}%"></i></div><div class="rang petit"><span>maintenant</span><span>${varie ? 'gris : heures les moins chères' : ''}</span><span>${heure(d)}</span></div>
${rang('Durée', duree(p.minutes))}${rang('Coût', eur(p.euros))}${p.economie > 0.05 ? rang('Économie en attendant', `<span class="ok">${eur(p.economie)}</span>`) : ''}${rang('Pris au compteur', `${n(p.kwh, 1)} kWh à ${n(p.kw, 1)} kW`)}
<div class="boutons"><button data-a="ics-charge">${ico('calendar-plus')}Agenda</button><button data-a="noter-charge">${ico('notebook-pen')}Noter</button></div><p class="petit">Dans la voiture ou My Renault, programme le début à ${heure(p.debut)}. Si tu n’as pas de limite de charge, débranche à ${heure(p.fin)}.</p>${S.tarif.contrat === 'tempo' && !D.tempo ? '<p class="alerte">Couleur Tempo inconnue : calcul fait en jour bleu.</p>' : ''}</div>`;
    }
    $('#compare').innerHTML = S.cible <= S.soc ? '<p>Monte le niveau voulu pour comparer.</p>' : Object.entries(C.PRISES).map(([, q]) => rang(q.nom, duree(plan({ kw: q.kw, eco: false, depart: new Date(Date.now() + 9e8) }).minutes))).join('') + (v.ac < 22 ? `<p class="petit">Ton chargeur est limité à ${n(v.ac, v.ac % 1 ? 1 : 0)} kW : une borne plus forte ne va pas plus vite.</p>` : '');
  },
  semaine() {
    const v = car(), w = S.travail, c = C.conso(C.ALLURES[S.allure], { temp: tempIci(), calage: cal() }); $('#travail').hidden = !w.actif;
    const pct = Math.min(v.ac, C.PRISES[w.prise].kw) * (+w.heures || 0) * C.REND_AC / v.cap * 100, js7 = semaine();
    const js = C.planSemaine({ car: v, soc: S.soc, kms: js7.map(d => +S.kms[d.getDay()] || 0), consoMoy: c, plafond: 80, travail: js7.map(d => w.actif && w.jours.includes(d.getDay()) ? pct : 0) }), nb = js.filter(j => j.branche).length;
    const kwh = js.reduce((s, j) => s + (j.branche ? j.branche.a - j.branche.de : 0), 0) / 100 * v.cap / C.REND_AC, kT = js.reduce((s, j) => s + j.travail, 0) / 100 * v.cap / C.REND_AC;
    $('#semaine').innerHTML = `<h2>${nb ? `Brancher ${nb} fois cette semaine` : 'Aucune recharge nécessaire à la maison'}</h2><p>${n(kwh)} kWh à la maison, environ ${eur(kwh * prixNuit())} au tarif le plus bas.${kT > .5 ? ` ${n(kT)} kWh au travail, ${eur(kT * w.prix)}.` : ''}</p>${js.map((j, i) => `<div class="rang"><span><b>${jour(js7[i])}</b><br><span class="petit">${n(j.km)} km, retour à ${n(j.fin)} %${j.travail >= .5 ? `, dont ${n(j.travail)} % repris au travail` : ''}</span>${j.borneEnRoute ? '<br><span class="alerte">Prévois une borne en route</span>' : ''}</span><span>${j.branche ? `<b class="ok">Brancher avant</b><br><span class="petit">jusqu’à ${n(j.branche.a)} %</span>` : 'Rien à faire'}</span></div>`).join('')}<p class="petit">Réserve gardée : 20 %. Consommation comptée : ${n(c, 1)} kWh/100 km. ${prov('e')}</p>`;
  },
  rapide() {
    const v = car(), { de, a, kw, prix: px } = S.dc, froid = C.minutesDC(v, de, a, +kw, 0.6), m = C.minutesDC(v, de, a, +kw), k = Math.max(0, a - de) / 100 * v.cap / C.REND_DC;
    const g = (a - de) / 100 * v.cap / C.conso(130, { temp: tempIci(), calage: cal() }) * 100;
    $('#rapide').innerHTML = a <= de ? '<p>« Je repars avec » doit être plus haut que « J’arrive avec ».</p>' : `<div class="grand">${duree(m)}</div><p>pour gagner environ ${n(g)} km à 130 km/h</p>${rang('Coût', eur(k * px))}${rang('Énergie facturée', `${n(k)} kWh`)}${rang('Batterie froide, non préparée', `jusqu’à ${duree(froid)}`)}<p class="petit">Durées estimées${S.version === 'v26' ? ', courbe de la 89 kWh reconstituée à partir du temps annoncé par Renault' : ''}. Pour préparer la batterie, mets la borne en destination dans le Google Maps de la voiture.</p>`;
    tracer($('#courbe'), { type: 'courbe', titre: 'La puissance baisse nettement après 50 %', series: [{ nom: 'Puissance', c: 'var(--s1)', aire: true, pts: Array.from({ length: 101 }, (_, s) => [s, C.puissanceDC(v.courbe, s, +kw)]) }], xf: x => `${n(x)} %`, pasX: 25, u: ' kW', max: 160 });
    $('#courbe-txt').innerHTML = `<p>De 10 à 80 % : <b>${duree(C.minutesDC(v, 10, 80, +kw))}</b>. De 80 à 100 % : <b>${duree(C.minutesDC(v, 80, 100, +kw))}</b> de plus.</p>`;
    $('#resx').innerHTML = [...S.reseaux].sort((x, y) => x.prix - y.prix).map(r => rang(esc(r.nom), eur(Math.max(0, k) * r.prix))).join('');
  },
  historique() {
    const l = J().charges, s = f => l.reduce((t, c) => t + f(c), 0), kwh = s(c => c.kwh);
    $('#htuiles').innerHTML = l.length ? tuile('battery-charging', 'Recharges', n(l.length)) + tuile('zap', 'Énergie', `${n(kwh)} <small>kWh</small>`) + tuile('euro', 'Dépensés', eur(s(c => c.euros))) + tuile('calculator', 'Prix moyen', `${n(s(c => c.euros) / kwh, 3)} <small>€/kWh</small>`) : '';
    $('#histo').innerHTML = lignes('charges', 200) || vide('history', 'Ton historique est vide', 'Date, lieu, énergie, prix : chaque recharge notée alimente tes statistiques.', '<button data-a="noter-charge">Noter une recharge</button><button data-a="exemple">Voir un exemple</button>');
  },
};
E.recharge = {
  html(p) { p = nav.arg = PARTIES[p] ? p : 'calcul'; return `${titre('Recharge', 'Quand brancher, combien de temps, à quel prix.')}${onglets('recharge', PARTIES, p)}${HTML[p]()}`; },
  maj() { MAJ[nav.arg](); },
};
