// Données de l'utilisateur : forme attendue, contrôle, migration, fusion entre appareils, copies de secours.
// Tout reste dans ce navigateur : localStorage pour l'état courant, IndexedDB pour les copies automatiques.
import * as C from './calc.js';
import { RESEAUX } from './contenu.js';

export const CLE = 'mon-scenic', SCHEMA = 3;
export const DEFAUT = {
  schema: SCHEMA, maj: '', pret: false, version: 'v25', ac22: false, soc: 60, cible: 80, prise: 'p74', heureDepart: '08:00', eco: true, ville: null, theme: 'auto', uconso: 'kwh100',
  tarif: { contrat: 'hphc', base: 0.2001, hp: 0.2142, hc: 0.1589, plages: [['23:00', '07:00']], tempo: [[0.1356, 0.1654], [0.1536, 0.1921], [0.1615, 0.7295]] },
  trajet: { de: null, a: null, soc: 90, vitesse: 130, charge: 150, minArret: 10, minFin: 15, max: 80, pluie: false, coffre: false, prep: true, programme: false, quand: '', via: null, peage: '', personnes: 1, repas: false, repasH: '12:30', repasMin: 45, montagne: false, retour: false, reste: 24, surPlace: 'non', cb: false, strategie: 'rapide', conduite: 'normale', temp: '', conso: '' },
  kms: [20, 40, 40, 40, 40, 40, 80] /* dimanche d'abord */, allure: 'route', dc: { de: 15, a: 80, kw: 150, prix: 0.59 },
  travail: { actif: false, prise: 'p74', heures: 7, prix: 0, jours: [1, 2, 3, 4, 5] },
  sim: { de: 20, a: 80, lieu: 'maison', dc: false, kw: 7.4, prix: 0.1589, rendAC: 88, rendDC: 95, moyenne: '' },
  bornes: { rayon: 10, kw: 22, cb: false, libre: false, de: 20, a: 80, prise: 'toutes', tri: 'dist' }, essenceL: 7, essencePrix: 1.9, kmAn: 15000, partMaison: 80, prixRoute: 0.55, kwhRoute: 100,
  coches: {}, revision: { date: '', km: 0 }, v2l: { w: 1000, h: 3, reserve: 30 }, sauve: '', garage: { l: 5, w: 2.5, h: 2 },
  vehicule: { nom: 'Renault Scenic E-Tech', finition: 'Techno, noir', cap: '', circulation: '', consoRef: '', pneus: '', pAv: '', pAr: '', saison: 'ete' },
  stats: { p: '12m', de: '', a: '' },
  reseaux: RESEAUX, favoris: [], habituels: [], charges: [], trajets: [], entretien: [], pneus: [], notes: [],
  avis: [], voyage: {}, enCharge: {}, garee: {}, rayon: { reserve: 10, allure: 'route', retour: false },
  releves: {}, supprimes: {},
};
export const LISTES_DATEES = ['charges', 'trajets', 'entretien', 'pneus', 'notes', 'habituels', 'avis'];
export const cleBorne = b => `b${Math.round(b.lat * 1e4)}_${Math.round(b.lon * 1e4)}`;
export const LIEUX = { maison: 'Maison', travail: 'Travail', borne: 'Borne publique' };

// Fusionne en gardant la forme attendue : un fichier importé abîmé ne peut pas casser l'application.
const objet = x => x && typeof x === 'object' && !Array.isArray(x);
const libre = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
function forme(d, x) {
  if (Array.isArray(d)) return Array.isArray(x) ? x : structuredClone(d);
  if (d && typeof d === 'object') { const r = {}; for (const k in d) r[k] = forme(d[k], x?.[k]); if (!Object.keys(d).length && objet(x)) for (const k of Object.keys(x)) if (libre(k)) r[k] = x[k]; return r; }
  if (d === null) return lieuOk(x) ? { nom: String(x.nom), lat: x.lat, lon: x.lon } : null;
  return typeof x === typeof d && (typeof x !== 'number' || Number.isFinite(x)) ? x : d;
}
const lieuOk = x => !!x && Number.isFinite(x.lat) && Number.isFinite(x.lon);
const nombre = x => Number.isFinite(x) && x >= 0;
const jourOk = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(+new Date(d + 'T12:00'));
const opt = (x, max = 1e7) => x !== '' && x != null && nombre(+x) && +x <= max ? +x : null; // nombre facultatif
const txt = (x, l = 200) => String(x ?? '').slice(0, l);
export const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Une ancienne ligne sans identifiant reçoit toujours le même : deux appareils ne la compteront pas deux fois.
const empreinte = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return 'a' + h.toString(36); };
const ouPar = c => LIEUX[c.ou] ? c.ou : /maison|domicile/i.test(c.lieu) ? 'maison' : /travail|boulot|bureau/i.test(c.lieu) ? 'travail' : 'borne';

