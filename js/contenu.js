// Textes du guide. {v:…} = réservé à une version de voiture.
export const GUIDE = [
  { id: 'debut', titre: 'Ta première semaine', intro: 'L’essentiel pour partir serein.', html: `
<ol><li><b>Installe My Renault</b> et relie la voiture dès la livraison. Tu verras la charge et tu pourras chauffer l’habitacle à distance.</li>
<li><b>Branche-la à la maison</b> une première fois, même si elle est déjà pleine : tu vérifies que tout marche au calme.</li>
<li><b>Fais une recharge rapide d’essai</b> près de chez toi, avant ton premier long trajet.</li>
<li><b>Essaie les palettes</b> derrière le volant : elles règlent la force du freinage quand tu lèves le pied.</li>
<li><b>Prépare deux moyens de payer</b> : une carte de recharge et ta carte bancaire. Aucune ne marche partout.</li></ol>
<p>Oublie le réflexe « j’attends d’être à vide ». Une électrique se recharge quand elle dort.</p>` },
  { id: 'prises', titre: 'Quelle prise pour quoi', intro: 'De la prise du garage à la borne d’autoroute.', html: `
<h3>Prise classique, 2,3 kW</h3><p>Dépannage seulement : environ 10 à 12 km d’autonomie par heure. Jamais de rallonge enroulée ni de multiprise. Fais vérifier l’installation si tu t’en sers souvent.</p>
<h3>Prise renforcée, 3,7 kW</h3><p>Suffit si tu fais moins de 100 km par jour. Elle doit être posée par un électricien, sur son propre circuit.</p>
<h3>Borne murale, 7,4 ou 11 kW</h3><p>Le vrai confort : plein en une nuit. 11 kW demande une installation triphasée. En monophasé, tu restes à 7,4 kW quelle que soit la voiture.</p>
<h3>Borne publique Type 2, jusqu’à 22 kW</h3><p>Tu utilises ton propre câble. La voiture ne prend que ce que son chargeur accepte : {ac} kW pour la tienne, même sur une borne de 22 kW.</p>
<h3>Borne rapide CCS, 50 kW et plus</h3><p>Le câble est attaché à la borne. Au-dessus de 150 kW, ta voiture ne charge pas plus vite : une borne de 300 kW ne t’apporte rien de plus.</p>` },
  { id: 'rapide', titre: 'Réussir une recharge rapide', intro: 'Le geste, dans l’ordre, et les pièges.', html: `
<ol><li><b>Prépare la batterie.</b> Mets la borne comme destination dans le <b>Google Maps de la voiture</b>. Elle chauffe alors la batterie avant d’arriver. Depuis ton téléphone seul, ça ne se déclenche pas.</li>
<li><b>Arrive bas</b>, entre 10 et 20 %. C’est là que la voiture charge le plus vite.</li>
<li>Gare-toi pour que le câble atteigne la trappe : <b>aile avant droite</b>, côté passager.</li>
<li>Branche d’abord, puis badge ou paie. Attends que la charge démarre vraiment avant de t’éloigner.</li>
<li><b>Repars vers 70-80 %.</b> Au-delà, la puissance s’effondre. Deux arrêts courts battent un long.</li>
<li>Arrête la charge sur la borne ou dans l’appli, déverrouille la voiture, débranche.</li></ol>
<p><b>Savoir-vivre :</b> pars dès que c’est fini. Plusieurs réseaux facturent l’occupation de la place.</p>` },
  { id: 'batterie', titre: 'Garder une batterie en forme', intro: 'Trois habitudes, pas plus.', html: `
<ul><li><b>Au quotidien, vise 80 %.</b> Garde les 100 % pour la veille d’un long trajet.</li>
<li><b>Évite de la laisser pleine ou presque vide</b> plusieurs jours. Pour un long stationnement, laisse-la autour de 50 %.</li>
<li><b>La recharge rapide n’est pas interdite</b>, mais la recharge lente à la maison est plus douce et bien moins chère.</li></ul>
<p>Garantie annoncée par Renault : 8 ans ou 160 000 km, avec au moins 70 % de la capacité.</p>
<div class="note"><b>Limite à 80 % : à vérifier dans ta voiture.</b> Les propriétaires ne disent pas tous la même chose : certains ont un curseur dans le menu Véhicule › Électrique › Batterie, d’autres non, selon la version du logiciel. Si tu ne l’as pas, l’écran Recharger te donne l’heure à laquelle débrancher.</div>` },
  { id: 'hiver', titre: 'Rouler l’hiver', intro: 'Moins d’autonomie, et comment en regagner.', html: `
<p>Par grand froid, compte 15 à 30 % d’autonomie en moins. Les petits trajets en ville souffrent le plus : il faut rechauffer l’habitacle à chaque fois.</p>
<ul><li><b>Préchauffe pendant que la voiture est branchée.</b> La chaleur vient de la prise, pas de la batterie.</li>
<li><b>Sièges et volant chauffants</b> consomment bien moins que l’air chaud.</li>
<li>Une batterie froide charge lentement : branche-toi <b>en arrivant</b>, batterie encore tiède.</li>
<li>Le freinage à la levée du pied peut être plus faible au départ. Garde le pied prêt sur le frein.</li>
<li>Vérifie les pneus chaque mois : le froid fait baisser la pression.</li></ul>` },
  { id: 'conduite', titre: 'Conduire et récupérer', intro: 'Palettes, One Pedal et autoroute.', html: `
<h3>Les palettes</h3><p>Plus la récupération est forte, plus la voiture ralentit quand tu lèves le pied, en rechargeant un peu la batterie. En ville : fort. Sur voie rapide : faible, pour laisser glisser.</p>
<h3>One Pedal</h3><p>Le niveau le plus fort va jusqu’à l’arrêt complet. Il est arrivé en avril 2025. {v24:Sur une voiture de 2024 avec palettes, demande au garage si la mise à jour est possible.}</p>
<h3>Autoroute</h3><p>C’est la vitesse qui coûte. Passer de 130 à 110 km/h fait gagner environ un quart d’autonomie. Le coffre de toit est très gourmand : enlève-le dès que tu peux.</p>
<p>Une électrique est lourde et silencieuse : piétons et cyclistes ne t’entendent pas arriver.</p>` },
  { id: 'maison', titre: 'Installer une borne chez toi', intro: 'Aides, prix et droits.', html: `
<ul><li><b>Installateur certifié IRVE</b> obligatoire au-dessus de 3,7 kW. Demande au moins deux devis.</li>
<li><b>TVA à 5,5 %</b> si le logement a plus de deux ans et que le même professionnel fournit et pose.</li>
<li>Le <b>crédit d’impôt</b> pour les bornes s’est arrêté fin 2025.</li>
<li>En <b>copropriété</b>, locataire ou propriétaire, tu as un « droit à la prise ». La prime Advenir peut couvrir une partie.</li>
<li>Vérifie ta puissance d’abonnement : une borne de 7,4 kW ajoute 32 A. Un délesteur évite de tout faire sauter.</li></ul>
<p>Les aides changent souvent : vérifie sur <a href="https://advenir.mobi" target="_blank" rel="noopener">advenir.mobi</a> et <a href="https://www.service-public.gouv.fr" target="_blank" rel="noopener">service-public.gouv.fr</a> avant de signer.</p>` },
  { id: 'tarifs', titre: 'Payer moins cher', intro: 'Heures creuses, Tempo et abonnements.', html: `
<p><b>La maison reste de loin le moins cher</b> : souvent trois à quatre fois moins qu’une borne d’autoroute.</p>
<h3>Heures creuses</h3><p>Les horaires changent partout en France jusqu’à fin 2027 : une partie passe l’après-midi, surtout l’été. Regarde ta facture ou ton compteur Linky, puis mets tes vrais horaires dans Réglages.</p>
<h3>Tempo</h3><p>Très avantageux si tu peux ne pas charger les jours rouges (22 par an, en hiver). Avec une grosse batterie, tu tiens facilement plusieurs jours sans te brancher.</p>
<h3>Sur la route</h3><p>Un abonnement d’un mois chez un réseau se rentabilise souvent en un seul long trajet. L’écran Abonnements fait le calcul.</p>` },
  { id: 'panne', titre: 'Ça ne marche pas', intro: 'Câble coincé, borne muette, batterie vide.', html: `
<h3>La charge ne démarre pas</h3><ol><li>Débranche, attends 30 secondes, rebranche fermement.</li><li>Regarde si une heure de charge est programmée dans la voiture ou l’appli : c’est la cause la plus fréquente.</li><li>Essaie une autre borne de la station, puis un autre moyen de paiement.</li><li>Appelle le numéro inscrit sur la borne : ils peuvent la relancer à distance.</li></ol>
<h3>Le câble reste coincé</h3><p>Arrête la charge, déverrouille la voiture avec la carte, attends quelques secondes et tire bien droit. Sinon, verrouille puis déverrouille à nouveau. Ne force jamais. En dernier recours : Renault Assistance.</p>
<h3>Presque vide</h3><p>Ralentis à 80-90 km/h, coupe le chauffage, vise la borne la plus proche même lente.</p>
<h3>Remorquage</h3><p><b>Plateau obligatoire.</b> Ne laisse jamais personne tirer la voiture avec les roues avant au sol.</p>
<h3>Voyant rouge, choc ou fumée</h3><p>Arrête-toi, sors tout le monde, éloigne-toi, appelle le 112 et précise « véhicule électrique ». Ne touche pas aux câbles orange.</p>` },
  { id: 'v2l', titre: 'Brancher un appareil sur la voiture', intro: 'La fonction V2L, jusqu’à 3,7 kW.', html: `
<p>{v24:Les voitures de 2024 ne sont pas annoncées compatibles. Demande confirmation à ton garage.}{v2l:Avec l’adaptateur Renault (environ 210 €), la trappe de charge devient une prise de 230 V : outils, plancha, ordinateur, camping.}</p>
<p>Ne branche jamais la voiture sur une prise de la maison pour alimenter le logement : c’est dangereux. Il faut une borne prévue pour cela.</p><p><a href="#/v2l">Calculer combien de temps ça tient</a></p>` },
  { id: 'entretien', titre: 'Entretien', intro: 'Peu de choses, mais à ne pas oublier.', html: `
<ul><li><b>Révision</b> : annoncée tous les ans ou tous les 30 000 km. Suis l’indication de ton carnet.</li>
<li><b>Pneus</b> : la voiture est lourde, ils s’usent plus vite. Pression chaque mois, à froid. Les valeurs exactes sont sur l’étiquette de la portière conducteur. Au remplacement, choisis des pneus prévus pour ce poids.</li>
<li><b>Freins</b> : ils servent peu et peuvent rouiller. Un vrai freinage appuyé de temps en temps, sur route dégagée, les nettoie.</li>
<li><b>Lave-glace, balais, filtre d’habitacle</b> : comme avant. Pas de vidange, pas de courroie.</li>
<li><b>Batterie 12 V</b> : elle existe toujours. Ne la débranche pas toi-même.</li>
<li><b>Rappels</b> : la Scenic a connu des rappels, dont un sur le frein de stationnement. Fais vérifier ton numéro de série par le garage.</li></ul>
<p><a href="https://rappel.conso.gouv.fr" target="_blank" rel="noopener">Voir les rappels officiels</a></p>` },
  { id: 'chiffres', titre: 'La voiture en chiffres', intro: 'Dimensions, coffre et poids.', html: `
<dl class="fiche"><dt>Batterie utile</dt><dd>{cap} kWh</dd><dt>Autonomie officielle</dt><dd>jusqu’à {wltp} km</dd><dt>Puissance</dt><dd>160 kW (220 ch)</dd><dt>Recharge lente maxi</dt><dd>{ac} kW</dd><dt>Recharge rapide maxi</dt><dd>150 kW</dd><dt>Longueur</dt><dd>4,47 m</dd><dt>Largeur</dt><dd>1,86 m, 2,09 m avec rétroviseurs</dd><dt>Hauteur</dt><dd>1,57 m</dd><dt>Coffre</dt><dd>545 L</dd><dt>Remorque freinée</dt><dd>1 100 kg maxi</dd></dl>
<p>L’autonomie officielle est mesurée en laboratoire, avec surtout des vitesses modérées. Sur autoroute à 130 km/h, attends-toi à environ 60 % de ce chiffre.</p>` },
  { id: 'mots', titre: 'Les mots à connaître', intro: 'kW, kWh, CCS et les autres.', html: `
<dl class="mots"><dt>kWh</dt><dd>Une quantité d’énergie, comme les litres du réservoir.</dd><dt>kW</dt><dd>Un débit, comme la vitesse de la pompe.</dd><dt>kWh/100 km</dt><dd>La consommation, comme les L/100 km.</dd><dt>AC</dt><dd>Recharge lente. Le chargeur est dans la voiture.</dd><dt>DC</dt><dd>Recharge rapide. Le chargeur est dans la borne.</dd><dt>Type 2</dt><dd>La prise des bornes lentes.</dd><dt>CCS</dt><dd>La prise des bornes rapides : une Type 2 avec deux gros contacts en dessous.</dd><dt>SoC</dt><dd>Le niveau de batterie, en %.</dd><dt>SoH</dt><dd>La santé de la batterie : ce qu’il reste de sa capacité d’origine.</dd><dt>Préconditionnement</dt><dd>Mettre la batterie à bonne température avant une recharge rapide.</dd><dt>V2L</dt><dd>La voiture alimente un appareil.</dd><dt>V2G</dt><dd>La voiture rend du courant au réseau.</dd><dt>Itinérance</dt><dd>Payer chez un réseau avec la carte d’un autre.</dd></dl>` },
];

