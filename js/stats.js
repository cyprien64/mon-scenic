// Statistiques : fonctions pures sur les recharges, trajets et kilométrages notés.
import { bilan, jourLocal, REND_AC, REND_DC } from './calc.js';

const J = 864e5, d = s => new Date(s + 'T12:00'), plus = (s, n) => { const x = d(s); x.setDate(x.getDate() + n); return jourLocal(x); };
export function periode({ p, de, a }, auj = jourLocal(new Date())) {
  if (p === 'libre') { const f = a || auj, x = de || plus(f, -30); return x <= f ? { debut: x, fin: f } : { debut: f, fin: x }; }
  if (p === '7j' || p === '30j') return { debut: plus(auj, p === '7j' ? -6 : -29), fin: auj };
  const x = d(auj); x.setDate(1); x.setMonth(x.getMonth() - (p === '3m' ? 2 : 11));
  return { debut: jourLocal(x), fin: auj };
}
// Tous les kilométrages connus du compteur, dans l'ordre, sans retour en arrière.
export function compteur(j) {
  const l = [...j.charges.map(c => [c.date, c.odo]), ...j.entretien.map(e => [e.date, e.km]), ...j.pneus.map(p => [p.date, p.km])];
  if (j.releves?.km) l.push([jourLocal(new Date(j.releves.km.date)), j.releves.km.v]);
  const r = [];
  for (const [date, km] of l.filter(x => x[1] > 0).sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1])) if (!r.length || km >= r.at(-1).km) r.push({ date, km });
  return r;
}
export function kmEntre(od, debut, fin) {
  if (od.length < 2 || od[0].date > fin || od.at(-1).date < debut) return null;
  const au = s => {
    if (s <= od[0].date) return od[0].km;
    const i = od.findIndex(o => o.date > s); if (i < 0) return od.at(-1).km;
    const a = od[i - 1], b = od[i]; return a.km + (b.km - a.km) * (d(s) - d(a.date)) / (d(b.date) - d(a.date));
  };
  return Math.max(0, au(fin) - au(plus(debut, -1)));
}
const somme = (l, f) => l.reduce((s, x) => s + f(x), 0);
// Moyenne pondérée par les kilomètres ; un trajet sans distance compte pour 1.
export const consoTrajets = l => { const t = l.filter(x => x.conso > 0 && !x.estime), p = somme(t, x => x.km || 1); return p ? somme(t, x => x.conso * (x.km || 1)) / p : null; };

