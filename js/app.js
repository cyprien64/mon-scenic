import * as C from './calc.js';
import * as A from './api.js';
import { GUIDE, LISTES, RESEAUX, LIENS, VOITURE, TECHNO, APPLIS } from './contenu.js';

const $ = (s, r = document) => r.querySelector(s);
const ecran = $('#ecran'), feuille = $('#feuille');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- Données de l'utilisateur (seulement dans ce navigateur) ----------
const DEFAUT = {
  pret: false, version: 'v25', ac22: false, soc: 60, cible: 80, prise: 'p74', heureDepart: '08:00', eco: true, ville: null,
  tarif: { contrat: 'hphc', base: 0.2001, hp: 0.2142, hc: 0.1589, plages: [['23:00', '07:00']], tempo: [[0.1356, 0.1654], [0.1536, 0.1921], [0.1615, 0.7295]] },
  trajet: { de: null, a: null, soc: 90, vitesse: 130, charge: 150, minArret: 10, minFin: 15, max: 80, pluie: false, coffre: false, prep: true, quand: '', retour: false, reste: 24, surPlace: 'non', cb: false },
  kms: [20, 40, 40, 40, 40, 40, 80] /* dimanche d'abord */, allure: 'route', dc: { de: 15, a: 80, kw: 150, prix: 0.59 },
  bornes: { rayon: 10, kw: 22, cb: false, libre: false, de: 20, a: 80 }, favoris: [], essenceL: 7, essencePrix: 1.9, kmAn: 15000, partMaison: 80, prixRoute: 0.55, kwhRoute: 100,
  reseaux: RESEAUX, charges: [], trajets: [], coches: {}, revision: { date: '', km: 0 }, v2l: { w: 1000, h: 3, reserve: 30 }, sauve: '', garage: { l: 5, w: 2.5, h: 2 },
};
const CLE = 'mon-scenic';
// Fusionne en gardant la forme attendue : un fichier importé abîmé ne peut pas casser l'application.
function fusion(d, x) {
  if (Array.isArray(d)) return Array.isArray(x) ? x : structuredClone(d);
  if (d && typeof d === 'object') { const r = {}; for (const k in d) r[k] = fusion(d[k], x?.[k]); if (!Object.keys(d).length && x && typeof x === 'object') Object.assign(r, x); return r; }
  if (d === null) return x && Number.isFinite(x.lat) && Number.isFinite(x.lon) ? { nom: String(x.nom), lat: x.lat, lon: x.lon } : null;
  return typeof x === typeof d && (typeof x !== 'number' || Number.isFinite(x)) ? x : d;
}
const nombre = x => Number.isFinite(x) && x >= 0;
function charger(x) {
  const s = fusion(DEFAUT, x);
  s.charges = s.charges.filter(c => c && nombre(c.kwh) && nombre(c.euros) && /^\d{4}-\d\d-\d\d$/.test(c.date));
  s.trajets = s.trajets.filter(c => c && nombre(c.conso) && Number.isFinite(c.temp) && C.ALLURES[c.allure]);
  s.reseaux = s.reseaux.filter(r => r && typeof r.nom === 'string' && nombre(r.prix));
  s.favoris = s.favoris.filter(f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && typeof f.nom === 'string').map(f => ({ ...f, kw: +f.kw || 0, n: +f.n || 1, pay: +f.pay || 0, src: String(f.src), prises: (Array.isArray(f.prises) ? f.prises : []).filter(Array.isArray).map(p => [+p[0] || 0, +p[1] || 0, +p[2] || 1, Array.isArray(p[3]) ? p[3] : []]) }));
  if (s.trajet.surPlace !== 'non' && !C.PRISES[s.trajet.surPlace]) s.trajet.surPlace = 'non';
  if (!C.VERSIONS[s.version]) s.version = 'v25';
  if (!/^\d\d:\d\d$/.test(s.heureDepart)) s.heureDepart = '08:00';
  if (!C.PRISES[s.prise]) s.prise = 'p74';
  if (!C.ALLURES[s.allure]) s.allure = 'route';
  s.tarif.plages = s.tarif.plages.filter(p => Array.isArray(p) && p.length === 2 && p.every(h => /^\d\d:\d\d$/.test(h)));
  if (!s.tarif.plages.length) s.tarif.plages = [['23:00', '07:00']];
  if (s.kms.length !== 7 || !s.kms.every(nombre)) s.kms = [...DEFAUT.kms];
  if (s.tarif.tempo.length !== 3 || !s.tarif.tempo.every(t => Array.isArray(t) && t.length === 2 && t.every(nombre))) s.tarif.tempo = structuredClone(DEFAUT.tarif.tempo);
  return s;
}
let S;
try { S = charger(JSON.parse(localStorage.getItem(CLE) || '{}')); } catch { S = charger({}); }
function garder() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch { avis('Impossible d’enregistrer : la mémoire du navigateur est pleine ou bloquée.'); } }
const lire = k => k.split('.').reduce((o, p) => o[p], S);
const ecrire = (k, v) => { const p = k.split('.'), f = p.pop(); p.reduce((o, q) => o[q], S)[f] = v; };

const car = () => C.voiture(S);
const cal = () => C.calage(S.trajets);
const D = { meteo: null, tempo: null }; // données en direct

// ---------- Affichage ----------
const n = (x, d = 0) => Number(x).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = x => n(x, 2) + ' €';
const duree = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
const heure = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const jour = d => { const e = Math.round((new Date(d).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 864e5); return e === 0 ? 'aujourd’hui' : e === 1 ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }); };
let tAvis;
function avis(t) { $('#avis').textContent = t; clearTimeout(tAvis); tAvis = setTimeout(() => $('#avis').textContent = '', 5000); }
const attente = t => `<p class="petit"><span class="tourne" aria-hidden="true"></span> ${t}</p>`;

