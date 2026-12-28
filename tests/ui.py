"""Essai de tous les écrans avec des services simulés (aucune requête réelle).
Lancer : uv run --with playwright python tests/ui.py [dossier des captures]
CAS=0 à 3 ne lance qu'un des quatre affichages (pour les lancer en parallèle)."""
import http.server, json, functools, glob, os, sys, threading, datetime as dt
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright
PARTIE = os.environ.get('PARTIE', '')  # 1 ou 2 : une moitié seulement, pour les lancer en même temps
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else None
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer.request_queue_size = 128  # 5 par défaut : une connexion était parfois coupée au premier chargement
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
    k = len(chemin.split('/')[-1].split(';'))
    if k % 3: return {'code': 'Ok', 'distances': [[0] + [(20 + 12 * i) * 1000 for i in range(k - 1)]], 'durations': [[0] + [(15 + 9 * i) * 60 for i in range(k - 1)]]}  # idées de sorties
    n = k // 3  # n points avant, n bornes, n points après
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
def base():  # même forme que outils/bornes.py
    r = []
    for i in range(30):
        f = (i + .5) / 30
        r.append([BX[1] + (PA[1] - BX[1]) * f, BX[0] + (PA[0] - BX[0]) * f, [[350, 1, 6, [f'D{i}-{k}' for k in range(6)]], [22, 0, 1, [f'L{i}']]], f'Aire {i}', '<b>IONITY</b>' if i == 0 else 'IONITY', 'A10', '0,59 € / kWh' if i % 2 else '', '24/7', 1 if i % 3 else 8, 1, '2026-11-01', 'irve', None])
    r.append([44.85, -0.57, [[22, 0, 2, ['V1', 'V2']]], 'Mairie', 'Ville', '<i>Place</i>', '0.4167€ par kwh de charge', '', 6, 1, '', 'irve', None])
    r.append([44.841, -0.572, [[150, 1, 4]], 'Fermé', 'Tesla Supercharger', '', '', '', 4, 1, '', 'supercharge', 0])
    r.append([44.845, -0.581, [[7, 0, 1]], 'Lente', 'Petite', '', '', '', 0, 1, '', 'osm', None])
    return r