const LIGNES = {
  charges: c => nombre(c.kwh) && nombre(c.euros) && jourOk(c.date) && { date: c.date, kwh: c.kwh, euros: c.euros, odo: opt(c.odo) || 0, lieu: txt(c.lieu, 60), ou: ouPar(c), de: opt(c.de, 100), a: opt(c.a, 100), minutes: opt(c.minutes, 1e4), note: txt(c.note) },
  trajets: t => jourOk(t.date) && C.ALLURES[t.allure] && Number.isFinite(t.temp) && (opt(t.conso, 100) || opt(t.km)) && { date: t.date, conso: opt(t.conso, 100), temp: t.temp, allure: t.allure, km: opt(t.km, 5000), minutes: opt(t.minutes, 1e4), de: txt(t.de, 60), a: txt(t.a, 60), estime: t.estime === true },
  entretien: e => jourOk(e.date) && { date: e.date, type: txt(e.type, 40) || 'Autre', km: opt(e.km), euros: opt(e.euros) || 0, note: txt(e.note, 500) },
  pneus: p => jourOk(p.date) && { date: p.date, km: opt(p.km), av: opt(p.av, 6), ar: opt(p.ar, 6), usure: opt(p.usure, 12) },
  notes: m => jourOk(m.date) && txt(m.texte, 2000).trim() && { date: m.date, texte: txt(m.texte, 2000) },
  avis: b => lieuOk(b) && jourOk(b.date) && { lat: b.lat, lon: b.lon, nom: txt(b.nom, 80), bon: b.bon === true, date: b.date },
  habituels: h => lieuOk(h.de) && lieuOk(h.a) && { de: forme(null, h.de), a: forme(null, h.a) },
};
function lignes(q, l) {
  const vus = new Set();
  return l.flatMap(x => {
    const r = objet(x) && LIGNES[q](x); if (!r) return [];
    let id = /^[\w-]{1,40}$/.test(x.id) ? x.id : empreinte(q + JSON.stringify(r));
    if (vus.has(id)) { if (x.id) return []; let i = 2; while (vus.has(`${id}-${i}`)) i++; id += '-' + i; }
    vus.add(id);
    return [{ id, maj: typeof x.maj === 'string' ? x.maj : '', ...r }];
  });
}
const bornePropre = f => ({ ...f, kw: +f.kw || 0, n: +f.n || 1, pay: +f.pay || 0, src: String(f.src), prises: (Array.isArray(f.prises) ? f.prises : []).filter(Array.isArray).map(p => [+p[0] || 0, +p[1] || 0, +p[2] || 1, Array.isArray(p[3]) ? p[3] : []]) });
const nums = (o, ...k) => objet(o) && k.every(c => Number.isFinite(o[c])), dateOk = d => typeof d === 'string' && !Number.isNaN(+new Date(d));
// Un voyage ou une recharge en cours abîmé est abandonné, jamais affiché à moitié.
function voyagePropre(v) {
  if (!nums(v, 'fait', 'use', 'minArret', 'minFin', 'socFin', 'temp') || !lieuOk(v.de) || !lieuOk(v.a) || !nums(v.base, 'km', 'soc') || !nums(v.pos, 'km', 'soc') || !C.ALLURES[v.allure] || (v.debut && !dateOk(v.debut))) return {};
  if (!Array.isArray(v.pts) || v.pts.length < 2 || !v.pts.every(p => Array.isArray(p) && p.length === 5 && p.every(Number.isFinite))) return {};
  if (!Array.isArray(v.arrets) || !v.arrets.every(a => lieuOk(a) && nums(a, 'km', 'arrivee', 'depart', 'minutes', 'euros') && (!a.secours || lieuOk(a.secours) && nums(a.secours, 'loin', 'soc')))) return {};
  const s = v.suivant ? voyagePropre(v.suivant) : null;
  return { ...v, debut: v.debut || '', via: lieuOk(v.via) && Number.isFinite(v.via.km) ? v.via : null, arrets: v.arrets.map(a => ({ ...bornePropre(a), secours: a.secours ? bornePropre(a.secours) : null })), suivant: s?.pts ? s : null };
}
const chargePropre = c => nums(c, 'kw', 'prix', 'fixe', 'heure', 'de', 'a', 'lu') && c.kw > 0 && nums(c.ref, 'soc') && dateOk(c.ref.date) && dateOk(c.debut) && LIEUX[c.ou] ? { ...c, nom: txt(c.nom, 60), dc: c.dc === true } : {};
export function charger(x) {
  const s = forme(DEFAUT, x);
  if (!x?.schema && x?.trajet?.quand) s.trajet.programme = true;
  s.schema = SCHEMA;
  for (const q of LISTES_DATEES) s[q] = lignes(q, s[q]);
  s.reseaux = s.reseaux.filter(r => r && typeof r.nom === 'string' && nombre(r.prix));
  s.favoris = s.favoris.filter(f => lieuOk(f) && typeof f.nom === 'string').map(bornePropre);
  s.voyage = voyagePropre(s.voyage); s.enCharge = chargePropre(s.enCharge); if (!C.ALLURES[s.rayon.allure]) s.rayon.allure = 'route'; s.trajet.personnes = C.borne(Math.round(s.trajet.personnes), 1, 5);
  const parmi = (o, k, l) => { if (!l.includes(o[k])) o[k] = k in DEFAUT ? DEFAUT[k] : o === s.trajet ? DEFAUT.trajet[k] : o === s.sim ? DEFAUT.sim[k] : o === s.bornes ? DEFAUT.bornes[k] : o === s.stats ? DEFAUT.stats[k] : o === s.travail ? DEFAUT.travail[k] : DEFAUT.vehicule[k]; };
  parmi(s, 'theme', ['auto', 'sombre', 'clair']); parmi(s, 'uconso', ['kwh100', 'kmkwh']);
  parmi(s.trajet, 'surPlace', ['non', ...Object.keys(C.PRISES)]); parmi(s.trajet, 'strategie', Object.keys(C.STRATEGIES)); parmi(s.trajet, 'conduite', Object.keys(C.CONDUITES));
  parmi(s.sim, 'lieu', ['maison', 'prise', 'travail', 'rapide', 'libre']); parmi(s.bornes, 'prise', ['toutes', 'ccs', 't2']); parmi(s.bornes, 'tri', ['dist', 'prix', 'temps']);
  parmi(s.stats, 'p', ['7j', '30j', '3m', '12m', 'libre']); parmi(s.travail, 'prise', Object.keys(C.PRISES)); parmi(s.vehicule, 'saison', ['ete', 'hiver', '4s']);
  s.travail.jours = s.travail.jours.filter(j => Number.isInteger(j) && j >= 0 && j < 7);
  if (!C.VERSIONS[s.version]) s.version = 'v25';
  s.garee = lieuOk(s.garee) && dateOk(s.garee.date) ? { lat: s.garee.lat, lon: s.garee.lon, prec: +s.garee.prec || 0, date: s.garee.date, note: txt(s.garee.note, 80) } : {};
  if (!/^\d\d:\d\d$/.test(s.trajet.repasH)) s.trajet.repasH = '12:30';
  s.trajet.repasMin = C.borne(s.trajet.repasMin, 20, 120);
  if (!/^\d\d:\d\d$/.test(s.heureDepart)) s.heureDepart = '08:00';
  if (!C.PRISES[s.prise]) s.prise = 'p74';
  if (!C.ALLURES[s.allure]) s.allure = 'route';
  s.soc = C.borne(s.soc, 0, 100); s.trajet.soc = C.borne(s.trajet.soc, 10, 100);
  s.tarif.plages = s.tarif.plages.filter(p => Array.isArray(p) && p.length === 2 && p.every(h => /^\d\d:\d\d$/.test(h)));
  if (!s.tarif.plages.length) s.tarif.plages = [['23:00', '07:00']];
  if (s.kms.length !== 7 || !s.kms.every(nombre)) s.kms = [...DEFAUT.kms];
  if (s.tarif.tempo.length !== 3 || !s.tarif.tempo.every(t => Array.isArray(t) && t.length === 2 && t.every(nombre))) s.tarif.tempo = structuredClone(DEFAUT.tarif.tempo);
  for (const k of Object.keys(s.releves)) { const r = s.releves[k]; if (!['soc', 'km'].includes(k) || !objet(r) || !nombre(r.v) || (k === 'soc' && r.v > 100) || Number.isNaN(+new Date(r.date)) || !'msce'.includes(r.type)) delete s.releves[k]; else s.releves[k] = { v: r.v, date: String(r.date), type: r.type, source: txt(r.source, 40) }; }
  for (const k of Object.keys(s.supprimes)) if (typeof s.supprimes[k] !== 'string') delete s.supprimes[k];
  return s;
}

