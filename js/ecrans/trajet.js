// Planificateur : itinéraire, météo, relief, bornes, puis trois stratégies comparées.
import { onglets, ouvrir, $, A, C, D, E, S, T, actions, agenda, attente, avis, cal, car, champ, choix, coche, conso, curseur, duree, esc, eur, garder, heure, ico, jour, lien, lieu, liste, ll, n, nav, nouvelleCarte, noter, oublier, prixNuit, prov, punaise, rang, titre, tuile } from '../noyau.js';
import { tracer } from '../graphes.js';
import { avisDe, detail, dispo, etatTexte, lireDirect, tesla, versVoiture } from './bornes.js';
import { saisir } from './saisie.js';
import { secours } from '../voyage.js';
import { lienTrajet } from '../etat.js';
import { apresIdees, comparerHeures, htmlHeures, htmlIdees, majIdees } from './idees.js';
import { chercherDestination, htmlDestination } from './arrivee.js';
import { apresRayon, apresRoute, demarrerVoyage, htmlListe, htmlRayon, htmlRoute, majRayon, majRoute } from './voyage.js';

let R = null, calcul = 0; // R : { o, plans: { rapide, eco, arrets }, vue }
const PARTIES = { prevoir: 'Préparer', route: 'En route', rayon: 'Jusqu’où', liste: 'À emporter' };
let depuis = null; // calcul relancé en route
nav.recalculer = x => { depuis = x; Object.assign(S.trajet, { de: x.de, a: x.a, via: x.via, retour: false, programme: false }); garder(); document.querySelector('dialog[open]')?.close(); location.hash = '#/trajet/prevoir'; };
E.trajet = {
  html(p) { p = nav.arg = Object.hasOwn(PARTIES, p || '') ? p : S.voyage.debut ? 'route' : 'prevoir'; return `${titre('Trajets', 'Tes arrêts de recharge, avec le vent, le froid et le relief.')}${onglets('trajet', PARTIES, p)}${{ prevoir: htmlPrevoir, route: htmlRoute, rayon: () => htmlRayon() + htmlIdees(), liste: htmlListe }[p]()}`; },
  maj() { ({ prevoir: majPrevoir, route: majRoute, rayon: () => { majRayon(); majIdees(); } })[nav.arg]?.(); },
  apres() { if (nav.arg === 'route') return apresRoute(); if (nav.arg === 'rayon') { apresRayon(); return apresIdees(); } if (nav.arg !== 'prevoir') return; if (depuis) { const x = depuis; depuis = null; calculer(x); } else if (R) dessiner(); },
};
const majPrevoir = () => { $('#retour').hidden = !S.trajet.retour; $('#quand').hidden = !S.trajet.programme; $('#repas').hidden = !S.trajet.repas; frais(); };
const htmlPrevoir = () => `<div class="partage"><div class="bloc">${S.habituels.length ? `<div class="puces">${S.habituels.map(h => `<button data-a="habituel" data-id="${esc(h.id)}">${ico('repeat-2')}${court(h.de)} → ${court(h.a)}</button>`).join('')}</div>` : ''}${lieu('trajet.de', 'Départ')}${S.trajet.via ? lieu('trajet.via', 'En passant par') : ''}${lieu('trajet.a', 'Destination')}
<div class="boutons"><button data-a="etape">${S.trajet.via ? 'Retirer l’étape' : `${ico('plus')}Étape`}</button><button data-a="ici" data-v="trajet.de">${ico('locate-fixed')}Partir d’ici</button><button data-a="inverser">${ico('repeat-2')}Inverser</button></div>
${choix('trajet.retour', 'Type de trajet', { false: 'Aller simple', true: 'Aller-retour' })}<div class="deux" id="retour" hidden>${liste('trajet.reste', 'Je repars après', { 1: '1 heure', 2: '2 heures', 4: '4 heures', 8: '8 heures', 14: 'Une nuit', 24: '1 jour', 48: '2 jours', 72: '3 jours', 168: '1 semaine' })}${liste('trajet.surPlace', 'Recharge sur place', { non: 'Aucune', ...Object.fromEntries(Object.entries(C.PRISES).map(([k, p]) => [k, p.nom])) })}</div>
${choix('trajet.programme', 'Heure de départ', { false: 'Partir maintenant', true: 'Programmer' })}<div id="quand" hidden><label>Date et heure<input type="datetime-local" data-k="trajet.quand" value="${esc(S.trajet.quand)}"></label></div>${curseur('trajet.soc', 'Batterie au départ', 10, 100, 1, ' %')}${curseur('trajet.minFin', 'Batterie voulue à l’arrivée', 5, 60, 1, ' %')}${curseur('trajet.vitesse', 'Vitesse sur autoroute', 90, 130, 5, ' km/h')}${coche('trajet.repas', 'Pause repas à une borne')}<div class="deux" id="repas" hidden>${champ('trajet.repasH', 'Je mange vers', 'time')}${curseur('trajet.repasMin', 'Durée du repas', 20, 120, 5, ' min')}</div>${coche('trajet.montagne', 'Mode montagne ou neige')}<p class="lab">Conduite</p>${choix('trajet.conduite', 'Conduite', Object.fromEntries(Object.entries(C.CONDUITES).map(([k, c]) => [k, c.nom])))}
<details><summary>Plus de réglages</summary><div class="deux">${champ('trajet.temp', 'Température (°C)', 'number', 'min="-30" max="50" placeholder="météo"').replace('min="0" ', '')}${champ('trajet.conso', 'Conso (kWh/100 km)', 'number', 'max="60" placeholder="calculée"')}</div>${curseur('trajet.minArret', 'Batterie mini à chaque borne', 5, 30, 1, ' %')}${curseur('trajet.max', 'Charge maxi aux bornes', 60, 100, 5, ' %')}${curseur('trajet.charge', 'Passagers et bagages', 50, 500, 10, ' kg')}${coche('trajet.pluie', 'Route mouillée')}${coche('trajet.coffre', 'Coffre de toit')}${coche('trajet.prep', 'Batterie préparée avant les bornes')}${coche('trajet.cb', 'Seulement les bornes avec carte bancaire')}</details>
<button class="plein" data-a="calculer">Calculer mon trajet</button></div><div id="route"><div class="bloc vide">${ico('route')}<b>Où vas-tu ?</b><p>Choisis un départ et une destination : le site compare trois façons de faire la route.</p></div></div></div>`;
const ouvrirEtape = () => ouvrir('Ajouter une étape', `${lieu('trajet.via', 'En passant par')}<p class="petit">Une ville ou une adresse où tu veux passer.</p><button class="plein" data-a="fini-etape">Valider</button>`);
const court = l => esc(l.nom.split(',')[0]);
const ARRETE = Symbol();

