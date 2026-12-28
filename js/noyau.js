// Socle partagé par les écrans : état, formats, champs de formulaire, fenêtre, carte.
import * as C from './calc.js';
import * as A from './api.js';
import * as T from './etat.js';
import { TYPES, appliquer } from './sources.js';
import { exemple } from './stats.js';
import { ico } from './icones.js';
export { C, A, T, ico };

export const $ = (s, r = document) => r.querySelector(s);
export const ecran = $('#ecran'), feuille = $('#feuille');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- État ----------
export let S, perdu = false; // perdu : l'état enregistré était illisible
let brut = null; try { brut = localStorage.getItem(T.CLE); } catch { /* mémoire bloquée */ }
export const premiere = !brut;
try { S = T.charger(JSON.parse(brut || '{}')); } catch { S = T.charger({}); perdu = true; }
try { if (perdu || (brut && !JSON.parse(brut).schema)) localStorage.setItem(T.CLE + '-avant-v3', brut); } catch { /* pas de place : l'original reste dans IndexedDB */ }
export function remplacer(x) { S = T.charger(x); garder(); }
export const recharger = t => { try { S = T.charger(JSON.parse(t)); } catch { /* autre onglet en cours d'écriture */ } };
export function garder() { S.maj = new Date().toISOString(); try { localStorage.setItem(T.CLE, JSON.stringify(S)); } catch { avis('Impossible d’enregistrer : la mémoire du navigateur est pleine ou bloquée.'); } }
export const lire = k => k.split('.').reduce((o, p) => o[p], S);
export function ecrire(k, v) { const p = k.split('.'), f = p.pop(); p.reduce((o, q) => o[q], S)[f] = v; if (k === 'soc') relever('soc', v); }
export function relever(cle, v, type = 'm', source = 'Saisie manuelle') {
  S.releves = appliquer(S.releves, { cle, v, type, source });
  if (cle === 'soc') { S.soc = S.releves.soc.v; if (!S.trajet.programme) S.trajet.soc = C.borne(S.soc, 10, 100); }
}
export function noter(q, x) { // ajoute une ligne, ou remplace celle qui a le même identifiant
  const l = { ...x, id: x.id || T.nouvelId(), maj: new Date().toISOString() }, i = S[q].findIndex(y => y.id === l.id);
  if (i >= 0) S[q][i] = l; else S[q].push(l);
  S = T.charger(S); garder();
}
export function oublier(q, id) { S[q] = S[q].filter(x => x.id !== id); S.supprimes[id] = new Date().toISOString(); garder(); }

export const nav = { afficher() {}, majEcran() {}, nom: '', arg: '', carte: null, v3d: null, demo: null };
export const J = () => nav.demo || S; // lignes affichées : les tiennes, ou l'exemple si tu l'as demandé
export const montrerExemple = o => { nav.demo = o ? exemple() : null; nav.afficher(); };
export const E = {}, actions = {}, D = { meteo: null, tempo: null };

export const car = () => C.voiture(S);
export function cal() { // écart entre ta conduite et le modèle
  if (S.trajets.some(t => t.conso > 0 && !t.estime)) return C.calage(S.trajets);
  const r = +S.vehicule.consoRef; return r >= 8 && r <= 40 ? C.borne(r / C.conso(80, { temp: 15 }), .75, 1.35) : 1;
}

// ---------- Formats ----------
export const n = (x, d = 0) => Number(x).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/^-(?=0(,0+)?$)/, ''); // jamais « -0 »
export const eur = x => n(x, 2) + ' €';
export const conso = x => S.uconso === 'kmkwh' ? `${n(100 / x, 1)} km/kWh` : `${n(x, 1)} kWh/100 km`;
export const duree = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
export const heure = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const jour = d => { const e = Math.round((new Date(d).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 864e5); return e === 0 ? 'aujourd’hui' : e === 1 ? 'demain' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }); };
export const dateFr = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(s + 'T12:00').toLocaleDateString('fr-FR', o);
export const ilYA = d => { const m = (Date.now() - new Date(d)) / 6e4; return !Number.isFinite(m) || m < 2 ? 'à l’instant' : m < 60 ? `il y a ${n(m)} min` : m < 1440 ? `il y a ${n(m / 60)} h` : `il y a ${n(m / 1440)} j`; };
// Provenance d'une valeur : manuelle, synchronisée, calculée ou estimée
export const prov = (t, detail = '') => `<span class="prov ${t}">${TYPES[t]}${detail ? `<span> · ${esc(detail)}</span>` : ''}</span>`;
export const provReleve = k => { const r = S.releves[k]; return r ? prov(r.type, `${r.type === 's' ? r.source + ', ' : ''}${ilYA(r.date)}`) : prov('e', 'jamais renseignée'); };

let tAvis;
export function avis(t) { $('#avis').textContent = t; clearTimeout(tAvis); tAvis = setTimeout(() => $('#avis').textContent = '', 5000); }
export const attente = t => `<p class="petit"><span class="tourne" aria-hidden="true"></span> ${t}</p>`;