// Un trajet dans un lien, pour passer d'un appareil à l'autre. Tout est après le # : rien n'est envoyé au serveur du site.
const PARTAGES = ['de', 'a', 'via', 'vitesse', 'charge', 'minArret', 'minFin', 'max', 'soc', 'pluie', 'coffre', 'programme', 'quand', 'retour', 'reste', 'surPlace', 'conduite', 'strategie', 'repas', 'repasH', 'repasMin', 'montagne'];
export const lienTrajet = t => encodeURIComponent(JSON.stringify(Object.fromEntries(PARTAGES.filter(k => JSON.stringify(t[k]) !== JSON.stringify(DEFAUT.trajet[k])).map(k => [k, t[k]]))));
export function lireLien(x) { // null si le lien est abîmé ; les valeurs passent par le même contrôle que la mémoire
  try {
    const o = JSON.parse(decodeURIComponent(x)); if (!lieuOk(o.de) || !lieuOk(o.a)) return null;
    const t = charger({ schema: SCHEMA, trajet: Object.fromEntries(PARTAGES.filter(k => Object.hasOwn(o, k)).map(k => [k, o[k]])) }).trajet;
    for (const [k, a, b] of [['vitesse', 90, 130], ['charge', 50, 500], ['minArret', 5, 30], ['minFin', 5, 60], ['max', 60, 100]]) t[k] = C.borne(t[k], a, b);
    for (const l of [t.de, t.a, t.via]) if (l) l.nom = l.nom.slice(0, 120);
    return Object.fromEntries(PARTAGES.map(k => [k, t[k]]));
  } catch { return null; }
}

