// Services publics gratuits, sans clé. Chaque appel a une limite de temps et une erreur claire.
import { nettoieBornes, decode, lireEtats, presDeRoute, km } from './calc.js';

const cache = new Map();
async function json(url, { duree = 10, delai = 25000, ...opt } = {}) {
  const cle = url + (opt.body || ''), c = cache.get(cle);
  if (c && Date.now() - c.t < duree * 60000) return c.v;
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(delai) });
  if (!r.ok) throw new Error(`réponse ${r.status}`);
  const v = opt.lit ? opt.lit(await r.text()) : await r.json();
  cache.set(cle, { t: Date.now(), v });
  return v;
}
const params = o => new URLSearchParams(o).toString();

export async function lieux(q, pres) {
  const d = await json('https://photon.komoot.io/api/?' + params({ q, limit: 6, lang: 'fr', ...(pres ? { lat: pres.lat, lon: pres.lon } : {}) }), { duree: 60 });
  const vus = new Set();
  return d.features.map(f => {
    const p = f.properties, [lon, lat] = f.geometry.coordinates;
    const rue = [p.housenumber, p.street].filter(Boolean).join(' ');
    const nom = [...new Set([p.name || rue, p.name && rue, p.city, p.city ? '' : p.state, p.countrycode === 'FR' ? '' : p.country].filter(Boolean))].join(', ');
    return { nom, lat, lon };
  }).filter(l => !vus.has(l.nom) && vus.add(l.nom));
}

// Prévisions MET Norway : [{t: Date, temp, vent (m/s), dir (d'où il vient), pluie (mm/h)}]
export async function meteo({ lat, lon }) {
  const d = await json(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+lat).toFixed(2)}&lon=${(+lon).toFixed(2)}`, { duree: 60 });
  return d.properties.timeseries.map(x => {
    const i = x.data.instant.details;
    return { t: new Date(x.time), temp: i.air_temperature, vent: i.wind_speed, dir: i.wind_from_direction, pluie: x.data.next_1_hours?.details.precipitation_amount ?? (x.data.next_6_hours?.details.precipitation_amount || 0) / 6 };
  });
}
export const aLHeure = (serie, date) => serie.reduce((a, b) => Math.abs(b.t - date) < Math.abs(a.t - date) ? b : a);

export async function itineraire(points) {
  const d = await json(`https://router.project-osrm.org/route/v1/driving/${points.map(p => `${(+p.lon).toFixed(5)},${(+p.lat).toFixed(5)}`).join(';')}?overview=full&geometries=geojson&annotations=distance,duration`, { duree: 60, delai: 40000 });
  if (d.code !== 'Ok') throw new Error('aucun itinéraire');
  return d.routes[0];
}

// Vrai détour (km) de chaque borne, mesuré entre un point 6 km avant et un point 6 km après sur la route :
// une aire de l'autre côté de l'autoroute peut être à 200 m et coûter 40 km.
export async function detours(bornes, tr) {
  const au = x => (tr.find(s => s.km >= x) || tr[tr.length - 1]), out = [];
  const c = p => p.map(x => (+x).toFixed(5)).join(',');
  for (let i = 0; i < bornes.length; i += 30) {
    const lot = bornes.slice(i, i + 30), a = lot.map(b => au(Math.max(0, b.km - 6))), z = lot.map(b => au(b.km + 6)), k = lot.length;
    const pts = [...a.map(s => c(s.b)), ...lot.map(b => c([b.lon, b.lat])), ...z.map(s => c(s.b))];
    const suite = (d, l) => Array.from({ length: l }, (_, j) => d + j).join(';');
    const d = (await json(`https://router.project-osrm.org/table/v1/driving/${pts.join(';')}?annotations=distance&sources=${suite(0, 2 * k)}&destinations=${suite(k, 2 * k)}`, { duree: 60 })).distances;
    lot.forEach((b, j) => { const x = d[j][j], y = d[k + j][k + j]; out.push({ ...b, detour: x == null || y == null ? 99 : Math.max(0, (x + y) / 1000 - (z[j].km - a[j].km)) }); });
  }
  return out;
}

// Distance et durée par la route d'un départ vers plusieurs lieux, en une seule demande.
export async function distances(de, l) {
  const d = await json(`https://router.project-osrm.org/table/v1/driving/${[de, ...l].map(p => `${(+p.lon).toFixed(4)},${(+p.lat).toFixed(4)}`).join(';')}?sources=0&annotations=distance,duration`, { duree: 600 });
  return l.map((_, i) => ({ km: (d.distances[0][i + 1] ?? NaN) / 1000, min: (d.durations[0][i + 1] ?? NaN) / 60 }));
}

