// Calculs purs (aucun accès au réseau ni à la page) : testés par tests/calc.test.mjs

// Puissance de charge rapide à la borne (kW) tous les 10 % de batterie.
// 87 kWh : lecture de courbes publiées. 89 kWh : estimée pour retrouver les 28 min annoncées (15-80 %).
const COURBE_87 = [95, 140, 148, 140, 127, 107, 87, 67, 52, 32, 8];
const COURBE_89 = [100, 150, 150, 150, 150, 145, 125, 115, 75, 45, 9];

export const VERSIONS = {
  v24: { nom: '87 kWh, 7 kW (2024)', cap: 87, ac: 7.4, wltp: 625, v2l: false, courbe: COURBE_87 },
  v25: { nom: '87 kWh, 11 kW (2025)', cap: 87, ac: 11, wltp: 625, v2l: true, courbe: COURBE_87 },
  v26: { nom: '89 kWh, 11 kW (fin 2026)', cap: 89, ac: 11, wltp: 642, v2l: true, courbe: COURBE_89 },
};

export const PRISES = {
  p23: { nom: 'Prise classique', kw: 2.3 },
  p37: { nom: 'Prise renforcée', kw: 3.7 },
  p74: { nom: 'Borne 7,4 kW', kw: 7.4 },
  p11: { nom: 'Borne 11 kW', kw: 11 },
  p22: { nom: 'Borne 22 kW', kw: 22 },
};

export const REND_AC = 0.88;
export const REND_DC = 0.95;
export const MIN = 60000;
export const borne = (x, a, b) => Math.min(b, Math.max(a, x));

export function voiture(reglages) {
  const v = VERSIONS[reglages.version] || VERSIONS.v25;
  const cap = +reglages.vehicule?.cap; // capacité utile corrigée par l'utilisateur
  return { ...v, ac: reglages.ac22 ? 22 : v.ac, cap: cap >= 40 && cap <= 120 ? cap : v.cap };
}

// ---------- Consommation ----------
// Modèle physique (air + pneus + chauffage), calé sur des essais : ~15 à 90, ~19 à 110, ~24 kWh/100 km à 130 km/h.
export function conso(v, o = {}) {
  const { temp = 20, charge = 100, pluie = false, coffre = false, vent = 0, calage = 1 } = o;
  const masse = 1900 + charge;
  const vms = v / 3.6, air = Math.max(0, vms + vent);
  const rho = 1.204 * 293 / (273 + temp);
  const aero = 0.5 * rho * 0.74 * (coffre ? 1.25 : 1) * air * air;
  const pneus = masse * 9.81 * 0.0095 * (1 + 0.007 * Math.max(0, 20 - temp)) * (pluie ? 1.2 : 1);
  const arrets = v < 60 ? 144 * (60 - v) / 25 : 0; // démarrages et freinages en ville, en newtons
  const confort = 0.5 + 0.08 * Math.max(0, 20 - temp) + 0.07 * Math.max(0, temp - 25); // kW
  const whKm = (aero + pneus + Math.min(arrets, 170)) / 3.6 / 0.9 + confort * 1000 / Math.max(v, 10);
  return whKm / 10 * calage; // kWh/100 km
}
export const ALLURES = { ville: 40, route: 80, voie: 110, auto: 130 };
export const autonomie = (cap, soc, c) => Math.max(0, cap * soc / 100 / c * 100);

// ---------- Recharge rapide ----------
export function puissanceDC(courbe, soc, max = 150, froid = 1) {
  const i = borne(Math.floor(soc / 10), 0, 9), f = soc / 10 - i;
  return Math.min(max, (courbe[i] + (courbe[i + 1] - courbe[i]) * f) * froid);
}
// Minutes cumulées pour aller de 0 à s %
export function cumulDC(car, max = 150, froid = 1) {
  const c = [0];
  for (let s = 0; s < 100; s++) c.push(c[s] + car.cap / 100 / (puissanceDC(car.courbe, s + 0.5, max, froid) * REND_DC) * 60);
  return c;
}
export function minutesDC(car, a, b, max, froid) {
  if (b <= a) return 0;
  const c = cumulDC(car, max, froid);
  return c[Math.round(b)] - c[Math.round(a)];
}