export function resume(j, { debut, fin }, reglages) {
  const dans = x => x.date >= debut && x.date <= fin, ch = j.charges.filter(dans), tr = j.trajets.filter(dans), en = j.entretien.filter(dans);
  const b = bilan(ch, reglages), odo = kmEntre(compteur(j), debut, fin), kmTr = somme(tr, t => t.km || 0);
  const km = odo || kmTr, voiture = consoTrajets(tr), euros = b.euros;
  const conso = voiture ?? b.conso;
  // Coût aux 100 km : mesuré entre deux pleins notés avec le kilométrage, sinon estimé depuis la consommation.
  const mesure = b.euros100 != null, cout100 = mesure ? b.euros100 : voiture && b.prixMoyen ? voiture / REND_AC * b.prixMoyen : null;
  const essence100 = reglages.essenceL * reglages.essencePrix;
  return {
    charges: ch, trajets: tr, km, kmSource: odo ? 'compteur' : 'trajets', conso, consoSource: voiture != null ? 'trajets' : 'recharges', kwh: b.kwh, euros, prixMoyen: b.prixMoyen,
    cout100, coutMesure: mesure, economie: cout100 != null && km ? (essence100 - cout100) * km / 100 : null, essence100, entretien: somme(en, e => e.euros),
    lieux: Object.fromEntries(['maison', 'travail', 'borne'].map(k => [k, { euros: somme(ch.filter(c => c.ou === k), c => c.euros), kwh: somme(ch.filter(c => c.ou === k), c => c.kwh) }])),
  };
}
// Découpe la période : par jour jusqu'à 10 jours, par semaine jusqu'à 60, sinon par mois.
export function tranches({ debut, fin }) {
  const n = Math.round((d(fin) - d(debut)) / J) + 1, r = [];
  if (n <= 60) { const pas = n <= 10 ? 1 : 7; for (let x = debut; x <= fin; x = plus(x, pas)) { const f = plus(x, pas - 1); r.push({ debut: x, fin: f < fin ? f : fin, nom: d(x).toLocaleDateString('fr-FR', { day: 'numeric', month: pas === 1 ? 'numeric' : 'short' }) }); } return r; }
  for (let x = debut; x <= fin;) { const m = d(x), f0 = jourLocal(new Date(m.getFullYear(), m.getMonth() + 1, 0, 12)), f = f0 < fin ? f0 : fin; r.push({ debut: x, fin: f, nom: m.toLocaleDateString('fr-FR', { month: 'short' }) + (n > 366 ? ' ' + String(m.getFullYear()).slice(2) : '') }); x = plus(f, 1); }
  return r;
}
export function parTranche(j, p, reglages) { return tranches(p).map(t => ({ ...t, ...resume(j, t, reglages) })); }
export function parRoute(trajets) {
  return [['ville', 'Ville', ['ville']], ['route', 'Route', ['route']], ['auto', 'Autoroute', ['voie', 'auto']]].map(([k, nom, l]) => { const t = trajets.filter(x => l.includes(x.allure) && x.conso > 0 && !x.estime); return { k, nom, conso: consoTrajets(t), nb: t.length, km: somme(t, x => x.km || 0) }; });
}
// Capacité estimée d'après les recharges notées avec leur niveau de départ et d'arrivée. Il en faut 3 d'au moins 30 %.
export function sante(charges, neuve) {
  const l = charges.filter(c => c.de != null && c.a - c.de >= 30 && c.kwh > 0 && (c.ou !== 'borne' || c.minutes > 0)) /* sans durée, on ignore si la borne était rapide */.map(c => {
    const dc = c.ou === 'borne' && c.kwh / (c.minutes / 60) > 23; // plus de 23 kW : borne rapide
    return { date: c.date, dc, cap: c.kwh * (dc ? REND_DC : REND_AC) / (c.a - c.de) * 100 };
  }).filter(x => x.cap > neuve * .5 && x.cap < neuve * 1.3).sort((a, b) => a.date.localeCompare(b.date)).slice(-12);
  if (l.length < 3) return { nb: l.length };
  const t = l.map(x => x.cap).sort((a, b) => a - b), m = t.length >> 1, cap = t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2;
  return { nb: l.length, cap, pct: cap / neuve * 100, bas: t[Math.floor(t.length / 4)], haut: t[Math.ceil(t.length * 3 / 4) - 1] };
}
// Habitudes de recharge, en part des recharges notées avec leurs niveaux.
export function habitudes(charges) {
  const l = charges.filter(c => c.de != null && c.a != null), part = f => l.length ? l.filter(f).length / l.length * 100 : 0, e = charges.reduce((s, c) => s + c.kwh, 0);
  return { nb: l.length, pleines: part(c => c.a >= 95), basses: part(c => c.de < 10), dehors: e ? charges.filter(c => c.ou === 'borne').reduce((s, c) => s + c.kwh, 0) / e * 100 : 0 };
}
// Échéances d'après la mise en circulation et la dernière révision.
export function echeances({ circulation, revision, km }, auj = jourLocal(new Date())) {
  const r = [], an = (s, n) => { const x = d(s); x.setFullYear(x.getFullYear() + n); return jourLocal(x); };
  if (revision?.date) r.push({ nom: 'Révision', date: an(revision.date, 1), km: (+revision.km || 0) + 30000 });
  if (circulation) { let n = 4; while (an(circulation, n) < auj) n += 2; r.push({ nom: 'Contrôle technique', date: an(circulation, n) }, { nom: 'Fin de garantie batterie', date: an(circulation, 8), km: 160000 }); }
  return r.map(e => ({ ...e, jours: Math.round((d(e.date) - d(auj)) / J), reste: e.km && km ? e.km - km : null })).sort((a, b) => a.jours - b.jours);
}
// Exemple affiché seulement à la demande, jamais enregistré.
export function exemple(auj = jourLocal(new Date())) {
  const j = { charges: [], trajets: [], entretien: [], pneus: [], notes: [], releves: {} }; let odo = 1200;
  for (let i = 336; i >= 0; i -= 6) {
    const date = plus(auj, -i), m = d(date).getMonth(), temp = Math.round(13 - 9 * Math.cos((m - .5) / 12 * 2 * Math.PI)), k = (i / 6) % 7;
    const allure = k === 0 ? 'auto' : k % 2 ? 'route' : 'ville', km = { auto: 310, route: 95, ville: 34 }[allure], conso = +({ auto: 22.8, route: 16.4, ville: 14.6 }[allure] + Math.max(0, 15 - temp) * .22 + (i % 5) * .15).toFixed(1);
    odo += km + 130; j.trajets.push({ id: 'x' + i, date, allure, km, conso, temp, minutes: Math.round(km / { auto: 1.75, route: 1.1, ville: .5 }[allure]), de: 'Maison', a: { auto: 'Vacances', route: 'Famille', ville: 'Courses' }[allure] });
    const ou = k === 0 ? 'borne' : k % 3 === 1 ? 'travail' : 'maison', kwh = { borne: 52, travail: 28, maison: 41 }[ou] + i % 4;
    j.charges.push({ id: 'y' + i, date, kwh, euros: +(kwh * { borne: .55, travail: .1, maison: .16 }[ou]).toFixed(2), odo, ou, lieu: { borne: 'Aire d’autoroute', travail: 'Travail', maison: 'Maison' }[ou], de: 25, a: 25 + Math.round(kwh * (ou === 'borne' ? REND_DC : REND_AC) / .87), minutes: { borne: 34, travail: 240, maison: 330 }[ou] });
  }
  j.entretien.push({ id: 'z1', date: plus(auj, -150), type: 'Pneus', km: 9800, euros: 90, note: 'Permutation' });
  j.releves.km = { v: odo + 40, date: d(auj).toISOString(), type: 'e', source: 'Exemple' };
  return j;
}