export const LISTES = [
  { titre: 'Avant la livraison', points: ['Demander le chargeur monté (7, 11 ou 22 kW) et la date de fabrication', 'Vérifier ton installation électrique et ta puissance d’abonnement', 'Assurer la voiture : batterie et câbles compris', 'Commander une carte de recharge', 'Installer My Renault et créer ton compte', 'Prévoir de repartir avec au moins 80 % de charge'] },
  { titre: 'Le jour J, autour de la voiture', points: ['Carrosserie, vitres et jantes en pleine lumière', 'Numéro de série identique sur la carte grise et le contrat', 'Câble Type 2 dans le coffre', 'Kit de gonflage et anneau de remorquage présents', 'Ouvrir et fermer la trappe de charge', 'Lancer une charge devant le vendeur', 'Les deux cartes de la voiture fonctionnent', 'Demander si tous les rappels et mises à jour sont faits'] },
  { titre: 'Le jour J, à l’intérieur', points: ['Relier la voiture à My Renault', 'Connecter ton compte Google', 'Relier ton téléphone', 'Régler sièges, volant et rétroviseurs, puis enregistrer ton profil', 'Se faire montrer les palettes et le One Pedal', 'Se faire montrer la programmation de la charge', 'Chercher le réglage de la limite de charge', 'Régler les aides à la conduite'] },
  { titre: 'Le premier mois', points: ['Régler l’heure de charge sur tes heures creuses', 'Faire une recharge rapide d’essai', 'Noter ta consommation dans le Carnet', 'Contrôler la pression des pneus à froid', 'Essayer le préchauffage à distance', 'Faire un trajet de plus de 200 km avec l’écran Trajet'] },
];

