// Suivi d'un voyage et d'une recharge : calculs purs, testés par tests/voyage.test.mjs
import { MIN, REND_AC, REND_DC, au, borne, cumulDC } from './calc.js';

const entre = (l, x, c) => { // valeur de la colonne c au kilomètre x
  if (x <= l[0][0]) return l[0][c];
  const i = l.findIndex(p => p[0] >= x); if (i < 0) return l.at(-1)[c];
  const a = l[i - 1], b = l[i]; return a[c] + (b[c] - a[c]) * (x - a[0]) / (b[0] - a[0] || 1);
};
// Borne de secours : la première atteignable plus loin sur la route. null = il n'y en a pas.
export function secours(dispo, a, prof, mini = 3) {
  const ici = dispo.find(b => b.lat === a.lat && b.lon === a.lon)?.km ?? a.km;
  return dispo.filter(b => b.km > ici + .5).map(b => ({ ...b, loin: b.km - ici, soc: Math.floor(a.arrivee - (au(prof, a.km + b.km - ici, 'e') - au(prof, a.km, 'e')) - .25 * (b.ecart || 0)) }))
    .filter(b => b.soc >= mini).sort((x, y) => x.loin - y.loin)[0] || null;
}
const garde = ({ lat, lon, nom, reseau = '', adresse = '', kw, n, ccs, prises, pay, tarif, horaires, acces, maj, src, ouvert }) => ({ lat, lon, nom, reseau, adresse, kw, n, ccs, prises, pay, tarif, horaires, acces, maj, src, ouvert });
// Un sens du plan, réduit à ce qu'il faut pour rouler sans réseau. pts : [[km, % consommés, minutes, lon, lat]]
export function creerVoyage(X, o, allure, temp) {
  const pas = Math.max(1, X.prof.length / 300), pts = [[0, 0, 0, X.de.lon, X.de.lat]], r = (x, k) => Math.round(x * k) / k;
  for (let i = 0; i < X.prof.length; i += pas) { const s = X.prof[Math.floor(i)]; pts.push([r(s.km, 10), r(s.e, 100), r(s.t, 10), r(s.b[0], 1e4), r(s.b[1], 1e4)]); }
  const f = X.prof.at(-1); if (pts.at(-1)[0] < r(f.km, 10)) pts.push([r(f.km, 10), r(f.e, 100), r(f.t, 10), r(f.b[0], 1e4), r(f.b[1], 1e4)]);
  return { de: X.de, a: X.a, via: X.via || null, pts, arrets: X.p.arrets.map(a => ({ ...garde(a), km: a.km, arrivee: a.arrivee, depart: a.depart, minutes: a.minutes, euros: a.cout?.euros || 0, secours: a.secours ? { ...garde(a.secours), loin: a.secours.loin, soc: a.secours.soc } : null })), socFin: X.p.socFin, minArret: o.minArret, minFin: o.minFin, allure, temp, fait: 0, use: 0, debut: '', base: { km: 0, soc: X.soc }, pos: { km: 0, soc: X.soc } };
}
// Où en est-on : compare la batterie lue au plan, puis corrige la suite avec la vraie consommation.
export function suivi(v) {
  const { km, soc } = v.pos, e = x => entre(v.pts, x, 1), t = x => entre(v.pts, x, 2), total = v.pts.at(-1)[0], stop = v.arrets[v.fait] || null;
  const prevu = e(km) - e(v.base.km), mesure = prevu >= 4, f = mesure ? borne((v.base.soc - soc) / prevu, .6, 1.8) : 1; // trop tôt pour juger avant 4 % prévus
  const but = Math.max(km, stop ? stop.km : total), mini = stop ? v.minArret : v.minFin, arrivee = soc - (e(but) - e(km)) * f;
  const apres = v.arrets[v.fait + 1], besoin = stop ? Math.ceil((apres ? v.minArret : v.minFin) + (e(apres ? apres.km : total) - e(stop.km)) * f) : 0;
  return { stop, total, f, mesure, ecart: soc - (v.base.soc - prevu), arrivee, mini, etat: arrivee >= mini ? 'ok' : arrivee >= 3 ? 'juste' : 'non', km: but - km, minutes: t(but) - t(km), depasse: !!stop && km > stop.km + 3, jusqua: stop ? borne(Math.max(stop.depart, besoin), 0, 100) : 0, trop: besoin > 100 };
}
// Point du trajet le plus proche d'une position : { km, ecart } en km
export function surLaRoute(pts, { lat, lon }, distance) {
  let r = { km: 0, ecart: Infinity };
  for (const p of pts) { const d = distance([lon, lat], [p[3], p[4]]); if (d < r.ecart) r = { km: p[0], ecart: d }; }
  return r;
}

// Recharge en cours, estimée depuis le dernier niveau lu (ref). c : { dc, kw, prix, fixe, heure, de, a, debut, ref: { date, soc } }
export function enCours(c, car, maintenant = Date.now()) {
  const pct = 100 / car.cap, C = c.dc ? cumulDC(car, Math.min(150, c.kw)) : null, vit = Math.min(c.kw, car.ac) * REND_AC * pct / 60; // % par minute en lent
  const min = s => { if (!C) return s / vit; const i = Math.min(99, Math.floor(s)); return C[i] + (C[i + 1] - C[i]) * (s - i); }; // minutes de 0 à s %
  const ref = +new Date(c.ref.date), but = Math.max(c.a, c.ref.soc), quand = s => new Date(ref + (min(s) - min(c.ref.soc)) * MIN), passe = min(c.ref.soc) + Math.max(0, maintenant - ref) / MIN;
  let soc = passe * vit;
  if (C) { const i = C.findIndex(m => m > passe); soc = i < 0 ? 100 : i - 1 + (passe - C[i - 1]) / (C[i] - C[i - 1]); }
  soc = Math.min(but, soc);
  const kwh = s => Math.max(0, s - c.de) / pct / (c.dc ? REND_DC : REND_AC), fin = quand(but), depuis = d => Math.max(0, (d - new Date(c.debut)) / 36e5), euros = (s, d) => kwh(s) * c.prix + c.fixe + c.heure * depuis(d);
  return { soc, fin, finie: maintenant >= +fin, reste: Math.max(0, (fin - maintenant) / MIN), kwh: kwh(soc), euros: euros(soc, Math.min(maintenant, fin)), eurosFin: euros(but, fin), quand };
}
