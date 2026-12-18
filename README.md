# Site d'information sur l'indemnité des volontaires internationaux (VIE / VIA)

Infos publiques sur les volontaires internationaux (VIE / VIA).

Site public et gratuit qui aide les volontaires internationaux à suivre leur indemnité et leur pouvoir d'achat, à
partir de **données publiques uniquement** (Journal officiel, Légifrance, BCE, Frankfurter, Statistique Canada).

- Aucune donnée inventée : une valeur absente reste vide, avec sa raison.
- Aucune donnée personnelle dans ce dépôt (documents et secrets refusés par `.githooks/pre-commit` et par les tests).
- Licence MIT.

## Fonctionnalités

- **Pouvoir d'achat VI** : indemnité actuelle par zone (VIE et VIA), conversion au taux de la BCE, coût de la vie, historique depuis 2014,
  grille des indemnités, comparaison entre pays (carte, classement, évolution), export CSV et PDF, méthodologie et sources.
- **Communauté** : proposition de valeurs d'indemnité et votes (enregistrés par le serveur, sans compte, protégés par une vérification
  anti-robot hébergée sur le serveur), validation par l'administrateur ; formulaire de contact.
- **Espace admin** (heures de Montréal) : journal des requêtes de collecte (avec les imports lancés à la main), historique des modifications
  (journal et historique gardés 160 jours), saisie contrôlée des indemnités, taux de change et indices (avec retrait d'une saisie),
  modération et suppression des propositions, messages reçus, statistiques de visite.
- **Exploitation** : une adresse par page (référencement), mises à jour automatiques de nuit avec retour arrière, aperçu privé,
  sauvegardes nocturnes et à la demande.

## Aperçu

Captures d'une installation de démonstration (réglages neutres : le nom affiché vient de `config-site/site.json`).

![Accueil : les modules](docs/captures/accueil.png)

**Pouvoir d'achat VI** : indemnité du moment, conversion au taux de la BCE, inflation locale et pouvoir d'achat.

![Pouvoir d'achat VI : vue d'ensemble](docs/captures/pouvoir-achat.png)

| Historique | Grille des indemnités |
|---|---|
| ![Historique](docs/captures/historique.png) | ![Grille des indemnités](docs/captures/grille.png) |

| Comparaison entre pays | Méthodologie |
|---|---|
| ![Comparaison entre pays](docs/captures/comparaison.png) | ![Méthodologie](docs/captures/methodologie.png) |

## 1. Ce qu'il faut installer

### Pour travailler sur le site (ordinateur de développement)

| Outil | Version | À quoi ça sert | Installation (Windows) |
|---|---|---|---|
| **Node.js** | 24 ou plus (testé avec 26 LTS) | faire tourner le site, les tests et la collecte | `winget install OpenJS.NodeJS.LTS` — ou https://nodejs.org |
| **npm** | fourni avec Node.js | installer les dépendances | — |
| **Git** | 2.40 ou plus | récupérer et envoyer le code | `winget install Git.Git` — ou https://git-scm.com |
| **GitHub CLI** (`gh`) | facultatif | créer des versions, suivre les tests | `winget install GitHub.cli` |

**Pas besoin de Docker ni de PostgreSQL** sur l'ordinateur : en local, le site utilise une base PostgreSQL intégrée
(PGlite), créée automatiquement dans `.data/`. **Umami (statistiques de visite) n'est pas inclus en local** : le site
local ne compte aucune visite et le module Statistiques de l'espace admin y affiche « indisponible ». Sur macOS ou Linux, installer les mêmes outils avec le gestionnaire
de paquets habituel.

### Pour mettre le site en ligne (serveur)

| Besoin | Détail |
|---|---|
| **Serveur** | VPS Ubuntu **26.04 LTS** ou **24.04 LTS**, 2 cœurs, 4 Go de mémoire, 20 Go de disque minimum |
| **Accès** | connexion SSH par clé, utilisateur avec droits `sudo` |
| **Nom de domaine** | enregistrements DNS A (et AAAA si IPv6) pour le domaine, `www`, `apercu` et `stats` |
| **Statistiques de visite** | **Umami** (open source, version figée), dans un conteneur sur le serveur. **installé par le script d'installation**, qui vous fait choisir votre identifiant et mot de passe Umami (détail : [docs/installation.md](docs/installation.md#statistiques-de-visite-umami)) |
| **Logiciels** | **rien à installer à la main** : le script d'installation installe Docker, le pare-feu, etc. |

Guide pas à pas : [docs/installation.md](docs/installation.md).

### Comptes personnels (chaque personne qui reprend le projet crée les siens)

| Compte | Obligatoire ? | Rôle | Guide |
|---|---|---|---|
| **GitHub** | oui | héberger le code ; les tests automatiques fabriquent les images publiées sur `ghcr.io` | — |
| **API Légifrance (PISTE)** | non (recommandé) | recalcul quotidien de la part fixe ; sans lui, la dernière valeur connue reste utilisée | [docs/configuration-piste.md](docs/configuration-piste.md) |

Les sources BCE, Frankfurter, Statistique Canada et Journal officiel (open data DILA) sont publiques et **sans compte**.

**Taux de change** : la BCE (cours de référence quotidiens, une trentaine de devises) est prioritaire. Les autres devises
(environ 110 : afghani, franc CFA, rial…) viennent de l'API publique [Frankfurter](https://frankfurter.dev)
(`https://api.frankfurter.dev/v2/rates?base=EUR&quotes=…&from=…`, sans clé ni quota), qui calcule un cours quotidien à partir
de plusieurs banques centrales. Le site stocke les cours quotidiens et calcule lui-même la moyenne de chaque mois ; les cours
du mois en cours et des 3 mois précédents sont redemandés à chaque passage pour suivre les corrections de Frankfurter
(`lib/collect/frankfurter.ts`). Une devise que la BCE se met à publier est reprise par la BCE automatiquement.

---

## 2. Démarrer le site sur son ordinateur

```
git clone https://github.com/<compte>/<dépôt>.git
cd <dépôt>
npm install
```

Puis :

1. **Configuration** : copier `.env.example` en `.env`. En local, seules les lignes de l'espace admin sont utiles :
   - `ADMIN_EMAIL` : email de connexion ;
   - `ADMIN_PASSWORD_HASH` : empreinte du mot de passe, à générer avec
     `node -e "require('@node-rs/argon2').hash('mon mot de passe').then(console.log)"` — dans le fichier `.env`,
     écrire chaque `$` sous la forme `\$` ;
   - `SESSION_SECRET` : une longue suite de caractères au hasard (clé qui signe le cookie de connexion admin et brouille
     les adresses IP du blocage ; sur le serveur, le script d'installation la crée tout seul) ;
   - `PISTE_CLIENT_ID` / `PISTE_CLIENT_SECRET` : facultatifs (voir le guide PISTE) ;
   - `UMAMI_*` : à laisser vides en local (pas d'Umami sur l'ordinateur). Sur le serveur, le script d'installation
     les remplit. Ne pas y recopier les valeurs du serveur : vos tests seraient comptés dans les vraies statistiques.
   - **Réglages du site** (facultatif) : copier `site.exemple.json` en `config-site/site.json` et l'adapter (nom du
     site, hébergeur, lien de dons, coûts d'hébergement). Ce dossier n'est jamais envoyé sur GitHub ; sans lui, le site
     affiche des valeurs neutres.
2. **Données** : `npm run db:seed` charge les données publiques de départ (quelques secondes).
3. **Site** : `npm run dev`, puis ouvrir http://localhost:3000 (espace admin : http://localhost:3000/#admin).

Le fichier `.env` et le dossier `.data/` ne sont jamais envoyés sur GitHub.

## 3. Commandes

### Sur l'ordinateur de développement

| Commande | Effet |
|---|---|
| `npm run dev` | site local avec rechargement automatique |
| `npm run build` | construit la version de production (vérifie qu'il n'y a pas d'erreur) |
| `npm test` | tests automatiques |
| `npm run typecheck` | contrôle des types (TypeScript) |
| `npm run db:seed` | (re)charge les données publiques de départ |
| `npm run collecte` | un passage de collecte : BCE, Frankfurter, Statistique Canada, Journal officiel, Légifrance |
| `npm run verifier:piste` | vérifie les identifiants de l'API Légifrance |

### Sur le serveur

À lancer dans une session SSH (`ssh <utilisateur>@<serveur>`). Les commandes qui en ont besoin demandent elles-mêmes les
droits d'administrateur.

| Commande | Effet |
|---|---|
| `site-etat` | état général : version en ligne, conteneurs, tâches programmées, sites supplémentaires, dernières sauvegardes, espace disque |
| `site-version` | version en ligne et versions publiées disponibles |
| `sudo site-version vX.Y.Z` | **installe tout de suite une version publiée sur GitHub** (mise à jour sans attendre la nuit, ou retour à une version précédente) ; sauvegarde avant, retour automatique en cas de problème |
| `site-sauvegarde` | sauvegarde immédiate : une archive nommée avec la date et les versions, déposée dans `~/sauvegardes` (voir ci-dessous) |
| `site-visites` | dernières pages vues et réseaux les plus actifs, adresses IP tronquées (`site-visites 100 7` : 100 pages sur 7 jours) |
| `site-mdp-admin` | choisir un nouveau mot de passe pour l'espace admin (en cas d'oubli) |
| `site-mdp-apercu` | choisir un nouveau mot de passe pour l'aperçu privé |
| `sudo site-debloquer` | lever les blocages de 48 h (après trop d'échecs de connexion à l'espace admin) |
| `sudo site-caddy-recharger` | prend en compte, sans coupure, les autres sites hébergés sur le même serveur (voir [Héberger un autre site sur le même serveur](docs/autre-site.md)) |

Tâches automatiques, lançables aussi à la main :

| Commande | Effet | Automatiquement |
|---|---|---|
| `sudo /usr/local/lib/mettre-a-jour.sh` | installe la dernière version publiée | chaque nuit, 05 h 17 UTC |
| `sudo /usr/local/lib/sauvegarder.sh` | sauvegarde de la base, gardée sur le serveur (7 copies) | chaque nuit, 03 h 47 UTC |
| `sudo /usr/local/lib/collecte.sh` | collecte des données (BCE, Frankfurter, Statistique Canada, Journal officiel, Légifrance), site et aperçu | chaque jour, 16 h 37 UTC |
| `sudo /usr/local/lib/apercu.sh` | met à jour l'aperçu si une version « en préparation » est disponible | toutes les 5 minutes |
| `sudo /usr/local/lib/robots.sh` | résumé des robots qui visitent le site (sans adresse IP), affiché dans le module Statistiques de l'espace admin | toutes les heures |

Autres opérations automatiques : le **ménage** accompagne la collecte quotidienne (messages de contact effacés après 60 jours, propositions
anciennes retirées, empreintes des votes effacées après 30 jours, journal des requêtes et historique des modifications gardés 160 jours), le **redémarrage** du serveur se fait à
04 h 47 UTC seulement si une mise à jour de sécurité d'Ubuntu l'exige, et les journaux du serveur tournent chaque semaine (8 semaines gardées).

### Vérifier les dernières mises à jour

| Commande (sur le serveur) | Ce qu'elle montre |
|---|---|
| `site-version` | version installée sur le vrai site (première ligne) |
| `sudo tail -10 /var/log/indemnite-maj.log` | mises à jour du **vrai site** : « Nouvelle version vX.Y.Z », « Version vX.Y.Z en ligne », « Déjà à jour », ou retour automatique en cas de problème |
| `sudo tail -10 /var/log/indemnite-apercu.log` | mises à jour de l'**aperçu** : une ligne par nouvelle version en préparation, avec son numéro et le repère du code (« Aperçu mis à jour : v1.9.0 en préparation · 70098f0 ») |
| `sudo tail -10 /var/log/indemnite-collecte.log` | derniers passages de la collecte des données |
| `sudo tail -10 /var/log/indemnite-sauvegarde.log` | dernières sauvegardes |

Le numéro de version est aussi affiché en bas de chaque page : `vX.Y.Z` sur le vrai site, `vX.Y.Z en préparation · <repère>`
sur l'aperçu.

### Télécharger une sauvegarde sur son ordinateur

Une seule ligne, depuis l'ordinateur (PowerShell, Terminal…) : sauvegarde à l'instant sur le serveur, puis téléchargement.

```
ssh -t <utilisateur>@<serveur> site-sauvegarde; scp "<utilisateur>@<serveur>:sauvegardes/*.tar.gz" <dossier>
```

On obtient une archive dont le nom dit tout, par exemple
`sauvegarde_2026-11-28_15h04UTC_site-v1.9.4_apercu-v1.9.5-1a2b3c4.tar.gz` (date et heure UTC, version du vrai site,
version de l'aperçu). Elle contient la base du site (`site.sql.gz`), les statistiques (`stats.sql.gz`), la configuration
du serveur (`env`, avec ses secrets) et les réglages du site (`site.json`) : à garder en lieu sûr. Astuce : un raccourci
dans `~/.ssh/config` (`Host`, `HostName`, `User`, `IdentityFile`) permet d'écrire simplement `ssh -t serveur site-sauvegarde`.

### Changer l'adresse du dépôt GitHub (renommage, autre compte ou organisation)

Après avoir renommé le dépôt ou l'organisation sur GitHub (ou déplacé le dépôt), deux réglages du serveur doivent suivre :
`GITHUB_PROPRIETAIRE` (compte ou organisation, **en minuscules** : il donne l'adresse des images `ghcr.io/<compte>/…`)
et `DEPOT` (adresse du code). Sur le serveur, en remplaçant `<compte>` et `<dépôt>` :

```
cd /opt/indemnite
sudo sed -i "s|^GITHUB_PROPRIETAIRE=.*|GITHUB_PROPRIETAIRE='<compte>'|; s|^DEPOT=.*|DEPOT='https://github.com/<compte>/<dépôt>.git'|" .env
sudo git remote set-url origin https://github.com/<compte>/<dépôt>.git
sudo git fetch -q --tags --prune --prune-tags origin
site-version
```

`site-version` doit lister les versions publiées du dépôt. Les images restent publiques après un renommage (vérifier
dans GitHub → l'organisation → **Packages** que `indemnite-site` et `indemnite-outils` sont « Public »).

Sur l'ordinateur de développement : `git remote set-url origin https://github.com/<compte>/<dépôt>.git`.

### Mettre en ligne une nouvelle version sans attendre la nuit

1. Publier la version sur GitHub : onglet **Actions** → « Tests et images » → **Run workflow** (branche `dev`, numéro de
   version facultatif, sinon celui de `package.json`).
2. Sur le serveur : `sudo site-version vX.Y.Z`.

### Héberger un autre site sur le même serveur

Un second site **indépendant** (son propre dépôt, ses propres conteneurs, son dossier `/opt/<autre-site>`) peut être
hébergé sur ce serveur. Il passe par le Caddy de ce site, seul à écouter sur les ports 80 et 443, qui lui fournit aussi
le https automatique. **Aucun fichier de ce dépôt n'est à modifier** (ni `Caddyfile`, ni `docker-compose.yml`) : tout se
fait dans le dépôt de l'autre site et dans un fichier du serveur. Détail complet du contrat : [docs/autre-site.md](docs/autre-site.md).

Dans les exemples : l'autre site s'appelle `tableau`, son adresse est `tableau.exemple.org`, son conteneur web
s'appelle `tableau-web` et écoute sur le port `8080`.

**1. Nom de domaine** — chez le registraire, un enregistrement `A` : `tableau.exemple.org` → adresse IP du serveur.

**2. Dans le dépôt de l'autre site : son `docker-compose.yml`** — brancher le conteneur web sur le réseau partagé
`caddy-partage`, **sans publier de port** (`ports:` inutile, Caddy le joint directement) :

```yaml
services:
  tableau-web:
    image: …                      # ou build: .
    restart: unless-stopped
    networks: [partage]            # ajouter aussi ses réseaux internes (base de données…) si besoin
networks:
  partage: { external: true, name: caddy-partage }
```

Choisir un nom de service unique (pas `site`, `apercu`, `umami` ni `caddy`). Démarrer l'autre site :
`cd /opt/tableau && sudo docker compose up -d`.

**3. Sur le serveur : un fichier `/opt/caddy-sites-supplementaires/tableau.caddy`** (le dossier existe déjà) :

```
sudo tee /opt/caddy-sites-supplementaires/tableau.caddy >/dev/null <<'EOF'
tableau.exemple.org {
	import securite
	reverse_proxy tableau-web:8080
}
EOF
sudo chmod 644 /opt/caddy-sites-supplementaires/tableau.caddy
```

Règles : uniquement les noms d'hôte de l'autre site (**jamais** le domaine de ce site, ni `www`, `apercu` ou `stats`) ;
pas de bloc d'options globales dans ce fichier (voir le cas de l'adresse IP ci-dessous) ; `import securite` reprend les en-têtes de sécurité de ce site (facultatif). Les
journaux d'accès sont à la charge de l'autre site (directive `log` dans son fichier s'il en veut).

**Cas particulier : un site servi directement sur l'adresse IP du serveur** (https://203.0.113.5, sans nom de
domaine). Les navigateurs n'envoient pas de nom (SNI) quand on tape une adresse IP ; il faut donc dire à Caddy quel
certificat présenter dans ce cas. Deux fichiers :

```
# /opt/caddy-sites-supplementaires/tableau.global  (options globales : seules default_sni et fallback_sni sont acceptées)
default_sni 203.0.113.5
```

```
# /opt/caddy-sites-supplementaires/tableau.caddy
203.0.113.5 {
	tls {
		issuer acme {
			profile shortlived
		}
	}
	import securite
	reverse_proxy tableau-web:8080
}
```

Le certificat Let's Encrypt « adresse IP » dure 6 jours et **Caddy le renouvelle seul** : aucune tâche à ajouter. Les
visiteurs qui arrivent par l'adresse IP reçoivent ce certificat ; ceux qui arrivent par un nom de domaine (ce site,
`www`, `apercu`, `stats`) ne voient aucune différence. Un seul `default_sni` sur tout le serveur. **Les deux fichiers
sont nécessaires** : sans le bloc de site de l'adresse IP, Caddy ignore `default_sni`. Un fichier `.global`
qui contient une autre option (émetteur ACME, e-mail, ports, administration de Caddy…) est automatiquement désactivé.

**4. Prise en compte, sans coupure** : `sudo site-caddy-recharger`. La commande vérifie la configuration, recharge
Caddy à chaud et affiche les sites supplémentaires actifs. Si un fichier est refusé, il est **désactivé** (renommé
`tableau.caddy.invalide` ou `tableau.global.invalide`) et ce site continue de fonctionner normalement : corriger le
fichier, lui rendre son nom, relancer la commande. `site-etat` affiche aussi la liste.

**Vérifier** : ouvrir https://tableau.exemple.org (le premier certificat peut prendre une minute) ;
`sudo docker network inspect caddy-partage --format '{{range .Containers}}{{.Name}} {{end}}'` doit lister le Caddy de ce
site et le conteneur de l'autre site.

**Retirer l'autre site** : `sudo rm -f /opt/caddy-sites-supplementaires/tableau.* && sudo site-caddy-recharger`, puis
arrêter ses conteneurs (`cd /opt/tableau && sudo docker compose down`).

## 4. Organisation du code

| Dossier | Contenu |
|---|---|
| `app/` | le site (Next.js) : page principale, API publique (`/api/data`, `/api/histo`) et API de l'espace admin |
| `public/app.js` | l'interface du site (navigation, graphiques, carte, espace admin) |
| `lib/` | base de données, calculs, contrôles des valeurs, collecte (`lib/collect/`) |
| `scripts/` | chargement des données, collecte, migrations |
| `data/` | données publiques de départ (historique reconstitué à partir du Journal officiel) |
| `deploy/` | installation et mises à jour du serveur, sauvegardes, tâches programmées |
| `content/` | gabarit des pages du site (généré à partir de la maquette) |
| `.github/` | tests automatiques et publication des versions |
| `docs/` | guides (installation, PISTE, autre site sur le même serveur) et évaluation de la vie privée |
| `tests/` | tests automatiques |

Technologies : Next.js 16, TypeScript, PostgreSQL 17 (PGlite en local), Drizzle ORM, Docker, Caddy.

## 5. Mises à jour et versions

Deux branches seulement :

| Branche | Rôle | Qui écrit dedans |
|---|---|---|
| `dev` | travail en cours : chaque envoi déclenche les tests, puis met à jour l'**aperçu privé** (`apercu.<domaine>`, toutes les 5 min) | vous (ou Claude), à chaque modification |
| `main` | **version en ligne** : toujours égale à la dernière version publiée `vX.Y.Z` | **personne à la main** : GitHub la met à jour tout seul |

- Chaque jour à 04 h 07 UTC, s'il y a du nouveau sur `dev` et que les tests passent, GitHub **avance `main` jusqu'à
  `dev`**, crée l'étiquette `vX.Y.Z` (nouvelle version : le numéro prévu dans `package.json`, celui des
  nouveautés affichées sur le site, sinon +1 au chiffre du milieu) et publie les images ; le serveur l'installe à 05 h 17 UTC
  (70 minutes de marge si GitHub lance sa tâche en retard),
  avec retour automatique en cas de problème.
- Pour publier tout de suite au lieu d'attendre la nuit : onglet **Actions** de GitHub → « Tests et images » →
  « Run workflow » (branche `dev`, numéro de version facultatif), puis sur le serveur `sudo site-version vX.Y.Z`.
- Pour revenir à une version précédente : `sudo site-version vX.Y.Z` sur le serveur (`main` n'a pas besoin de bouger).
- Le numéro de version est affiché en bas de chaque page.

## Dernières versions

<!-- journal:début -->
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
Journal complet : [CHANGELOG.md](CHANGELOG.md)
<!-- journal:fin -->

## 6. Vie privée

Le site republie des données publiques et recueille très peu de renseignements sur ses visiteurs : voir
[docs/evaluation-vie-privee.md](docs/evaluation-vie-privee.md) (évaluation Loi 25 / LPRPDE / RGPD, à tenir à jour).
