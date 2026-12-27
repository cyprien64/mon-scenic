"""Essai de tous les écrans avec des services simulés (aucune requête réelle).
Lancer : uv run --with playwright python tests/ui.py [dossier des captures]
CAS=0, 1 ou 2 ne lance qu'un des trois affichages (pour les lancer en parallèle)."""
import http.server, json, functools, glob, os, sys, threading, datetime as dt
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else None
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=RACINE))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
BX, PA = (-0.58, 44.84), (2.35, 48.86)
panne = set(); inconnues = []

def osrm(chemin):
    pts = [tuple(map(float, p.split(','))) for p in chemin.split('/')[-1].split(';')]
    co, legs = [pts[0]], []
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(580 * abs(b[0] - a[0]) / (PA[0] - BX[0])))
        co += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
        legs.append({'distance': n * 1000, 'duration': n * 34.6, 'annotation': {'distance': [1000] * n, 'duration': [34.6] * n}})
    return {'code': 'Ok', 'routes': [{'distance': sum(l['distance'] for l in legs), 'duration': sum(l['duration'] for l in legs), 'geometry': {'coordinates': co}, 'legs': legs}]}
def table(chemin):
    n = len(chemin.split('/')[-1].split(';')) // 3  # n points avant, n bornes, n points après
    return {'code': 'Ok', 'distances': [[6100] * (2 * n) for _ in range(2 * n)]}
def met():
    t0 = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    return {'properties': {'timeseries': [{'time': (t0 + dt.timedelta(hours=h)).isoformat(), 'data': {'instant': {'details': {'air_temperature': 3, 'wind_speed': 4, 'wind_from_direction': 40}}, 'next_1_hours': {'details': {'precipitation_amount': 0}}}} for h in range(200)]}}
def bornes():
    r = []
    for i in range(30):
        f = (i + .5) / 30
        r.append({'nom_station': f'Aire {i}', 'nom_enseigne': '<b>IONITY</b>' if i == 0 else 'IONITY', 'adresse_station': 'A10', 'consolidated_longitude': BX[0] + (PA[0] - BX[0]) * f, 'consolidated_latitude': BX[1] + (PA[1] - BX[1]) * f, 'prise_type_combo_ccs': 'TRUE', 'p': 350000, 'n': 6, 'maj': '2026-11-01', 'paiement_cb': 'true'})
    r.append({**r[0], 'nom_station': 'Près', 'consolidated_latitude': 44.85, 'consolidated_longitude': -0.57})
    return {'results': r}
def service(route):
    u = urlsplit(route.request.url); h = u.hostname; q = parse_qs(u.query)
    if h == '127.0.0.1': return route.continue_()
    if h in panne: return route.abort()
    z = None
    if h == 'photon.komoot.io':
        p, nom = (PA, 'Paris') if 'par' in q['q'][0].lower() else (BX, 'Bordeaux')
        z = {'features': [{'geometry': {'coordinates': p}, 'properties': {'name': nom, 'countrycode': 'FR', 'state': 'France'}}]}
    elif h == 'api.met.no': z = met()
    elif h == 'router.project-osrm.org': z = table(u.path) if '/table/' in u.path else osrm(u.path)
    elif h == 'data.geopf.fr': z = {'elevations': [50 + i % 5 * 20 for i in range(len(q['lon'][0].split('|')))]}
    elif 'bornes-irve' in u.path: z = bornes()
    elif 'eco2mix' in u.path: z = {'results': [{'date_heure': '2026-12-27T11:45:00+00:00', 'taux_co2': 15, 'nucleaire': 47000, 'eolien': 6000, 'solaire': 5000, 'hydraulique': 8000, 'consommation': 60000}]}
    elif h == 'www.api-couleur-tempo.fr': z = {'dateJour': '2026-12-27', 'codeJour': 3 if 'today' in u.path else 0}
    elif h == 'data.economie.gouv.fr': z = {'results': [{'e10': 1.9, 'gazole': 1.95}]}
    elif 'overpass' in h: z = {'elements': [{'tags': {'amenity': 'toilets'}}, {'tags': {'amenity': 'cafe', 'name': 'Chez <i>Léo</i>'}}]}
    elif h == 'tile.openstreetmap.org': return route.fulfill(status=200, content_type='image/svg+xml', body='<svg xmlns="http://www.w3.org/2000/svg"/>')
    if z is None: inconnues.append(route.request.url); return route.abort()
    route.fulfill(status=200, json=z, headers={'access-control-allow-origin': '*'})