// ---------- Prix de l'électricité à la maison ----------
const enMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export function dansPlage(date, plages) {
  const m = date.getHours() * 60 + date.getMinutes();
  return plages.some(([d, f]) => { const a = enMin(d), b = enMin(f); return a <= b ? m >= a && m < b : m >= a || m < b; });
}
export const jourLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function prixMaison(tarif, tempo = {}) {
  return date => {
    if (tarif.contrat === 'base') return tarif.base;
    if (tarif.contrat === 'tempo') { // la couleur change à 6 h, heures creuses 22 h - 6 h
      const code = tempo[jourLocal(new Date(+date - 6 * 3600e3))] || 1;
      const t = tarif.tempo[code - 1] || tarif.tempo[0];
      return dansPlage(date, [['22:00', '06:00']]) ? t[0] : t[1];
    }
    return dansPlage(date, tarif.plages) ? tarif.hc : tarif.hp;
  };
}

// ---------- Plan de recharge à la maison ----------
// Une seule plage continue, car la voiture se programme avec une heure de début.
export function planMaison({ car, maintenant, depart, soc, cible, kw, prix, eco = true }) {
  const p = Math.min(kw, car.ac);
  const besoin = Math.max(0, cible - soc) / 100 * car.cap / REND_AC; // kWh pris au compteur
  const duree = besoin / p * 60 * MIN;
  const t0 = +maintenant, fin = +depart, pas = 5 * MIN;
  if (fin <= t0) return { erreur: 'Le départ doit être dans le futur.' };
  if (!besoin) return { rien: true, soc };
  const possible = Math.min(duree, fin - t0);
  const cout = debut => {
    let c = 0;
    for (let t = debut; t < debut + possible; t += pas) c += prix(new Date(t)) * p * Math.min(pas, debut + possible - t) / 3600e3;
    return c;
  };
  let debut = t0, euros = cout(t0);
  const immediat = euros;
  if (eco) for (let t = Math.ceil(t0 / pas) * pas; t + possible <= fin; t += pas) {
    const c = cout(t);
    if (c < euros - 1e-6) { euros = c; debut = t; }
  }
  return {
    debut: new Date(debut), fin: new Date(debut + possible), minutes: possible / MIN, kw: p, kwh: p * possible / 3600e3,
    euros, economie: immediat - euros, assez: duree <= fin - t0,
    socFin: Math.min(cible, soc + p * possible / 3600e3 * REND_AC / car.cap * 100),
  };
}

// Semaine : chaque soir, faut-il brancher pour rouler demain sans passer sous la réserve ?
export function planSemaine({ car, soc, kms, consoMoy, reserve = 20, plafond = 80, travail = [] }) {
  const jours = [];
  for (let i = 0; i < kms.length; i++) {
    const pct = kms[i] * consoMoy / car.cap;
    const matin = soc;
    let branche = null;
    if (soc - pct < reserve) {
      const cible = borne(Math.ceil(Math.max(plafond, pct + reserve)), plafond, 100);
      if (cible > soc) { branche = { de: soc, a: cible }; soc = cible; }
    }
    // Au travail : branchée entre l'aller et le retour, jusqu'au plafond. travail[i] = % qu'on peut y reprendre.
    const surPlace = Math.min(travail[i] || 0, Math.max(0, plafond - (soc - pct / 2)));
    const fin = soc - pct + surPlace;
    jours.push({ km: kms[i], travail: surPlace, matin, branche, depart: soc, fin: Math.max(0, fin), borneEnRoute: fin < Math.min(reserve, 10) });
    soc = Math.max(0, fin);
  }
  return jours;
}

