# Journal des versions

Fichier généré automatiquement à partir des nouveautés du site (page « Nouveautés ») : ne pas le modifier ici, la source est la liste `NEWS_SITE` de `outils/port_maquette.py`.

### Version 1.19.0
- Espace admin, module « Épargne en VI » : liste de toutes les zones avec leurs dépenses estimées par poste, fiche de chaque zone avec l’évolution des dépenses mois par mois
- Espace admin : chaque dépense estimée peut être remplacée par une valeur saisie à la main (montant, mois, source), qui suit ensuite l’inflation et le change ; « Supprimer la saisie » remet l’estimation automatique
- Simulateur et comparaison de l’épargne : les dépenses saisies par l’équipe du site sont signalées par ✎ avec leur source

### Version 1.18.0
- Fiche pays : noms des pays écrits correctement (accents, « au Japon », « aux États-Unis ») ; un pays écrit de deux façons dans le Journal officiel n’a plus qu’une fiche
- Liens vers la fiche du pays depuis la grille des indemnités, la comparaison entre pays, le pouvoir d’achat et les témoignages par pays
- Partage d’une fiche pays (WhatsApp, LinkedIn…) : image d’aperçu propre au pays, avec son indemnité VIE du mois

### Version 1.17.2
- Fiche pays : bouton « Voir les témoignages monde » dans tous les cas (le bouton vers les témoignages du pays reste réservé aux pays ayant au moins 5 réponses)

### Version 1.17.1
- Fiche pays : bouton « Répondre au questionnaire » des témoignages raccourci (le texte débordait du bouton)

### Version 1.17.0
- Nouveau module « Fiche pays » sur la page d’accueil : une page par pays (ex. /indemnite-vie/japon) avec l’indemnité VIE et VIA de chaque ville, son évolution depuis 2014, le montant en monnaie locale et le pouvoir d’achat, l’épargne possible et les témoignages de volontaires
- Espace admin, « Partage liens » : lien marqué de la fiche de n’importe quel pays

### Version 1.16.0
- Espace admin : nouveau module global « Partage liens » — liens de toutes les pages avec un marqueur selon l’endroit du partage (WhatsApp, LinkedIn, Facebook, forum, école…), bouton Copier et message prêt à partager ; les visites arrivées par ces liens apparaissent dans Statistiques → Sources des visiteurs

### Version 1.15.2
- Référencement : titres et descriptions des pages rédigés selon les recherches des internautes (« salaire VIE », grille de l’année, classement des pays…), questions fréquentes avec réponses chiffrées et date de mise à jour des données

### Version 1.15.1
- Référencement : chaque page contient désormais, dès son chargement, un vrai texte lisible par les moteurs de recherche (explication de l’indemnité, montants officiels par pays, évolution de la part fixe) ; l’affichage pour les visiteurs ne change pas

### Version 1.15.0
- Espace admin, Statistiques : nouveau bloc « Sources des visiteurs » — accès direct ou lien collé (WhatsApp, e-mail…), moteurs de recherche, réseaux sociaux, assistants IA, autres sites — avec les principaux sites d’origine et les étiquettes utm_source des liens ; robots jamais comptés
- Mesure d’audience : seul le nom du site d’où vient le visiteur est noté, jamais l’adresse de la page ni ses recherches
- Référencement : plan du site avec une date de mise à jour stable, adresse canonique complète et fil d’Ariane pour les moteurs de recherche

### Version 1.14.10
- Questionnaire Témoignages : un VI de 24 mois dont le mois de fin est le même que le mois de début (août 2025 → août 2027, par exemple) est de nouveau accepté

### Version 1.14.9
- Questionnaire Témoignages : un quartier est proposé aux suivants dès sa première saisie (il fallait 2 réponses identiques auparavant) ; l’espace admin permet toujours de le retirer

### Version 1.14.8
- Espace admin, module « Épargne en VI » : bouton « Mettre à jour taux de change et coût de la vie » (même import que le module Pouvoir d’achat VI) et détail des raisons des estimations non mises à jour ; les estimations sont recalculées dès la fin de l’import
- Espace admin, module « Épargne en VI » : estimations à surveiller regroupées par pays, avec une pastille de couleur par problème (non mise à jour, pays voisin, indice des prix particulier) et une légende

### Version 1.14.7
- Espace admin : un échec marqué « vu » dans le journal des requêtes n’est plus compté dans le badge « requête(s) en échec » de l’accueil de l’espace admin

### Version 1.14.6
- Comparaison de l’épargne : le symbole ⚠ apparaît pour toutes les zones à surveiller (comme dans le simulateur) et une bulle explique le problème de chaque pays au survol ou au toucher
- Espace admin : nouveau module « Épargne en VI » pour contrôler les estimations (zones sans estimation, estimations à surveiller, fraîcheur des sources, fréquentation)