export const VOYAGE = [
  { titre: 'La veille', points: ['Finir la charge juste avant le départ', 'Pression des pneus à froid, selon le chargement', 'Lave-glace plein', 'Vérifier le trafic et la météo', 'Vérifier l’état des bornes prévues', 'Installer les applis des réseaux du trajet et y enregistrer ta carte'] },
  { titre: 'Dans la voiture', points: ['Câble Type 2', 'Câble pour prise classique', 'Badge de recharge et carte bancaire', 'Kit de gonflage', 'Gilet et triangle, accessibles', 'Papiers, permis et assistance', 'Chargeur de téléphone, eau et encas'] },
  { titre: 'Au moment de partir', points: ['Préchauffer ou rafraîchir pendant qu’elle est branchée', 'Bagages lourds au fond du coffre', 'Trappe de charge fermée', 'Noter le kilométrage', 'Envoyer la première borne à la voiture', 'Démarrer le voyage dans le site'] },
  { titre: 'À l’étranger', points: ['Vignettes et zones à faibles émissions du pays', 'Équipement obligatoire du pays', 'Badge ou appli acceptés là-bas', 'Assurance et assistance valables sur place'] },
  { titre: 'À la montagne', points: ['Pneus hiver marqués 3PMSF, ou chaînes ou chaussettes à neige', 'Chaînes compatibles avec tes pneus, selon la notice', 'Chaînes essayées une fois à la maison', 'Lave-glace antigel, raclette et gants', 'État des cols et des routes'] },
];

