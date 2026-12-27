"""Rassemble toutes les bornes connues et les découpe en petits fichiers pour le site.
Sources : base nationale IRVE (Licence Ouverte 2.0), OpenStreetMap (ODbL), supercharge.info.
Lancer : python3 outils/bornes.py DOSSIER [fichier.csv]   (bibliothèque standard seulement)
Écrit DOSSIER/rapides.json (charge rapide, Europe de l'Ouest), DOSSIER/zones/LAT_LON.json (tout, France), DOSSIER/infos.json."""
import csv, json, math, os, sys, time, collections, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
SORTIE = sys.argv[1]; SITE = os.environ.get('SITE', 'https://cyprien64.github.io/mon-scenic/')
IRVE = 'https://proxy.transport.data.gouv.fr/resource/consolidation-transport-irve-statique'
OSM = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
VOISINS = ['ES', 'PT', 'IT', 'DE', 'CH', 'BE', 'LU', 'NL', 'AT', 'GB', 'AD']
UA = {'User-Agent': 'charging-map/1.0'}
csv.field_size_limit(10 ** 7)

def vrai(x): return str(x or '').strip().lower() in ('true', '1', 'oui')
def nb(x):
    try: v = float(str(x).replace(',', '.').split()[0]); return v if math.isfinite(v) else 0
    except (ValueError, IndexError): return 0
def kw(x): p = nb(x); return p / 1000 if p > 1000 else p
def propre(x, n=110): x = ' '.join(str(x or '').split()); return '' if x.lower() in ('-', 'n/a', 'inconnu', 'null', 'none', 'non renseigné') else x[:n]
def dist(a, b, c, d): return 111195 * math.hypot(a - c, (b - d) * math.cos(math.radians(a)))
# Paiement, un bit par information : 1 carte bancaire, 2 carte refusée, 4 paiement sans abonnement, 8 badge ou appli, 16 gratuit, 32 borne rapide mise en service après le 13/04/2024
def paie(l, p): return (1 if vrai(l['paiement_cb']) else 2 if l['paiement_cb'].lower() == 'false' else 0) | 4 * vrai(l['paiement_acte']) | 8 * vrai(l['paiement_autre']) | 16 * vrai(l['gratuit']) | 32 * (p >= 50 and l['date_mise_en_service'] >= '2024-04-13')
class Grille:  # recherche rapide de voisins, cases d'environ 1 km
    def __init__(self): self.c = collections.defaultdict(list)
    def pose(self, s): self.c[round(s['lat'] * 100), round(s['lon'] * 100)].append(s)
    def pres(self, lat, lon, m):
        i, j = round(lat * 100), round(lon * 100)
        return [s for a in (-1, 0, 1) for b in (-1, 0, 1) for s in self.c.get((i + a, j + b), ()) if dist(lat, lon, s['lat'], s['lon']) < m]

def nationale(lignes):
    st = {}
    for l in lignes:
        lat, lon, p = nb(l['consolidated_latitude']), nb(l['consolidated_longitude']), kw(l['puissance_nominale'])
        if not lat or not lon or abs(lat) > 90 or abs(lon) > 180 or not 1 <= p <= 1000 or vrai(l['station_deux_roues']): continue
        ccs = vrai(l['prise_type_combo_ccs'])
        if not ccs and not vrai(l['prise_type_2']): continue  # prise incompatible avec le Scenic
        nom = propre(l['nom_enseigne']) or propre(l['nom_operateur'])
        s = st.setdefault((round(lat, 3), round(lon, 3), nom.lower()), dict(lat=lat, lon=lon, nom=propre(l['nom_station']), reseau=nom, adresse=propre(l['adresse_station']), tarif='', horaires='', pay=0, acces=0, ccs=0, maj='', p=collections.Counter(), ids=collections.defaultdict(list), src='irve'))
        c = (round(p), int(ccs)); s['p'][c] += 1; s['ids'][c].append(l['id_pdc_itinerance'])
        if propre(l['tarification']) and (not s['tarif'] or ccs > s['ccs']): s['tarif'] = propre(l['tarification'], 200)
        s['ccs'] |= ccs; s['pay'] |= paie(l, p)
        s['horaires'] = s['horaires'] or propre(l['horaires'], 60)
        s['acces'] |= 'libre' in l['condition_acces'].lower(); s['maj'] = max(s['maj'], l['date_maj'][:10])
    return list(st.values())