// Relief IGN, un point tous les ~4 km. null hors de France.
export async function relief(tr) {
  const total = tr[tr.length - 1].km, pas = Math.max(4, total / 140), pts = [{ km: 0, p: tr[0].a }];
  for (const s of tr) if (s.km >= pts[pts.length - 1].km + pas) pts.push({ km: s.km, p: s.b });
  const der = tr[tr.length - 1]; if (der.km > pts[pts.length - 1].km) pts.push({ km: der.km, p: der.b });
  const j = f => pts.map(x => f(x.p).toFixed(4)).join('|');
  const d = await json('https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?' + params({ lon: j(p => p[0]), lat: j(p => p[1]), resource: 'ign_rge_alti_wld', zonly: 'true' }), { duree: 600 });
  const z = d.elevations.map(e => e < -500 ? null : e);
  const hors = pts.filter((_, i) => z[i] == null).map(x => x.p);
  const f = x => {
    let i = 1;
    while (i < pts.length - 1 && pts[i].km < x) i++;
    if (z[i] == null || z[i - 1] == null) return null;
    const k = Math.min(1, Math.max(0, (x - pts[i - 1].km) / (pts[i].km - pts[i - 1].km)));
    return z[i - 1] + (z[i] - z[i - 1]) * k;
  };
  return { f, hors };
}

const ODRE = 'https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/';
const CHAMPS = 'nom_station,nom_enseigne,nom_operateur,adresse_station,consolidated_latitude,consolidated_longitude,prise_type_combo_ccs,tarification,horaires,paiement_cb,condition_acces';
const boite = ([lon, lat], dy, dx) => `(consolidated_latitude>${(lat - dy).toFixed(3)} and consolidated_latitude<${(lat + dy).toFixed(3)} and consolidated_longitude>${(lon - dx).toFixed(3)} and consolidated_longitude<${(lon + dx).toFixed(3)})`;
async function odre(where, kw, limit = 1000) {
  const d = await json(ODRE + 'bornes-irve/records?' + params({ where: `puissance_nominale>=${kw} and (${where})`, group_by: CHAMPS, select: 'count(*) as n,max(puissance_nominale) as p,max(date_maj) as maj', order_by: 'p desc', limit }), { duree: 120 });
  return d.results;
}
// Base complète du site, refaite chaque nuit. Si elle manque, on interroge directement les services publics.
export const infosBornes = () => json('data/infos.json', { duree: 60 });
const rapides = () => json('data/rapides.json', { duree: 240, delai: 40000, lit: t => JSON.parse(t).map(decode) });
export const etats = () => json('https://proxy.transport.data.gouv.fr/resource/consolidation-nationale-irve-dynamique', { duree: 4, delai: 30000, lit: lireEtats });
export async function bornesAutour(pos, rayon, kw) {
  const dy = rayon / 111, dx = dy / Math.cos(pos.lat * Math.PI / 180), c = [pos.lon, pos.lat], ok = b => b.kw >= kw || (kw < 22 && !b.kw);
  try {
    const { zones } = await infosBornes(), la = [], f = x => Math.floor(x * 2);
    for (let i = f(pos.lat - dy); i <= f(pos.lat + dy); i++) for (let j = f(pos.lon - dx); j <= f(pos.lon + dx); j++) if (zones.includes(`${i}_${j}`)) la.push(`${i}_${j}`);
    const l = (await Promise.all(la.map(z => json(`data/zones/${z}.json`, { duree: 240, lit: t => JSON.parse(t).map(decode) })))).flat();
    if (horsFrance(pos)) {
      l.push(...(await rapides()).filter(b => !l.some(x => x.lat === b.lat && x.lon === b.lon) && km(c, [b.lon, b.lat]) <= rayon));
      if (kw < 50) l.push(...(await bornesOSM([[pos.lon, pos.lat]], rayon * 1000, kw).catch(() => [])).filter(b => !l.some(x => km([x.lon, x.lat], [b.lon, b.lat]) < 0.1)));
    }
    return l.filter(ok);
  } catch { return bornesDirect(pos, rayon, kw); }
}
async function bornesDirect(pos, rayon, kw) {
  const [fr, osm] = await Promise.allSettled([
    odre(boite([pos.lon, pos.lat], rayon / 111, rayon / 111 / Math.cos(pos.lat * Math.PI / 180)), kw),
    horsFrance(pos) ? bornesOSM([[pos.lon, pos.lat]], rayon * 1000, kw) : [],
  ]);
  if (fr.status === 'rejected' && osm.status === 'rejected') throw fr.reason;
  if (fr.status === 'rejected' && !horsFrance(pos)) throw fr.reason;
  return [...nettoieBornes(fr.value || []), ...(osm.value || [])];
}
// shortcut: rectangle grossier, une ville frontalière étrangère peut être vue comme française ; passer à un vrai contour si ça gêne
const horsFrance = p => p.lat < 42.3 || p.lat > 51.1 || p.lon < -5.2 || p.lon > 8.3 || (p.lon < -1.75 && p.lat < 43.4);