const curseur = (k, nom, min, max, pas, u) => `<label>${nom}<output data-o="${k}" data-u="${u}">${n(lire(k))}${u}</output><input type="range" data-k="${k}" min="${min}" max="${max}" step="${pas}" value="${lire(k)}" aria-label="${nom}"></label>`;
const champ = (k, nom, type = 'number', att = '') => `<label>${nom}<input type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} data-k="${k}" value="${esc(lire(k))}" ${att}></label>`;
const liste = (k, nom, o) => `<label>${nom}<select data-k="${k}">${Object.entries(o).map(([v, t]) => `<option value="${v}" ${String(lire(k)) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const coche = (k, nom) => `<label class="case"><input type="checkbox" data-k="${k}" ${lire(k) ? 'checked' : ''}>${nom}</label>`;
const choix = (k, nom, o) => `<div class="choix" role="group" aria-label="${nom}">${Object.entries(o).map(([v, t]) => `<button type="button" data-choix="${k}" data-v="${v}" aria-pressed="${String(lire(k)) === v}">${t}</button>`).join('')}</div>`;
const lieu = (k, nom) => `<label for="l-${k.replace('.', '-')}">${nom}</label><div class="lieu-champ"><input id="l-${k.replace('.', '-')}" type="search" data-lieu="${k}" autocomplete="off" placeholder="Ville ou adresse" value="${esc(lire(k)?.nom || '')}"></div>`;
const titre = (t, s) => `<h1>${t}</h1><p class="sous">${s}</p>`;
const retour = (h, t) => `<a class="bouton" href="#/${h}">‹ ${t}</a>`;

function graphe(series, { ymax, x, u, titre: t }) { // courbes simples, une couleur par série
  const L = 340, H = 170, g = 30, b = 22, px = i => g + i * (L - g - 8) / (series[0].v.length - 1), py = y => H - b - y / ymax * (H - b - 12);
  const lignes = [0, .5, 1].map(f => `<line x1="${g}" x2="${L}" y1="${py(f * ymax)}" y2="${py(f * ymax)}" stroke="var(--trait)"/><text x="0" y="${py(f * ymax) + 4}">${n(f * ymax)}</text>`).join('');
  return `<svg class="graphe" viewBox="0 0 ${L} ${H}" role="img" aria-label="${t}">${lignes}${x.map(([i, s]) => `<text x="${px(i)}" y="${H - 5}" text-anchor="${i === 100 ? 'end' : 'middle'}">${s}</text>`).join('')}${series.map(s => `<polyline points="${s.v.map((y, i) => `${px(i)},${py(y)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="3" stroke-linejoin="round"/>`).join('')}</svg><p class="petit">${u}</p>`;
}

// ---------- Données en direct ----------
async function chargerDirect() {
  const t = [];
  if (S.ville) t.push(A.meteo(S.ville).then(m => { D.meteo = m; D.meteoErreur = false; }, () => D.meteoErreur = true));
  t.push(A.tempo().then(x => D.tempo = x, () => D.tempoErreur = true));
  await Promise.all(t);
}
const tempoJours = () => Object.fromEntries((D.tempo || []).filter(x => x.codeJour).map(x => [x.dateJour, x.codeJour]));
const prix = () => C.prixMaison(S.tarif, tempoJours());
const tempIci = (d = new Date()) => D.meteo ? A.aLHeure(D.meteo, d).temp : 15;

function depart() { // prochaine occurrence de l'heure de départ
  const [h, m] = S.heureDepart.split(':').map(Number), d = new Date();
  d.setHours(h, m, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}
const plan = (o = {}) => C.planMaison({ car: car(), maintenant: new Date(), depart: depart(), soc: S.soc, cible: S.cible, kw: C.PRISES[S.prise].kw, prix: prix(), eco: S.eco, ...o });

// ---------- Écrans ----------
const E = {};

E.accueil = {
  html() {
    const h = new Date().getHours(), ciel = h < 7 || h >= 21 ? 'nuit' : h >= 18 ? 'soir' : '';
    return `<section class="ciel ${ciel}"><button class="lieu" data-a="ville">${S.ville ? esc(S.ville.nom.split(',')[0]) : 'Choisir ma ville'}</button>
<h1 class="saut">Mon Scenic</h1><div class="geant"><span id="km"></span><small>km</small></div><p id="resume"></p>
<div class="curseur"><input type="range" min="0" max="100" data-k="soc" value="${S.soc}" aria-label="Batterie actuelle en %"><p>Batterie : <output data-o="soc" data-u=" %">${S.soc} %</output></p></div></section>
<div class="remonte"><div class="bloc" id="conseil"></div>
<div class="tuiles" id="tuiles"></div>
<div class="bloc"><h2>Autonomie des prochains jours</h2><div id="jours"></div></div>
<div class="bloc"><h2>Électricité en France</h2><div id="reseau">${attente('Lecture du réseau')}</div></div>
<div class="bloc"><h2>Raccourcis</h2><a class="menu" href="#/voiture"><div><b>Ma voiture en 3D</b><span class="petit">Ton Scenic techno noir</span></div></a><a class="menu" href="#/guide/debut"><div><b>Ta première semaine</b><span class="petit">L’essentiel pour partir serein</span></div></a><a class="menu" href="#/livraison"><div><b>Jour de la livraison</b><span class="petit" id="faits"></span></div></a><a class="menu" href="#/guide/panne"><div><b>Ça ne marche pas</b><span class="petit">Câble coincé, borne muette, batterie vide</span></div></a></div></div>`;
  },
  maj() {
    const t = tempIci(), v = car(), a = x => C.autonomie(v.cap, S.soc, C.conso(C.ALLURES[x], { temp: t, calage: cal() }));
    $('#km').textContent = n(a('route'));
    $('#resume').textContent = `sur route, par ${n(t)} °C${D.meteo ? '' : ' (température supposée)'}`;
    $('#tuiles').innerHTML = [['ville', 'en ville'], ['auto', 'à 130 km/h']].map(([k, l]) => `<div class="bloc tuile"><b>${n(a(k))} km</b><span>${l}</span></div>`).join('');
    const p = plan();
    let c = p.rien ? `<h2>Pas besoin de brancher</h2><p>Tu as déjà ${S.soc} %, pour un objectif de ${S.cible} %.</p>`
      : `<h2>${p.debut - Date.now() < 6e5 ? 'Branche maintenant' : `Recharge à ${heure(p.debut)}`}</h2><p>De ${S.soc} à ${n(p.socFin)} % en ${duree(p.minutes)}, pour ${eur(p.euros)}. Prêt ${jour(p.fin)} à ${heure(p.fin)}.</p>`;
    const dep = depart(), td = D.meteo && A.aLHeure(D.meteo, dep).temp;
    if (D.meteo && td < 6) c += `<p class="alerte">${n(td)} °C prévus à ${heure(dep)} : lance le préchauffage 15 min avant, voiture branchée.</p>`;
    const rouge = D.tempo?.findIndex(x => x.codeJour === 3) ?? -1;
    if (S.tarif.contrat === 'tempo' && rouge >= 0) c += `<p class="alerte">Jour rouge Tempo ${rouge ? 'demain' : 'aujourd’hui'} : évite de charger entre 6 h et 22 h.</p>`;
    $('#conseil').innerHTML = c + '<div class="boutons"><a class="bouton" href="#/charge">Voir le plan</a><a class="bouton" href="#/trajet">Préparer un trajet</a></div>';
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
    const tot = LISTES.flatMap(l => l.points).length, f = Object.values(S.coches).filter(Boolean).length;
    $('#faits').textContent = `${f} points vérifiés sur ${tot}`;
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

let ongletCharge = 'maison';
const semaine = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
E.charge = {
  html() {
    const o = { maison: 'Maison', semaine: 'Semaine', rapide: 'Rapide' };
    let c = `${titre('Recharger', 'Quand brancher, combien de temps, à quel prix.')}<div class="choix" role="group" aria-label="Type de plan">${Object.entries(o).map(([k, t]) => `<button data-a="onglet" data-v="${k}" aria-pressed="${k === ongletCharge}">${t}</button>`).join('')}</div>`;
    if (ongletCharge === 'maison') c += `<div class="bloc">${curseur('soc', 'Batterie maintenant', 0, 100, 1, ' %')}${curseur('cible', 'Batterie voulue', 20, 100, 5, ' %')}<div class="deux">${liste('prise', 'Prise utilisée', Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])))}${champ('heureDepart', 'Prête à', 'time')}</div>${coche('eco', 'Attendre les heures les moins chères')}</div><div id="plan"></div><div class="bloc"><h2>Selon la prise</h2><div id="compare"></div></div>`;
    if (ongletCharge === 'semaine') c += `<div class="bloc"><h2>Mes kilomètres</h2><div class="deux">${semaine().map(d => champ('kms.' + d.getDay(), d.toLocaleDateString('fr-FR', { weekday: 'long' }))).join('')}</div>${liste('allure', 'Surtout', { ville: 'En ville', route: 'Sur route', voie: 'Sur voie rapide', auto: 'Sur autoroute' })}${curseur('soc', 'Batterie maintenant', 0, 100, 1, ' %')}</div><div class="bloc" id="semaine"></div>`;
    if (ongletCharge === 'rapide') c += `<div class="bloc">${curseur('dc.de', 'J’arrive avec', 0, 90, 1, ' %')}${curseur('dc.a', 'Je repars avec', 20, 100, 1, ' %')}<div class="deux">${liste('dc.kw', 'Puissance de la borne', { 50: '50 kW', 100: '100 kW', 150: '150 kW ou plus' })}${champ('dc.prix', 'Prix du kWh (€)')}</div></div><div class="bloc" id="rapide"></div><div class="bloc"><h2>Pourquoi repartir vers 80 %</h2><div id="courbe"></div></div><div class="bloc"><h2>Même recharge, autres réseaux</h2><div id="resx"></div><p class="petit">Prix indicatifs de décembre 2026, variables selon la station et l’heure. <a href="#/abos">Les modifier</a></p></div>`;
    return c;
  },
  maj() {
    const v = car();
    if (ongletCharge === 'maison') {
      const p = plan(), d = depart();
      if (p.rien) $('#plan').innerHTML = '<div class="bloc"><h2>Rien à faire</h2><p>La batterie est déjà au niveau voulu.</p></div>';
      else {
        const t0 = Date.now(), T = d - t0, x = t => (t - t0) / T * 100, creux = [];
        const tarif = prix(), pas = 15 * C.MIN, prixs = [];
        for (let t = t0; t < +d; t += pas) prixs.push(tarif(new Date(t)));
        const mini = Math.min(...prixs), varie = Math.max(...prixs) > mini;
        if (varie) prixs.forEach((y, i) => y === mini && creux.push(`<i class="creux" style="left:${x(t0 + i * pas)}%;width:${pas / T * 100 + .3}%"></i>`));
        $('#plan').innerHTML = `<div class="bloc"><p class="petit">${p.debut - t0 < 6e5 ? 'À lancer maintenant' : `Début ${jour(p.debut)} à`}</p><div class="grand">${heure(p.debut)}</div><p>Fin ${jour(p.fin)} à <b>${heure(p.fin)}</b>, à ${n(p.socFin)} %.</p>
${p.assez ? '' : `<p class="alerte">Pas assez de temps pour ${S.cible} % : il faudrait une prise plus puissante ou partir plus tard.</p>`}
<div class="barre grosse" aria-hidden="true">${creux.join('')}<i style="left:${x(+p.debut)}%;width:${(p.fin - p.debut) / T * 100}%"></i></div><div class="rang petit"><span>maintenant</span><span>${varie ? 'gris : heures les moins chères' : ''}</span><span>${heure(d)}</span></div>
<div class="rang"><span>Durée</span><b>${duree(p.minutes)}</b></div><div class="rang"><span>Coût</span><b>${eur(p.euros)}</b></div>${p.economie > 0.05 ? `<div class="rang"><span>Économie en attendant</span><b class="ok">${eur(p.economie)}</b></div>` : ''}<div class="rang"><span>Pris au compteur</span><b>${n(p.kwh, 1)} kWh à ${n(p.kw, 1)} kW</b></div>
<div class="boutons"><button data-a="ics-charge">Ajouter à mon agenda</button><button data-a="noter-charge">Noter au carnet</button></div><p class="petit">Dans la voiture ou My Renault, programme le début à ${heure(p.debut)}. Si tu n’as pas de limite de charge, débranche à ${heure(p.fin)}.</p>${S.tarif.contrat === 'tempo' && !D.tempo ? '<p class="alerte">Couleur Tempo inconnue : calcul fait en jour bleu.</p>' : ''}</div>`;
      }
      $('#compare').innerHTML = S.cible <= S.soc ? '<p>Monte le niveau voulu pour comparer.</p>' : Object.entries(C.PRISES).map(([, q]) => {
        const l = plan({ kw: q.kw, eco: false, depart: new Date(Date.now() + 9e8) });
        return `<div class="rang"><span>${q.nom}</span><b>${duree(l.minutes)}</b></div>`;
      }).join('') + (v.ac < 22 ? `<p class="petit">Ton chargeur est limité à ${n(v.ac, v.ac % 1 ? 1 : 0)} kW : une borne plus forte ne va pas plus vite.</p>` : '');
    }
    if (ongletCharge === 'semaine') {
      const c = C.conso(C.ALLURES[S.allure], { temp: tempIci(), calage: cal() });
      const js = C.planSemaine({ car: v, soc: S.soc, kms: semaine().map(d => +S.kms[d.getDay()] || 0), consoMoy: c, plafond: 80 }), nb = js.filter(j => j.branche).length;
      const kwh = js.reduce((s, j) => s + (j.branche ? j.branche.a - j.branche.de : 0), 0) / 100 * v.cap / C.REND_AC;
      const min = S.tarif.contrat === 'base' ? S.tarif.base : S.tarif.contrat === 'tempo' ? S.tarif.tempo[0][0] : S.tarif.hc;
      $('#semaine').innerHTML = `<h2>${nb ? `Brancher ${nb} fois cette semaine` : 'Aucune recharge nécessaire'}</h2><p>${n(kwh)} kWh, environ ${eur(kwh * min)} au tarif le plus bas.</p>${js.map((j, i) => {
        const d = semaine()[i];
        return `<div class="rang"><span><b>${jour(d)}</b><br><span class="petit">${n(j.km)} km, retour à ${n(j.fin)} %</span>${j.borneEnRoute ? '<br><span class="alerte">Prévois une borne en route</span>' : ''}</span><span>${j.branche ? `<b class="ok">Brancher avant</b><br><span class="petit">jusqu’à ${n(j.branche.a)} %</span>` : 'Rien à faire'}</span></div>`;
      }).join('')}<p class="petit">Réserve gardée : 20 %. Consommation comptée : ${n(c, 1)} kWh/100 km.</p>`;
    }
    if (ongletCharge === 'rapide') {
      const { de, a, kw, prix: px } = S.dc, froid = C.minutesDC(v, de, a, +kw, 0.6), m = C.minutesDC(v, de, a, +kw), k = Math.max(0, a - de) / 100 * v.cap / C.REND_DC;
      const g = (a - de) / 100 * v.cap / C.conso(130, { temp: tempIci(), calage: cal() }) * 100;
      $('#rapide').innerHTML = a <= de ? '<p>« Je repars avec » doit être plus haut que « J’arrive avec ».</p>' : `<div class="grand">${duree(m)}</div><p>pour gagner environ ${n(g)} km à 130 km/h</p><div class="rang"><span>Coût</span><b>${eur(k * px)}</b></div><div class="rang"><span>Énergie facturée</span><b>${n(k)} kWh</b></div><div class="rang"><span>Batterie froide, non préparée</span><b>jusqu’à ${duree(froid)}</b></div><p class="petit">Durées estimées${S.version === 'v26' ? ', courbe de la 89 kWh reconstituée à partir du temps annoncé par Renault' : ''}. Pour préparer la batterie, mets la borne en destination dans le Google Maps de la voiture.</p>`;
      const pts = Array.from({ length: 101 }, (_, s) => C.puissanceDC(v.courbe, s, +kw));
      $('#courbe').innerHTML = graphe([{ v: pts, c: 'var(--vert)' }], { ymax: 160, x: [[0, '0 %'], [20, '20 %'], [50, '50 %'], [80, '80 %'], [100, '100 %']], u: 'Puissance reçue en kW, selon le niveau de batterie.', titre: 'La puissance baisse nettement après 50 %' }) + `<p>De 10 à 80 % : <b>${duree(C.minutesDC(v, 10, 80, +kw))}</b>. De 80 à 100 % : <b>${duree(C.minutesDC(v, 80, 100, +kw))}</b> de plus.</p>`;
      $('#resx').innerHTML = [...S.reseaux].sort((x, y) => x.prix - y.prix).map(r => `<div class="rang"><span>${esc(r.nom)}</span><b>${eur(Math.max(0, k) * r.prix)}</b></div>`).join('');
    }
  },
};

// ---------- Trajet ----------
let R = null, carte, calcul = 0;
E.trajet = {
  html: () => `${titre('Trajet', 'Tes arrêts de recharge, avec le vent, le froid et le relief.')}<div class="bloc">${lieu('trajet.de', 'Départ')}${lieu('trajet.a', 'Arrivée')}
<div class="boutons"><button data-a="ici" data-v="trajet.de">Partir d’ici</button><button data-a="inverser">Inverser</button></div>
${choix('trajet.retour', 'Type de trajet', { false: 'Aller simple', true: 'Aller-retour' })}<div class="deux" id="retour" hidden>${liste('trajet.reste', 'Je repars après', { 1: '1 heure', 2: '2 heures', 4: '4 heures', 8: '8 heures', 14: 'Une nuit', 24: '1 jour', 48: '2 jours', 72: '3 jours', 168: '1 semaine' })}${liste('trajet.surPlace', 'Recharge sur place', { non: 'Aucune', ...Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])) })}</div>
<label>Heure de départ<input type="datetime-local" data-k="trajet.quand" value="${esc(S.trajet.quand)}"></label>${curseur('trajet.soc', 'Batterie au départ', 10, 100, 1, ' %')}${curseur('trajet.vitesse', 'Vitesse sur autoroute', 90, 130, 5, ' km/h')}
<details><summary>Plus de réglages</summary>${curseur('trajet.minArret', 'Batterie mini à chaque borne', 5, 30, 1, ' %')}${curseur('trajet.minFin', 'Batterie mini à l’arrivée', 5, 60, 1, ' %')}${curseur('trajet.max', 'Charge maxi aux bornes', 60, 100, 5, ' %')}${curseur('trajet.charge', 'Passagers et bagages', 50, 500, 10, ' kg')}${coche('trajet.pluie', 'Route mouillée')}${coche('trajet.coffre', 'Coffre de toit')}${coche('trajet.prep', 'Batterie préparée avant les bornes')}${coche('trajet.cb', 'Seulement les bornes avec carte bancaire')}</details>
<button class="plein" data-a="calculer">Calculer mes arrêts</button></div><div id="route"></div>`,
  maj() { $('#retour').hidden = !S.trajet.retour; },
  apres() { if (R) dessinerTrajet(); },
};

// Superchargeurs : les fermés aux autres marques sont écartés ; quand on ne sait pas, on les évite un peu et on prévient.
const tesla = b => b.ouvert == null && /tesla/i.test(`${b.reseau} ${b.nom}`);
const dispo = b => { try { return D.etats ? C.enDirect(b, D.etats) : null; } catch { return null; } };
const lireDirect = () => A.etats().then(e => { D.etats = e; }, () => { D.etats = null; });
const ARRETE = Symbol();
// Un sens du trajet : route, météo, relief, bornes, puis vérification du plan avec les vrais détours.
async function unSens(de, a, soc, quand, minFin, dit, suite) {
  const o = S.trajet, stop = () => { if (!suite()) throw ARRETE; };
  dit('Recherche de l’itinéraire');
  const r0 = await A.itineraire([de, a]); stop();
  let tr = C.troncons(r0);
  if (!tr.length) throw new Error('départ et arrivée au même endroit');
  const total = tr[tr.length - 1].km, manque = [];
  dit('Lecture de la météo et du relief');
  // Météo au départ, au milieu et à l'arrivée, à l'heure où tu y passes
  const lieux = [0, .5, 1].map(f => { const s = tr[Math.min(tr.length - 1, Math.floor(f * tr.length))].b; return { lon: s[0], lat: s[1], t: new Date(+quand + f * r0.duration * 1000) }; });
  const horsPrev = quand - Date.now() > 9 * 864e5;
  const [ms, rel] = await Promise.all([Promise.all(lieux.map(l => horsPrev ? null : A.meteo(l).then(m => A.aLHeure(m, l.t), () => null))), A.relief(tr).catch(() => null)]);
  stop();
  if (ms.some(m => !m)) manque.push(horsPrev ? 'météo (départ trop lointain, 15 °C supposés)' : 'météo (15 °C supposés)');
  if (!rel) manque.push('relief');
  const meteo = f => ms[Math.round(f * 2)] || {};
  const pluie = o.pluie || ms.some(m => m?.pluie > 0.3);
  const opt = { vitesse: o.vitesse, charge: o.charge, pluie, coffre: o.coffre, calage: cal() };
  const v = car(), froid = o.prep ? 1 : 0.75;
  const lim = { soc, minArret: o.minArret, minFin, max: o.max, froid };
  let prof = C.profil(tr, v, opt, meteo, rel?.f), route = r0, p = C.planArrets(prof, v, [], lim), choix = [];
  if (!p) {
    dit('Recherche des bornes rapides sur la route');
    const [b] = await Promise.all([A.bornesRoute(tr, rel?.hors || []), lireDirect()]); stop();
    if (b.rates) manque.push('une partie des bornes');
    if (!D.etats) manque.push('état en direct des bornes');
    // Écarte les Superchargeurs fermés, les stations entièrement en panne et, si demandé, celles sans carte bancaire
    const bonnes = b.bornes.filter(x => x.ouvert !== 0 && (!o.cb || ['oui', 'probable'].includes(C.paiement(x).cb))).flatMap(x => { const e = dispo(x), pannes = e?.pannes || 0; return pannes >= x.n ? [] : [{ ...x, n: x.n - pannes }]; });
    choix = C.surTrajet(bonnes, tr);
    dit('Mesure des détours');
    try { choix = (await A.detours(choix, tr)).filter(x => x.detour < 7).map(x => ({ ...x, ecart: x.detour / 2 + (tesla(x) ? 3 : 0) })); } catch { manque.push('détours vers les bornes'); }
    stop();
    const exclus = new Set(); let ok = false;
    for (let essai = 0; essai < 7 && !ok; essai++) { // on vérifie chaque plan avec les vrais détours
      const libres = choix.filter(x => !exclus.has(x));
      const brut = C.planArrets(prof, v, libres, { ...lim, minArret: o.minArret + 1, minFin: minFin + 1 }) || C.planArrets(prof, v, libres, lim);
      if (!brut) break;
      dit(`Vérification des détours (${brut.arrets.length} arrêt${brut.arrets.length > 1 ? 's' : ''})`);
      const r2 = await A.itineraire([de, ...brut.arrets, a]); stop();
      const tr2 = C.troncons(r2), f = tr2[tr2.length - 1].km / total;
      const prof2 = C.profil(tr2, v, opt, meteo, rel && (x => rel.f(x / f)));
      const bouts = brut.arrets.map((a, i) => ({ ...a, km: Math.max(...tr2.filter(s => s.leg === i).map(s => s.km)) }));
      // Détour réel de chaque borne (sortie trop loin, aire de l'autre côté) : la pire est écartée si ça s'allonge trop
      const exces = r2.legs.map((g, i) => g.distance / 1000 - ((brut.arrets[i]?.km ?? total) - (brut.arrets[i - 1]?.km ?? 0)));
      const detour = brut.arrets.map((_, i) => exces[i] + exces[i + 1]);
      const trop = tr2[tr2.length - 1].km - total > 6 * brut.arrets.length;
      const q = trop ? null : C.planArrets(prof2, v, bouts, { ...lim, tous: true });
      if (q) { p = q; prof = prof2; tr = tr2; route = r2; ok = true; }
      else { const w = brut.arrets[detour.indexOf(Math.max(...detour))]; exclus.add(choix.find(x => x.lat === w.lat && x.lon === w.lon)); }
    }
  }
  const fin = prof[prof.length - 1], tx = p && +quand + (fin.t + p.charge + p.arrets.length * 6) * C.MIN;
  return { p, prof, route, manque, dispo: choix, quand, ms, pluie, de, a, soc, froid, fin, arrivee: p && new Date(tx), simple: C.profil(C.troncons(r0), v, { ...opt, vitesse: 110 }, meteo, rel?.f).at(-1), base: C.profil(C.troncons(r0), v, opt, meteo, rel?.f).at(-1) };
}
async function calculer() {
  const o = structuredClone(S.trajet), id = ++calcul, suite = () => id === calcul;
  if (!o.de || !o.a) return avis('Choisis un départ et une arrivée dans la liste.');
  const dit = sens => t => { if (suite() && $('#route')) $('#route').innerHTML = `<div class="bloc">${attente((o.retour ? sens + ' : ' : '') + t)}</div>`; };
  try {
    const quand = o.quand && new Date(o.quand) > new Date() ? new Date(o.quand) : new Date();
    const aller = m => unSens(o.de, o.a, o.soc, quand, m, dit('Aller'), suite);
    let x = await aller(o.minFin), y = null, gagne = 0;
    if (o.retour && x.p) {
      const repart = async () => {
        const h = +o.reste, v = car(), kw = o.surPlace === 'non' ? 0 : Math.min(v.ac, C.PRISES[o.surPlace].kw);
        const s = Math.max(x.p.socFin, Math.min(Math.max(o.max, o.soc), x.p.socFin + kw * h * C.REND_AC / v.cap * 100));
        gagne = (s - x.p.socFin) / 100 * v.cap / C.REND_AC;
        return unSens(o.a, o.de, Math.floor(s), new Date(+x.arrivee + h * 3600e3), o.minFin, dit('Retour'), suite);
      };
      y = await repart();
      // Pas assez de batterie pour repartir : on arrive plus chargé à l'aller
      for (const m of [30, 45, 60]) if (!y.p && m > o.minFin) { const z = await aller(m); if (!z.p) break; x = z; y = await repart(); }
    }
    R = { sens: y ? [x, y] : [x], vitesse: o.vitesse, reste: +o.reste, surPlace: gagne, voulait: o.retour };
    dessinerTrajet();
  } catch (e) {
    if (e !== ARRETE && suite() && $('#route')) $('#route').innerHTML = `<div class="bloc"><p class="erreur">Calcul impossible : ${esc(e.name === 'TimeoutError' ? 'le service met trop de temps à répondre' : e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'pas de connexion au service' : e.message)}.</p><button data-a="calculer">Réessayer</button></div>`;
  }
}

const ll = p => `${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}`;
const lien = u => `target="_blank" rel="noopener" href="${esc(u)}"`;
const court = l => esc(l.nom.split(',')[0]);
const gmaps = X => `https://www.google.com/maps/dir/?api=1&origin=${ll(X.de)}&destination=${ll(X.a)}${X.p.arrets.length ? '&waypoints=' + X.p.arrets.map(ll).join('%7C') : ''}&travelmode=driving`;
const depuis = d => { const m = (Date.now() - new Date(d.replace(' ', 'T'))) / 6e4; return m < 0 || !Number.isFinite(m) ? '' : m < 60 ? `il y a ${n(Math.max(1, m))} min` : m < 1440 ? `il y a ${n(m / 60)} h` : `il y a ${n(m / 1440)} j`; };
function etatTexte(b) {
  const e = dispo(b); if (!e) return '';
  const t = [e.libres && `${e.libres} libre${e.libres > 1 ? 's' : ''}`, e.occupes && `${e.occupes} occupé${e.occupes > 1 ? 's' : ''}`, e.pannes && `${e.pannes} en panne`].filter(Boolean).join(', ');
  return `<span class="${e.libres ? 'ok' : 'alerte'}">${t}</span>`;
}
// Étapes d'un sens, avec le coût, la durée et le paiement de chaque charge
function etapes(X, rang) {
  const { p, prof, quand, fin } = X, l = [], v = car();
  const ligne = (cl, h, nom, d) => l.push(`<li class="${cl}"><b>${h}</b> ${nom}<br>${d}</li>`);
  ligne('', heure(quand), court(X.de), `<span class="petit">Départ à ${n(X.soc)} %</span>`);
  let t = +quand, avant = 0;
  const tAu = x => prof.find(s => s.km >= x - 1e-6)?.t ?? fin.t;
  p.arrets.forEach((a, i) => {
    t += (tAu(a.km) - avant) * C.MIN; avant = tAu(a.km);
    const c = C.charge(a, v, a.arrivee, a.depart, S.reseaux, X.froid); a.cout = c;
    ligne('stop', heure(new Date(t)), esc(a.reseau || a.nom), `<span class="petit">${esc(a.adresse || a.nom)}<br>${n(a.kw)} kW, ${a.n} point${a.n > 1 ? 's' : ''} de charge, au km ${n(a.km)}</span><br>Arrivée à <b>${n(a.arrivee)} %</b>, charge de <b>${duree(a.minutes)}</b> jusqu’à <b>${n(a.depart)} %</b><br>${c.sur ? '' : 'Environ '}<b>${eur(c.euros)}</b> pour ${n(c.kwh)} kWh. ${C.paiement(a).court}.${etatTexte(a) ? `<br>${etatTexte(a)}` : ''}${tesla(a) ? '<br><span class="alerte">Vérifie dans l’appli Tesla que cette station accepte les autres marques.</span>' : ''}<div class="boutons"><button data-a="vers-voiture" data-s="${rang}" data-i="${i}">Vers ma voiture</button><button data-a="arret" data-s="${rang}" data-i="${i}">Détails</button><button data-a="services" data-lat="${a.lat}" data-lon="${a.lon}">Autour</button></div>`);
    t += (a.minutes + 6) * C.MIN;
  });
  ligne('', heure(X.arrivee), court(X.a), `<span class="petit">Arrivée avec <b>${n(p.socFin)} %</b></span>`);
  return `<ol class="etapes">${l.join('')}</ol>`;
}
function dessinerTrajet() {
  const z = $('#route'); if (!z || !R) return;
  const manque = [...new Set(R.sens.flatMap(x => x.manque))], pied = manque.length ? `<p class="alerte">Non pris en compte : ${manque.join(', ')}.</p>` : '';
  const rate = R.sens.findIndex(x => !x.p);
  if (rate >= 0) { z.innerHTML = `<div class="bloc"><h2>Pas de solution sûre${R.voulait ? (rate ? ' au retour' : ' à l’aller') : ''}</h2><p>Le trajet demande ${n(R.sens[rate].fin.e)} % de batterie et je ne trouve pas de bornes qui respectent tes marges.</p><p>${rate ? 'Prévois une recharge sur place, ou pars' : 'Pars'} plus chargé, roule moins vite ou accepte une réserve plus basse.${S.trajet.cb ? ' Tu peux aussi décocher « Seulement les bornes avec carte bancaire ».' : ''}</p>${pied}</div>`; return; }
  const v = car(), [X, Y] = R.sens, corps = R.sens.map(etapes), der = R.sens.at(-1), arrets = R.sens.flatMap(x => x.p.arrets);
  const som = f => R.sens.reduce((s, x) => s + f(x), 0), kms = som(x => x.fin.km), e = som(x => x.fin.e), route = som(x => x.fin.t), charge = som(x => x.p.charge);
  const bornes = arrets.reduce((s, a) => s + a.cout.euros, 0), kwhB = arrets.reduce((s, a) => s + a.cout.kwh, 0);
  // Ce qui n'est pas repris en route ni sur place vient de la maison
  const maison = Math.max(0, e / 100 * v.cap - kwhB * C.REND_DC - R.surPlace * C.REND_AC) / C.REND_AC * (S.tarif.contrat === 'base' ? S.tarif.base : S.tarif.contrat === 'tempo' ? S.tarif.tempo[0][0] : S.tarif.hc);
  const temps = R.sens.flatMap(x => x.ms).filter(Boolean).map(m => m.temp), rang = (a, b) => `<div class="rang"><span>${a}</span><b>${b}</b></div>`;
  const badge = arrets.filter(a => C.paiement(a).cb !== 'oui');
  z.innerHTML = `<div class="carte" id="carte" role="region" aria-label="Carte du trajet"></div>
<div class="bloc"><p class="petit">${Y ? 'Aller-retour, ' : ''}${n(kms)} km, ${Y ? 'retour' : 'arrivée'} ${jour(der.arrivee)} à ${heure(der.arrivee)}</p><div class="grand">${duree(route + charge + arrets.length * 6)}</div><p>${arrets.length ? `dont ${duree(charge)} de charge en ${arrets.length} arrêt${arrets.length > 1 ? 's' : ''}` : 'sans aucun arrêt de recharge'}${Y ? ', sans compter le temps sur place' : ''}</p>
${arrets.length ? rang('Aux bornes', `${arrets.every(a => a.cout.sur) ? '' : 'environ '}${eur(bornes)}`) : ''}${rang('À la maison', `environ ${eur(maison)}`)}${rang('Total électricité, sans péage', `environ ${eur(bornes + maison)}`)}${rang('Même trajet en essence', eur(kms / 100 * S.essenceL * S.essencePrix))}${rang('Consommation prévue', `${n(e / 100 * v.cap / kms * 100, 1)} kWh/100 km`)}${temps.length ? rang('Températures', `${n(Math.min(...temps)) === n(Math.max(...temps)) ? '' : n(Math.min(...temps)) + ' à '}${n(Math.max(...temps))} °C${R.sens.some(x => x.pluie) ? ', route mouillée' : ''}`) : ''}
${R.surPlace > 0.5 ? `<p class="petit">Recharge sur place : ${n(R.surPlace)} kWh, non comptés dans le prix.</p>` : ''}${R.vitesse > 110 && X.fin.km > 80 ? `<div class="note">À 110 km/h${Y ? ', par sens' : ''} : ${n(Math.max(0, X.base.e - X.simple.e))} % de batterie en moins, pour ${duree(Math.max(0, X.simple.t - X.base.t))} de route en plus.</div>` : ''}${pied}</div>
${arrets.length ? `<div class="bloc"><h2>Comment payer</h2>${badge.length ? `<p>${badge.length === arrets.length ? 'La carte bancaire n’est confirmée sur aucun de tes arrêts' : `La carte bancaire est confirmée sur ${arrets.length - badge.length} arrêt${arrets.length - badge.length > 1 ? 's' : ''} sur ${arrets.length}`}. Pars avec un badge multi-réseaux ou l’appli du réseau.</p>` : '<p class="ok">La carte bancaire suffit pour tout le trajet.</p>'}${[...new Map(arrets.map(a => [a.reseau || a.nom, a])).values()].map(a => rang(esc(a.reseau || a.nom), C.paiement(a).court)).join('')}</div>` : ''}
<div class="bloc"><h2>${Y ? 'Aller' : 'Ton trajet'}</h2>${corps[0]}</div>${Y ? `<div class="bloc"><h2>Retour, ${jour(Y.quand)}</h2>${corps[1]}</div>` : ''}
<div class="bloc"><h2>L’emmener avec toi</h2><p>Depuis Google Maps sur ton téléphone, tu peux envoyer ce trajet à l’écran de la voiture.</p><div class="boutons">${R.sens.map((x, i) => `<button data-a="trajet-voiture" data-s="${i}">${Y ? (i ? 'Retour' : 'Aller') + ' v' : 'V'}ers ma voiture</button>`).join('')}<a class="bouton" ${lien(`https://waze.com/ul?ll=${ll(X.p.arrets[0] || X.a)}&navigate=yes`)}>Waze</a><button data-a="partager">Partager</button><button data-a="ics-trajet">Agenda</button></div><p class="petit">Prix et durées estimés, à vérifier avant un départ important. Le trafic n’est pas connu. L’état des bornes est celui déclaré par les opérateurs en ce moment, il aura changé quand tu arriveras.</p></div>`;
  R.texte = R.sens.map(x => `${x.de.nom.split(',')[0]} → ${x.a.nom.split(',')[0]}, ${n(x.fin.km)} km\n` + x.p.arrets.map((a, i) => `${i + 1}. ${a.reseau || a.nom}, ${a.adresse || ll(a)} : ${n(a.arrivee)} → ${n(a.depart)} % (${duree(a.minutes)}, ${eur(a.cout.euros)})`).join('\n') + `\nArrivée à ${n(x.p.socFin)} %\n${gmaps(x)}`).join('\n\n');
  const m = nouvelleCarte('carte');
  if (!m) return;
  const lig = R.sens.map((x, i) => L.polyline(x.route.geometry.coordinates.map(q => [q[1], q[0]]), { color: i ? '#a85400' : '#1560b7', weight: 5, opacity: .8, dashArray: i ? '8 10' : null }).addTo(m));
  for (const x of R.sens) for (const b of x.dispo) L.circleMarker([b.lat, b.lon], { radius: 4, color: '#1d8045', weight: 1, fillOpacity: .5 }).bindPopup(`${esc(b.reseau || b.nom)}<br>${n(b.kw)} kW, ${b.n} points`).addTo(m);
  arrets.forEach((a, i) => punaise(a, i + 1, 'rapide', 28).bindPopup(esc(a.reseau || a.nom)).addTo(m));
  punaise(X.de, 'A', '', 28).addTo(m); punaise(X.a, 'B', '', 28).addTo(m);
  m.fitBounds(lig[0].getBounds(), { padding: [24, 24] });
}
// Envoi vers le Google Maps de la voiture : passe par l'appli Google Maps du téléphone (fonction officielle de Google et Renault).
const fiche = b => `https://www.google.com/maps/search/${encodeURIComponent('borne de recharge ' + (b.reseau || b.nom))}/@${ll(b)},17z`;
function versVoiture(nom, u, b) {
  ouvrir('Vers ma voiture', `<p><b>${esc(nom)}</b></p><ol class="article"><li>Ouvre ${b ? 'la borne' : 'le trajet'} dans Google Maps sur ton téléphone.</li><li>Touche <b>Partager</b>, ou le menu à trois points, puis <b>Envoyer à la voiture</b>.</li><li>Dans la voiture, accepte la destination affichée par Google Maps.</li></ol>
<div class="boutons">${b ? `<a class="bouton" ${lien(fiche(b))}>Trouver la fiche de la borne</a>` : ''}<a class="bouton" ${lien(u)}>${b ? 'Itinéraire exact' : 'Ouvrir le trajet'}</a><button data-a="copier" data-t="${esc(b ? (b.adresse || ll(b)) : u)}">Copier ${b ? 'l’adresse' : 'le lien'}</button></div>
<div class="note">Il faut le <b>même compte Google</b> dans la voiture et dans Google Maps sur le téléphone. ${b ? 'Choisis de préférence la fiche de la borne : la voiture reconnaît une recharge et prépare la batterie.' : 'Sur un long trajet, la voiture peut raccourcir la liste des arrêts : envoie alors les bornes une par une.'}</div><p class="petit">Le nom exact du bouton peut changer selon la version de Google Maps.</p>`);
}
function nouvelleCarte(id) {
  carte?.remove(); carte = null;
  if (!window.L || !$('#' + id)) return null;
  carte = L.map(id, { scrollWheelZoom: false }).setView([46.6, 2.4], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(carte);
  return carte;
}
const punaise = (p, t, cl, s) => L.marker([p.lat, p.lon], { title: String(t), icon: L.divIcon({ className: '', iconSize: [s, s], html: `<div class="pt ${cl}" style="width:${s}px;height:${s}px">${esc(t)}</div>` }) });

// ---------- Bornes ----------
let B = null, tBornes;
E.bornes = {
  html: () => `${titre('Bornes', 'Toutes les bornes où ton Scenic peut se brancher.')}<div class="bloc"><label for="l-b">Où</label><div class="lieu-champ"><input id="l-b" type="search" data-lieu="borne" autocomplete="off" placeholder="Ville ou adresse" value="${esc(B?.nom || '')}"></div><div class="boutons"><button data-a="ici" data-v="borne">Autour de moi</button>${S.ville ? '<button data-a="borne-ville">Autour de chez moi</button>' : ''}</div>
<p class="petit">Puissance minimum</p>${choix('bornes.kw', 'Puissance minimum', { 3: 'Toutes', 22: '22 kW', 50: '50 kW', 150: '150 kW' })}${curseur('bornes.rayon', 'Distance', 2, 50, 1, ' km')}<div class="deux">${curseur('bornes.de', 'J’arrive avec', 0, 90, 5, ' %')}${curseur('bornes.a', 'Je repars avec', 20, 100, 5, ' %')}</div>${coche('bornes.cb', 'Paiement par carte bancaire')}${coche('bornes.libre', 'Au moins un point libre maintenant')}<button class="plein" data-a="chercher-bornes">Chercher</button></div>${S.favoris.length ? `<div class="bloc"><h2>Mes favorites</h2>${S.favoris.map((f, i) => `<div class="rang"><span>${esc(f.nom)}</span><button data-a="favori" data-i="${i}">Voir</button></div>`).join('')}</div>` : ''}<div id="stations"></div><p class="petit" id="base"></p>`,
  maj() { if (B?.l) { clearTimeout(tBornes); tBornes = setTimeout(() => nom === 'bornes' && (S.bornes.kw < B.pour.kw || S.bornes.rayon > B.pour.rayon ? chercherBornes() : dessinerBornes()), 250); } },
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
    B.l = l.map(b => ({ ...b, dist: C.km([B.lon, B.lat], [b.lon, b.lat]) })).filter(b => b.dist <= S.bornes.rayon).sort((a, b) => a.dist - b.dist);
    dessinerBornes();
  } catch { if (moi === B && $('#stations')) $('#stations').innerHTML = '<div class="bloc"><p class="erreur">Le service des bornes ne répond pas.</p><button data-a="chercher-bornes">Réessayer</button></div>'; }
}
const cout = b => C.charge(b, car(), S.bornes.de, S.bornes.a, S.reseaux);
const watts = b => b.kw ? `${n(b.kw)} kW` : 'puissance inconnue';
function dessinerBornes() {
  if (!$('#stations')) return;
  const { de, a, cb, libre, kw } = S.bornes;
  const l = B.l.filter(b => (b.kw >= kw || (kw < 22 && !b.kw)) && b.dist <= S.bornes.rayon && b.ouvert !== 0 && (!cb || ['oui', 'probable'].includes(C.paiement(b).cb)) && (!libre || dispo(b)?.libres));
  B.vues = l;
  $('#stations').innerHTML = `<div class="carte" id="carte" role="region" aria-label="Carte des bornes"></div><div class="bloc"><h2>${n(l.length)} station${l.length > 1 ? 's' : ''}</h2>${a <= de ? '<p class="alerte">« Je repars avec » doit être plus haut que « J’arrive avec ».</p>' : `<p class="petit">Prix et durée pour passer de ${de} à ${a} %.</p>`}${l.slice(0, 40).map((b, i) => { const c = cout(b), e = etatTexte(b); return `<div class="rang"><span><b>${esc(b.reseau || b.nom)}</b><br><span class="petit">${esc(b.adresse || b.nom)}<br>${watts(b)}, ${b.n} point${b.n > 1 ? 's' : ''}, à ${n(b.dist, 1)} km</span>${e ? `<br>${e}` : ''}<br><span class="petit">${C.paiement(b).court}</span></span><span><b>${c.sur ? '' : '≈ '}${eur(c.euros)}</b><br><span class="petit">${duree(c.minutes)}</span><br><button data-a="station" data-i="${i}" aria-label="Détails de ${esc(b.reseau || b.nom)}">Voir</button></span></div>`; }).join('') || '<p>Rien dans cette zone avec ces choix. Agrandis la distance ou retire un filtre.</p>'}<p class="petit">${l.length > 40 ? 'Les 40 plus proches sont listées, les autres sont sur la carte. ' : ''}≈ : l’opérateur ne publie pas son prix, il est estimé. Points libres selon les opérateurs, quand ils le déclarent.</p></div>`;
  const m = nouvelleCarte('carte'); if (!m) return;
  punaise(B, '•', '', 20).addTo(m);
  l.slice(0, 400).forEach((b, i) => punaise(b, Math.round(b.kw) || '?', b.ccs ? 'rapide' : '', 32).on('click', () => station(i)).addTo(m));
  m.fitBounds(L.latLngBounds([[B.lat, B.lon], ...l.slice(0, 40).map(b => [b.lat, b.lon])]), { padding: [30, 30], maxZoom: 15 });
}
let vue; // station affichée dans la fenêtre
function detail(b, de, a, froid = 1) {
  const c = C.charge(b, car(), de, a, S.reseaux, froid), e = dispo(b), p = C.paiement(b), rang = (x, y) => `<div class="rang"><span>${x}</span><b>${y}</b></div>`; vue = b;
  const aime = S.favoris.some(f => f.lat === b.lat && f.lon === b.lon);
  ouvrir(esc(b.reseau || b.nom), `<p>${esc(b.nom)}<br>${esc(b.adresse)}</p>${tesla(b) ? '<p class="alerte">Vérifie dans l’appli Tesla que cette station accepte les autres marques.</p>' : ''}${b.acces === 0 ? '<p class="alerte">Accès réservé selon l’opérateur : client, résident ou parking payant.</p>' : ''}
<div class="tuiles"><div class="tuile"><b>${c.sur ? '' : '≈ '}${eur(c.euros)}</b><span>de ${n(de)} à ${n(a)} %</span></div><div class="tuile"><b>${duree(c.minutes)}</b><span>à ${n(c.kw, c.kw % 1 ? 1 : 0)} kW au plus pour toi</span></div></div>
${rang('Énergie', `${n(c.kwh)} kWh à ${c.sur ? '' : '≈ '}${eur(c.prix)}`)}${e ? rang('En ce moment', `${etatTexte(b)}<br><span class="petit">sur ${e.total} points, dernier changement ${depuis(e.date)}</span>`) : rang('En ce moment', 'état non publié')}${rang('Prises', b.prises?.length ? b.prises.map(x => `${x[2]} × ${x[1] ? 'Combo' : 'Type 2'}${x[0] ? ` ${n(x[0])} kW` : ''}`).join('<br>') : `${b.n} × ${watts(b)}`)}${rang('Câble', b.ccs ? 'sur la borne' : 'apporte ton câble Type 2')}${rang('Horaires', esc(/^24\/7$|24 ?h/i.test(b.horaires || '') ? 'jour et nuit' : b.horaires || 'non indiqués'))}
<div class="note"><b>${p.court}</b><br>${p.texte}</div>${b.tarif ? `<details><summary>Tarif écrit par l’opérateur</summary><p class="petit">${esc(b.tarif)}</p></details>` : '<p class="petit">L’opérateur ne publie pas son prix : le montant est une estimation.</p>'}
<button class="plein" data-a="vers-voiture">Vers ma voiture</button><div class="boutons"><a class="bouton" ${lien(`https://waze.com/ul?ll=${ll(b)}&navigate=yes`)}>Waze</a><a class="bouton" ${lien(`https://maps.apple.com/?daddr=${ll(b)}`)}>Plans</a><button data-a="services" data-lat="${b.lat}" data-lon="${b.lon}">Autour</button><button data-a="aimer">${aime ? 'Retirer des favorites' : 'Mettre en favorite'}</button></div><p class="petit">${b.maj ? `Fiche mise à jour le ${new Date(b.maj).toLocaleDateString('fr-FR')}. ` : ''}${{ osm: 'Source : OpenStreetMap.', supercharge: 'Source : supercharge.info.' }[b.src] || 'Source : base nationale des bornes.'}</p>`);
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

// ---------- Plus ----------
E.plus = {
  html: () => `${titre('Plus', 'Tout le reste de ta voiture.')}<div class="bloc">${[['voiture', 'Ma voiture en 3D', 'Tourne autour, vois-la chez toi, équipements'], ['guide', 'Guide', 'Apprendre, dépanner, entretenir'], ['carnet', 'Carnet', 'Recharges, consommation et coût réel'], ['livraison', 'Jour de la livraison', 'Les points à vérifier'], ['couts', 'Budget', 'Combien tu gagnes face à l’essence'], ['abos', 'Abonnements de recharge', 'Lequel vaut le coup'], ['v2l', 'Brancher un appareil', 'Combien de temps la batterie tient'], ['reglages', 'Réglages', 'Voiture, tarif, sauvegarde']].map(([h, t, d]) => `<a class="menu" href="#/${h}"><div><b>${t}</b><span class="petit">${d}</span></div></a>`).join('')}</div>
<div class="bloc"><h2>Applis de recharge</h2>${APPLIS.map(l => `<a class="menu" href="${l.u}" target="_blank" rel="noopener"><div><b>${l.nom}</b><span class="petit">${l.d}</span></div></a>`).join('')}</div><div class="bloc"><h2>Sites utiles</h2>${LIENS.map(l => `<a class="menu" href="${l.u}" target="_blank" rel="noopener"><div><b>${l.nom}</b><span class="petit">${l.d}</span></div></a>`).join('')}</div><p class="petit">Site personnel, sans lien avec Renault. Tes données restent dans ce navigateur. Tes lieux sont envoyés aux services de carte, météo et bornes quand tu les cherches. Sources : MET Norway, © contributeurs OpenStreetMap (ODbL), Photon, OSRM, IGN, base nationale des bornes (transport.data.gouv.fr), supercharge.info, ODRÉ, RTE.</p>`,
};
const texte = h => { const v = car(); return h.replace(/\{(v24|v2l):([^}]*)\}/g, (_, k, t) => (k === 'v2l' ? v.v2l : S.version === k) ? t : '').replaceAll('{ac}', n(v.ac, v.ac % 1 ? 1 : 0)).replaceAll('{cap}', v.cap).replaceAll('{wltp}', v.wltp); };
let v3d = null;
E.voiture = {
  html: () => `${retour('plus', 'Plus')}${titre('Ma voiture', 'Scenic E-Tech techno, noir, caméra 360°.')}<div class="scene" id="scene" role="group" aria-label="Maquette 3D de la voiture">${attente('Chargement de la maquette')}</div>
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
    try { const m = await import('./voiture3d.js'); if (z !== $('#scene')) return; const s = await m.monter(z, { choisi: pointer, calme: matchMedia('(prefers-reduced-motion:reduce)').matches }); if (z !== $('#scene')) return s.fini(); v3d = s; if (matchMedia('(prefers-color-scheme:dark)').matches) $('[data-a=nuit3d]').click(); }
    catch { if (z === $('#scene')) z.innerHTML = '<p class="erreur">La 3D n’est pas disponible sur cet appareil ou hors connexion.</p>'; }
  },
};
function pointer(id) {
  v3d?.vers(id); const p = VOITURE[id];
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
    $('#sujets').innerHTML = GUIDE.filter(g => p(g.titre + g.intro + g.html.replace(/<[^>]+>/g, ' ')).includes(q)).map(g => `<a class="menu" href="#/guide/${g.id}"><div><b>${g.titre}</b><span class="petit">${g.intro}</span></div></a>`).join('') || '<p>Aucun sujet trouvé.</p>';
  },
};
E.livraison = {
  html: () => `${retour('plus', 'Plus')}${titre('Jour de la livraison', 'Coche au fur et à mesure, c’est gardé.')}${LISTES.map((l, i) => `<div class="bloc"><h2>${l.titre}</h2>${l.points.map((p, j) => `<label class="case"><input type="checkbox" data-coche="${i}-${j}" ${S.coches[`${i}-${j}`] ? 'checked' : ''}>${p}</label>`).join('')}</div>`).join('')}`,
};

E.carnet = {
  html: () => `${retour('plus', 'Plus')}${titre('Carnet', 'Ce que ta voiture consomme et coûte vraiment.')}<div class="boutons"><button data-a="noter-charge">Noter une recharge</button><button data-a="noter-trajet">Noter un trajet</button></div><p></p><div id="bilan"></div>
<div class="bloc"><h2>Révision</h2><div class="deux">${champ('revision.date', 'Dernière révision ou livraison', 'date')}${champ('revision.km', 'Kilométrage ce jour-là')}</div><div id="revision"></div></div><div class="bloc"><h2>Historique</h2><div id="histo"></div></div>
<div class="bloc"><h2>Sauvegarde</h2><p>Le navigateur peut effacer ces données si tu n’ouvres pas le site pendant longtemps. Garde une copie de temps en temps.</p><div class="boutons"><button data-a="exporter">Enregistrer une copie</button><button data-a="importer">Restaurer</button><button data-a="csv">Tableur</button></div><p class="petit">${S.sauve ? 'Dernière copie : ' + new Date(S.sauve).toLocaleDateString('fr-FR') : 'Aucune copie pour l’instant.'}</p></div>`,
  maj() {
    const b = C.bilan(S.charges, S), k = C.calage(S.trajets);
    const mois = {}; for (const c of S.charges) mois[c.date.slice(0, 7)] = (mois[c.date.slice(0, 7)] || 0) + c.euros;
    const ms = Object.entries(mois).sort().slice(-6), mx = Math.max(...ms.map(m => m[1]), 1);
    $('#bilan').innerHTML = S.charges.length ? `<div class="tuiles"><div class="bloc tuile"><b>${eur(b.euros)}</b><span>dépensés en recharge</span></div><div class="bloc tuile"><b>${n(b.kwh)} kWh</b><span>à ${n(b.prixMoyen, 3)} € en moyenne</span></div>${b.dist ? `<div class="bloc tuile"><b>${eur(b.euros100)}</b><span>aux 100 km</span></div><div class="bloc tuile"><b>${n(b.conso, 1)}</b><span>kWh/100 km, pertes comprises</span></div>` : ''}</div>${b.dist ? `<div class="bloc"><p class="${b.economie >= 0 ? 'ok' : 'alerte'}">${eur(Math.abs(b.economie))} de ${b.economie >= 0 ? 'moins' : 'plus'} qu’avec une essence sur ${n(b.dist)} km.</p></div>` : '<p class="petit">Note le kilométrage à chaque recharge pour voir le coût aux 100 km.</p>'}<div class="bloc"><h2>Par mois</h2><div class="jours">${ms.map(([m, e]) => `<span>${new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'short' })}</span><span></span><span class="barre"><i style="width:${e / mx * 100}%"></i></span><b>${eur(e)}</b>`).join('')}</div></div>` : '<div class="bloc"><p>Note ta première recharge : le coût, la consommation et l’économie se calculent tout seuls.</p></div>';
    if (S.trajets.length) $('#bilan').innerHTML += `<div class="bloc"><p>D’après tes trajets, tu consommes <b>${n(Math.abs(k - 1) * 100)} % de ${k >= 1 ? 'plus' : 'moins'}</b> que l’estimation. Tous les calculs en tiennent compte.</p></div>`;
    const h = [...S.charges.map((c, i) => ({ ...c, i, q: 'charges' })), ...S.trajets.map((c, i) => ({ ...c, i, q: 'trajets' }))].sort((a, x) => x.date.localeCompare(a.date));
    $('#histo').innerHTML = h.slice(0, 60).map(c => `<div class="rang"><span><b>${new Date(c.date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</b><br><span class="petit">${c.q === 'charges' ? `${esc(c.lieu || 'Recharge')}, ${n(c.kwh, 1)} kWh${c.odo ? `, ${n(c.odo)} km` : ''}` : `Trajet, ${n(c.conso, 1)} kWh/100 km à ${n(c.temp)} °C`}</span></span><span>${c.q === 'charges' ? eur(c.euros) : ''} <button class="croix" data-a="effacer" data-q="${c.q}" data-i="${c.i}" aria-label="Effacer cette ligne">✕</button></span></div>`).join('') || '<p>Rien pour l’instant.</p>';
    const r = S.revision;
    if (r.date) { const d = new Date(r.date + 'T12:00'); d.setFullYear(d.getFullYear() + 1); $('#revision').innerHTML = `<p>Prochaine révision avant le <b>${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</b> ou <b>${n((+r.km || 0) + 30000)} km</b>.</p><button data-a="ics-revision">Ajouter à mon agenda</button><p class="petit">Rythme annoncé par Renault, à confirmer dans ton carnet d’entretien.</p>`; } else $('#revision').innerHTML = '';
  },
};

const prixNuit = () => S.tarif.contrat === 'base' ? S.tarif.base : S.tarif.contrat === 'tempo' ? S.tarif.tempo[0][0] : S.tarif.hc;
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
const formVoiture = () => `${liste('version', 'Ma voiture', Object.fromEntries(Object.entries(C.VERSIONS).map(([k, v]) => [k, v.nom])))}${coche('ac22', 'Option chargeur 22 kW')}`;
const formTarif = () => `${liste('tarif.contrat', 'Mon contrat', { base: 'Prix unique', hphc: 'Heures pleines et creuses', tempo: 'EDF Tempo' })}<div id="tarif"></div>`;
function champsTarif() {
  if (!$('#tarif')) return;
  const c = S.tarif.contrat;
  $('#tarif').innerHTML = c === 'base' ? champ('tarif.base', 'Prix du kWh (€)') : c === 'hphc' ? `<div class="deux">${champ('tarif.hp', 'Heures pleines (€)')}${champ('tarif.hc', 'Heures creuses (€)')}</div>${S.tarif.plages.map((_, i) => `<div class="deux">${champ(`tarif.plages.${i}.0`, 'Creuses de', 'time')}${champ(`tarif.plages.${i}.1`, 'à', 'time')}</div>`).join('')}<div class="boutons"><button type="button" data-a="plage">Ajouter une plage</button>${S.tarif.plages.length > 1 ? '<button type="button" data-a="plage-moins">Retirer la dernière</button>' : ''}</div>` : ['Bleu', 'Blanc', 'Rouge'].map((t, i) => `<div class="deux">${champ(`tarif.tempo.${i}.0`, t + ', nuit (€)')}${champ(`tarif.tempo.${i}.1`, t + ', jour (€)')}</div>`).join('');
}
E.reglages = {
  html: () => `${retour('plus', 'Plus')}${titre('Réglages', 'Pour que les calculs collent à ta vie.')}<div class="bloc"><h2>Voiture</h2>${formVoiture()}<p class="petit">Le bon de commande ou le garage te diront quelle version tu as.</p></div><div class="bloc"><h2>Maison</h2>${lieu('ville', 'Ma ville')}${formTarif()}<p class="petit">Prix du tarif réglementé d’août 2026 : corrige-les avec ta facture.</p></div><div class="bloc"><h2>Sur l’écran d’accueil</h2><p>Sur iPhone : bouton Partager, puis « Sur l’écran d’accueil ». Le site s’ouvre alors comme une appli et garde mieux tes données.</p></div><div class="bloc"><h2>Régler la batterie avec Siri</h2><p>Dans l’appli Raccourcis de l’iPhone, crée un raccourci avec deux actions : « Demander une entrée » (un nombre), puis « Ouvrir les URL » avec cette adresse suivie du nombre.</p><button data-a="copier" data-t="${esc(location.origin + location.pathname)}?soc=">Copier l’adresse</button><p class="petit">My Renault ne donne pas d’accès officiel à ta voiture pour un site personnel : le niveau reste à indiquer toi-même.</p></div><div class="bloc"><h2>Données</h2><div class="boutons"><button data-a="exporter">Enregistrer une copie</button><button data-a="importer">Restaurer</button><button data-a="tout-effacer">Tout effacer</button></div></div>`,
  maj() { if (!$('#tarif')?.children.length) champsTarif(); },
};

// ---------- Fenêtre ----------
function ouvrir(t, corps) {
  feuille.innerHTML = `<div class="rang" style="border:0;padding-top:0"><h2 id="feuille-titre">${t}</h2><button class="croix" data-a="fermer" aria-label="Fermer">✕</button></div><div id="feuille-corps">${corps}</div>`;
  if (!feuille.open) feuille.showModal();
}
function bienvenue() {
  ouvrir('Bienvenue', `<p>Deux réponses et tout est réglé. Tu pourras changer plus tard.</p>${formVoiture()}<p class="petit">Le premier chiffre est la batterie, le second la recharge lente. La 87 kWh est passée de 7 à 11 kW en avril 2025, la 89 kWh se commande depuis septembre 2026. En cas de doute, demande au vendeur.</p>${lieu('ville', 'Ma ville, pour la météo')}${formTarif()}<button class="plein" data-a="pret">Commencer</button>`);
  champsTarif();
}
function noterCharge(p = {}) {
  ouvrir('Noter une recharge', `<form data-form="charge"><label>Date<input type="date" name="date" required value="${C.jourLocal(new Date())}"></label><div class="deux"><label>Énergie (kWh)<input name="kwh" type="number" inputmode="decimal" step="any" min="0.1" required value="${p.kwh ? p.kwh.toFixed(1) : ''}"></label><label>Prix payé (€)<input name="euros" type="number" inputmode="decimal" step="any" min="0" required value="${p.euros ? p.euros.toFixed(2) : ''}"></label></div><label>Kilométrage de la voiture<input name="odo" type="number" inputmode="numeric" min="0"></label><label>Lieu<input name="lieu" maxlength="60" value="${p.kwh ? 'Maison' : ''}"></label><button class="plein">Enregistrer</button></form>`);
}
function noterTrajet() {
  ouvrir('Noter un trajet', `<p>Recopie la moyenne affichée par la voiture : l’autonomie sera ajustée à ta conduite.</p><form data-form="trajet"><label>Date<input type="date" name="date" required value="${C.jourLocal(new Date())}"></label><div class="deux"><label>kWh/100 km affichés<input name="conso" type="number" inputmode="decimal" step="any" min="5" max="60" required></label><label>Température (°C)<input name="temp" type="number" min="-30" max="50" required value="${Math.round(tempIci())}"></label></div><label>Surtout<select name="allure"><option value="ville">En ville</option><option value="route">Sur route</option><option value="voie">Sur voie rapide (110)</option><option value="auto">Sur autoroute (130)</option></select></label><button class="plein">Enregistrer</button></form>`);
}

// ---------- Fichiers ----------
function telecharger(nom, contenu, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const icsD = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
const icsT = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
function agenda(t, d, f, desc, rappel = 10) {
  telecharger('scenic.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mon Scenic//FR', 'BEGIN:VEVENT', `UID:${+d}-${Date.now()}@mon-scenic`, `DTSTAMP:${icsD(new Date())}`, `DTSTART:${icsD(d)}`, `DTEND:${icsD(f)}`, `SUMMARY:${icsT(t)}`, `DESCRIPTION:${icsT(desc)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsT(t)}`, `TRIGGER:-PT${rappel}M`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
}

function position() {
  return new Promise((ok, non) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ nom: 'Ma position', lat: p.coords.latitude, lon: p.coords.longitude }), e => non(new Error(e.code === 1 ? 'Position refusée : autorise-la dans les réglages du navigateur.' : 'Position introuvable.')), { timeout: 12000, maximumAge: 60000 }) : non(new Error('Position non disponible.')));
}
function poserLieu(k, l) {
  if (k === 'borne') { B = l; chercherBornes(); return; }
  ecrire(k, l); garder();
  if (k === 'ville') { D.meteo = null; D.meteoErreur = false; chargerDirect().then(majEcran); }
}

// ---------- Actions ----------
const actions = {
  fermer: () => { feuille.close(); S.pret = true; garder(); },
  ville: () => ouvrir('Ma ville', `${lieu('ville', 'Pour la météo et l’autonomie')}<button class="plein" data-a="fini-ville">Valider</button>`),
  'fini-ville': () => { feuille.close(); afficher(); },
  pret: () => { S.pret = true; garder(); feuille.close(); afficher(); },
  onglet: b => { ongletCharge = b.dataset.v; afficher(); },
  calculer,
  inverser: () => { [S.trajet.de, S.trajet.a] = [S.trajet.a, S.trajet.de]; garder(); afficher(); },
  async ici(b) { try { const p = await position(); poserLieu(b.dataset.v, p); if (b.dataset.v !== 'borne') afficher(); else if ($('#l-b')) $('#l-b').value = p.nom; } catch (e) { avis(e.message); } },
  'borne-ville': () => { B = { ...S.ville }; $('#l-b').value = B.nom; chercherBornes(); },
  'chercher-bornes': () => chercherBornes(),
  station: b => station(+b.dataset.i),
  v3d: b => { const v = b.dataset.v; pointer(v); $(`#point [data-v="${v}"]`)?.focus({ preventScroll: true }); },
  nuit3d: b => { const x = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', x); $('#scene').classList.toggle('nuit', x); v3d?.nuit(x); },
  arret: b => { const X = R.sens[+b.dataset.s], a = X.p.arrets[+b.dataset.i]; detail(a, a.arrivee, a.depart, X.froid); },
  'vers-voiture': d => { const b = d.dataset.s ? R.sens[+d.dataset.s].p.arrets[+d.dataset.i] : vue; versVoiture(b.reseau || b.nom, `https://www.google.com/maps/dir/?api=1&destination=${ll(b)}&travelmode=driving`, b); },
  'trajet-voiture': d => { const X = R.sens[+d.dataset.s]; versVoiture(`${X.de.nom.split(',')[0]} → ${X.a.nom.split(',')[0]}`, gmaps(X)); },
  async copier(b) { try { await navigator.clipboard.writeText(b.dataset.t); avis('Copié.'); } catch { avis('Copie impossible.'); } },
  aimer: b => { const i = S.favoris.findIndex(f => f.lat === vue.lat && f.lon === vue.lon); if (i >= 0) S.favoris.splice(i, 1); else { const { km, ecart, detour, arrivee, depart, minutes, kwh, cout, dist, ...f } = vue; S.favoris.push({ ...f, nom: vue.reseau || vue.nom }); } garder(); b.textContent = i >= 0 ? 'Mettre en favorite' : 'Retirer des favorites'; avis(i >= 0 ? 'Retirée.' : 'Ajoutée à tes favorites.'); },
  favori: async b => { await lireDirect(); detail(S.favoris[+b.dataset.i], S.bornes.de, S.bornes.a); },
  services: b => montrerServices(b.dataset),
  async partager() {
    const t = R.texte;
    try { if (navigator.share) await navigator.share({ title: 'Mon trajet', text: t }); else { await navigator.clipboard.writeText(t); avis('Trajet copié.'); } } catch (e) { if (e.name !== 'AbortError') avis('Partage impossible.'); }
  },
  'ics-trajet': () => { for (const X of R.sens.slice(0, 1)) agenda(`Trajet vers ${X.a.nom.split(',')[0]}`, X.quand, X.arrivee, R.texte, 60); },
  'ics-charge': () => { const p = plan(); agenda('Recharge du Scenic', p.debut, p.fin, `De ${S.soc} à ${n(p.socFin)} %, environ ${eur(p.euros)}. Brancher la voiture.`); },
  'ics-revision': () => { const d = new Date(S.revision.date + 'T09:00'); d.setFullYear(d.getFullYear() + 1); d.setDate(d.getDate() - 30); agenda('Prendre rendez-vous pour la révision du Scenic', d, new Date(+d + 18e5), 'À faire dans le mois.', 0); },
  'noter-charge': () => { const p = location.hash.includes('charge') ? plan() : {}; noterCharge(p); },
  'noter-trajet': noterTrajet,
  effacer: b => { if (confirm('Effacer cette ligne du carnet ?')) { S[b.dataset.q].splice(+b.dataset.i, 1); garder(); majEcran(); } },
  exporter: () => { S.sauve = new Date().toISOString(); garder(); telecharger(`mon-scenic-${C.jourLocal(new Date())}.json`, JSON.stringify(S, null, 1), 'application/json'); },
  importer: () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      try {
        const x = JSON.parse(await i.files[0].text());
        if (!x || !Array.isArray(x.charges) || !x.tarif) throw 0;
        if (!confirm(`Remplacer les données actuelles par cette copie (${x.charges.length} recharges) ?`)) return;
        S = charger(x); garder(); afficher(); avis('Copie restaurée.');
      } catch { avis('Ce fichier n’est pas une copie de Mon Scenic.'); }
    };
    i.click();
  },
  csv: () => { const q = s => { s = String(s ?? ''); return '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"'; }; telecharger('recharges.csv', '\ufeffDate;kWh;Euros;Kilométrage;Lieu\r\n' + S.charges.map(c => [c.date, String(c.kwh).replace('.', ','), String(c.euros).replace('.', ','), c.odo || '', q(c.lieu)].join(';')).join('\r\n'), 'text/csv'); },
  'tout-effacer': () => { if (confirm('Effacer toutes tes données de ce navigateur ? C’est définitif.')) { S = charger({}); garder(); history.replaceState(null, '', '#/accueil'); afficher(); bienvenue(); } },
  plage: () => { S.tarif.plages.push(['13:00', '16:00']); garder(); champsTarif(); majEcran(); },
  'plage-moins': () => { S.tarif.plages.pop(); garder(); champsTarif(); majEcran(); },
  watt: b => { S.v2l.w = +b.dataset.v; garder(); afficher(); },
  async essence() { try { const e = await A.essence(); S.essencePrix = +e.e10.toFixed(3); garder(); afficher(); avis('Prix moyen du SP95-E10 en France.'); } catch { avis('Prix des carburants indisponible.'); } },
};
document.addEventListener('click', e => {
  const l = e.target.closest('[data-lieu-i]');
  if (l) { const z = l.closest('.lieu-champ'), i = $('input', z), p = z.lieux[+l.dataset.lieuI]; i.value = p.nom; $('.liste', z)?.remove(); poserLieu(i.dataset.lieu, p); return; }
  if (!e.target.closest('.lieu-champ')) document.querySelectorAll('.liste').forEach(x => x.remove());
  const c = e.target.closest('[data-choix]');
  if (c) { const v = c.dataset.v, k = c.dataset.choix; ecrire(k, typeof lire(k) === 'number' ? +v : typeof lire(k) === 'boolean' ? v === 'true' : v); garder(); c.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === c)); majEcran(); return; }
  const a = e.target.closest('[data-a]');
  if (a) actions[a.dataset.a](a);
});

let tLieu;
document.addEventListener('input', e => {
  const i = e.target;
  if (i.id === 'cherche') return majEcran();
  if (i.dataset.lieu) {
    const z = i.closest('.lieu-champ'), q = i.value.trim();
    clearTimeout(tLieu); $('.liste', z)?.remove();
    if (q.length < 3) return;
    tLieu = setTimeout(async () => {
      let h;
      try { const l = await A.lieux(q, S.ville); if (i.value.trim() !== q) return; z.lieux = l; h = l.map((p, j) => `<button type="button" data-lieu-i="${j}">${esc(p.nom)}</button>`).join('') || '<p class="petit" style="padding:8px 14px">Aucun lieu trouvé.</p>'; }
      catch { if (i.value.trim() !== q) return; h = '<p class="petit" style="padding:8px 14px">Recherche indisponible.</p>'; }
      $('.liste', z)?.remove(); z.insertAdjacentHTML('beforeend', `<div class="liste">${h}</div>`);
    }, 350);
    return;
  }
  if (i.dataset.coche) { S.coches[i.dataset.coche] = i.checked; return garder(); }
  if (i.dataset.res) { const [j, k] = i.dataset.res.split('.'); S.reseaux[j][k] = i.value === '' && k !== 'prix' ? null : Math.max(0, +i.value || 0); garder(); return majEcran(); }
  const k = i.dataset.k; if (!k) return;
  if (i.type === 'time' && !i.value) return; // champ en cours de saisie
  const av = lire(k);
  ecrire(k, i.type === 'checkbox' ? i.checked : typeof av === 'number' ? C.borne(+i.value || 0, i.min ? +i.min : -Infinity, i.max ? +i.max : Infinity) : i.value);
  document.querySelectorAll(`[data-o="${k}"]`).forEach(o => o.textContent = n(lire(k)) + o.dataset.u);
  garder();
  if (k === 'tarif.contrat') champsTarif();
  majEcran();
});
document.addEventListener('submit', e => {
  const f = e.target, d = Object.fromEntries(new FormData(f)); e.preventDefault();
  if (f.dataset.form === 'charge') S.charges.push({ date: d.date, kwh: +d.kwh, euros: +d.euros, odo: +d.odo || 0, lieu: d.lieu });
  if (f.dataset.form === 'trajet') S.trajets.push({ date: d.date, conso: +d.conso, temp: +d.temp, allure: d.allure });
  garder(); feuille.close(); majEcran(); avis('Noté dans le carnet.');
});
feuille.addEventListener('cancel', () => { S.pret = true; garder(); });

// ---------- Navigation ----------
const ONGLETS = [['accueil', 'Accueil', 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'], ['charge', 'Recharger', 'M13 3 6 13h5l-1 8 8-11h-5z'], ['trajet', 'Trajet', 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7'], ['bornes', 'Bornes', 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'], ['plus', 'Plus', 'M5 7h14M5 12h14M5 17h14']];
let nom = 'accueil', arg;
function majEcran() { E[nom].maj?.(); }
function afficher() {
  [nom, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (!Object.hasOwn(E, nom)) nom = 'accueil';
  carte?.remove(); carte = null; v3d?.fini(); v3d = null;
  ecran.innerHTML = E[nom].html(arg);
  const actif = ONGLETS.some(o => o[0] === nom) ? nom : 'plus';
  $('#onglets').innerHTML = ONGLETS.map(([k, t, d]) => `<a href="#/${k}" ${k === actif ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${t}</a>`).join('');
  document.title = `${$('h1')?.textContent || 'Accueil'} – Mon Scenic`;
  majEcran();
  E[nom].apres?.();
}
addEventListener('hashchange', () => { if (feuille.open) feuille.close(); afficher(); scrollTo(0, 0); ecran.focus({ preventScroll: true }); });
// Le retour sur l'appli met à jour l'heure et la météo
document.addEventListener('visibilitychange', () => { if (!document.hidden) chargerDirect().then(majEcran); });

// Raccourci iPhone : ouvrir le site avec ?soc=63 règle la batterie sans rien toucher
const socLien = new URLSearchParams(location.search).get('soc');
if (/^\d{1,3}$/.test(socLien || '') && +socLien <= 100) { S.soc = S.trajet.soc = +socLien; garder(); }
if (location.search) history.replaceState(null, '', location.pathname + location.hash);

afficher();
if (!S.pret) bienvenue();
chargerDirect().then(() => { majEcran(); if (nom === 'accueil') E.accueil.apres(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