ETATS = 'id_pdc_itinerance,etat_pdc,occupation_pdc,horodatage\n' + ''.join(f'D{i}-{k},{"hors_service" if i == 10 else "en_service"},{"libre" if k else "occupe"},2026-12-27 10:00:00+00:00\n' for i in range(30) for k in range(6)) + 'V1,en_service,occupe,2026-12-27 10:00:00+00:00\n'
def service(route):
    u = urlsplit(route.request.url); h = u.hostname; q = parse_qs(u.query)
    if h == '127.0.0.1' and '/data/' in u.path:
        if 'data' in panne: return route.fulfill(status=404, body='')
        return route.fulfill(status=200, json={'date': '2026-12-27T04:00Z', 'stations': 42000, 'rapides': 24000, 'zones': ['89_-2']} if 'infos' in u.path else base())
    if h == 'proxy.transport.data.gouv.fr' and h not in panne: return route.fulfill(status=200, content_type='text/csv', body=ETATS, headers={'access-control-allow-origin': '*'})
    if h == '127.0.0.1': return route.continue_()
    if h in panne: return route.abort()
    z = None
    if h == 'photon.komoot.io':
        t = q['q'][0].lower(); p, nom = (PA, 'Paris') if 'par' in t else ((0.885, 46.85), 'Poitiers') if 'poi' in t else (BX, 'Bordeaux')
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
    cas = [('light', 375), ('dark', 375), ('dark', 1280), ('light', 768)]
    for theme, larg in cas[int(os.environ['CAS']):][:1] if 'CAS' in os.environ else cas:
        panne.clear()
        c = b.new_context(viewport={'width': larg, 'height': 812}, color_scheme=theme, locale='fr-FR', timezone_id='Europe/Paris', service_workers='block', device_scale_factor=2, geolocation={'longitude': 0.0, 'latitude': 45.636}, permissions=['geolocation'])
        c.route('**/*', service); pg = c.new_page(); pg.set_default_timeout(6000); err = []
        pg.on('pageerror', lambda e: err.append(str(e))); pg.on('console', lambda m: m.type == 'error' and err.append(m.text))
        def cap(n):
            assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{n} déborde en {larg}'
            if SORTIE: pg.wait_for_timeout(150); pg.screenshot(path=f"{SORTIE}/{larg}-{theme}-{n}.png", full_page=not pg.locator("dialog[open]").count())
        def aller(h): pg.goto(URL + '#/' + h); pg.wait_for_function("document.querySelector('main')?.dataset.pret === location.hash"); pg.wait_for_timeout(60)
        def ou(sel, t): pg.fill(sel, t); pg.click('.liste button')
        pg.goto(URL); pg.wait_for_selector('dialog[open], main h1'); assert pg.locator('dialog[open]').count() == 1, err; cap('bienvenue')
        ou('dialog [data-lieu=ville]', 'Bordeaux'); pg.select_option('dialog [data-k=version]', 'v25'); pg.click('[data-a=pret]')
        pret = "#strategies button:not([disabled]) >> nth=2"
        if PARTIE != '2':  # tableau de bord, recharge, trajets, voyage
            pg.wait_for_selector('#jours .jours'); pg.wait_for_selector('.pastille.c3'); assert 'supposée' not in pg.inner_text('#resume') and pg.url.endswith('#/dashboard'); cap('dashboard')
            assert pg.evaluate("document.documentElement.dataset.theme") == ('sombre' if theme == 'dark' else 'clair')
            assert pg.evaluate("[...document.querySelectorAll('.heros-img img')].every(i => i.naturalWidth > 0)"); assert pg.inner_text('#conseil').count('préchauffage') == 1
            assert pg.locator('#cote' if larg >= 1000 else '#onglets').is_visible() and not pg.locator('#onglets' if larg >= 1000 else '#cote').is_visible()
            pg.click('[data-a=exemple] >> nth=0'); assert 'Données d’exemple' in pg.inner_text('main') and '€' in pg.inner_text('#tuiles'); cap('dashboard-exemple')
            aller('statistiques'); assert pg.locator('.toile svg').count() >= 4 and 'NaN' not in pg.inner_text('main'); cap('statistiques')
            pg.locator('.toile').first.hover(); assert 'kWh' in pg.locator('.bulle >> visible=true').inner_text()
            for q in ('7j', '30j', '3m', 'libre'): pg.click(f'[data-v="{q}"]'); assert not any(w in pg.inner_text('main') for w in ('NaN', 'undefined', 'Infinity')), q
            pg.click('[data-v="12m"]'); pg.click('[data-a=fin-exemple]'); assert 'Pas encore de données' in pg.inner_text('main'); assert pg.evaluate("JSON.parse(localStorage['mon-scenic']).charges.length") == 0; cap('statistiques-vide')
            aller('recharge'); assert 'Temps estimé' in pg.inner_text('#sim'); cap('recharge')
            pg.locator('[data-k="sim.de"]').fill('20'); pg.locator('[data-k="sim.a"]').fill('80'); pg.fill('[data-k="sim.prix"]', '0.2'); assert '11,86 €' in pg.inner_text('#sim') and pg.locator('[data-a=preset][aria-pressed=true]').count() == 0, pg.inner_text('#sim')
            pg.click('[data-a=preset][data-v=rapide]'); assert 'min' in pg.inner_text('#sim .grand') and '95' in pg.input_value('[data-k="sim.rendDC"]'); pg.click('[data-choix="sim.dc"][data-v=false]'); assert pg.input_value('[data-k="sim.kw"]') == '7.4'
            pg.fill('[data-k="sim.kw"]', ''); assert 'Rien à charger' in pg.inner_text('#sim'); pg.click('[data-a=preset][data-v=prise]')
            aller('charge'); assert pg.url.endswith('#/recharge/maison') and 'NaN' not in pg.inner_text('main'); cap('maison')
            pg.select_option('[data-k=prise]', 'p23'); pg.locator('[data-k=cible]').fill('100'); pg.locator('[data-k=soc]').fill('5'); assert 'Pas assez de temps' in pg.inner_text('#plan')
            aller('recharge/semaine'); pg.locator('[data-k^="kms."]').nth(2).fill('600'); assert 'Prévois une borne' in pg.inner_text('#semaine'); pg.check('[data-k="travail.actif"]'); assert 'au travail' in pg.inner_text('#semaine'); pg.locator('[data-a=jour-travail]').nth(5).click(); cap('semaine')
            aller('recharge/rapide'); assert '37 min' in pg.inner_text('#rapide'), pg.inner_text('#rapide'); cap('rapide')
            pg.select_option('[data-k="dc.kw"]', '50'); assert '1 h' in pg.inner_text('#rapide .grand') and 'NaN' not in pg.inner_text('main')
            aller('trajet'); cap('trajet-vide'); pg.locator('[data-k="trajet.soc"]').fill('90'); ou('[data-lieu="trajet.de"]', 'Bordeaux'); ou('[data-lieu="trajet.a"]', 'Paris'); pg.click('.plein'); pg.wait_for_selector(pret)
            t = pg.inner_text('#route'); assert not any(w in t for w in ('NaN', 'undefined', 'Non pris', 'Calcul impossible')), t; cap('trajet')
            assert pg.locator('.etapes b b').count() == 0; assert '€' in pg.inner_text('.etapes li.stop') and 'libre' in t and 'Comment payer' in t and 'Dénivelé' in t, t
            pg.click('[data-a=strategie][data-v=eco]'); assert '110 km/h au plus' in pg.inner_text('.hyp') and 'plus économique' in pg.inner_text('.hyp'); pg.click('[data-a=strategie][data-v=arrets]'); assert pg.locator('[data-a=strategie][aria-pressed=true]').get_attribute('data-v') == 'arrets'; pg.click('[data-a=strategie][data-v=rapide]')
            pg.click('[data-a="vers-voiture"] >> nth=0'); x = pg.inner_text('dialog'); assert 'même compte Google' in x; cap('vers-voiture'); assert 'google.com/maps/search/' in pg.locator('dialog a').first.get_attribute('href'); pg.click('[data-a=fermer]')
            pg.click('[data-a=arret] >> nth=0'); assert 'Combo' in pg.inner_text('dialog'); pg.click('[data-a=fermer]')
            pg.click('[data-a=garder-trajet]'); pg.click('[data-a=noter-plan]'); assert pg.is_checked('[name=estime]') and abs(int(pg.input_value('[name=km]')) - 580) < 15, pg.input_value('[name=km]'); pg.click('dialog .plein'); assert pg.evaluate("JSON.parse(localStorage['mon-scenic']).trajets[0].estime") is True; pg.wait_for_selector('.puces button')
            pg.click('text=Plus de réglages'); pg.fill('[data-k="trajet.temp"]', '-5'); pg.fill('[data-k="trajet.conso"]', '20'); pg.click('.plein'); pg.wait_for_selector(pret); x = pg.evaluate("document.querySelector('.hyp').textContent"); assert 'imposée, 20,0' in x and '-5 °C, choisie' in x, x
            pg.fill('[data-k="trajet.temp"]', ''); pg.fill('[data-k="trajet.conso"]', '')
            pg.click('[data-choix="trajet.retour"][data-v=true]'); pg.select_option('[data-k="trajet.reste"]', '14'); pg.click('.plein'); pg.wait_for_selector(pret); x = pg.inner_text('#route'); assert 'aller-retour' in x and pg.locator('.etapes').count() == 2 and 'NaN' not in x and 'undefined' not in x, x; cap('aller-retour')
            pg.check('[data-k="trajet.cb"]'); pg.click('.plein'); pg.wait_for_selector('text=La carte bancaire suffit pour tout le trajet'); pg.uncheck('[data-k="trajet.cb"]')
            pg.click('[data-choix="trajet.retour"][data-v=false]'); pg.click('.plein'); pg.wait_for_selector('#route .etapes')
            pg.click('[data-a=services] >> nth=0'); pg.wait_for_selector('#feuille-corps .rang'); assert 'Chez <i>Léo</i>' in pg.inner_text('dialog'); pg.click('[data-a=fermer]')
            # Étape, frais, borne de secours
            pg.click('[data-a=etape]'); ou('dialog [data-lieu="trajet.via"]', 'Poitiers'); pg.click('[data-a=fini-etape]'); pg.click('.plein >> nth=0'); pg.wait_for_selector(pret); x = pg.inner_text('.etapes'); assert 'Poitiers' in x and 'Étape choisie' in x and 'Secours :' in x and 'NaN' not in pg.inner_text('#route'), x
            pg.fill('[data-k="trajet.peage"]', '60'); avant = pg.inner_text('#frais'); pg.locator('[data-k="trajet.personnes"]').fill('3'); assert 'Par personne' in pg.inner_text('#frais') and 'Par personne' not in avant; cap('trajet-etape')
            # Voyage : départ, position, borne en panne, recharge suivie, arrivée
            pg.click('[data-a=demarrer-voyage]'); pg.wait_for_selector('#suivi .grand'); assert 'Bordeaux → Paris' in pg.inner_text('main') and 'NaN' not in pg.inner_text('main'); cap('voyage')
            pg.click('[data-a=ou-suis-je]'); pg.wait_for_selector('text=/Tu es vers le km/'); k = int(pg.input_value('[data-k="voyage.pos.km"]')); assert 100 < k < 130, k
            pg.locator('[data-k="voyage.pos.soc"]').fill('45'); x = pg.inner_text('#suivi'); assert 'Par rapport au plan' in x and '−' in x, x; cap('voyage-tendu'); pg.reload(); pg.wait_for_selector('#suivi .grand'); assert pg.input_value('[data-k="voyage.pos.soc"]') == '45'
            pg.click('[data-a=borne-panne]'); assert 'secours' in pg.inner_text('dialog').lower(); cap('borne-panne'); pg.click('[data-a=eviter-stop]'); pg.wait_for_selector(pret); x = pg.evaluate("document.querySelector('#route').textContent"); assert 'Départ à 45 %' in x.replace('\u202f', ' ').replace('\xa0', ' ') and 'Ma position' in x, x[:900]
            aller('trajet/route'); pg.locator('[data-k="voyage.pos.soc"]').fill('60'); pg.click('[data-a=charge-voyage]'); pg.wait_for_selector('#direct .grand'); assert '60 %' in pg.inner_text('#direct').replace('\xa0', ' ').replace('\u202f', ' ') and 'Coût à la fin' in pg.inner_text('#direct'), pg.inner_text('#direct'); cap('charge-en-cours')
            pg.locator('[data-k="enCharge.lu"]').fill('66'); pg.click('[data-a=recaler]'); assert '66 %' in pg.inner_text('#direct .grand').replace('\xa0', ' ').replace('\u202f', ' '); aller('dashboard'); assert 'Recharge en cours' in pg.inner_text('#rappels') and 'Voyage vers Paris' in pg.inner_text('#rappels'); cap('dashboard-rappels')
            aller('recharge/direct'); pg.locator('[data-k="enCharge.a"]').fill('90'); assert 'Si tu restes' in pg.inner_text('#direct')
            with pg.expect_download() as d: pg.click('[data-a=rappel-charge]')
            pg.click('[data-a=debrancher]'); assert pg.input_value('[name=de]') == '60' and pg.input_value('[name=a]') == '66' and float(pg.input_value('[name=kwh]')) > 4; pg.fill('[name=a]', '80'); pg.click('dialog .plein'); pg.wait_for_selector('#suivi .grand'); assert 'passé' in pg.inner_text('#reste') and pg.input_value('[data-k="voyage.pos.soc"]') == '80' and pg.evaluate("JSON.parse(localStorage['mon-scenic']).charges.length") == 1
            pg.click('[data-a=voyage-arrive]'); assert abs(int(pg.input_value('[name=km]')) - 580) < 15; pg.click('[data-a=finir-sans-noter]'); assert 'Aucun voyage' in pg.inner_text('main') and pg.evaluate("JSON.parse(localStorage['mon-scenic']).trajets.length") == 1
            aller('trajet/rayon'); assert 'km' in pg.inner_text('#portee .grand') and pg.locator('#carte .leaflet-overlay-pane path').count() == 1; x = pg.inner_text('#portee .grand'); pg.click('[data-choix="rayon.retour"][data-v=true]'); assert pg.inner_text('#portee .grand') != x; cap('rayon')
            aller('trajet/liste'); pg.check('[data-coche="v0-0"]'); cap('liste'); pg.click('[data-a=vider-liste]'); assert not pg.is_checked('[data-coche="v0-0"]')
            # Depuis le calcul : une recharge à la maison, puis abandon ; on remet l'historique à zéro pour la suite
            aller('recharge/calcul'); pg.click('[data-a=demarrer-sim]'); pg.wait_for_selector('#direct .grand'); pg.once('dialog', lambda d: d.accept()); pg.click('[data-a=oublier-charge]'); assert 'Aucune recharge en cours' in pg.inner_text('main')
            aller('recharge/historique'); pg.once('dialog', lambda d: d.accept()); pg.click('[data-a=effacer]')
        if PARTIE == '1': assert not err, err; c.close(); continue
        # Recherche, idées de sorties, heure de départ, lien entre appareils, santé de la batterie
        aller('chercher'); assert pg.locator('#trouve a').count() > 25; pg.fill('#cherche', 'peage'); assert 'Partager les frais' in pg.inner_text('#trouve') and pg.locator('#trouve a').count() < 6; pg.fill('#cherche', 'ou garé'); assert 'garé' in pg.inner_text('#trouve') or 'Rien' in pg.inner_text('#trouve'); pg.fill('#cherche', 'zzz'); assert 'Rien trouvé' in pg.inner_text('#trouve'); pg.fill('#cherche', 'cable'); cap('recherche')
        aller('plus'); assert 'Rechercher' in pg.inner_text('main')
        aller('trajet/rayon'); pg.wait_for_selector('[data-a=idee]'); x = pg.inner_text('#idees'); assert 'Arcachon' in x and 'aller-retour sans recharger' in x and 'NaN' not in x, x; pg.click('[data-a=meteo-idees]'); pg.wait_for_selector('#idees >> text=/3 °C/ >> nth=0'); cap('idees'); pg.click('[data-a=genre-idees][data-v=montagne]'); assert 'Arcachon' not in pg.inner_text('#idees') and 'Annecy' in pg.inner_text('#idees')
        pg.click('[data-a=idee] >> nth=0'); pg.wait_for_selector('text=Calculer mon trajet'); assert pg.input_value('[data-lieu="trajet.a"]') == 'Annecy' and pg.input_value('[data-lieu="trajet.de"]').startswith('Bordeaux')
        ou('[data-lieu="trajet.a"]', 'Paris'); pg.locator('[data-k="trajet.soc"]').fill('90'); pg.click('.plein >> nth=0'); pg.wait_for_selector(pret); pg.click('[data-a=heures]'); pg.wait_for_selector('[data-a=choisir-heure]', state='attached'); x = pg.inner_text('#heures'); assert pg.locator('[data-a=choisir-heure]').count() == 13 and 'change très peu' in x and 'NaN' not in x and 'recharge à prévoir' not in x, x; cap('heures'); pg.emulate_media(media='print'); SORTIE and pg.wait_for_timeout(150); SORTIE and pg.screenshot(path=f'{SORTIE}/{larg}-{theme}-papier.png', full_page=True); assert pg.is_visible('.etapes') and not pg.is_visible('#carte') and not pg.is_visible('[data-a=calculer]'); pg.emulate_media(media='screen')
        pg.click('text=Voir les heures'); pg.click('[data-a=choisir-heure] >> nth=3'); pg.wait_for_selector(pret); assert pg.input_value('[data-k="trajet.quand"]').endswith(':00')
        pg.evaluate("navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.copie = t; } } })"); pg.click('[data-a=lien-trajet]'); lienT = pg.evaluate('window.copie'); assert '#/ouvrir/' in lienT and '?' not in lienT
        pg.click('[data-choix="trajet.programme"][data-v=false]'); ou('[data-lieu="trajet.a"]', 'Bordeaux'); pg.goto(lienT); pg.wait_for_selector('text=Trajet reçu'); assert pg.input_value('[data-lieu="trajet.a"]').startswith('Paris') and pg.url.endswith('#/trajet/prevoir'); pg.goto(URL + '#/ouvrir/abime'); pg.wait_for_selector('text=Ce lien de trajet est abîmé'); assert pg.input_value('[data-lieu="trajet.a"]').startswith('Paris')
        pg.click('[data-choix="trajet.programme"][data-v=false]')
        aller('vehicule/batterie'); assert 'Encore 3 recharges' in pg.inner_text('#sante'); aller('dashboard'); pg.click('[data-a=exemple] >> nth=0'); aller('vehicule/batterie'); assert '8' == pg.inner_text('#sante .grand')[0] and 'NaN' not in pg.inner_text('main'); cap('batterie'); aller('statistiques'); pg.click('[data-a=fin-exemple]')
        # Pause repas, montagne, recharge à destination, place garée
        aller('trajet/prevoir'); pg.locator('[data-a=etape]:has-text("Retirer")').count() and pg.click('[data-a=etape]'); ou('[data-lieu="trajet.de"]', 'Paris'); ou('[data-lieu="trajet.a"]', 'Bordeaux'); pg.locator('[data-k="trajet.soc"]').fill('90')
        demain = (dt.date.today() + dt.timedelta(1)).isoformat(); pg.click('[data-choix="trajet.programme"][data-v=true]'); pg.fill('[data-k="trajet.quand"]', demain + 'T10:00')
        assert not pg.is_visible('[data-k="trajet.repasH"]'); pg.check('[data-k="trajet.repas"]'); pg.fill('[data-k="trajet.repasH"]', '12:30'); pg.check('[data-k="trajet.montagne"]'); pg.click('.plein >> nth=0'); pg.wait_for_selector(pret)
        x = pg.inner_text('#route'); assert x.count('Pause repas de') == 1 and '3PMSF' in x and 'au moins 15' in x and 'NaN' not in x and 'undefined' not in x and 'aucun restaurant connu' in x, x
        h = pg.locator('li.stop', has_text='Pause repas').locator('b').first.inner_text(); assert '11:25' <= h <= '13:35', h
        pg.click('[data-a=destination]'); pg.wait_for_selector('[data-a=voir-destination]'); x = pg.inner_text('#destination'); assert 'Ville' in x and '%' in x and '08:00' in x and 'IONITY' not in x and 'NaN' not in x, x; cap('repas-destination')
        pg.click('[data-a=voir-destination] >> nth=0'); assert 'câble Type 2' in pg.inner_text('dialog'); pg.click('[data-a=fermer]')
        pg.click('[data-choix="trajet.retour"][data-v=true]'); pg.click('.plein >> nth=0'); pg.wait_for_selector(pret); pg.click('[data-a=destination]'); pg.click('[data-a=compter-destination] >> nth=0'); pg.wait_for_selector('text=/Recharge sur place : /'); assert pg.input_value('[data-k="trajet.surPlace"]') != 'non'; pg.wait_for_selector(pret)
        pg.click('[data-choix="trajet.retour"][data-v=false]'); pg.uncheck('[data-k="trajet.repas"]'); pg.uncheck('[data-k="trajet.montagne"]'); pg.click('[data-choix="trajet.programme"][data-v=false]')
        aller('dashboard'); pg.click('[data-a=garer]'); pg.fill('[data-k="garee.note"]', 'Niveau -2'); pg.reload(); assert pg.input_value('[data-k="garee.note"]') == 'Niveau -2' and '45.636' in pg.locator('a:has-text("Y aller avec Plans")').get_attribute('href'); cap('garee'); pg.click('[data-a=degarer]'); assert pg.locator('text=Voiture garée').count() == 0
        aller('trajet/prevoir'); ou('[data-lieu="trajet.a"]', 'Paris'); ou('[data-lieu="trajet.de"]', 'Bordeaux'); pg.locator('[data-k="trajet.soc"]').fill('90')
        panne.add('data'); aller('dashboard'); aller('trajet'); pg.reload(); pg.click('.plein'); pg.wait_for_selector('.etapes'); panne.add('odre.opendatasoft.com'); aller('dashboard'); aller('trajet'); pg.reload(); pg.click('.plein'); pg.wait_for_selector('text=Pas de solution sûre'); assert 'une partie des bornes' in pg.inner_text('#route')
        panne.add('router.project-osrm.org'); pg.reload(); pg.click('.plein'); pg.wait_for_selector('text=Calcul impossible'); panne.clear(); pg.reload()
        aller('bornes'); pg.click('[data-a=borne-ville]'); pg.wait_for_selector('[data-a=station]'); x = pg.inner_text('#stations'); assert '2 stations' in x and '0,50' not in x and 'Tesla' not in x and 'NaN' not in x and '1 occupé' in x, x; cap('bornes')
        pg.click('[data-a=station] >> nth=0'); x = pg.inner_text('dialog'); pg.click('[data-a=avis-borne][data-v="0"]'); assert 'À éviter' in pg.inner_text('#mon-avis'); assert 'de 20 à 80' in x and 'QR code' in x and '0,50 €' in x and '<i>Place' in x, x; cap('station'); pg.click('[data-a=aimer]'); pg.click('[data-a=fermer]')
        pg.click('[data-choix="bornes.prise"][data-v=ccs]'); pg.wait_for_selector('text=/^1 station$/'); pg.click('[data-choix="bornes.prise"][data-v=toutes]'); pg.wait_for_selector('text=2 stations'); pg.click('text=Plus de filtres'); pg.select_option('#operateur', 'Ville'); pg.wait_for_selector('text=/^1 station$/'); pg.select_option('#operateur', ''); pg.select_option('[data-k="bornes.tri"]', 'prix'); pg.wait_for_selector('text=2 stations')
        pg.check('[data-k="bornes.libre"]'); pg.wait_for_selector('text=/^1 station$/'); pg.uncheck('[data-k="bornes.libre"]'); pg.click('[data-choix="bornes.kw"][data-v="3"]'); pg.wait_for_selector('text=3 stations')
        aller('dashboard'); aller('bornes'); pg.click('[data-a=favori]'); assert 'Type 2 22' in pg.inner_text('dialog').replace('\u202f', ' '); pg.click('[data-a=fermer]')
        aller('voiture'); pg.wait_for_selector('.scene canvas, .scene .erreur', timeout=20000); pg.wait_for_timeout(700); assert pg.locator('.scene canvas').count() == 1 and pg.locator('.point').count() == 8; cap('voiture')
        pg.click('#point [data-v=trappe]'); assert 'Type 2' in pg.inner_text('#point'); pg.click('.boutons [data-v=dessus]'); pg.wait_for_timeout(500); pg.fill('[data-k="garage.w"]', '1.8'); assert 'ne rentre pas' in pg.inner_text('#garage')
        pg.goto(URL + '?soc=63&km=12345#/accueil'); assert pg.inner_text('output') == '63' and 'soc=' not in pg.url and '12' in pg.inner_text('#tuiles') and 'Synchronisée' in pg.inner_text('#psoc')
        for h in ['plus', 'guide', 'livraison', 'couts', 'abos', 'v2l', 'parametres', 'vehicule', 'vehicule/pneus'] + ['guide/' + x for x in pg.evaluate("import('./js/contenu.js').then(m => m.GUIDE.map(g => g.id))")]:
            aller(h); x = pg.inner_text('main'); assert not any(w in x for w in ('NaN', 'undefined', '{')), h; cap(h.replace('/', '-'))
        aller('guide'); pg.fill('#cherche', 'cable'); assert 'Ça ne marche pas' in pg.inner_text('#sujets')
        aller('carnet'); assert pg.url.endswith('#/recharge/historique')
        for k, o in ((50, 13000), (40, 13200)):
            pg.click('[data-a=noter-charge] >> nth=0'); pg.fill('[name=kwh]', str(k)); pg.fill('[name=euros]', '8'); pg.fill('[name=odo]', str(o)); pg.click('dialog summary'); pg.fill('[name=lieu]', '<img src=x onerror=alert(1)>'); pg.click('dialog .plein')
        pg.click('[data-a=noter-charge] >> nth=0'); pg.fill('[name=euros]', '5'); pg.click('dialog .plein'); assert pg.locator('dialog[open]').count() == 1; pg.fill('[name=de]', '20'); pg.fill('[name=a]', '80'); pg.click('dialog .plein'); assert '59,3 kWh' in pg.inner_text('#histo'), pg.inner_text('#histo'); cap('historique')
        pg.click('[data-a=modifier] >> nth=0'); pg.fill('[name=euros]', '6'); pg.click('dialog .plein'); assert pg.locator('[data-a=effacer]').count() == 3 and '6,00 €' in pg.inner_text('#histo')
        pg.once('dialog', lambda d: d.accept()); pg.click('[data-a=effacer] >> nth=0'); assert pg.locator('[data-a=effacer]').count() == 2
        n0 = pg.evaluate("JSON.parse(localStorage['mon-scenic']).charges.length")
        pg.click('[data-a=noter-charge] >> nth=0'); cap('saisie-recharge'); pg.select_option('[name=ou]', 'borne'); pg.fill('[name=de]', '20'); pg.fill('[name=a]', '80'); pg.click('dialog .plein'); assert pg.locator('dialog[open]').count() == 1, 'borne sans prix acceptée'
        pg.select_option('[name=ou]', 'maison'); pg.click('dialog .plein'); ch = pg.evaluate("JSON.parse(localStorage['mon-scenic']).charges.at(-1)"); assert 5 < ch['euros'] < 15, ch
        pg.once('dialog', lambda d: d.accept()); pg.click('[data-a=effacer] >> nth=0'); assert pg.evaluate("JSON.parse(localStorage['mon-scenic']).charges.length") == n0
        aller('dashboard'); assert '0 sur 5' in pg.inner_text('#apprend'), pg.inner_text('#apprend'); cap('apprend')
        pg.click('[data-a=noter-trajet] >> nth=0'); cap('saisie-trajet'); pg.evaluate("document.querySelector('[name=temp]').value = -4"); assert pg.evaluate("document.querySelector('dialog form').checkValidity()"), 'gel refusé'; pg.evaluate("document.querySelector('[name=temp]').value = 3"); pg.fill('[name=conso]', '20'); pg.fill('[name=km]', '80'); pg.click('dialog .plein'); assert '13' in pg.inner_text('#tuiles')
        assert '1 sur 5' in pg.inner_text('#apprend')
        aller('parametres'); x = pg.inner_text('main'); assert 'Ce que tu utilises' in x and ' fois' in x, x; cap('usage')
        aller('statistiques'); x = pg.inner_text('main'); assert '4,00 €' in x and 'essence' in x and '20,0' in x and 'NaN' not in x, x; cap('statistiques-reel')
        aller('vehicule/entretien'); pg.fill('[data-k="revision.date"]', '2026-12-20'); assert '2027' in pg.inner_text('#ech'); pg.click('[data-a=noter-entretien]'); pg.fill('[name=euros]', '45'); pg.click('dialog .plein'); assert '45,00 €' in pg.inner_text('main'); cap('entretien')
        aller('vehicule/pneus'); pg.fill('[data-k="vehicule.pAv"]', '2.5'); pg.click('[data-a=noter-pneus]'); pg.fill('[name=av]', '2.1'); pg.click('dialog .plein'); assert 'il manque 0,4' in pg.inner_text('#etat-pneus'); cap('pneus')
        aller('vehicule/notes'); pg.click('[data-a=noter-note]'); pg.fill('[name=texte]', '<b>code</b>'); pg.click('dialog .plein'); assert '<b>code</b>' in pg.inner_text('#notes')
        aller('parametres'); pg.click('[data-choix=theme][data-v=clair]'); assert pg.evaluate("document.documentElement.dataset.theme") == 'clair'; pg.click('[data-choix=theme][data-v=sombre]'); assert pg.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(11, 15, 20)'; pg.click('[data-choix=theme][data-v=auto]'); pg.click('[data-choix=uconso][data-v=kmkwh]'); aller('dashboard'); assert '5,0 km/kWh' in pg.inner_text('#tuiles'), pg.inner_text('#tuiles'); aller('parametres'); pg.click('[data-choix=uconso][data-v=kwh100]')
        with pg.expect_download() as d: pg.click('[data-a=exporter]')
        f = d.value.path(); s = json.load(open(f)); assert len(s['charges']) == 2 and 'usage' not in open(f).read()
        s['charges'] = s['charges'][:1] + [{'id': 'mac1', 'maj': '2026-12-27', 'date': '2026-12-01', 'kwh': 12, 'euros': 3}]; g = str(f) + '.json'; json.dump(s, open(g, 'w'))
        with pg.expect_file_chooser() as fc: pg.click('[data-a=importer]')
        fc.value.set_files(g); pg.wait_for_selector('[data-a=reunir]'); cap('importer'); pg.click('[data-a=reunir]'); pg.wait_for_selector('text=réunies'); aller('recharge/historique'); assert pg.locator('[data-a=effacer]').count() == 3
        with pg.expect_download() as d: pg.click('[data-a=csv]')
        assert "Kilométrage" in open(d.value.path(), encoding='utf-8-sig').read()
        # Un état abîmé, puis une mémoire vidée : la copie automatique est proposée
        s['charges'].append({'date': 'x', 'kwh': 'abc'}); s['kms'] = 'zut'; s['version'] = 'pirate'
        pg.evaluate("s => localStorage.setItem('mon-scenic', JSON.stringify(s))", s); pg.reload(); aller('recharge/historique'); assert pg.locator('[data-a=effacer]').count() == 2
        for h in ('dashboard', 'recharge/maison', 'parametres'): aller(h); assert 'NaN' not in pg.inner_text('main')
        pg.wait_for_timeout(200); pg.evaluate("localStorage.clear()"); pg.goto(URL + '#/dashboard'); pg.reload(); pg.wait_for_selector('[data-a=reprendre-copie]'); pg.click('[data-a=reprendre-copie]'); pg.wait_for_selector('text=de retour')
        reste = [e for e in err if 'ERR_FAILED' not in e and 'Failed to load' not in e and 'access control' not in e]; assert not reste, reste
        c.close()
    # Hors ligne : l'application s'ouvre et calcule encore
    c = b.new_context(locale='fr-FR'); pg = c.new_page(); c.route('**/*', service); pg.goto(URL)
    pg.evaluate('navigator.serviceWorker.ready'); pg.wait_for_timeout(500); srv.shutdown(); srv.server_close()
    if noms == 'chromium': pg.reload(); assert pg.locator('dialog[open]').count() == 1, 'hors ligne'
    assert not inconnues, inconnues
    b.close()
print('Écrans : tout est bon', noms)