// Un sens du trajet : route, météo, relief, bornes, puis vérification du plan avec les vrais détours.
async function unSens(de, a, soc, quand, minFin, st, dit, suite) {
  const o = R0.o, stop = () => { if (!suite()) throw ARRETE; };
  dit('Recherche de l’itinéraire');
  const r0 = await A.itineraire(o.via ? [de, o.via, a] : [de, a]); stop();
  let tr = C.troncons(r0), via = o.via && { ...o.via, km: tr.findLast(s => s.leg === 0)?.km ?? 0 };
  if (!tr.length) throw new Error('départ et arrivée au même endroit');
  const total = tr[tr.length - 1].km, manque = [], tr0Via = via?.km;
  dit('Lecture de la météo et du relief');
  // Météo au départ, au milieu et à l'arrivée, à l'heure où tu y passes
  const lieux = [0, .5, 1].map(f => { const s = tr[Math.min(tr.length - 1, Math.floor(f * tr.length))].b; return { lon: s[0], lat: s[1], t: new Date(+quand + f * r0.duration * 1000) }; });
  const horsPrev = quand - Date.now() > 9 * 864e5, fixe = o.temp !== '' && Number.isFinite(+o.temp) ? C.borne(+o.temp, -30, 50) : undefined;
  const [ms, rel] = await Promise.all([Promise.all(lieux.map(l => horsPrev ? null : A.meteo(l).then(m => A.aLHeure(m, l.t), () => null))), A.relief(tr).catch(() => null)]);
  stop();
  if (ms.some(m => !m)) { const t = fixe == null ? ' (15 °C supposés)' : ' (vent et pluie)'; manque.push(horsPrev ? `météo, départ trop lointain${t}` : `météo${t}`); }
  if (!rel) manque.push('relief');
  const meteo = f => ms[Math.round(f * 2)] || {};
  const pluie = o.pluie || ms.some(m => m?.pluie > 0.3), regle = C.STRATEGIES[st], vitesse = Math.min(o.vitesse, regle.vitesse || 999);
  const perso = +o.conso >= 8 && +o.conso <= 60 ? +o.conso * C.conso(vitesse) / C.conso(o.vitesse) : 0; // la consommation choisie vaut pour la vitesse choisie
  const opt = { vitesse, charge: o.charge, pluie, coffre: o.coffre, temp: fixe, fixe: perso, calage: cal() * C.CONDUITES[o.conduite].f };
  const v = car(), froid = o.prep ? 1 : 0.75;
  // Repas : la prochaine fois qu'il est cette heure-là après le départ, si on roule encore
  const midi = new Date(quand); midi.setHours(...o.repasH.split(':').map(Number), 0, 0); if (midi < quand) midi.setDate(midi.getDate() + 1);
  const vers = (midi - quand) / C.MIN, repas = o.repas && o.repasH && vers < r0.duration / 60 + 60 ? { vers, duree: o.repasMin } : null;
  const lim = { soc, minArret: o.minArret, minFin, max: o.max, froid, ...regle.regle(o) };
  let prof = C.profil(tr, v, opt, meteo, rel?.f), route = r0, p = C.planArrets(prof, v, [], lim), dispos = [], alti = rel?.f;
  if (!p) {
    dit('Recherche des bornes rapides sur la route');
    const [b] = await Promise.all([A.bornesRoute(tr, rel?.hors || []), lireDirect()]); stop();
    if (b.rates) manque.push('une partie des bornes');
    if (!D.etats) manque.push('état en direct des bornes');
    // Écarte les Superchargeurs fermés, les stations entièrement en panne et, si demandé, celles sans carte bancaire
    const bonnes = b.bornes.filter(x => x.ouvert !== 0 && ll(x) !== o.evite && avisDe(x)?.bon !== false && (!o.cb || ['oui', 'probable'].includes(C.paiement(x).cb))).flatMap(x => { const e = dispo(x), pannes = e?.pannes || 0; return pannes >= x.n ? [] : [{ ...x, n: x.n - pannes, px: C.tarifBorne(x, S.reseaux) }]; });
    dispos = C.surTrajet(bonnes, tr);
    dit('Mesure des détours');
    try { dispos = (await A.detours(dispos, tr)).filter(x => x.detour < 7).map(x => ({ ...x, ecart: x.detour / 2 + (tesla(x) ? 3 : 0) })); } catch { manque.push('détours vers les bornes'); }
    stop();
    if (repas) {
      const l = dispos.filter(x => { const t = C.au(prof, x.km, 't') - vers; return t > -150 && t < 60; }).sort((x, y) => Math.abs(C.au(prof, x.km, 't') - vers) - Math.abs(C.au(prof, y.km, 't') - vers)).slice(0, 40);
      if (l.length) try { dit('Recherche des restaurants'); (await A.avecRestos(l)).forEach((r, i) => { l[i].resto = r; }); } catch { manque.push('restaurants près des bornes'); }
      stop();
    }
    const exclus = new Set(); let ok = false;
    for (let essai = 0; essai < 7 && !ok; essai++) { // on vérifie chaque plan avec les vrais détours
      const libres = dispos.filter(x => !exclus.has(x));
      const large = { ...lim, minArret: o.minArret + 1, minFin: minFin + 1 };
      const brut = (repas && essai < 4 && (C.planRepas(prof, v, libres, large, repas) || C.planRepas(prof, v, libres, lim, repas))) || C.planArrets(prof, v, libres, large) || C.planArrets(prof, v, libres, lim);
      if (!brut) break;
      dit(`Vérification des détours (${brut.arrets.length} arrêt${brut.arrets.length > 1 ? 's' : ''})`);
      const pts = [...brut.arrets, ...(o.via ? [{ ...o.via, km: tr0Via, etape: true }] : [])].sort((x, y) => x.km - y.km), rg = brut.arrets.map(x => pts.indexOf(x)); // étape choisie comprise
      const r2 = await A.itineraire([de, ...pts, a]); stop();
      const tr2 = C.troncons(r2), f = tr2[tr2.length - 1].km / total;
      const prof2 = C.profil(tr2, v, opt, meteo, rel && (x => rel.f(x / f)));
      const kmDe = i => Math.max(0, ...tr2.filter(s => s.leg <= i).map(s => s.km)), bouts = brut.arrets.map((a, i) => ({ ...a, km: kmDe(rg[i]) }));
      // Détour réel de chaque borne (sortie trop loin, aire de l'autre côté) : la pire est écartée si ça s'allonge trop
      const exces = r2.legs.map((g, i) => g.distance / 1000 - ((pts[i]?.km ?? total) - (pts[i - 1]?.km ?? 0)));
      const detour = rg.map(i => exces[i] + exces[i + 1]);
      const trop = tr2[tr2.length - 1].km - total > 6 * brut.arrets.length;
      const q = trop ? null : brut.arrets.some(x => x.repas) ? C.planRepas(prof2, v, bouts, { ...lim, tous: true }, repas) : C.planArrets(prof2, v, bouts, { ...lim, tous: true });
      if (q) { p = q; prof = prof2; tr = tr2; route = r2; if (via) via = { ...o.via, km: kmDe(pts.findIndex(x => x.etape)) }; alti = rel && (x => rel.f(x / f)); ok = true; }
      else { const w = brut.arrets[detour.indexOf(Math.max(...detour))]; exclus.add(dispos.find(x => x.lat === w.lat && x.lon === w.lon)); }
    }
  }
  // Le même trajet à une autre heure, sans revérifier les détours
  const lies = tr, haut = alti, essai = async t => {
    const w = await Promise.all(lieux.map(async (l, i) => { const m = await A.meteo(l), h = new Date(+t + i / 2 * r0.duration * 1000); if (h - m.at(-1).t > 36e5) throw new Error('hors prévision'); return A.aLHeure(m, h); })), mouille = o.pluie || w.some(m => m.pluie > .3);
    const q = C.profil(lies, v, { ...opt, pluie: mouille }, f => w[Math.round(f * 2)], haut), f = q.at(-1), x = C.planArrets(q, v, dispos, lim), a = lieux[0], b = lieux[2], c = C.cap([a.lon, a.lat], [b.lon, b.lat]);
    return { t, e: f.e, total: x ? f.t + x.charge + x.arrets.length * 6 : Infinity, temp: w.reduce((s, m) => s + m.temp, 0) / 3, pluie: mouille, face: w.reduce((s, m) => s + m.vent * Math.cos((m.dir - c) * Math.PI / 180), 0) / 3 };
  };
  const fin = prof[prof.length - 1], tx = p && +quand + (fin.t + p.charge + (p.pause || 0) + p.arrets.length * 6) * C.MIN;
  return { p, prof, route, manque, via, repas, essai, dispo: dispos, quand, ms, pluie, de, a, soc, froid, fin, alti, vitesse, fixe, perso, arrivee: p && new Date(tx) };
}
let R0 = null; // calcul en cours
async function unPlan(st, dit, suite) {
  const o = R0.o, quand = o.programme && o.quand && new Date(o.quand) > new Date() ? new Date(o.quand) : R0.debut;
  const aller = m => unSens(o.de, o.a, o.soc, quand, m, st, dit('Aller'), suite);
  let x = await aller(o.minFin), y = null, gagne = 0;
  if (o.retour && x.p) {
    const repart = async () => {
      const h = +o.reste, v = car(), kw = o.surPlace === 'non' ? 0 : Math.min(v.ac, C.PRISES[o.surPlace].kw);
      const s = Math.max(x.p.socFin, Math.min(Math.max(o.max, o.soc), x.p.socFin + kw * h * C.REND_AC / v.cap * 100));
      gagne = (s - x.p.socFin) / 100 * v.cap / C.REND_AC;
      return unSens(o.a, o.de, Math.floor(s), new Date(+x.arrivee + h * 3600e3), o.minFin, st, dit('Retour'), suite);
    };
    y = await repart();
    // Pas assez de batterie pour repartir : on arrive plus chargé à l'aller
    for (const m of [30, 45, 60]) if (!y.p && m > o.minFin) { const z = await aller(m); if (!z.p) break; x = z; y = await repart(); }
  }
  const sens = y ? [x, y] : [x], P = { sens, surPlace: gagne, rate: sens.findIndex(s => !s.p) };
  if (P.rate < 0) {
    const v = car(), som = f => sens.reduce((s, z) => s + f(z), 0);
    for (const X of sens) for (const a of X.p.arrets) { a.secours = secours(X.dispo, a, X.prof); a.cout = C.charge(a, v, a.arrivee, a.depart, S.reseaux, X.froid); }
    P.arrets = sens.flatMap(z => z.p.arrets); P.km = som(z => z.fin.km); P.e = som(z => z.fin.e); P.route = som(z => z.fin.t); P.charge = som(z => z.p.charge); P.pause = som(z => z.p.pause || 0); P.minutes = P.route + P.charge + P.pause + P.arrets.length * 6;
    P.bornes = P.arrets.reduce((s, a) => s + a.cout.euros, 0); P.kwh = P.e / 100 * v.cap;
    // Ce qui n'est pas repris en route ni sur place vient de la maison
    P.maison = Math.max(0, P.kwh - P.arrets.reduce((s, a) => s + a.cout.kwh, 0) * C.REND_DC - gagne * C.REND_AC) / C.REND_AC * prixNuit();
    P.total = P.bornes + P.maison;
  }
  return P;
}
const raison = e => e.name === 'TimeoutError' ? 'le service met trop de temps à répondre' : /Failed to fetch|Load failed/.test(e.message) ? 'pas de connexion au service' : e.message;
async function calculer(x) {
  const o = structuredClone(S.trajet), id = ++calcul, suite = () => id === calcul;
  if (x) { o.soc = Math.floor(x.soc); o.evite = x.evite; o.minArret = Math.min(o.minArret, 5); } // en route : on part du niveau lu, avec une réserve réduite
  if (o.montagne && !x) { o.minArret = Math.max(o.minArret, 15); o.minFin = Math.max(o.minFin, 25); } // froid, neige et détours : on garde plus
  if (!o.de || !o.a) return avis('Choisis un départ et une destination dans la liste.');
  if (innerWidth < 1180) $('#route')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  R = null; R0 = { o, debut: new Date(), plans: {}, vue: o.strategie };
  const dit = sens => t => { if (suite() && !R && $('#route')) $('#route').innerHTML = `<div class="bloc attend">${attente((o.retour ? sens + ' : ' : '') + t)}<div class="os"></div><div class="os court"></div></div>`; };
  try { R0.plans[o.strategie] = await unPlan(o.strategie, dit, suite); }
  catch (e) {
    if (e !== ARRETE && suite() && $('#route')) $('#route').innerHTML = `<div class="bloc"><p class="erreur">Calcul impossible : ${esc(raison(e))}.</p><button data-a="calculer">Réessayer</button></div>`;
    return;
  }
  if (!suite()) return;
  R = R0; dessiner();
  // Les deux autres stratégies se calculent ensuite, sans bloquer l'affichage
  for (const st of Object.keys(C.STRATEGIES)) if (!R.plans[st]) {
    let p; try { p = await unPlan(st, dit, suite); } catch (e) { if (e === ARRETE) return; p = { erreur: raison(e) }; }
    if (!suite()) return;
    R.plans[st] = p; const vu = R.plans[R.vue];
    if (vu.rate >= 0 && p.rate < 0) { R.vue = st; dessiner(); } else strategies();
  }
}
const gmaps = X => { const l = [...X.p.arrets, ...(X.via ? [X.via] : [])].sort((a, b) => a.km - b.km); return `https://www.google.com/maps/dir/?api=1&origin=${ll(X.de)}&destination=${ll(X.a)}${l.length ? '&waypoints=' + l.map(ll).join('%7C') : ''}&travelmode=driving`; };
function frais() {
  const z = $('#frais'), P = R?.plans[R.vue]; if (!z || !P || P.rate >= 0) return;
  const p = Math.max(0, +S.trajet.peage || 0), t = P.total + p, k = S.trajet.personnes, e = P.km / 100 * S.essenceL * S.essencePrix + p;
  z.innerHTML = `${rang('Total du voyage', `≈ ${eur(t)}`)}${k > 1 ? rang('Par personne', `≈ ${eur(t / k)}`) : ''}${rang('En voiture à essence', `≈ ${eur(e)}`)}`;
}