### Version 1.14.5
- Résultats (Monde et Par pays) : la proportion de VIE et de VIA est affichée dans les chiffres clés, sur la carte (infobulle et donnée « Part de VIA »), dans le classement des pays, le tableau des zones et l’évolution dans le temps

### Version 1.14.4
- Résultats : le graphique « Évolution dans le temps » peut aussi s’afficher mois par mois (36 derniers mois), en plus de l’affichage par année

### Version 1.14.3
- Questionnaire Témoignages : seules les zones d’indemnité en vigueur sont proposées ; la date de fin du VI est obligatoire (fin prévue si le VI est en cours)
- Quartiers : les 7 plus choisis sont proposés, les autres s’ouvrent avec « Voir plus », rangés par ordre alphabétique dans un cadre à faire défiler, et la liste se filtre pendant la saisie
- Résultats : l’estimation affichée à côté du budget est présentée comme une estimation à partir de sources de données publiques
- Résultats : nouveau graphique « Évolution dans le temps » (satisfaction, indemnité adaptée, part qui épargne, loyer médian…), année par année, pour le monde, un pays ou une zone
- Page Par pays : bloc « Quartiers les plus cités » avec choix de la zone d’indemnité et classement des quartiers
- Affichage : retours à la ligne revus (libellés équilibrés sur deux lignes, repère « monde » placé sous le libellé, plus de mot isolé en fin de paragraphe)
- Espace admin Témoignages : présentation simplifiée en trois onglets (témoignages à relire, tableau des réponses avec détail, quartiers à retirer en un clic)

### Version 1.14.2
- Questionnaire Témoignages : la case « VI en cours » est alignée à côté de son texte, sous la date de fin

### Version 1.14.1
- Accueil et feuille de route : le module à venir sur l’assurance santé s’appelle désormais « Assurance santé en VI »

### Version 1.14.0
- Nouveau module « Témoignages de VI » : questionnaire anonyme pour les volontaires en cours ou anciens (logement, budget, transports, fins de mois, satisfaction), avec un témoignage libre facultatif relu avant publication
- Résultats visibles par tous : statistiques du monde entier (carte et classement des pays), puis par pays et par zone, comparées aux estimations du module Épargne ; un groupe ne s’affiche qu’à partir de 5 réponses
- Réponses réservées aux volontaires : question d’entrée avec vérification anti-robot, une réponse par personne tous les 6 mois, aucun nom ni e-mail demandé
- Quartier de résidence : les quartiers les plus choisis sont proposés, un nouveau quartier s’ajoute quand deux personnes l’indiquent
- Espace admin : nouveau module « Témoignages » pour relire les témoignages, retirer un quartier ou supprimer une réponse

### Version 1.13.0
- Nouveau module « Épargne en VI » : simulateur de l’épargne possible chaque mois et sur toute la durée du VI (6 à 24 mois), selon la zone, l’indemnité VIE ou VIA et vos dépenses ; rien de ce que vous saisissez n’est envoyé ni enregistré
- Dépenses pré-remplies pour chaque zone : estimation pour un même volontaire « type » (personne seule, locataire), à partir des dépenses des moins de 25 ans en France (INSEE) et des niveaux de prix de chaque pays (Banque mondiale), mise à jour avec l’inflation et le taux de change de la zone ; à adapter à votre situation
- Épargne réelle sur une période passée : choisissez le début et la fin de votre VI ; chaque mois, indemnité versée, taux de change réel et prix du mois, avec graphiques
- Comparaison de l’épargne entre pays pour une situation similaire : carte selon la donnée choisie (épargne, part épargnée, dépenses ou indemnité) et classement de toutes les zones, triable en cliquant sur le nom de chaque colonne
- Logement pris en charge par l’entreprise : aide au logement dans le simulateur et case « logement pris en charge à 100 % » dans la comparaison, avec la réduction de 20 % de l’indemnité géographique
- Nouvelle page « Méthodologie de l’épargne » : calcul, sources et limites des estimations

### Version 1.12.2
- Journal des requêtes : date et heure (Montréal) de chaque problème dans l’encadré rouge, du plus récent au plus ancien
- Espace admin : bloc « Prochaines requêtes » replié par défaut (une ligne de résumé, clic pour le détail)
- Coût de la vie : quand le FMI change l’année de base d’un indice sans mois commun avec l’ancienne (Libye : base 2008 puis base 2024), les nouveaux mois sont désormais raccordés automatiquement au lieu d’être refusés