// ---------- Morceaux de page ----------
export const curseur = (k, nom, min, max, pas, u) => `<label>${nom}<output data-o="${k}" data-u="${u}">${n(lire(k))}${u}</output><input type="range" data-k="${k}" min="${min}" max="${max}" step="${pas}" value="${lire(k)}" aria-label="${nom}"></label>`;
export const champ = (k, nom, type = 'number', att = '') => `<label>${nom}<input type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} data-k="${k}" value="${esc(lire(k))}" ${att}></label>`;
export const liste = (k, nom, o) => `<label>${nom}<select data-k="${k}">${Object.entries(o).map(([v, t]) => `<option value="${v}" ${String(lire(k)) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
export const coche = (k, nom) => `<label class="case"><input type="checkbox" data-k="${k}" ${lire(k) ? 'checked' : ''}>${nom}</label>`;
export const choix = (k, nom, o) => `<div class="choix" role="group" aria-label="${nom}">${Object.entries(o).map(([v, t]) => `<button type="button" data-choix="${k}" data-v="${v}" aria-pressed="${String(lire(k)) === v}">${t}</button>`).join('')}</div>`;
export const lieu = (k, nom) => `<label for="l-${k.replace('.', '-')}">${nom}</label><div class="lieu-champ"><input id="l-${k.replace('.', '-')}" type="search" data-lieu="${k}" autocomplete="off" placeholder="Ville ou adresse" value="${esc(lire(k)?.nom || '')}"></div>`;
export const titre = (t, s, droite = '') => `<header class="tete"><div><h1>${t}</h1><p class="sous">${s}</p></div>${droite}</header>`;
export const retour = (h, t) => `<a class="retour" href="#/${h}">${ico('chevron-left')}${t}</a>`;
export const onglets = (base, o, actif) => `<nav class="choix" aria-label="Parties">${Object.entries(o).map(([k, t]) => `<a href="#/${base}/${k}" ${k === actif ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
export const rang = (a, b) => `<div class="rang"><span>${a}</span><b>${b}</b></div>`;
export const tuile = (icone, nom, val, pied = '') => `<div class="bloc tuile"><span class="tn">${ico(icone)}${nom}</span><b>${val}</b>${pied ? `<span>${pied}</span>` : ''}</div>`;
export const vide = (icone, t, d, boutons = '') => `<div class="vide">${ico(icone)}<b>${t}</b><p>${d}</p>${boutons ? `<div class="boutons">${boutons}</div>` : ''}</div>`;
export const menu = (h, icone, t, d, id = '') => `<a class="menu" href="#/${h}">${ico(icone)}<div><b>${t}</b><span class="petit" ${id ? `id="${id}"` : ''}>${d}</span></div></a>`;
export const bandeau = () => nav.demo ? `<div class="demo" role="status">${ico('info')}<span><b>Données d’exemple.</b> Rien n’est enregistré.</span><button data-a="fin-exemple">Quitter</button></div>` : '';
export const lien = u => `target="_blank" rel="noopener" href="${esc(u)}"`;
export function ouvrir(t, corps) {
  feuille.innerHTML = `<div class="feuille-tete"><h2 id="feuille-titre">${t}</h2><button class="croix" data-a="fermer" aria-label="Fermer">${ico('x')}</button></div><div id="feuille-corps">${corps}</div>`;
  if (!feuille.open) feuille.showModal();
  feuille.scrollTop = 0;
}

// ---------- Données en direct ----------
export async function chargerDirect() {
  const t = [];
  if (S.ville) t.push(A.meteo(S.ville).then(m => { D.meteo = m; D.meteoErreur = false; }, () => D.meteoErreur = true));
  t.push(A.tempo().then(x => D.tempo = x, () => D.tempoErreur = true));
  await Promise.all(t);
}
const tempoJours = () => Object.fromEntries((D.tempo || []).filter(x => x.codeJour).map(x => [x.dateJour, x.codeJour]));
export const prix = () => C.prixMaison(S.tarif, tempoJours());
export const prixNuit = () => S.tarif.contrat === 'base' ? S.tarif.base : S.tarif.contrat === 'tempo' ? S.tarif.tempo[0][0] : S.tarif.hc;
export const tempIci = (d = new Date()) => D.meteo ? A.aLHeure(D.meteo, d).temp : 15;
export function depart() { // prochaine occurrence de l'heure de départ
  const [h, m] = S.heureDepart.split(':').map(Number), d = new Date();
  d.setHours(h, m, 0, 0);
  if (d <= new Date()) d.setDate(d.getDate() + 1);
  return d;
}
export const plan = (o = {}) => C.planMaison({ car: car(), maintenant: new Date(), depart: depart(), soc: S.soc, cible: S.cible, kw: C.PRISES[S.prise].kw, prix: prix(), eco: S.eco, ...o });

// ---------- Fichiers ----------
export function telecharger(nom, contenu, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const icsD = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
const icsT = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
export function agenda(t, d, f, desc, rappel = 10) {
  telecharger('scenic.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mon Scenic//FR', 'BEGIN:VEVENT', `UID:${+d}-${Date.now()}@mon-scenic`, `DTSTAMP:${icsD(new Date())}`, `DTSTART:${icsD(d)}`, `DTEND:${icsD(f)}`, `SUMMARY:${icsT(t)}`, `DESCRIPTION:${icsT(desc)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsT(t)}`, `TRIGGER:-PT${rappel}M`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
}

// ---------- Carte ----------
export const ll = p => `${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}`;
export function nouvelleCarte(id) {
  nav.carte?.remove(); nav.carte = null;
  if (!window.L || !$('#' + id)) return null;
  const m = nav.carte = L.map(id, { scrollWheelZoom: false }).setView([46.6, 2.4], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  return m;
}
export const punaise = (p, t, cl, s) => L.marker([p.lat, p.lon], { title: String(t), icon: L.divIcon({ className: '', iconSize: [s, s], html: `<div class="pt ${cl}" style="width:${s}px;height:${s}px">${esc(t)}</div>` }) });