// Idées de sorties. Coordonnées des mairies : geo.api.gouv.fr
export const IDEES = [
  ['mer', [['Arcachon', 44.661, -1.171], ['Biarritz', 43.483, -1.558], ['Saint-Jean-de-Luz', 43.388, -1.664], ['La Rochelle', 46.16, -1.151], ['Royan', 45.623, -1.043], ['Les Sables-d’Olonne', 46.497, -1.784], ['Saint-Malo', 48.651, -2.023], ['Quiberon', 47.482, -3.121], ['Vannes', 47.658, -2.761], ['Honfleur', 49.42, 0.234], ['Étretat', 49.708, 0.205], ['Le Touquet-Paris-Plage', 50.52, 1.587], ['Wimereux', 50.77, 1.611], ['Cassis', 43.214, 5.54], ['Hyères', 43.12, 6.13], ['Nice', 43.696, 7.271], ['Menton', 43.776, 7.503], ['Collioure', 42.526, 3.083], ['Sète', 43.402, 3.696]]],
  ['montagne', [['Annecy', 45.899, 6.129], ['Chamonix-Mont-Blanc', 45.924, 6.869], ['Saint-Lary-Soulan', 42.816, 0.321], ['Cauterets', 42.889, -0.114], ['Gavarnie-Gèdre', 42.785, 0.021], ['Font-Romeu-Odeillo-Via', 42.496, 2.033], ['Gérardmer', 48.07, 6.877], ['Villard-de-Lans', 45.071, 5.552], ['Briançon', 44.898, 6.644], ['Le Mont-Dore', 45.575, 2.81], ['Métabief', 46.774, 6.351], ['Embrun', 44.564, 6.496]]],
  ['ville', [['Bordeaux', 44.838, -0.579], ['Toulouse', 43.605, 1.444], ['Lyon', 45.768, 4.835], ['Nantes', 47.218, -1.554], ['Strasbourg', 48.573, 7.752], ['Lille', 50.63, 3.071], ['Dijon', 47.322, 5.042], ['Montpellier', 43.599, 3.897], ['Avignon', 43.949, 4.805], ['Reims', 49.258, 4.032], ['Rouen', 49.443, 1.1], ['Rennes', 48.111, -1.68], ['Tours', 47.391, 0.689], ['Colmar', 48.079, 7.358], ['Albi', 43.927, 2.146], ['Carcassonne', 43.212, 2.353], ['Aix-en-Provence', 43.53, 5.447], ['Paris', 48.857, 2.352]]],
  ['nature', [['Sarlat-la-Canéda', 44.89, 1.217], ['Rocamadour', 44.799, 1.618], ['Les Eyzies', 44.936, 1.012], ['Millau', 44.101, 3.078], ['Moustiers-Sainte-Marie', 43.846, 6.221], ['Vallon-Pont-d’Arc', 44.407, 4.395], ['Amboise', 47.413, 0.984], ['Chambord', 47.616, 1.517], ['Vézelay', 47.466, 3.746], ['Fontainebleau', 48.405, 2.702], ['Saint-Cirq-Lapopie', 44.464, 1.669], ['Conques-en-Rouergue', 44.547, 2.41], ['Gordes', 43.912, 5.201], ['Le Mont-Saint-Michel', 48.635, -1.511]]],
].flatMap(([genre, l]) => l.map(([nom, lat, lon]) => ({ genre, nom, lat, lon })));
// Index de la recherche : [adresse, icône, titre, description, autres mots]
export const FONCTIONS = [
  ['dashboard', 'layout-dashboard', 'Vue d’ensemble', 'Batterie, autonomie, conseils du jour', 'accueil niveau soc'],
  ['dashboard', 'map-pin', 'Je suis garé ici', 'Retenir la place de la voiture', 'parking stationnement retrouver'],
  ['trajet/prevoir', 'route', 'Préparer un trajet', 'Arrêts, durée, coût, aller-retour', 'itinéraire long vacances autoroute étape planifier'],
  ['trajet/prevoir', 'euro', 'Partager les frais', 'Péages et prix par personne, après un calcul', 'peage covoiturage passagers'],
  ['trajet/prevoir', 'clock', 'Quand partir', 'Comparer les heures de départ, après un calcul', 'meilleure heure vent pluie météo'],
  ['trajet/prevoir', 'clock', 'Pause repas', 'Manger pendant la recharge', 'restaurant midi déjeuner dîner'],
  ['trajet/prevoir', 'mountain', 'Mode montagne', 'Plus de marge, règle des pneus hiver', 'neige ski chaînes froid'],
  ['trajet/prevoir', 'battery-charging', 'Recharger à destination', 'Bornes lentes près de l’arrivée, après un calcul', 'hôtel nuit location'],
  ['trajet/prevoir', 'smartphone', 'Envoyer un trajet', 'Vers la voiture, le Mac ou l’iPhone', 'google maps lien partager waze'],
  ['trajet/route', 'navigation', 'Suivre mon voyage', 'Batterie en route, prochaine borne', 'en route retard consommation'],
  ['trajet/route', 'triangle-alert', 'Borne en panne', 'Borne de secours pendant un voyage', 'cassée marche pas hs secours'],
  ['trajet/rayon', 'map', 'Jusqu’où aller', 'Zone atteignable sans recharger', 'rayon portée autonomie carte'],
  ['trajet/rayon', 'leaf', 'Idées de sorties', 'Mer, montagne, ville ou nature à portée', 'week-end weekend balade visite'],
  ['trajet/liste', 'list-checks', 'Avant de partir', 'Ce qu’il faut emporter et vérifier', 'liste valise câble départ'],
  ['recharge/calcul', 'calculator', 'Calculer une recharge', 'Durée et coût, maison ou borne', 'temps prix combien'],
  ['recharge/rapide', 'zap', 'Arrêt en borne rapide', 'Combien de minutes, combien de kilomètres gagnés', 'autoroute pause'],
  ['recharge/direct', 'zap', 'Recharge en cours', 'Heure de fin et coût en direct', 'suivre brancher débrancher'],
  ['recharge/maison', 'clock', 'Recharge de nuit', 'Heures creuses, heure de début', 'tarif edf tempo cette nuit'],
  ['recharge/semaine', 'calendar-plus', 'Plan de la semaine', 'Quels jours brancher', 'travail quotidien'],
  ['recharge/historique', 'history', 'Historique des recharges', 'Tout ce que tu as noté', 'carnet tableur csv'],
  ['bornes', 'map-pin', 'Trouver une borne', 'Autour de toi, prix, places libres', 'station prise ccs type 2 carte bancaire favorite'],
  ['statistiques', 'chart-column', 'Statistiques', 'Consommation, dépenses, économies', 'graphique mois'],
  ['vehicule/fiche', 'car', 'Fiche de la voiture', 'Capacité, autonomie, kilométrage', 'version modèle'],
  ['vehicule/batterie', 'battery-charging', 'Santé de la batterie', 'Capacité estimée et habitudes', 'usure dégradation soh garantie'],
  ['vehicule/entretien', 'wrench', 'Entretien', 'Révision, contrôle technique, dépenses', 'garage carnet'],
  ['vehicule/pneus', 'circle-dot', 'Pneus', 'Pression et usure', 'gonflage hiver'],
  ['vehicule/notes', 'notebook-pen', 'Mes notes', 'Codes, questions, réglages', 'mémo'],
  ['guide', 'book-open', 'Guide', 'Apprendre, dépanner, entretenir', 'aide question'],
  ['voiture', 'box', 'Voiture en 3D', 'Tourner autour, tester ton garage', 'dimensions longueur largeur réalité augmentée'],
  ['livraison', 'list-checks', 'Jour de la livraison', 'Les points à vérifier', 'réception neuve'],
  ['couts', 'piggy-bank', 'Budget', 'Comparé à une voiture à essence', 'économies carburant'],
  ['abos', 'credit-card', 'Abonnements', 'Lequel vaut le coup', 'ionity tesla badge réseau'],
  ['v2l', 'plug', 'Brancher un appareil', 'Combien de temps la batterie tient', 'v2l camping prise électroménager'],
  ['parametres', 'settings', 'Paramètres', 'Tarif, thème, sauvegarde, raccourci iPhone', 'exporter importer sombre clair copie mac synchroniser'],
];