def overpass(q):
    err = None
    for k in range(4):
        try:
            r = urllib.request.Request(OSM[k % 2], urllib.parse.urlencode({'data': q}).encode(), UA)
            d = json.load(urllib.request.urlopen(r, timeout=200))
            if d.get('remark') and not d['elements']: raise RuntimeError(d['remark'])
            return d['elements']
        except Exception as e: err = e; time.sleep(5 + 15 * k)
    raise err
def osm(pays, rapide):
    f = '["socket:type2_combo"]["socket:type2_combo"!~"^(no|0)$"]' if rapide else ''
    out = []
    for x in overpass(f'[out:json][timeout:180];area["ISO3166-1"="{pays}"][admin_level=2]->.a;nwr[amenity=charging_station]{f}["access"!~"^(private|no)$"](area.a);out center tags;'):
        t = x.get('tags', {}); c = x.get('center', x)
        if 'lat' not in c or (t.get('bicycle') == 'yes' and t.get('motorcar') != 'yes'): continue
        ccs = t.get('socket:type2_combo', 'no') not in ('no', '0'); p = max([kw(t.get(k, '').replace('kW', ' ').replace('kw', ' ')) for k in ('socket:type2_combo:output', 'charging_station:output', 'maxpower', 'socket:type2:output')])
        if not ccs and t.get('socket:type2', t.get('socket:type2_cable', 'yes' if not any(k.startswith('socket:') for k in t) else 'no')) in ('no', '0'): continue
        if not 1 <= p <= 1000: p = 50 if ccs else 0  # puissance inconnue : 0, affichée comme telle
        n = max(1, int(nb(t.get('socket:type2_combo') if ccs else t.get('capacity') or t.get('socket:type2'))), int(nb(t.get('capacity'))))
        out.append(dict(lat=c['lat'], lon=c['lon'], nom=propre(t.get('name')), reseau=propre(t.get('brand') or t.get('network') or t.get('operator')), adresse=propre(' '.join(filter(None, [t.get('addr:housenumber'), t.get('addr:street'), t.get('addr:city')]))),
                        tarif=propre(t.get('charge'), 160), horaires=propre(t.get('opening_hours'), 60), pay=(1 if 'yes' in (t.get('payment:credit_cards'), t.get('payment:debit_cards'), t.get('payment:contactless')) else 2 if t.get('payment:credit_cards') == 'no' else 0) | 8 * (t.get('payment:app') == 'yes' or t.get('payment:membership_card') == 'yes') | 16 * (t.get('fee') == 'no'), acces=t.get('access') != 'customers', ccs=ccs, maj='', p=collections.Counter({(round(p), int(ccs)): min(n, 80)}), ids={}, src='osm'))
    return out
def superchargeurs():
    d = json.load(urllib.request.urlopen(urllib.request.Request('https://supercharge.info/service/supercharge/allSites', headers=UA), timeout=60))
    return [dict(lat=s['gps']['latitude'], lon=s['gps']['longitude'], nom=propre(s['name']), n=s.get('stallCount') or 1, kw=s.get('powerKilowatt') or 150, ouvert=bool(s.get('otherEVs')), adresse=propre(f"{s['address'].get('street') or ''} {s['address'].get('city') or ''}"))
            for s in d if s['status'] in ('OPEN', 'EXPANDING') and s['address'].get('region') == 'Europe' and 34 < s['gps']['latitude'] < 60 and -11 < s['gps']['longitude'] < 18]