function strategies() {
  const z = $('#strategies'); if (!z || !R) return;
  z.innerHTML = Object.entries(C.STRATEGIES).map(([k, s]) => {
    const p = R.plans[k], ok = p && p.rate < 0;
    return `<button data-a="strategie" data-v="${k}" aria-pressed="${k === R.vue}" ${ok ? '' : 'disabled'}><span class="tn">${ico({ rapide: 'rabbit', eco: 'leaf', arrets: 'battery-charging' }[k])}${s.nom}</span>${ok ? `<b>${duree(p.minutes)}</b><span>≈ ${n(p.total)} €, ${p.arrets.length ? `${p.arrets.length} arrêt${p.arrets.length > 1 ? 's' : ''}` : 'sans arrêt'}</span>` : p ? `<span>${p.erreur ? 'Calcul impossible' : 'Pas de solution'}</span>` : attente('Calcul')}</button>`;
  }).join('');
}
// Étapes d'un sens, avec le coût, la durée et le paiement de chaque charge
function etapes(X, rg) {
  const { p, prof, quand, fin } = X, l = [];
  const ligne = (cl, h, nom, d) => l.push(`<li class="${cl}"><b>${h}</b> ${nom}<br>${d}</li>`);
  ligne('', heure(quand), court(X.de), `<span class="petit">Départ à ${n(X.soc)} %</span>`);
  let t = +quand, avant = 0, passe = !X.via; const etape = () => { passe = true; ligne('', heure(new Date(t + (tAu(X.via.km) - avant) * C.MIN)), court(X.via), '<span class="petit">Étape choisie, sans temps de pause compté</span>'); };
  const tAu = x => prof.find(s => s.km >= x - 1e-6)?.t ?? fin.t;
  p.arrets.forEach((a, i) => {
    if (!passe && X.via.km <= a.km) etape();
    t += (tAu(a.km) - avant) * C.MIN; avant = tAu(a.km); const c = a.cout;
    ligne('stop', heure(new Date(t)), esc(a.reseau || a.nom), `<span class="petit">${esc(a.adresse || a.nom)}<br>${n(a.kw)} kW, ${a.n} point${a.n > 1 ? 's' : ''} de charge, au km ${n(a.km)}</span><br>Arrivée à <b>${n(a.arrivee)} %</b>, charge de <b>${duree(a.minutes)}</b> jusqu’à <b>${n(a.depart)} %</b><br>${a.repas ? `<span class="ok">Pause repas de ${duree(a.minutes + a.pause)}</span><span class="petit">${a.resto ? ', de quoi manger à moins de 400 m' : a.resto === false ? ', aucun restaurant connu à moins de 400 m' : ''}${a.pause > 5 ? `. Charge finie ${duree(a.pause)} avant la fin : déplace la voiture, certains réseaux font payer l’occupation` : ''}</span><br>` : ''}${c.sur ? '' : 'Environ '}<b>${eur(c.euros)}</b> pour ${n(c.kwh)} kWh. ${C.paiement(a).court}.${etatTexte(a) ? `<br>${etatTexte(a)}` : ''}${tesla(a) ? '<br><span class="alerte">Vérifie dans l’appli Tesla que cette station accepte les autres marques.</span>' : ''}<br><span class="${a.secours ? 'petit' : 'alerte'}">${a.secours ? `Secours : ${esc(a.secours.reseau || a.secours.nom)}, ${n(a.secours.loin)} km plus loin, avec environ ${n(a.secours.soc)} %` : 'Pas de borne de secours atteignable plus loin'}</span><div class="boutons"><button data-a="vers-voiture" data-s="${rg}" data-i="${i}">Vers ma voiture</button><button data-a="arret" data-s="${rg}" data-i="${i}">Détails</button><button data-a="services" data-lat="${a.lat}" data-lon="${a.lon}">Autour</button></div>`);
    t += (a.minutes + (a.pause || 0) + 6) * C.MIN;
  });
  if (!passe) etape();
  ligne('', heure(X.arrivee), court(X.a), `<span class="petit">Arrivée avec <b>${n(p.socFin)} %</b></span>`);
  return `<ol class="etapes">${l.join('')}</ol>`;
}
function hypotheses(P) {
  const o = R.o, v = car(), X = P.sens[0], st = C.STRATEGIES[R.vue], t = P.sens.flatMap(x => x.ms).filter(Boolean).map(m => m.temp), a = n(Math.min(...t)), b = n(Math.max(...t));
  return `<details class="bloc hyp" open><summary>Hypothèses du calcul</summary><p class="petit">Ce sont des estimations, pas des mesures.</p>${rang('Stratégie', `${st.nom}<br><span class="petit">${st.d}</span>`)}${rang('Batterie utile', `${n(v.cap, v.cap % 1 ? 1 : 0)} kWh`)}${rang('Consommation', X.perso ? `imposée, ${n(X.perso, 1)} kWh/100 km` : 'calculée : air, pneus, relief, chauffage')}${rang('Conduite', X.perso ? 'non comptée' : `${C.CONDUITES[o.conduite].nom}${cal() !== 1 ? `, réglée sur ${S.trajets.some(q => q.conso && !q.estime) ? 'tes trajets' : 'ta référence'} (${cal() > 1 ? '+' : '−'}${n(Math.abs(cal() - 1) * 100)} %)` : ''}`)}${rang('Vitesse sur autoroute', `${X.vitesse} km/h au plus`)}${rang('Température', X.fixe != null ? `${n(X.fixe)} °C, choisie` : t.length ? `${a === b ? a : `${a} à ${b}`} °C, prévue` : '15 °C, supposée')}${rang('Route', P.sens.some(x => x.pluie) ? 'mouillée' : 'sèche')}${rang('Relief', P.sens.every(x => x.alti) ? 'compté (IGN)' : 'non compté')}${rang('Chargement', `${n(o.charge)} kg${o.coffre ? ', coffre de toit' : ''}`)}${rang('Charge rapide', `courbe de la voiture, batterie ${o.prep ? 'préparée' : 'non préparée'}`)}${rang('Pertes de recharge', `${n((1 - C.REND_DC) * 100)} % en rapide, ${n((1 - C.REND_AC) * 100)} % à la maison`)}${rang('Temps perdu par arrêt', '6 min')}${rang('Électricité à la maison', `${n(prixNuit(), 3)} €/kWh`)}${rang('Trafic et péages', 'non comptés')}</details>`;
}
// Messages sur le repas et la montagne
const haut = X => X.alti ? Math.max(...Array.from({ length: 60 }, (_, i) => X.alti(X.fin.km * i / 59) ?? 0)) : 0;
function conseils(P) {
  const o = R.o, l = [], h = Math.max(...P.sens.map(haut)), m = P.sens[0].quand.getMonth(), saison = m >= 10 || m <= 2;
  for (const X of P.sens) if (X.repas && !X.p.arrets.some(a => a.repas)) l.push(`<p class="alerte">${X.p.arrets.length ? 'Aucune borne ne convient à l’heure du repas : la pause n’est pas dans ce plan.' : 'Pas besoin de recharger : mange où tu veux, la pause n’est pas comptée dans la durée.'}</p>`);
  if (o.montagne) l.push(`<div class="bloc"><h2>Montagne</h2><p>Marges relevées : au moins ${n(o.minArret)} % aux bornes et ${n(o.minFin)} % à l’arrivée.${h ? ` Point haut du trajet : ${n(h)} m.` : ''}</p><p class="${saison && S.vehicule.saison !== 'hiver' ? 'alerte' : ''}">${saison ? 'Du 1er novembre au 31 mars, certaines zones de montagne exigent des pneus hiver (marquage 3PMSF), ou des chaînes ou chaussettes à neige dans la voiture.' : 'L’obligation d’équipement d’hiver court du 1er novembre au 31 mars.'}${saison && S.vehicule.saison !== 'hiver' ? ' Tu n’as pas indiqué de pneus hiver dans Mon véhicule.' : ''}</p><p class="petit">Évite de partir du sommet avec une batterie pleine : elle ne peut pas récupérer l’énergie de la descente. La neige sur la route n’est pas comptée dans la consommation.</p><div class="boutons"><a class="bouton" ${lien('https://www.service-public.gouv.fr/particuliers/actualites/A14389')}>Règle officielle</a><a class="bouton" href="#/trajet/liste">Liste à emporter</a></div></div>`);
  else if (saison && h > 800) l.push(`<div class="note">Ta route monte à ${n(h)} m. Le mode montagne garde plus de batterie. <button data-a="montagne">L’activer</button></div>`);
  return l.join('');
}
function dessiner() {
  const z = $('#route'); if (!z || !R) return;
  const P = R.plans[R.vue], o = R.o, manque = [...new Set(P.sens.flatMap(x => x.manque))], pied = manque.length ? `<p class="alerte">Non pris en compte : ${manque.join(', ')}.</p>` : '';
  const tete = '<div class="strategies" id="strategies" role="group" aria-label="Stratégies"></div>';
  if (P.rate >= 0) { const q = P.rate; z.innerHTML = `${tete}<div class="bloc"><h2>Pas de solution sûre${o.retour ? (q ? ' au retour' : ' à l’aller') : ''}</h2><p>Le trajet demande ${n(P.sens[q].fin.e)} % de batterie et je ne trouve pas de bornes qui respectent tes marges.</p><p>${q ? 'Prévois une recharge sur place, ou pars' : 'Pars'} plus chargé, roule moins vite ou accepte une réserve plus basse.${o.cb ? ' Tu peux aussi décocher « Seulement les bornes avec carte bancaire ».' : ''}</p>${pied}</div>`; strategies(); return; }
  const v = car(), [X, Y] = P.sens, corps = P.sens.map(etapes), der = P.sens.at(-1), { arrets } = P;
  const badge = arrets.filter(a => C.paiement(a).cb !== 'oui'), connu = S.habituels.some(h => ll(h.de) === ll(o.de) && ll(h.a) === ll(o.a));
  z.innerHTML = `${tete}<div class="tuiles trio">${tuile('navigation', 'Distance', `${n(P.km)} <small>km</small>`, Y ? 'aller-retour' : '')}${tuile('clock', 'Durée', duree(P.minutes), arrets.length ? `dont ${duree(P.charge)} de charge${P.pause > 5 ? ` et ${duree(P.pause)} de pause` : ''}` : 'sans arrêt')}${tuile('battery-charging', 'À l’arrivée', `${n(der.p.socFin)} <small>%</small>`, `${jour(der.arrivee)} à ${heure(der.arrivee)}`)}${tuile('zap', 'Consommation', conso(P.kwh / P.km * 100).replace(/ (?=k)/, ' <small>') + '</small>', `${n(P.kwh)} kWh nécessaires`)}${tuile('euro', 'Coût', `≈ ${n(P.total, 2)} €`, arrets.length ? `${eur(P.bornes)} aux bornes` : 'à la maison')}${tuile('map-pin', 'Arrêts', n(arrets.length), arrets.length ? 'de recharge' : 'aucun')}</div>
<p class="fin petit">${prov('e')}Même trajet en essence : ${eur(P.km / 100 * S.essenceL * S.essencePrix)}${P.surPlace > 0.5 ? `. Recharge sur place : ${n(P.surPlace)} kWh, non comptés dans le prix` : ''}</p>${pied}${conseils(P)}
<div class="carte" id="carte" role="region" aria-label="Carte du trajet"></div>
${P.sens.map((x, i) => `<div class="bloc"><h2>Batterie${Y ? (i ? ', retour' : ', aller') : ' tout au long du trajet'}</h2><div id="g-soc${i}"></div>${x.alti ? `<h3>Dénivelé</h3><div id="g-alt${i}"></div>` : ''}</div>`).join('')}
<div class="bloc"><h2>${Y ? 'Aller' : 'Étapes'}</h2>${corps[0]}</div>${Y ? `<div class="bloc"><h2>Retour, ${jour(Y.quand)}</h2>${corps[1]}</div>` : ''}
${htmlHeures()}${htmlDestination(P)}
<div class="bloc"><h2>Partager les frais</h2><div class="deux">${champ('trajet.peage', 'Péages en tout (€)', 'number', 'placeholder="à saisir"')}${curseur('trajet.personnes', 'Personnes', 1, 5, 1, '')}</div><div id="frais"></div><p class="petit">Les péages ne sont pas calculés : aucun service gratuit fiable ne les donne au site.</p></div>
${arrets.length ? `<div class="bloc"><h2>Comment payer</h2>${badge.length ? `<p>${badge.length === arrets.length ? 'La carte bancaire n’est confirmée sur aucun de tes arrêts' : `La carte bancaire est confirmée sur ${arrets.length - badge.length} arrêt${arrets.length - badge.length > 1 ? 's' : ''} sur ${arrets.length}`}. Pars avec un badge multi-réseaux ou l’appli du réseau.</p>` : '<p class="ok">La carte bancaire suffit pour tout le trajet.</p>'}${[...new Map(arrets.map(a => [(a.reseau || a.nom) + C.paiement(a).court, a])).values()].map(a => rang(esc(a.reseau || a.nom), C.paiement(a).court)).join('')}</div>` : ''}
<div class="bloc"><h2>C’est parti ?</h2><p>Suis ta batterie en route, même sans réseau, et sache tout de suite si tu dois ralentir.</p><button class="plein" data-a="demarrer-voyage">Démarrer le voyage</button></div>
<div class="bloc"><h2>L’emmener avec toi</h2><p>Depuis Google Maps sur ton téléphone, tu peux envoyer ce trajet à l’écran de la voiture.</p><div class="boutons">${P.sens.map((x, i) => `<button data-a="trajet-voiture" data-s="${i}">${ico('car')}${Y ? (i ? 'Retour' : 'Aller') + ' v' : 'V'}ers ma voiture</button>`).join('')}<a class="bouton" ${lien(`https://waze.com/ul?ll=${ll(X.p.arrets[0] || X.a)}&navigate=yes`)}>Waze</a><button data-a="partager">${ico('share-2')}Partager</button><button data-a="lien-trajet">${ico('smartphone')}Vers mon autre appareil</button><button data-a="imprimer">${ico('notebook-pen')}Imprimer</button><button data-a="ics-trajet">${ico('calendar-plus')}Agenda</button><button data-a="noter-plan">${ico('notebook-pen')}Noter ce trajet</button><button data-a="garder-trajet" aria-pressed="${connu}">${ico('star')}${connu ? 'Trajet habituel' : 'Garder ce trajet'}</button></div><p class="petit">À vérifier avant un départ important. L’état des bornes est celui déclaré par les opérateurs en ce moment, il aura changé quand tu arriveras.</p></div>${hypotheses(P)}`;
  strategies(); frais();
  P.sens.forEach((x, i) => {
    const pts = C.courbeBatterie(x.prof, x.p.arrets, x.soc), total = x.fin.km, xf = k => `${n(k)} km`;
    tracer($(`#g-soc${i}`), { type: 'courbe', titre: 'Batterie prévue selon la distance', haut: 220, max: 100, series: [{ nom: 'Batterie prévue', c: 'var(--s1)', pts, aire: true }], xf, u: ' %', f: y => n(y), reperes: [{ y: o.minArret, nom: `réserve ${o.minArret} %` }] });
    if (x.alti) { const alt = Array.from({ length: 121 }, (_, j) => [total * j / 120, x.alti(total * j / 120)]).filter(q => q[1] != null); if (alt.length > 1) tracer($(`#g-alt${i}`), { type: 'courbe', titre: 'Altitude selon la distance', haut: 130, min: Math.min(0, ...alt.map(q => q[1])), series: [{ nom: 'Altitude', c: 'var(--s2)', pts: alt, aire: true }], xf, u: ' m', f: y => n(y) }); }
  });
  R.texte = P.sens.map(x => `${x.de.nom.split(',')[0]} → ${x.a.nom.split(',')[0]}, ${n(x.fin.km)} km\n` + x.p.arrets.map((a, i) => `${i + 1}. ${a.reseau || a.nom}, ${a.adresse || ll(a)} : ${n(a.arrivee)} → ${n(a.depart)} % (${duree(a.minutes)}, ${eur(a.cout.euros)})`).join('\n') + `\nArrivée à ${n(x.p.socFin)} %\n${gmaps(x)}`).join('\n\n');
  const m = nouvelleCarte('carte');
  if (!m) return;
  const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
  const lig = P.sens.map((x, i) => L.polyline(x.route.geometry.coordinates.map(q => [q[1], q[0]]), { color: css(i ? '--s3' : '--s2'), weight: 5, opacity: .9, dashArray: i ? '8 10' : null }).addTo(m));
  for (const x of P.sens) for (const b of x.dispo) L.circleMarker([b.lat, b.lon], { radius: 4, color: css('--s1'), weight: 1, fillOpacity: .5 }).bindPopup(`${esc(b.reseau || b.nom)}<br>${n(b.kw)} kW, ${b.n} points`).addTo(m);
  arrets.forEach((a, i) => punaise(a, i + 1, 'rapide', 30).bindPopup(esc(a.reseau || a.nom)).addTo(m));
  if (X.via) punaise(X.via, '•', '', 24).addTo(m);
  punaise(X.de, 'A', '', 30).addTo(m); punaise(X.a, 'B', '', 30).addTo(m);
  m.fitBounds(lig[0].getBounds(), { padding: [24, 24] });
}
const sensDe = b => R.plans[R.vue].sens[+b.dataset.s];
nav.arretDe = b => sensDe(b).p.arrets[+b.dataset.i];
Object.assign(actions, {
  calculer: () => calculer(),
  destination: () => chercherDestination(R.plans[R.vue]),
  heures: () => comparerHeures(R.plans[R.vue].sens[0]),
  'choisir-heure': b => { S.trajet.programme = true; S.trajet.quand = b.dataset.v; garder(); nav.afficher(); calculer(); },
  async 'lien-trajet'() { const u = location.origin + location.pathname + '#/ouvrir/' + lienTrajet(R.o); try { if (navigator.share) await navigator.share({ title: 'Trajet Mon Scenic', url: u }); else { await navigator.clipboard.writeText(u); avis('Lien copié : ouvre-le sur ton autre appareil.'); } } catch (e) { if (e.name !== 'AbortError') avis('Partage impossible.'); } },
  imprimer: () => print(),
  montagne: () => { S.trajet.montagne = true; garder(); nav.afficher(); calculer(); },
  etape: () => { if (S.trajet.via) { S.trajet.via = null; garder(); nav.afficher(); } else ouvrirEtape(); },
  'fini-etape': () => { $('dialog[open]')?.close(); nav.afficher(); },
  'demarrer-voyage': () => demarrerVoyage(R.plans[R.vue], R.o),
  strategie: b => { R.vue = S.trajet.strategie = b.dataset.v; garder(); dessiner(); $(`#strategies [data-v="${R.vue}"]`)?.focus({ preventScroll: true }); },
  inverser: () => { [S.trajet.de, S.trajet.a] = [S.trajet.a, S.trajet.de]; garder(); nav.afficher(); },
  habituel: b => { const h = S.habituels.find(x => x.id === b.dataset.id); S.trajet.de = { ...h.de }; S.trajet.a = { ...h.a }; S.trajet.via = null; garder(); nav.afficher(); calculer(); },
  'garder-trajet': b => { const { de, a } = R.o, h = S.habituels.find(x => ll(x.de) === ll(de) && ll(x.a) === ll(a)); if (h) oublier('habituels', h.id); else noter('habituels', { de, a }); b.setAttribute('aria-pressed', !h); b.lastChild.textContent = h ? 'Garder ce trajet' : 'Trajet habituel'; avis(h ? 'Retiré de tes trajets habituels.' : 'Gardé : il apparaît en haut de la page.'); },
  'noter-plan': () => { const P = R.plans[R.vue], X = P.sens[0], t = X.fixe ?? X.ms.find(Boolean)?.temp ?? 15, moy = X.fin.km / X.fin.t * 60; saisir('trajets', { de: X.de.nom.split(',')[0], a: X.a.nom.split(',')[0], date: C.jourLocal(X.quand), km: Math.round(X.fin.km), conso: +(X.fin.e / 100 * car().cap / X.fin.km * 100).toFixed(1), minutes: Math.round(X.fin.t), temp: Math.round(t), allure: moy > 100 ? 'auto' : moy > 85 ? 'voie' : moy > 45 ? 'route' : 'ville', estime: true }); },
  arret: b => { const X = sensDe(b), a = nav.arretDe(b); detail(a, a.arrivee, a.depart, X.froid); },
  'trajet-voiture': d => { const X = sensDe(d); versVoiture(`${X.de.nom.split(',')[0]} → ${X.a.nom.split(',')[0]}`, gmaps(X)); },
  async partager() { const t = R.texte; try { if (navigator.share) await navigator.share({ title: 'Mon trajet', text: t }); else { await navigator.clipboard.writeText(t); avis('Trajet copié.'); } } catch (e) { if (e.name !== 'AbortError') avis('Partage impossible.'); } },
  'ics-trajet': () => { const X = R.plans[R.vue].sens[0]; agenda(`Trajet vers ${X.a.nom.split(',')[0]}`, X.quand, X.arrivee, R.texte, 60); },
});