// ---------- Géométrie ----------
export function km(a, b) { // [lon, lat]
  const r = Math.PI / 180, x = (b[0] - a[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), y = (b[1] - a[1]) * r;
  return Math.hypot(x, y) * 6371;
}
export function cap(a, b) {
  const r = Math.PI / 180;
  return (Math.atan2((b[0] - a[0]) * Math.cos((a[1] + b[1]) / 2 * r), b[1] - a[1]) / r + 360) % 360;
}

// Découpe l'itinéraire OSRM en tronçons d'environ 1 km avec vitesse moyenne.
export function troncons(route) {
  const pts = route.geometry.coordinates, out = [];
  let i = 0, cumul = 0;
  route.legs.forEach((leg, l) => {
    const { distance, duration } = leg.annotation;
    let d = 0, t = 0, de = pts[i];
    distance.forEach((m, k) => {
      d += m; t += duration[k]; i++;
      if (d >= 1000 || k === distance.length - 1) {
        if (d > 0) { cumul += d / 1000; out.push({ leg: l, d: d / 1000, v: t ? d / t * 3.6 : 50, a: de, b: pts[i], km: cumul }); }
        d = 0; t = 0; de = pts[i];
      }
    });
  });
  return out;
}

// Ajoute énergie (% batterie) et temps (min) cumulés. alti : fonction km -> mètres ou null ; meteo : fonction fraction -> {temp, vent, dir}
export function profil(tr, car, o, meteo = () => ({}), alti = () => null) {
  const total = tr.length ? tr[tr.length - 1].km : 0;
  const masse = 1900 + (o.charge ?? 100);
  let e = 0, t = 0;
  return tr.map(s => {
    const w = meteo(total ? s.km / total : 0);
    // OSRM compte 80 % de la vitesse limite : on retrouve la vitesse réelle hors ville.
    const libre = s.v >= 60, v = libre ? Math.min(s.v / 0.8, o.vitesse) : s.v;
    const vent = w.vent ? w.vent * 0.6 * Math.cos((w.dir - cap(s.a, s.b)) * Math.PI / 180) : 0; // 0,6 : vent plus faible au ras du sol
    let kwh = (o.fixe || conso(v, { ...o, temp: o.temp ?? w.temp ?? 15, vent })) * s.d / 100;
    const h1 = alti(s.km - s.d), h2 = alti(s.km);
    if (h1 != null && h2 != null) { const j = masse * 9.81 * (h2 - h1) / 3.6e6; kwh += j > 0 ? j / 0.9 : j * 0.8; }
    e += kwh / car.cap * 100;
    t += s.d / (libre ? v * 0.93 : v) * 60;
    return { ...s, e, t };
  });
}
export function au(prof, x, c) {
  if (x <= 0 || !prof.length) return 0;
  let a = 0, b = prof.length - 1;
  while (a < b) { const m = (a + b) >> 1; prof[m].km < x ? a = m + 1 : b = m; }
  return prof[a][c];
}

// Meilleure suite d'arrêts (temps total minimal). bornes : [{km, kw, n, ecart}]
export function planArrets(prof, car, bornes, o) {
  const { soc, minArret = 10, minFin = 15, max = 80, froid = 1, tous = false, penalite = 0, minParEuro = 0 } = o;
  const fin = prof[prof.length - 1];
  const N = [{ km: 0 }, ...[...bornes].sort((a, b) => a.km - b.km), { km: fin.km }];
  const E = N.map(n => au(prof, n.km, 'e')), T = N.map(n => au(prof, n.km, 't'));
  const arr = N.map(() => new Float64Array(101).fill(Infinity)), de = N.map(() => new Array(101));
  const courbes = {};
  for (let i = 0; i < N.length - 1; i++) {
    const part = new Float64Array(101).fill(Infinity), src = new Array(101);
    if (!i) { part[Math.floor(soc)] = 0; }
    else {
      const p = Math.min(150, N[i].kw), C0 = courbes[p] ||= cumulDC(car, p, froid), x = N[i].px;
      // minParEuro : combien de minutes on accepte de perdre pour économiser 1 €
      const C = minParEuro && x ? C0.map((m, b) => m * (1 + minParEuro * x.heure / 60) + minParEuro * x.kwh * b / 100 * car.cap / REND_DC) : C0;
      const frais = 6 + penalite + (minParEuro && x ? minParEuro * x.fixe : 0) + (N[i].n < 4 ? 6 : 0) + 2 * (N[i].ecart || 0);
      let best = Infinity, ba = 0;
      for (let b = 0; b <= Math.max(max, 0); b++) {
        if (best < Infinity) { part[b] = best + C[b] + frais; src[b] = ba; }
        const x = arr[i][b] - C[b];
        if (x < best) { best = x; ba = b; }
      }
    }
    const jFin = tous ? i + 1 : N.length - 1;
    for (let j = i + 1; j <= jFin; j++) {
      const du = E[j] - E[i], mini = j === N.length - 1 ? minFin : minArret;
      for (let b = 0; b <= 100; b++) {
        if (part[b] === Infinity) continue;
        const s = Math.min(100, Math.floor(b - du + 1e-9));
        if (s < mini) continue;
        const t = part[b] + T[j] - T[i];
        if (t < arr[j][s]) { arr[j][s] = t; de[j][s] = { i, b, a: src[b] }; }
      }
    }
  }
  const last = N.length - 1;
  let s = -1;
  for (let k = 0; k <= 100; k++) if (arr[last][k] < Infinity && (s < 0 || arr[last][k] < arr[last][s])) s = k;
  if (s < 0) return null;
  const arrets = [], socFin = s;
  for (let j = last, d = de[j][s]; d && d.i > 0; d = de[j][s]) {
    const n = N[d.i], C = courbes[Math.min(150, n.kw)];
    arrets.unshift({ ...n, arrivee: d.a, depart: d.b, minutes: C[d.b] - C[d.a], kwh: (d.b - d.a) / 100 * car.cap / REND_DC });
    j = d.i; s = d.a;
  }
  const charge = arrets.reduce((x, a) => x + a.minutes, 0);
  return { arrets, socFin, charge, route: fin.t, total: fin.t + charge + arrets.length * 6 };
}

// Même calcul avec une pause repas : une borne est imposée vers l'heure voulue, on y charge pendant tout le repas.
// repas : { vers, duree, marge } en minutes après le départ. Une borne marquée repas est reprise telle quelle (vérification des détours).
export function planRepas(prof, car, bornes, o, { vers, duree, marge = 60 }) {
  const l = [...bornes].sort((a, b) => a.km - b.km), max = o.max ?? 80, fixe = l.findIndex(b => b.repas); let top = null;
  l.forEach((b, i) => {
    if (fixe >= 0 ? i !== fixe : b.km < 5 || Math.abs(au(prof, b.km, 't') - vers) > marge + 120) return;
    const k = prof.findIndex(s => s.km >= b.km); if (k < 1 || k > prof.length - 2) return;
    const x = planArrets(prof.slice(0, k + 1), car, l.slice(0, i), { ...o, minFin: o.minArret ?? 10 }); if (!x) return;
    const ecart = x.total - vers; if (fixe < 0 && Math.abs(ecart) > marge) return;
    const { km, e, t } = prof[k], suite = prof.slice(k + 1).map(s => ({ ...s, km: s.km - km, e: s.e - e, t: s.t - t })), apres = l.slice(i + 1).map(s => ({ ...s, km: Math.max(0, s.km - km) }));
    const C = cumulDC(car, Math.min(150, b.kw), o.froid ?? 1);
    let d = x.socFin; while (d < max && C[d + 1] - C[x.socFin] <= duree) d++;
    for (let y; d <= Math.max(max, x.socFin); d++) if ((y = planArrets(suite, car, apres, { ...o, soc: d }))) {
      const minutes = C[d] - C[x.socFin], pause = Math.max(0, duree - minutes), charge = x.charge + minutes + y.charge, total = x.total + 6 + minutes + pause + y.total;
      const note = total + 20 * (x.arrets.length + y.arrets.length) /* plutôt manger 20 min plus tôt que s'arrêter deux fois */ + Math.abs(ecart) / 2 + 2 * (b.ecart || 0) + (b.resto === false ? 40 : 0);
      if (!top || note < top.note) top = { note, socFin: y.socFin, charge, pause, route: prof.at(-1).t, total, arrets: [...x.arrets, { ...b, repas: true, arrivee: x.socFin, depart: d, minutes, pause, kwh: (d - x.socFin) / 100 * car.cap / REND_DC }, ...y.arrets.map(a => ({ ...a, km: a.km + km }))] };
      break;
    }
  });
  return top;
}

// ---------- Bornes (données publiques parfois mal remplies) ----------
export const vrai = x => /^(true|1|oui)$/i.test(String(x ?? ''));
export const normKw = p => { p = Number(p) || 0; return p > 1000 ? p / 1000 : p; };
export function nettoieBornes(lignes) {
  const m = new Map();
  for (const l of lignes) {
    const lat = +l.consolidated_latitude, lon = +l.consolidated_longitude, kw = normKw(l.p);
    if (!lat || !lon || kw < 1 || kw > 600) continue;
    const cle = `${lat.toFixed(3)},${lon.toFixed(3)},${(l.nom_enseigne || '').toLowerCase()}`;
    const x = m.get(cle);
    if (x) { x.n += l.n; x.kw = Math.max(x.kw, kw); x.ccs ||= vrai(l.prise_type_combo_ccs); x.pay |= vrai(l.paiement_cb) ? 1 : 0; x.tarif ||= l.tarification; if (l.maj > x.maj) x.maj = l.maj; }
    else m.set(cle, { lat, lon, kw, n: l.n || 1, ccs: vrai(l.prise_type_combo_ccs), nom: l.nom_station || 'Station', reseau: l.nom_enseigne || l.nom_operateur || '', adresse: l.adresse_station || '', tarif: l.tarification, horaires: l.horaires, pay: vrai(l.paiement_cb) ? 1 : 0, acces: l.condition_acces, maj: l.maj || '' });
  }
  return [...m.values()];
}
// Fichiers préparés par outils/bornes.py (même ordre que court()). prises : [kW, CCS, nombre, identifiants]
export function decode([lat, lon, prises, nom, reseau, adresse, tarif, horaires, pay, acces, maj, src, ouvert]) {
  const dc = prises.filter(p => p[1]), ici = dc.length ? dc : prises;
  return { lat, lon, prises, kw: Math.max(...ici.map(p => p[0])), n: ici.reduce((s, p) => s + p[2], 0), ccs: !!dc.length, nom: nom || 'Station', reseau, adresse, tarif, horaires, pay, acces, maj, src, ouvert };
}
// État en direct des points qui servent au Scenic (Combo s'il y en a, sinon Type 2). etats : Map identifiant -> [état, occupation, date]
export function enDirect(b, etats) {
  const ids = (b.prises || []).filter(p => !!p[1] === b.ccs).flatMap(p => p[3] || []), r = { libres: 0, occupes: 0, pannes: 0, connus: 0, total: b.n, date: '' };
  for (const id of ids) {
    const e = etats.get(id); if (!e) continue;
    if (e[0] === 'hors_service') r.pannes++; else if (e[1] === 'libre') r.libres++; else if (e[1] === 'occupe' || e[1] === 'reserve') r.occupes++; else continue;
    r.connus++; if (e[2] > r.date) r.date = e[2];
  }
  return r.connus ? r : null;
}
export function lireEtats(csv) {
  const m = new Map(), l = csv.split('\n');
  for (let i = 1; i < l.length; i++) { const c = l[i].split(',', 4); if (c.length === 4) m.set(c[0], [c[1], c[2], c[3]]); }
  return m;
}
// Prix lisible dans le texte libre des opérateurs : { kwh, fixe, heure } ou null.
export function prixTarif(texte) {
  const t = String(texte || '').toLowerCase().replace(/\x80| ?eur\b/g, '€').replace(/\/ ?1 ?kwh/g, '/kwh').replace(/(\d),(\d)/g, '$1.$2');
  if (/^gratuit/.test(t)) return { kwh: 0, fixe: 0, heure: 0 };
  const lit = r => [...t.matchAll(r)].map(m => +m[1]);
  let kwh = [...lit(/(\d+(?:\.\d+)?) ?(?:€|e\b|euros?)? ?(?:ttc|ht)? ?(?:\/|par|du) ?kwh/g), ...lit(/(\d+(?:\.\d+)?) ?cts? ?\/ ?kwh/g).map(x => x > 1.5 ? x / 100 : x)];
  if (!kwh.length && /^0\.\d+$/.test(t.trim())) kwh = [+t];
  kwh = kwh.filter(x => x >= 0.05 && x <= 1.5);
  if (!kwh.length) return null;
  // Beaucoup d'opérateurs publient sans la TVA : 0,3333 € devient 0,40 € et 0,4167 € devient 0,50 €.
  const p = Math.max(...kwh), net = (x, k) => Math.abs(x * k - Math.round(x * k)) < 0.06;
  const ht = /\bht\b/.test(t) && !/ttc/.test(t) || !net(p, 100) && (net(p * 1.2, 100) || net(p * 1.2, 1000));
  const k = ht ? 1.2 : 1, max = r => Math.max(0, ...lit(r)) * k;
  return { kwh: p * k, fixe: max(/prix de départ (\d+(?:\.\d+)?) ?€/g) || max(/^[^\d]*(\d+(?:\.\d+)?) ?€ ?\+/g), heure: max(/(\d+(?:\.\d+)?) ?€? par heure de charge/g) };
}
// Ce que donne une borne pour cette voiture, de a à b % : { kw, minutes, kwh, euros, sur }
export function charge(b, car, de, a, reseaux, froid = 1) {
  const kw = b.ccs ? Math.min(150, b.kw) : Math.min(car.ac, b.kw || car.ac), pris = Math.max(0, a - de) / 100 * car.cap;
  const kwh = pris / (b.ccs ? REND_DC : REND_AC), minutes = a <= de ? 0 : b.ccs ? minutesDC(car, de, a, kw, froid) : kwh / kw * 60;
  const p = tarifBorne(b, reseaux);
  return { kw, minutes, kwh, euros: p.kwh * kwh + p.fixe + p.heure * minutes / 60, prix: p.kwh, sur: p.sur };
}
export function tarifBorne(b, reseaux) {
  const t = b.pay & 16 && !b.tarif ? { kwh: 0, fixe: 0, heure: 0 } : prixTarif(b.tarif);
  return t ? { ...t, sur: true } : { kwh: prixReseau(b, reseaux), fixe: 0, heure: 0, sur: false };
}
export const PRIX_AC = 0.45; // prix courant supposé d'une borne lente dont le tarif n'est pas publié
export function prixReseau(b, reseaux) {
  if (!b.ccs) return PRIX_AC;
  const e = `${b.reseau} ${b.nom}`.toLowerCase(), r = reseaux.find(r => r.nom.trim() && e.includes(r.nom.trim().toLowerCase().split(' ')[0]));
  return (r || reseaux.find(r => r.nom === 'Autre borne rapide'))?.prix ?? 0.59;
}
// Comment payer. cb : 'oui', 'probable', 'non', 'inconnu'
export function paiement(b) {
  const p = b.pay || 0;
  if (p & 16 && !(p & 1)) return { cb: 'oui', court: 'Gratuit', texte: 'Déclarée gratuite. Un badge ou une appli peut quand même être demandé pour démarrer.' };
  if (p & 1) return { cb: 'oui', court: 'Carte bancaire acceptée', texte: 'Tu peux payer par carte bancaire, sans badge ni abonnement.' };
  if (/tesla/i.test(`${b.reseau} ${b.nom}`)) return { cb: 'non', court: 'Appli Tesla', texte: 'On paie dans l’appli Tesla, avec ta carte bancaire enregistrée dedans. Pas d’abonnement obligatoire. Crée ton compte avant de partir.' };
  if (p & 32) return { cb: 'probable', court: 'Carte bancaire probable', texte: 'Borne rapide récente : l’Europe y impose le paiement par carte bancaire. L’opérateur ne l’a pas confirmé dans sa fiche, garde un badge avec toi.' };
  if (p & 4) return { cb: 'non', court: 'QR code ou appli', texte: 'Pas d’abonnement obligatoire : scanne le QR code de la borne, ou utilise l’appli, et paie avec ta carte bancaire en ligne. Un badge multi-réseaux marche souvent aussi.' };
  if (p & 8) return { cb: 'non', court: 'Badge ou appli', texte: 'Il faut un badge de recharge (Chargemap, Mobilize Charge Pass, celui du réseau…) ou l’appli de l’opérateur.' };
  return { cb: 'inconnu', court: 'Paiement non indiqué', texte: 'L’opérateur ne dit pas comment payer. Garde un badge multi-réseaux avec toi.' };
}
// Garde les bornes proches de la route (cases d'environ 5 km), avant le calcul exact.
export function presDeRoute(bornes, tr) {
  const c = new Set(), k = (lon, lat) => Math.round(lat * 20) * 10000 + Math.round(lon * 14);
  for (const s of tr) for (const i of [-.05, 0, .05]) for (const j of [-.0715, 0, .0715]) c.add(k(s.b[0] + j, s.b[1] + i));
  return bornes.filter(b => c.has(k(b.lon, b.lat)));
}

// Place les bornes le long du trajet, garde les 5 meilleures par tranche de 12 km.
export function surTrajet(bornes, tr, maxEcart = 2.5) {
  const cases = {};
  for (const b of bornes) {
    let best = Infinity, x = 0;
    for (const s of tr) { const d = km([b.lon, b.lat], s.b); if (d < best) { best = d; x = s.km; } }
    if (best > maxEcart) continue;
    (cases[Math.floor(x / 12)] ||= []).push({ ...b, km: x, ecart: best });
  }
  const note = b => Math.min(b.kw, 150) / 10 + Math.min(b.n, 8) - 3 * b.ecart;
  return Object.values(cases).flatMap(l => l.sort((a, b) => note(b) - note(a)).slice(0, 5));
}

// ---------- Carnet ----------
export function bilan(charges, r) {
  const kwh = charges.reduce((s, c) => s + c.kwh, 0), euros = charges.reduce((s, c) => s + c.euros, 0);
  const tri = [...charges].sort((a, b) => (a.date || '').localeCompare(b.date || '')), od = tri.filter(c => c.odo > 0);
  const dist = od.length > 1 ? Math.max(0, od[od.length - 1].odo - od[0].odo) : 0;
  // La première recharge connue a payé les kilomètres d'avant : on ne la compte pas.
  const apres = od.length > 1 ? tri.slice(tri.indexOf(od[0]) + 1, tri.indexOf(od[od.length - 1]) + 1) : [], eDist = apres.reduce((s, c) => s + c.euros, 0), kDist = apres.reduce((s, c) => s + c.kwh, 0);
  return {
    kwh, euros, dist, prixMoyen: kwh ? euros / kwh : 0,
    euros100: dist ? eDist / dist * 100 : null, conso: dist ? kDist / dist * 100 : null,
    economie: dist ? dist / 100 * r.essenceL * r.essencePrix - eDist : null,
  };
}
export function calage(trajets) { // 8 derniers trajets, selon leur distance ; 30 km de conduite moyenne amortissent les tout premiers
  const l = trajets.filter(t => t.conso > 0 && !t.estime).sort((a, b) => (a.date || '').localeCompare(b.date || '')).slice(-8).map(t => [t.conso / conso(ALLURES[t.allure], { temp: t.temp }), borne(t.km || 30, 1, 200)]);
  const p = l.reduce((s, x) => s + x[1], 30);
  return l.length ? borne((l.reduce((s, x) => s + x[0] * x[1], 30)) / p, 0.75, 1.35) : 1;
}

// ---------- Stratégies de trajet ----------
export const STRATEGIES = {
  rapide: { nom: 'Le plus rapide', d: 'Durée totale la plus courte', regle: () => ({}) },
  eco: { nom: 'Le plus économique', d: '110 km/h au plus, bornes les moins chères', vitesse: 110, regle: () => ({ minParEuro: 6 }) },
  arrets: { nom: 'Le moins d’arrêts', d: 'Charges plus longues, jusqu’à 95 %', regle: o => ({ penalite: 60, max: Math.max(o.max, 95) }) },
};
export const CONDUITES = { douce: { nom: 'Souple', f: 0.94 }, normale: { nom: 'Normale', f: 1 }, vive: { nom: 'Dynamique', f: 1.1 } };
// Niveau de batterie le long d'un trajet : [[km, %]], avec une marche verticale à chaque recharge.
export function courbeBatterie(prof, arrets, soc) {
  const pts = [[0, soc]]; let base = soc, i = 0;
  for (const s of prof) {
    while (i < arrets.length && s.km > arrets[i].km + 1e-6) { const a = arrets[i++]; pts.push([a.km, a.arrivee], [a.km, a.depart]); base = a.depart + au(prof, a.km, 'e'); }
    pts.push([s.km, Math.max(0, base - s.e)]);
  }
  return pts;
}

// ---------- Simulateur de recharge ----------
// Lente (AC) : puissance constante limitée par le chargeur. Rapide (DC) : courbe de la voiture, ou puissance moyenne choisie.
export function simule({ car, de, a, kw, dc = false, prix = 0, rend = dc ? REND_DC : REND_AC, moyenne = 0 }) {
  const pct = Math.max(0, a - de), batterie = pct / 100 * car.cap, kwh = batterie / rend, max = dc ? Math.min(150, kw) : Math.min(kw, car.ac);
  let h = 0;
  if (moyenne > 0) h = kwh / Math.min(moyenne, max);
  else if (!dc) h = kwh / max;
  else for (let s = de; s < a; s++) { const d = Math.min(1, a - s); h += d / 100 * car.cap / rend / puissanceDC(car.courbe, s + d / 2, max); }
  return { batterie, kwh, minutes: h * 60, euros: kwh * prix, moyenne: h ? kwh / h : 0, max, pertes: kwh - batterie };
}
