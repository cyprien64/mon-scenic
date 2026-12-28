import { $, A, C, D, E, J, S, T, bandeau, cal, car, chargerDirect, conso, curseur, depart, duree, esc, eur, heure, ico, jour, lire, menu, n, nav, plan, prov, provReleve, tempIci, titre, tuile, vide, attente } from '../noyau.js';
import { LISTES } from '../contenu.js';
import { periode, resume, echeances } from '../stats.js';
import { lignes } from './saisie.js';
import { rappels } from './voyage.js';
import { htmlApprend } from './apprend.js';
import { htmlGaree } from './arrivee.js';

E.dashboard = {
  html: () => `${titre('Vue d’ensemble', `${esc(S.vehicule.nom)}, ${n(car().cap)} kWh`, `<button class="doux" data-a="ville">${ico('map-pin')}${S.ville ? esc(S.ville.nom.split(',')[0]) : 'Choisir ma ville'}</button>`)}${bandeau()}<div id="rappels"></div>${htmlGaree()}
<section class="bloc heros"><div class="heros-txt"><div class="pile" id="pile"><i></i><input type="range" min="0" max="100" data-k="soc" value="${S.soc}" aria-label="Batterie actuelle en %"></div><div class="heros-chiffres"><div><span class="petit">Batterie</span><div class="geant"><output data-o="soc" data-u="">${n(S.soc)}</output><small>%</small></div><div id="psoc"></div></div><div><span class="petit">Autonomie</span><div class="geant"><span id="km"></span><small>km</small></div><div>${prov('e')}</div></div></div>
<p class="petit" id="resume"></p><p class="petit">Glisse la pile pour régler le niveau.</p></div>
<a class="heros-img" href="#/voiture" aria-label="Voir la voiture en 3D"><img src="img/scenic.webp" alt="Renault Scenic E-Tech noir" width="1200" height="560"></a></section>
<div class="tuiles quatre" id="tuiles"></div>
<div class="bloc" id="apprend" hidden></div>
<div class="grille"><div class="bloc" id="conseil"></div><div class="bloc"><h2>Noter</h2><div class="rapides"><button data-a="noter-charge">${ico('battery-charging')}Recharge</button><button data-a="noter-trajet">${ico('route')}Trajet</button><button data-a="noter-km">${ico('gauge')}Kilométrage</button><a class="bouton" href="#/trajet">${ico('navigation')}Planifier</a><button class="large" data-a="garer">${ico('map-pin')}Je suis garé ici</button></div><div id="echeance"></div></div>
<div class="bloc"><div class="entete"><h2>Derniers trajets</h2><a href="#/statistiques">Analyse</a></div><div id="dtrajets"></div></div><div class="bloc"><div class="entete"><h2>Dernières recharges</h2><a href="#/recharge/historique">Tout voir</a></div><div id="dcharges"></div></div>
<div class="bloc"><h2>Autonomie des prochains jours</h2><div id="jours"></div></div><div class="bloc"><h2>Électricité en France</h2><div id="reseau">${attente('Lecture du réseau')}</div></div></div>
<div class="bloc raccourcis">${menu('livraison', 'list-checks', 'Jour de la livraison', '', 'faits')}${menu('guide/debut', 'book-open', 'Ta première semaine', 'L’essentiel pour partir serein')}${menu('guide/panne', 'triangle-alert', 'Ça ne marche pas', 'Câble coincé, borne muette, batterie vide')}</div>`,
  maj() {
    $('#rappels').innerHTML = rappels(); $('#apprend').innerHTML = htmlApprend(); $('#apprend').hidden = !$('#apprend').innerHTML;
    const t = tempIci(), v = car(), a = x => C.autonomie(v.cap, S.soc, C.conso(C.ALLURES[x], { temp: t, calage: cal() }));
    $('#km').textContent = n(a('route')); $('#psoc').innerHTML = provReleve('soc');
    $('#pile').className = `pile ${S.soc <= 15 ? 'bas' : ''}`; $('#pile i').style.width = S.soc + '%';
    $('#resume').textContent = `${n(a('route'))} km sur route, ${n(a('ville'))} en ville, ${n(a('auto'))} à 130 km/h, par ${n(t)} °C${D.meteo ? '' : ' (température supposée)'}.`;
    const j = J(), r = resume(j, periode({ p: '12m' }), S), km = j.releves.km;
    $('#tuiles').innerHTML = tuile('gauge', 'Kilométrage', km ? `${n(km.v)} km` : '–', km ? nav.demo ? prov('e', 'exemple') : provReleve('km') : '<button class="lien" data-a="noter-km">Renseigner</button>')
      + tuile('zap', 'Consommation', r.conso ? conso(r.conso).replace(/ (?=k)/, ' <small>') + '</small>' : '–', r.conso ? prov('c', `tes ${r.consoSource}`) : 'Note un trajet')
      + tuile('euro', 'Coût aux 100 km', r.cout100 != null ? eur(r.cout100) : '–', r.cout100 != null ? prov(r.coutMesure ? 'c' : 'e', '12 mois') : 'Note tes recharges')
      + tuile('piggy-bank', 'Face à l’essence', r.economie != null ? `${r.economie >= 0 ? '' : '−'}${n(Math.abs(r.economie))} €` : '–', r.economie != null ? prov(r.coutMesure ? 'c' : 'e', r.economie >= 0 ? 'économisés' : 'de surcoût') : 'Sur 12 mois');
    const p = plan();
    let c = p.rien ? `<h2>Pas besoin de brancher</h2><p>Tu as déjà ${n(S.soc)} %, pour un objectif de ${n(S.cible)} %.</p>`
      : `<h2>${p.debut - Date.now() < 6e5 ? 'Branche maintenant' : `Recharge à ${heure(p.debut)}`}</h2><p>De ${n(S.soc)} à ${n(p.socFin)} % en ${duree(p.minutes)}, pour ${eur(p.euros)}. Prêt ${jour(p.fin)} à ${heure(p.fin)}.</p>`;
    const dep = depart(), td = D.meteo && A.aLHeure(D.meteo, dep).temp;
    if (D.meteo && td < 6) c += `<p class="alerte">${n(td)} °C prévus à ${heure(dep)} : lance le préchauffage 15 min avant, voiture branchée.</p>`;
    const rouge = D.tempo?.findIndex(x => x.codeJour === 3) ?? -1;
    if (S.tarif.contrat === 'tempo' && rouge >= 0) c += `<p class="alerte">Jour rouge Tempo ${rouge ? 'demain' : 'aujourd’hui'} : évite de charger entre 6 h et 22 h.</p>`;
    $('#conseil').innerHTML = c + `<div class="boutons"><a class="bouton" href="#/recharge/maison">Voir le plan</a></div>`;
    const ec = echeances({ circulation: S.vehicule.circulation, revision: S.revision, km: S.releves.km?.v })[0];
    $('#echeance').innerHTML = ec && ec.jours < 60 ? `<p class="${ec.jours < 0 ? 'erreur' : 'alerte'}">${ec.nom} ${ec.jours < 0 ? 'en retard' : `dans ${ec.jours} jour${ec.jours > 1 ? 's' : ''}`}. <a href="#/vehicule/entretien">Voir</a></p>` : '';
    const ex = '<button data-a="exemple">Voir un exemple</button>';
    $('#dtrajets').innerHTML = lignes('trajets', 3) || vide('route', 'Aucun trajet noté', 'Note la consommation affichée par la voiture : les autonomies s’ajustent à ta conduite.', `<button data-a="noter-trajet">Noter un trajet</button>${ex}`);
    $('#dcharges').innerHTML = lignes('charges', 3) || vide('battery-charging', 'Aucune recharge notée', 'Le coût réel et les économies se calculent tout seuls.', '<button data-a="noter-charge">Noter une recharge</button>');
    if (!S.ville) $('#jours').innerHTML = '<p>Choisis ta ville pour voir l’effet de la météo.</p><button data-a="ville">Choisir ma ville</button>';
    else if (D.meteoErreur) $('#jours').innerHTML = '<p class="erreur">Météo indisponible pour le moment.</p>';
    else if (!D.meteo) $('#jours').innerHTML = attente('Lecture de la météo');
    else {
      const js = {};
      for (const m of D.meteo) (js[C.jourLocal(m.t)] ||= []).push(m);
      const l = Object.values(js).slice(0, 7).map(x => ({ d: x[0].t, min: Math.min(...x.map(y => y.temp)), max: Math.max(...x.map(y => y.temp)) })).map(x => ({ ...x, km: C.autonomie(v.cap, 80, C.conso(80, { temp: (x.min + x.max) / 2, calage: cal() })) }));
      const m = Math.max(...l.map(x => x.km));
      $('#jours').innerHTML = `<div class="jours">${l.map(x => `<span>${x.d.toLocaleDateString('fr-FR', { weekday: 'short' })}</span><span class="petit">${n(x.min)}° à ${n(x.max)}°</span><span class="barre"><i style="width:${x.km / m * 100}%"></i></span><b>${n(x.km)} km</b>`).join('')}</div><p class="petit">Avec 80 % de batterie, sur route. Météo : MET Norway.</p>`;
    }
    const tot = LISTES.flatMap(l => l.points).length;
    $('#faits').textContent = `${Object.entries(S.coches).filter(([k, v]) => v && k[0] !== 'v').length} points vérifiés sur ${tot}`;
  },
  async apres() {
    try {
      const r = await A.reseau(), g = r.taux_co2;
      const autre = (r.nucleaire + r.eolien + r.solaire + r.hydraulique) / r.consommation * 100;
      if (!$('#reseau')) return;
      $('#reseau').innerHTML = `<div class="rang"><span>CO₂ en ce moment</span><b>${n(g)} g/kWh</b></div><div class="rang"><span>100 km en Scenic</span><b>${n(g * C.conso(80, { temp: tempIci() }) / C.REND_AC / 1000, 1)} kg de CO₂</b></div><div class="rang"><span>Production sans charbon ni gaz</span><b>${n(Math.min(autre, 100))} %</b></div><div class="rang"><span>Tempo</span><span id="tempo"></span></div><p class="petit">Relevé RTE à ${heure(new Date(r.date_heure))}. Une essence rejette environ 16 kg aux 100 km.</p>`;
      const nom = ['pas encore connu', 'bleu', 'blanc', 'rouge'];
      $('#tempo').innerHTML = D.tempo ? D.tempo.map((x, i) => `<span class="pastille c${+x.codeJour}"></span>${i ? 'demain' : 'aujourd’hui'} ${nom[x.codeJour] || nom[0]}`).join('<br>') : 'indisponible';
    } catch { if ($('#reseau')) $('#reseau').innerHTML = '<p class="erreur">Données du réseau indisponibles.</p>'; }
  },
};