// Prix indicatifs relevés en décembre 2026, modifiables dans Réglages. abo : par mois.
export const RESEAUX = [
  { nom: 'Tesla', prix: 0.52, abo: 12.99, prixAbo: 0.40 },
  { nom: 'Ionity', prix: 0.62, abo: 11.99, prixAbo: 0.39 },
  { nom: 'Ionity avec Mobilize', prix: 0.65, abo: 5.99, prixAbo: 0.44 },
  { nom: 'Electra', prix: 0.56, abo: null, prixAbo: null },
  { nom: 'Fastned', prix: 0.61, abo: null, prixAbo: 0.43 },
  { nom: 'TotalEnergies', prix: 0.65, abo: null, prixAbo: null },
  { nom: 'Lidl', prix: 0.39, abo: null, prixAbo: null },
  { nom: 'Autre borne rapide', prix: 0.59, abo: null, prixAbo: null },
];

export const LIENS = [
  { nom: 'My Renault', d: 'Charge et chauffage à distance', u: 'https://myr.renault.fr' },
  { nom: 'Notice officielle Renault', d: 'E-guide de la voiture', u: 'https://fr.e-guide.renault.com' },
  { nom: 'A Better Routeplanner', d: 'Autre planificateur, pour comparer', u: 'https://abetterrouteplanner.com' },
  { nom: 'Chargemap', d: 'Avis, photos et bornes en panne', u: 'https://fr.chargemap.com' },
  { nom: 'Couleur Tempo', d: 'Calendrier officiel RTE', u: 'https://www.services-rte.com/fr/visualisez-les-donnees-publiees-par-rte/calendrier-des-offres-de-fourniture-de-type-tempo.html' },
  { nom: 'Bison Futé', d: 'Bouchons et prévisions', u: 'https://www.bison-fute.gouv.fr' },
  { nom: 'Communauté E-Tech', d: 'Forum des propriétaires', u: 'https://communaute-etech.renault.fr' },
  { nom: 'Rappels officiels', d: 'RappelConso', u: 'https://rappel.conso.gouv.fr' },
];