// Réunit deux copies (iPhone et Mac) : aucune ligne perdue, aucune en double, une suppression reste une suppression.
export function fusionner(a, b) {
  a = charger(a); b = charger(b);
  const [vieux, neuf] = (a.maj || '') <= (b.maj || '') ? [a, b] : [b, a], s = structuredClone(neuf);
  s.supprimes = { ...vieux.supprimes };
  for (const [k, d] of Object.entries(neuf.supprimes)) if (!(s.supprimes[k] > d)) s.supprimes[k] = d;
  for (const q of LISTES_DATEES) {
    const m = new Map();
    for (const x of [...vieux[q], ...neuf[q]]) if (!m.has(x.id) || x.maj >= m.get(x.id).maj) m.set(x.id, x);
    s[q] = [...m.values()].filter(x => !(s.supprimes[x.id] >= x.maj));
  }
  const lieux = new Set(neuf.favoris.map(f => f.lat + ',' + f.lon));
  s.favoris = [...neuf.favoris, ...vieux.favoris.filter(f => !lieux.has(f.lat + ',' + f.lon))];
  s.coches = { ...vieux.coches, ...neuf.coches };
  for (const k of ['soc', 'km']) { const x = vieux.releves[k], y = neuf.releves[k]; if (x && (!y || x.date > y.date)) s.releves[k] = x; }
  if (s.releves.soc) s.soc = s.releves.soc.v;
  return s;
}
export const estCopie = x => objet(x) && Array.isArray(x.charges) && objet(x.tarif);

// ---------- Copies automatiques (IndexedDB) ----------
const base = () => new Promise((ok, non) => { const r = indexedDB.open('mon-scenic', 1); r.onupgradeneeded = () => r.result.createObjectStore('copies'); r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error); });
async function copies(mode, f) {
  const b = await base();
  try { return await new Promise((ok, non) => { const t = b.transaction('copies', mode), r = f(t.objectStore('copies')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => non(t.error); }); } finally { b.close(); }
}
export const listeCopies = async () => (await copies('readonly', s => s.getAllKeys())).sort().reverse();
export const lireCopie = k => copies('readonly', s => s.get(k));
export const effacerCopies = () => copies('readwrite', s => s.clear());
export async function copier(etat, cle, ecraser = false) { // une par jour, les 14 dernières
  const l = await listeCopies();
  if (!ecraser && l.includes(cle)) return;
  await copies('readwrite', s => { for (const k of l.slice(13)) s.delete(k); return s.put(JSON.stringify(etat), cle); });
}