### Version 1.12.1
- Espace admin : chaque échec du journal des requêtes peut être marqué « vu » (un par un ou tous à la fois) pour retirer l’encadré rouge ; la requête reste dans le journal avec son détail
- Espace admin : filtre par dates (du… au…) dans l’historique des modifications
- Espace admin : nouveau bloc « Prochaines requêtes » : dernière et prochaine requête de chaque source (date et heure de Montréal), avec la date de reprise quand une source est en pause
- Collecte : chaque source n’est plus interrogée que lorsqu’une nouvelle valeur peut paraître (taux de change chaque jour ; indices du coût de la vie chaque jour à partir du 10 du mois jusqu’à réception, le lundi pour une source sans nouveauté depuis 45 jours ; Journal officiel chaque jour autour de la fin de trimestre, sinon le lundi ; part fixe le lundi) ; un import lancé à la main interroge toujours la source
- Journal des requêtes : quand un texte de Légifrance n’est pas reçu, le calcul de la part fixe l’indique clairement au lieu d’évoquer un changement de format

### Version 1.12.0
- Coût de la vie pour presque toutes les zones d’indemnité : indice de la ville quand il est publié (États-Unis, Brésil, Australie, Japon, Inde, Italie, Suisse, Allemagne, Russie, Maroc, Cameroun, Pologne, Nigeria, Abou Dhabi), sinon indice du pays entier (FMI) ; pouvoir d’achat, inflation, historique, comparaison et PDF disponibles partout
- Avertissement ⚠ sous le choix de la zone quand l’indice utilisé ne correspond pas exactement à la zone (indice du pays ou de la région, série en retard ou interrompue, historique court)
- Nouvelle page « Indice utilisé pour chaque zone », avec recherche
- Comparaison entre pays : le graphique « Évolution dans le temps » a son propre choix de donnée (indemnité en euros, taux de change, coût de la vie ou pouvoir d’achat)
- Canada : les indices d’Ottawa, Toronto et Vancouver sont de nouveau mis à jour chaque mois (seul Montréal l’était) ; Vancouver utilisait par erreur l’indice du Canada entier

### Version 1.11.7
- Espace admin : le tableau du module « Certificats https » reste dans son cadre (texte à la ligne, défilement horizontal sur petit écran)
- Serveur : une nouvelle version de la configuration https est toujours prise en compte (la porte d’entrée est relancée quand son fichier a changé) ; écart signalé par « site-etat »

### Version 1.11.6
- Espace admin : nouveau module « Certificats https » (émetteur, date d’expiration et renouvellement automatique des certificats du site) ; module Statistiques : vrais visiteurs, visiteurs non retenus et robots (moteurs de recherche, IA, aperçus de liens, scanners…), avec le nombre de robots différents

### Version 1.11.5
- Serveur : un autre site hébergé sur la même machine peut désormais être servi en https directement sur l’adresse IP du serveur (options globales limitées et vérifiées automatiquement) ; aucun changement pour ce site et ses visiteurs

### Version 1.11.4
- Serveur : la porte d’entrée https du site peut désormais accueillir un autre site indépendant hébergé sur la même machine ; aucun changement pour ce site et ses visiteurs

### Version 1.11.3
- Mesure d’audience : les pages sont enregistrées sous leur vraie adresse (/pouvoir-achat, /grille-indemnites…) ; les statistiques de l’espace admin ne comptent plus que les visiteurs actifs (les robots sont écartés)

### Version 1.11.2
- Performances : l’historique des modifications est filtré par le serveur, qui n’envoie que les lignes affichées ; le journal des requêtes s’ouvre sur les 7 derniers jours (30 ou 160 jours au choix) ; calcul des pages publiques allégé (seuls les cours du mois en cours sont relus)

### Version 1.11.1
- Espace admin : l’historique des modifications affiche les 30, 100 ou 300 dernières lignes (le choix « Toutes » est retiré)

### Version 1.11.0
- Taux de change : les quelque 110 devises que la BCE ne publie pas (afghani, franc CFA, rial…) sont désormais mises à jour automatiquement chaque jour à partir de Frankfurter (moyenne mensuelle des cours quotidiens, revérifiée sur 3 mois) ; la BCE reste prioritaire

### Version 1.10.1
- Espace admin : suppression de lignes de l’historique des modifications, une par une ou toutes les lignes affichées (les valeurs enregistrées ne changent pas)

### Version 1.10.0
- Affichage optimisé pour les smartphones (iOS et Android, écran vertical) : menu compact ☰, tableaux présentés en fiches, historique mois par mois en fiches à déplier, grille avec détails à déplier, comparaison entre pays avec la liste avant la carte, graphiques plus hauts et valeurs au toucher, boutons et champs adaptés au doigt avec clavier numérique, espace admin compris ; mêmes informations qu’à l’ordinateur