with sync_playwright() as p:
    noms = os.environ.get('NAVIGATEUR', 'chromium')
    exe = sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/*')))
    b = getattr(p, noms).launch(executable_path=exe[-1] if noms == 'chromium' and exe else None)
    cas = [('light', 375), ('dark', 375), ('light', 1200)]
    for theme, larg in cas[int(os.environ['CAS']):][:1] if 'CAS' in os.environ else cas:
        panne.clear()
        c = b.new_context(viewport={'width': larg, 'height': 812}, color_scheme=theme, locale='fr-FR', timezone_id='Europe/Paris', service_workers='block', device_scale_factor=2)
        c.route('**/*', service); pg = c.new_page(); pg.set_default_timeout(6000); err = []
        pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type == 'error' and err.append(m.text))
        def cap(n):
            assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{n} déborde en {larg}'
            if SORTIE: pg.wait_for_timeout(150); pg.screenshot(path=f'{SORTIE}/{larg}-{theme}-{n}.png', full_page=True)
        def aller(h): pg.goto(URL + '#/' + h); pg.wait_for_timeout(120)
        def ou(sel, t): pg.fill(sel, t); pg.click('.liste button')
        pg.goto(URL); cap('bienvenue')
        ou('dialog [data-lieu=ville]', 'Bordeaux'); pg.select_option('dialog [data-k=version]', 'v25'); pg.click('[data-a=pret]')
        pg.wait_for_selector('#jours .jours'); pg.wait_for_selector('.pastille.c3'); assert 'supposée' not in pg.inner_text('#resume'); cap('accueil')
        assert pg.inner_text('#conseil').count('préchauffage') == 1
        aller('charge'); assert 'NaN' not in pg.inner_text('main'); cap('charge')
        pg.select_option('[data-k=prise]', 'p23'); pg.locator('[data-k=cible]').fill('100'); pg.locator('[data-k=soc]').fill('5'); assert 'Pas assez de temps' in pg.inner_text('#plan')
        pg.click('[data-v=semaine]'); pg.locator('[data-k^="kms."]').nth(2).fill('600'); assert 'Prévois une borne' in pg.inner_text('#semaine'); cap('semaine')
        pg.click('[data-v=rapide]'); assert '37 min' in pg.inner_text('#rapide'), pg.inner_text('#rapide'); cap('rapide')
        pg.select_option('[data-k="dc.kw"]', '50'); assert '1 h' in pg.inner_text('#rapide .grand') and 'NaN' not in pg.inner_text('main')
        aller('trajet'); ou('[data-lieu="trajet.de"]', 'Bordeaux'); ou('[data-lieu="trajet.a"]', 'Paris'); pg.click('.plein'); pg.wait_for_selector('.etapes, #route h2, #route .erreur')
        t = pg.inner_text('#route'); assert 'arrêt' in t and 'NaN' not in t and 'undefined' not in t and 'Non pris' not in t, t; cap('trajet')
        assert pg.locator('.etapes b b').count() == 0
        pg.click('[data-a=services] >> nth=0'); pg.wait_for_selector('#feuille-corps .rang'); assert 'Chez <i>Léo</i>' in pg.inner_text('dialog'); pg.click('[data-a=fermer]')
        panne.add('odre.opendatasoft.com'); aller('accueil'); aller('trajet'); pg.reload(); pg.click('.plein'); pg.wait_for_selector('text=Pas de solution sûre'); assert 'une partie des bornes' in pg.inner_text('#route')
        panne.add('router.project-osrm.org'); pg.reload(); pg.click('.plein'); pg.wait_for_selector('text=Calcul impossible'); panne.clear(); pg.reload()
        aller('bornes'); pg.click('[data-a=borne-ville]'); pg.wait_for_selector('[data-a=station]'); cap('bornes'); pg.click('[data-a=station] >> nth=0'); assert '10 à 80' in pg.inner_text('dialog'); pg.click('[data-a=fermer]')
        for h in ['plus', 'guide', 'livraison', 'couts', 'abos', 'v2l', 'reglages'] + ['guide/' + x for x in pg.evaluate("import('./js/contenu.js').then(m => m.GUIDE.map(g => g.id))")]:
            aller(h); x = pg.inner_text('main'); assert not any(w in x for w in ('NaN', 'undefined', '{')), h; cap(h.replace('/', '-'))
        aller('guide'); pg.fill('#cherche', 'cable'); assert 'Ça ne marche pas' in pg.inner_text('#sujets')
        aller('carnet')
        for k, o in ((50, 1000), (40, 1200)):
            pg.click('[data-a=noter-charge]'); pg.fill('[name=kwh]', str(k)); pg.fill('[name=euros]', '8'); pg.fill('[name=odo]', str(o)); pg.fill('[name=lieu]', '<img src=x onerror=alert(1)>'); pg.click('dialog .plein')
        pg.click('[data-a=noter-trajet]'); pg.fill('[name=conso]', '20'); pg.click('dialog .plein')
        pg.fill('[data-k="revision.date"]', '2026-12-20'); x = pg.inner_text('main'); assert '4,00 €' in x and 'essence' in x and '2027' in x, x; cap('carnet')
        with pg.expect_download() as d: pg.click('[data-a=exporter]')
        f = d.value.path(); pg.reload(); assert pg.locator('[data-a=effacer]').count() == 3
        s = json.load(open(f)); s['charges'].append({'date': 'x', 'kwh': 'abc'}); s['kms'] = 'zut'; s['version'] = 'pirate'
        pg.evaluate("s => localStorage.setItem('mon-scenic', JSON.stringify(s))", s); pg.reload(); assert pg.locator('[data-a=effacer]').count() == 3
        for h in ('accueil', 'charge', 'reglages'): aller(h); assert 'NaN' not in pg.inner_text('main')
        reste = [e for e in err if 'ERR_FAILED' not in e and 'Failed to load' not in e and 'access control' not in e]; assert not reste, reste
        c.close()
    # Hors ligne : l'application s'ouvre et calcule encore
    c = b.new_context(locale='fr-FR'); pg = c.new_page(); c.route('**/*', service); pg.goto(URL)
    pg.evaluate('navigator.serviceWorker.ready'); pg.wait_for_timeout(500); srv.shutdown(); srv.server_close()
    if noms == 'chromium': pg.reload(); assert pg.locator('dialog[open]').count() == 1, 'hors ligne'
    assert not inconnues, inconnues
    b.close()
print('Écrans : tout est bon', noms)
