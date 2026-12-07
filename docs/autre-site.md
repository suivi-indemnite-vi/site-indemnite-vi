# Héberger un autre site sur le même serveur

Le serveur n'a qu'une seule porte d'entrée sur Internet : le conteneur **Caddy** de ce site, seul à écouter sur les
ports 80 et 443 (https et certificats automatiques). Un second site **indépendant** (ses propres conteneurs, son propre
dossier `/opt/<autre-site>`, son propre dépôt) peut passer par cette même porte d'entrée, sans rien modifier dans ce dépôt.
Le fonctionnement de ce site n'en est pas changé : tant qu'aucun site supplémentaire n'est déclaré, la configuration de
Caddy est strictement identique.

## Le contrat

1. **Un fichier par site supplémentaire** : `/opt/caddy-sites-supplementaires/<nom>.caddy`
   - propriétaire `root`, lisible par tous (`chmod 644`), dans un dossier que seul `root` peut modifier ;
   - il ne déclare **que ses propres noms d'hôte** (par exemple `tableau.exemple.org`), **jamais** le domaine de ce site
     ni l'un de ses sous-domaines (`www`, `apercu`, `stats`) ;
   - il peut reprendre les en-têtes de sécurité de ce site avec `import securite` ;
   - pas de bloc d'options globales (`{ … }` sans nom d'hôte) : ce fichier est inclus à la fin de la configuration.
     Les options globales passent par un fichier `<nom>.global` (voir ci-dessous).

   Exemple :

   ```caddyfile
   tableau.exemple.org {
   	import securite
   	reverse_proxy tableau-web:8080
   }
   ```

2. **Le conteneur du site supplémentaire est branché sur le réseau Docker externe `caddy-partage`**, et Caddy le
   joint par son nom de service et son port interne (`reverse_proxy service:port`). Aucun port n'est à publier sur le
   serveur. Dans le `docker-compose.yml` du site supplémentaire :

   ```yaml
   services:
     tableau-web:
       image: …
       networks: [partage]
   networks:
     partage: { external: true, name: caddy-partage }
   ```

   Le nom de service doit être unique sur ce réseau (éviter `site`, `apercu`, `umami`, `caddy`).

3. **Prise en compte, sans coupure** : `sudo site-caddy-recharger`
   - crée si besoin le dossier et le réseau partagé ;
   - vérifie la configuration complète ; un fichier refusé est **désactivé** (renommé `<nom>.caddy.invalide` ou
     `<nom>.global.invalide`) et le reste continue de fonctionner ;
   - recharge Caddy à chaud et affiche les sites supplémentaires actifs et désactivés (aussi visibles dans `site-etat`).

   Après correction d'un fichier désactivé : lui rendre son nom (`<nom>.caddy`, `<nom>.global`) et relancer `sudo site-caddy-recharger`.

4. **Les journaux d'accès sont à la charge du site supplémentaire** (directive `log` dans son propre fichier s'il en
   veut). Le journal des visites de ce site (`site-visites`) ne concerne que ce site.

Le nom de domaine du site supplémentaire doit pointer vers l'adresse IP du serveur (enregistrement DNS `A`) pour que
le certificat https soit obtenu.

## Options globales : fichier `<nom>.global`

Les options globales de Caddy ne peuvent figurer que dans le bloc `{ … }` en tête du `Caddyfile` de ce site, qui
importe les fichiers `/opt/caddy-sites-supplementaires/*.global`. Pour que ce site ne puisse jamais être cassé ni
détourné, **seules deux options sont acceptées**, une par ligne, avec une valeur simple (nom ou adresse IP) :
`default_sni` et `fallback_sni`. Commentaires (`#`) et lignes vides sont permis. Tout autre contenu (émetteur ACME,
e-mail, ports, administration de Caddy, blocs, variables…) fait **désactiver** le fichier, avec une ligne
« Site supplémentaire désactivé (option globale non autorisée : …) » dans `/var/log/indemnite-maj.log`.
Un seul `default_sni` sur tout le serveur.

### Site servi sur l'adresse IP du serveur

Les navigateurs n'envoient pas de nom de serveur (SNI) quand on tape une adresse IP. Caddy tourne dans Docker : sans
SNI, il cherche un certificat pour l'adresse interne du conteneur et la connexion échoue. `default_sni` lui indique
quel certificat présenter dans ce cas.

```
# /opt/caddy-sites-supplementaires/tableau.global
default_sni 203.0.113.5
```

```caddyfile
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

- Certificat Let's Encrypt « adresse IP » de 6 jours (profil `shortlived`), **renouvelé automatiquement par Caddy** :
  aucune tâche à ajouter.
- Les clients sans SNI (accès par l'adresse IP) reçoivent ce certificat ; les clients avec SNI (ce site, `www`,
  `apercu`, `stats`, les autres sites supplémentaires) ne voient aucune différence.
- **Les deux fichiers sont nécessaires** : sans bloc de site pour l'adresse IP (dans `<nom>.caddy`), Caddy ignore
  `default_sni` et l'accès sans nom continue d'échouer (alerte TLS « internal error »).
- Vérifier : `openssl s_client -connect 203.0.113.5:443 -noservername` doit réussir.

## Ce qui est automatique

- Le dossier `/opt/caddy-sites-supplementaires` et le réseau `caddy-partage` sont créés par l'installation et à chaque
  mise en ligne (`deploy/preparer-caddy.sh`, sans effet s'ils existent déjà).
- Avant chaque redémarrage de Caddy (mise en ligne d'une version, changement du mot de passe de l'aperçu), la
  configuration est vérifiée ; un site supplémentaire invalide est désactivé et noté dans `/var/log/indemnite-maj.log`
  (« Site supplémentaire désactivé (configuration invalide) : <nom>.caddy », ou « option globale non autorisée »
  pour un `.global`). Si la configuration de ce site elle-même
  est refusée, la mise en ligne revient à la version précédente, comme avant.
- Le `Caddyfile` de ce site est monté dans Caddy comme fichier seul : quand une mise à jour le remplace, le conteneur
  garderait l'ancienne version. La mise en ligne et `site-caddy-recharger` comparent les empreintes et recréent Caddy
  si elles diffèrent (quelques secondes de coupure) ; `site-etat` signale un écart.
- Les tests automatiques du dépôt vérifient la configuration de Caddy avec un dossier vide, avec un site d'exemple et
  avec un fichier d'options globales d'exemple.