export async function bornesRoute(tr, hors) {
  try { return { bornes: presDeRoute(await rapides(), tr), rates: 0 }; } catch { return bornesRouteDirect(tr, hors); }
}
async function bornesRouteDirect(tr, hors) {
  const pts = []; let x = -99;
  for (const s of tr) if (s.km >= x + 8) { pts.push(s.b); x = s.km; }
  const paquets = [];
  for (let i = 0; i < pts.length; i += 8) paquets.push(pts.slice(i, i + 8));
  const lignes = []; let rates = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let p; (p = paquets.shift());) {
      try { lignes.push(...await odre(p.map(q => boite(q, 0.045, 0.065)).join(' or '), 100)); } catch { rates++; }
    }
  }));
  let osm = [];
  if (hors.length) try { osm = await bornesOSM(hors, 3000, 100); } catch { rates++; }
  return { bornes: [...nettoieBornes(lignes).filter(b => b.ccs), ...osm], rates };
}

async function overpass(q) {
  const opt = { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, duree: 120, delai: 30000 };
  try { return (await json('https://overpass-api.de/api/interpreter', opt)).elements; }
  catch { return (await json('https://overpass.kumi.systems/api/interpreter', opt)).elements; }
}
const autour = (pts, m) => `(around:${m},${pts.map(p => `${p[1].toFixed(4)},${p[0].toFixed(4)}`).join(',')})`;
export async function bornesOSM(pts, m, kw) {
  const e = await overpass(`[out:json][timeout:25];nwr[amenity=charging_station]${kw >= 50 ? '["socket:type2_combo"]["socket:type2_combo"!~"^(no|0)$"]' : ''}[access!=private]${autour(pts, m)};out center 400;`);
  return e.map(x => {
    const t = x.tags || {}, p = parseFloat(t['socket:type2_combo:output'] || t['charging_station:output'] || t.maxpower || 0);
    return { lat: x.lat ?? x.center.lat, lon: x.lon ?? x.center.lon, kw: p > 1000 ? p / 1000 : p || (kw >= 50 ? 50 : 11), n: parseInt(t['socket:type2_combo'] || t.capacity) || 1, ccs: !!t['socket:type2_combo'], nom: t.name || t.operator || 'Station', reseau: t.brand || t.network || t.operator || '', adresse: '', tarif: t.charge, horaires: t.opening_hours, pay: t['payment:credit_cards'] === 'yes' ? 1 : 0, src: 'osm', maj: '' };
  }).filter(b => b.kw >= kw);
}
// Dit, pour chaque borne, s'il y a de quoi manger à moins de 400 m.
export async function avecRestos(l) {
  const e = await overpass(`[out:json][timeout:20];(${l.map(b => `nwr[amenity~"^(restaurant|fast_food|cafe)$"](around:400,${b.lat.toFixed(4)},${b.lon.toFixed(4)});`).join('')});out center 400;`);
  return l.map(b => e.some(x => km([b.lon, b.lat], [x.lon ?? x.center?.lon, x.lat ?? x.center?.lat]) <= .45));
}
export async function services({ lat, lon }) {
  const e = await overpass(`[out:json][timeout:20];nwr[~"^(amenity|shop|leisure)$"~"^(toilets|restaurant|fast_food|cafe|supermarket|bakery|playground)$"]${autour([[lon, lat]], 400)};out center 60;`);
  const r = {};
  for (const x of e) { const t = x.tags, k = t.amenity || t.shop || t.leisure; (r[k] ||= []).push(t.name); }
  return r;
}

export async function reseau() {
  const d = await json(ODRE + 'eco2mix-national-tr/records?' + params({ limit: 1, order_by: 'date_heure desc', where: 'taux_co2 is not null', select: 'date_heure,taux_co2,nucleaire,eolien,solaire,hydraulique,consommation' }), { duree: 15 });
  return d.results[0];
}
export async function tempo() {
  const [a, b] = await Promise.all(['today', 'tomorrow'].map(j => json('https://www.api-couleur-tempo.fr/api/jourTempo/' + j, { duree: 30 })));
  return [a, b]; // codeJour : 0 inconnu, 1 bleu, 2 blanc, 3 rouge
}
export async function essence() {
  const d = await json('https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records?' + params({ select: 'avg(e10_prix) as e10,avg(gazole_prix) as gazole', limit: 1 }), { duree: 600 });
  return d.results[0];
}