// Points numérotés de la maquette 3D (même ordre que POINTS dans voiture3d.js)
export const VOITURE = {
  trappe: ['Trappe de charge', 'Sur l’aile avant droite. En haut la prise Type 2 (maison et bornes jusqu’à 22 kW), en bas les deux gros contacts du Combo (bornes rapides). Sur une place, avance ou recule selon le côté de la borne : le câble doit arriver à l’avant droit.'],
  avant: ['Caméra avant', 'Une des quatre caméras de ton option 360°. Elle est basse et prend la boue : essuie-la avec un chiffon doux. Le radar et les capteurs de stationnement sont aussi dans le bouclier.'],
  retros: ['Caméras des rétroviseurs', 'Une sous chaque rétroviseur. Elles montrent les trottoirs et les lignes, et complètent la vue de dessus. Rétroviseurs rabattus, la vue sur les côtés est fausse.'],
  arriere: ['Caméra arrière', 'Au-dessus de la plaque. Avec les trois autres, elle forme la vue de dessus. L’image colle quatre photos : un poteau fin ou un objet bas peut disparaître aux jonctions. Garde un œil dehors.'],
  feux: ['Phares LED adaptatifs', 'Ils restent en pleins phares et masquent seulement les voitures d’en face. La signature lumineuse fait aussi office de feux de jour.'],
  coffre: ['Hayon électrique', '545 litres sans rabattre les sièges. Range le câble Type 2 dans le bac sous le plancher : tu en auras besoin sur la plupart des bornes jusqu’à 22 kW.'],
  roues: ['Jantes de 19 pouces', 'Le dessin de la jante change selon l’année : la maquette en montre un proche du tien. Attention aux trottoirs, l’alu dépasse un peu du pneu.'],
  pneus: ['Pneus', 'Voiture lourde et couple immédiat : contrôle la pression à froid chaque mois. Elle est écrite sur l’étiquette de la portière. 0,5 bar en moins coûte plusieurs kilomètres d’autonomie.'],
};
export const TECHNO = [
  ['Recharge et énergie', ['Pompe à chaleur : chauffe en consommant moins', 'Recharge lente jusqu’à 11 kW (7,4 kW sur les premières)', 'Recharge rapide par prise Combo', 'Palettes de récupération et mode One Pedal']],
  ['Conduite', ['Régulateur adaptatif et maintien dans la voie', 'Alerte d’angle mort', 'Capteurs de stationnement avant, arrière et côtés', 'Caméra 360°, ton option']],
  ['À bord', ['Écran 12 pouces openR link avec Google intégré', 'CarPlay et Android Auto sans fil', 'Volant et sièges avant chauffants', 'Chargeur de téléphone sans fil', 'Climatisation à deux zones']],
  ['Pratique', ['Hayon électrique', 'Accès et démarrage sans clé', 'Rétroviseurs rabattables', 'Vitres arrière surteintées']],
];
export const APPLIS = [
  { nom: 'My Renault', d: 'Niveau de batterie, charge et chauffage à distance', u: 'https://myr.renault.fr' },
  { nom: 'Chargemap', d: 'Badge multi-réseaux, avis et photos', u: 'https://chargemap.com/fr-fr/map' },
  { nom: 'Electra', d: 'Réserver une borne rapide', u: 'https://www.go-electra.com/fr/' },
  { nom: 'Ionity', d: 'Autoroutes en Europe', u: 'https://www.ionity.eu/fr' },
  { nom: 'Tesla', d: 'Superchargeurs ouverts aux autres marques', u: 'https://www.tesla.com/fr_fr/findus' },
  { nom: 'Fastned', d: 'Stations rapides', u: 'https://www.fastnedcharging.com/fr' },
  { nom: 'Izivia', d: 'Réseau EDF', u: 'https://izivia.com' },
  { nom: 'Freshmile', d: 'Bornes de ville et de village', u: 'https://www.freshmile.com' },
  { nom: 'Power Dot', d: 'Parkings de magasins', u: 'https://www.powerdot.eu/fr' },
  { nom: 'Plugshare', d: 'Avis de conducteurs, monde entier', u: 'https://www.plugshare.com' },
];
