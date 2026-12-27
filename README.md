# Mon Scenic

Compagnon non officiel du Renault Scenic E-Tech Grande Autonomie : plan de recharge à la maison, semaine, recharge rapide, trajets avec arrêts, bornes publiques, guide, carnet, budget.

- Site statique, sans compte ni clé. Les données de l'utilisateur restent dans son navigateur.
- `js/calc.js` : tous les calculs, sans réseau. `js/api.js` : services publics. `js/contenu.js` : guide, prix, listes. `js/app.js` : écrans.
- Tests : `node --test tests/` puis `uv run --with playwright python tests/ui.py` (services simulés).
- Après un changement de fichier : augmenter `V` dans `sw.js`.

Sources : MET Norway, OpenStreetMap, Photon, OSRM, IGN, data.gouv.fr, ODRÉ, RTE. Consommations et durées sont des estimations.