def court(s):  # ordre lu par decode() dans js/calc.js
    p = [[k, c, n, *([s['ids'][k, c]] if (k, c) in s['ids'] else [])] for (k, c), n in sorted(s['p'].items(), reverse=True)]
    return [round(s['lat'], 5), round(s['lon'], 5), p, s['nom'], s['reseau'], s['adresse'], s['tarif'], s['horaires'], s['pay'], int(s['acces']), s['maj'], s['src'], s.get('ouvert')]
def ecrit(f, d):
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, 'w') as h: json.dump(d, h, ensure_ascii=False, separators=(',', ':'))
def fusionne(base, autres, rayon=120):
    """Ajoute les stations absentes de la base ; complète les autres (carte bancaire, horaires)."""
    g = Grille(); [g.pose(s) for s in base]; plus = []
    for s in autres:
        v = g.pres(s['lat'], s['lon'], rayon)
        if v: v[0]['pay'] |= s['pay'] & ~2; v[0]['horaires'] = v[0]['horaires'] or s['horaires']; continue
        plus.append(s); g.pose(s)
    return base + plus

if __name__ == '__main__':
    rates = []
    def tente(nom, f, *a):
        try: return f(*a)
        except Exception as e: rates.append(nom); print('::warning::' + nom, repr(e)[:200]); return []
    src = sys.argv[2] if len(sys.argv) > 2 else os.path.join(SORTIE, '..', 'irve.csv')
    if len(sys.argv) < 3:
        with urllib.request.urlopen(urllib.request.Request(IRVE, headers=UA), timeout=300) as r, open(src, 'wb') as h:
            while b := r.read(1 << 20): h.write(b)
    with ThreadPoolExecutor(2) as ex:
        fr = ex.submit(tente, 'osm FR', osm, 'FR', False); ailleurs = [ex.submit(tente, 'osm ' + p, osm, p, True) for p in VOISINS]; sc = ex.submit(tente, 'supercharge.info', superchargeurs)
        with open(src, encoding='utf-8', newline='') as h: base = nationale(csv.DictReader(h))
        assert len(base) > 30000, f'base nationale trop petite : {len(base)}'  # on ne publie jamais une base abîmée
        n0 = len(base); france = fusionne(base, fr.result()); etranger = [s for f in ailleurs for s in f.result()]; tesla = sc.result()
    if len(sys.argv) < 3: os.remove(src)
    # Superchargeurs : ouverts ou non aux autres marques
    g = Grille(); [g.pose(s) for s in france + etranger if 'tesla' in (s['reseau'] + s['nom']).lower()]
    for t in tesla:
        v = g.pres(t['lat'], t['lon'], 400)
        for s in v: s['ouvert'] = int(t['ouvert'])
        if not v: etranger.append(dict(lat=t['lat'], lon=t['lon'], nom=t['nom'], reseau='Tesla Supercharger', adresse=t['adresse'], tarif='', horaires='24/7', pay=4, acces=1, ccs=1, maj='', p=collections.Counter({(t['kw'], 1): t['n']}), ids={}, src='supercharge', ouvert=int(t['ouvert'])))
    rapides = [s for s in france + etranger if any(c and k >= 50 for k, c in s['p']) and s['acces']]
    zones = collections.defaultdict(list)
    for s in france + [s for s in etranger if s['src'] == 'supercharge']: zones[math.floor(s['lat'] * 2), math.floor(s['lon'] * 2)].append(court(s))
    ecrit(f'{SORTIE}/rapides.json', [court(s) for s in rapides])
    for (a, b), l in zones.items(): ecrit(f'{SORTIE}/zones/{a}_{b}.json', l)
    ecrit(f'{SORTIE}/infos.json', dict(date=time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), stations=len(france), points=sum(sum(s['p'].values()) for s in france), rapides=len(rapides), osm=len(france) - n0, manque=rates, zones=sorted(f'{a}_{b}' for a, b in zones)))
    print(open(f'{SORTIE}/infos.json').read()[:300])
