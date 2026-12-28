# Mon Scenic

Compagnon non officiel du Renault Scenic E-Tech Grande Autonomie : vue d'ensemble, trajets (trois stratégies, batterie et dénivelé), recharge, statistiques, bornes, véhicule et entretien, paramètres, maquette 3D, guide, budget.

- Site statique, sans compte ni clé. Les données de l'utilisateur restent dans son navigateur.
- `js/calc.js` : tous les calculs, sans réseau. `js/api.js` : services publics. `js/contenu.js` : guide, prix, listes. `js/stats.js` : statistiques et échéances. `js/graphes.js` : graphiques. `js/app.js` : navigation ; `js/ecrans/` : un fichier par écran ; `js/noyau.js` : morceaux partagés.
- `js/etat.js` : données de l'utilisateur (`localStorage`), contrôle, migration, fusion entre appareils, copies du jour (IndexedDB).
- `js/sources.js` : sources de données de la voiture. Une source = un objet avec `lire()` ; une panne n'efface jamais la saisie manuelle.
- `js/voyage.js` : suivi d'un voyage (écart au plan, borne de secours) et d'une recharge en cours, sans réseau ; `js/ecrans/voyage.js` : leurs écrans, `#/trajet/route`, `#/trajet/rayon`, `#/trajet/liste` et `#/recharge/direct`. Rien n'est lu dans la voiture : l'utilisateur recopie le niveau de batterie.
- `js/ecrans/apprend.js` : réglage sur la conduite et compteur de pages (`mon-scenic-usage`, local, hors sauvegarde).
- `js/ecrans/idees.js` : idées de sorties (distances par la route) et comparaison des heures de départ. `#/chercher` : recherche dans les fonctions (`FONCTIONS` dans `js/contenu.js`, à compléter à chaque nouveauté), le guide et les notes. `#/ouvrir/…` : trajet reçu d'un autre appareil, contrôlé par `lireLien`.
- `js/ecrans/arrivee.js` : bornes lentes près de la destination et place où la voiture est garée (gardée dans l'appareil). `planRepas` dans `js/calc.js` impose une borne vers l'heure du repas.
- Adresses en `#/dashboard`, `#/trajet`, `#/recharge`, `#/statistiques`, `#/bornes`, `#/vehicule`, `#/parametres` ; `404.html` redirige les mêmes sans `#`.
- Pas de compilation : pour essayer en local, `python3 -m http.server` dans ce dossier.
- `outils/bornes.py` : rassemble et dédoublonne les bornes. `.github/workflows/site.yml` le lance chaque nuit et publie le site ; un simple `push` reprend les bornes déjà en ligne (`outils/reprendre.sh`) ; `data/` n'est jamais enregistré dans le dépôt.
- `3d/voiture.py` : construit la maquette (Blender), faite pour ce site, pas un fichier Renault. `js/voiture3d.js` l'affiche avec three.js (MIT, `lib/three/`).
- Tests : `node --test tests/*.test.mjs` puis `uv run --with playwright python tests/ui.py` (services simulés ; `CAS=0..3` choisit un format, `PARTIE=1` ou `2` une moitié, pour les lancer en même temps).
- Après un changement de fichier : augmenter `V` dans `sw.js`.

Le fichier de bornes publié contient des données © contributeurs OpenStreetMap : il est sous licence ODbL. Base nationale des bornes : Licence Ouverte 2.0 (transport.data.gouv.fr). Superchargeurs : supercharge.info.

Icônes Lucide (ISC), police Inter (OFL).

Sources : MET Norway, Photon, OSRM, IGN, data.gouv.fr, ODRÉ, RTE. Consommations et durées sont des estimations.
