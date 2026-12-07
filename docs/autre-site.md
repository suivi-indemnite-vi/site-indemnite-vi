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
   - vérifie la configuration complète ; un fichier refusé est **désactivé** (renommé `<nom>.caddy.invalide`) et le
     reste continue de fonctionner ;
   - recharge Caddy à chaud et affiche les sites supplémentaires actifs et désactivés (aussi visibles dans `site-etat`).

   Après correction d'un fichier désactivé : le renommer en `<nom>.caddy` et relancer `sudo site-caddy-recharger`.

4. **Les journaux d'accès sont à la charge du site supplémentaire** (directive `log` dans son propre fichier s'il en
   veut). Le journal des visites de ce site (`site-visites`) ne concerne que ce site.

Le nom de domaine du site supplémentaire doit pointer vers l'adresse IP du serveur (enregistrement DNS `A`) pour que
le certificat https soit obtenu.

## Ce qui est automatique

- Le dossier `/opt/caddy-sites-supplementaires` et le réseau `caddy-partage` sont créés par l'installation et à chaque
  mise en ligne (`deploy/preparer-caddy.sh`, sans effet s'ils existent déjà).
- Avant chaque redémarrage de Caddy (mise en ligne d'une version, changement du mot de passe de l'aperçu), la
  configuration est vérifiée ; un site supplémentaire invalide est désactivé et noté dans `/var/log/indemnite-maj.log`
  (« Site supplémentaire désactivé (configuration invalide) : <nom>.caddy »). Si la configuration de ce site elle-même
  est refusée, la mise en ligne revient à la version précédente, comme avant.
- Les tests automatiques du dépôt vérifient la configuration de Caddy avec un dossier vide et avec un site d'exemple.
