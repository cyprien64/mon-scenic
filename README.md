# Mon Scenic

Compagnon non officiel du Renault Scenic E-Tech Grande Autonomie : plan de recharge à la maison, semaine, recharge rapide, trajets aller simple ou aller-retour, bornes publiques avec prix, paiement et état en direct, maquette 3D, guide, carnet, budget.

- Site statique, sans compte ni clé. Les données de l'utilisateur restent dans son navigateur.
- `js/calc.js` : tous les calculs, sans réseau. `js/api.js` : services publics. `js/contenu.js` : guide, prix, listes. `js/app.js` : écrans.
- `outils/bornes.py` : rassemble et dédoublonne les bornes. `.github/workflows/site.yml` le lance chaque nuit et publie le site ; `data/` n'est jamais enregistré dans le dépôt.
- `3d/voiture.py` : construit la maquette (Blender), faite pour ce site, pas un fichier Renault. `js/voiture3d.js` l'affiche avec three.js (MIT, `lib/three/`).
- Tests : `node --test tests/calc.test.mjs` puis `uv run --with playwright python tests/ui.py` (services simulés).
- Après un changement de fichier : augmenter `V` dans `sw.js`.

Le fichier de bornes publié contient des données © contributeurs OpenStreetMap : il est sous licence ODbL. Base nationale des bornes : Licence Ouverte 2.0 (transport.data.gouv.fr). Superchargeurs : supercharge.info.

Sources : MET Norway, Photon, OSRM, IGN, data.gouv.fr, ODRÉ, RTE. Consommations et durées sont des estimations.