### Version 1.9.11
- Espace admin : heures du journal et de l’historique affichées à l’heure de Montréal ; journal des requêtes regroupé par passage (couleur, P1/P2), légende réécrite et détail de chaque requête, heure de dépôt des fichiers du Journal officiel
- Espace admin : saisie manuelle des taux de change et de l’indice du coût de la vie, bouton pour retirer une saisie, étiquette « saisie admin » dans les données collectées ; bouton « Rétablir » retiré
- Journal des requêtes et historique des modifications conservés 160 jours (durée indiquée dans l’espace admin)

### Version 1.9.10
- Espace admin : le texte « Journal » montre toujours la dernière récupération de chaque source ; journal des requêtes numéroté (1/5…) et expliqué, valeurs du coût de la vie du mois le plus récent au plus ancien ; nettoyage du code et du dépôt

### Version 1.9.9
- Maintenance : outils de construction et de tests du site mis à jour (avertissements GitHub sur Node.js 20 supprimés)

### Version 1.9.8
- Propositions : la limite des 12 heures tient aussi compte de la date, pour proposer une valeur pour un autre mois dans la même zone

### Version 1.9.7
- Propositions : la limite des 12 heures s’applique désormais par type de valeur et par zone, pour proposer des valeurs pour d’autres zones ou pour la part fixe ; mention « Déjà proposé » sur ce qui est en attente des 12 heures

### Version 1.9.6
- Espace admin : suppression définitive d’une proposition ; journal des requêtes rangé par jour de la requête, avec les imports lancés à la main signalés

### Version 1.9.5
- Administration du serveur : sauvegarde complète à télécharger à tout moment, en une archive nommée avec la date et les versions, et commande pour changer le mot de passe de l’aperçu privé

### Version 1.9.4
- Nouvelle icône du site (carré bleu « € ») pour les onglets du navigateur, les résultats de recherche et l’écran d’accueil des téléphones

### Version 1.9.3
- Feuille de route : l’affichage optimisé pour smartphones devient la priorité

### Version 1.9.2
- Formulaire de contact : messages jusqu’à 2 500 caractères

### Version 1.9.1
- Feuille de route revue : organisée par module à venir (Épargne, Fiscalité, Logement, Frais de voyage, Assurance santé, Fin de VI, Témoignages, Carte du monde)

### Version 1.9.0
- Comparaison entre pays : la carte et le classement s’affichent de nouveau à l’ouverture de la page

### Version 1.8.1
- Espace admin : les boutons « Supprimer » et « Actualiser » du module Messages fonctionnent de nouveau

### Version 1.8.0
- Propositions et votes ouverts : proposez une valeur d’indemnité pas encore publiée et votez pour celles des autres (sans compte, avec vérification anti-robot) ; la valeur retenue est validée par l’administrateur

### Version 1.7.1
- Accueil : présentation plus claire de ce que propose le site

### Version 1.7.0
- Chaque page a désormais sa propre adresse (par ex. /historique ou /grille-indemnites) : plus facile à partager et à retrouver dans les moteurs de recherche, avec un aperçu soigné quand on partage un lien

### Version 1.6.0
- Sécurité renforcée : la carte, le PDF et la vérification anti-robot sont servis par le site lui-même (plus aucun service tiers), protections supplémentaires de l’espace admin et du serveur

### Version 1.5.0
- Page « Dons pour l’hébergement » : coûts affichés tels qu’ils ont été payés, en $ CA et en $ US (sans conversion), augmentant chaque mois

### Version 1.4.0
- Formulaire de contact ouvert : protégé par une vérification anti-robot (ALTCHA, hébergée sur le serveur du site), un message toutes les 12 heures, messages effacés après 60 jours
- Mentions légales : coordonnées de l’hébergeur complétées
- Statistiques de visite plus fiables : les robots sont mieux distingués des visiteurs (temps passé sur la page et interactions) ; page Confidentialité précisée (seul le réseau d’origine est gardé, tronqué)

### Version 1.3.0
- Vous pouvez désormais soutenir le site par un don, entièrement facultatif, via Liberapay : nouvelle page « Dons pour l’hébergement » (lien en bas de page), avec les coûts réels d’hébergement depuis le début du site

### Version 1.2.0
- Date du jour affichée en temps universel (UTC), avec la date de votre appareil quand elle diffère
- Espace admin : les boutons d’imports lancent réellement la collecte

### Version 1.1.0
- Page Confidentialité : la mesure d’audience n’utilise aucun cookie (identifiant anonyme renouvelé chaque mois) ; statistiques effacées après 25 mois

### Version 1.0.0
- Première version officielle du site : Pouvoir d’achat VI (vue d’ensemble, historique avec PDF récapitulatif, grille des indemnités, comparaison entre pays, méthodologie)
- Statistiques de visite : mesure d’audience installée sur le serveur du site, refusable à tout moment dans la page Confidentialité
