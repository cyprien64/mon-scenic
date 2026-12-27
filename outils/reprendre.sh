#!/bin/bash
# Reprend les bornes déjà en ligne, pour publier un changement d'écran sans attendre OpenStreetMap.
# Échoue si elles ont plus de 3 jours ou s'il manque un fichier : le site relance alors la collecte complète.
set -euo pipefail
base=$1 dossier=$2; rm -rf "$dossier"; mkdir -p "$dossier/zones"
curl -fsS --retry 2 -m 30 "$base/infos.json" -o "$dossier/infos.json"
python3 - "$dossier" "$base" > "$dossier/liste" <<'P'
import json, sys, datetime as d
i = json.load(open(sys.argv[1] + '/infos.json')); age = d.datetime.now(d.timezone.utc) - d.datetime.strptime(i['date'], '%Y-%m-%dT%H:%MZ').replace(tzinfo=d.timezone.utc)
assert age.days < 3 and i['stations'] > 30000 and not i['manque'], 'base en ligne trop ancienne ou incomplète'
for f in ['rapides'] + ['zones/' + z for z in i['zones']]: print(f'url = "{sys.argv[2]}/{f}.json"\noutput = "{sys.argv[1]}/{f}.json"')
P
curl -fsS --retry 2 --parallel --parallel-max 20 --fail-early -m 120 -K "$dossier/liste"; rm "$dossier/liste"
python3 - "$dossier" <<'P'
import json, sys, glob
i = json.load(open(sys.argv[1] + '/infos.json')); z = glob.glob(sys.argv[1] + '/zones/*.json')
assert len(z) == len(i['zones']) and len(json.load(open(sys.argv[1] + '/rapides.json'))) == i['rapides'], 'fichiers manquants'
for f in z: json.load(open(f))
print(i['stations'], 'stations reprises du', i['date'])
P
