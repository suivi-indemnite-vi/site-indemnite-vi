#!/usr/bin/env bash
# Point d'extension de Caddy (autres sites hébergés sur ce serveur, voir docs/autre-site.md).
#   preparer-caddy.sh            : crée, si besoin, le dossier des sites supplémentaires et le réseau partagé (sans effet s'ils existent)
#   preparer-caddy.sh --valider  : idem, puis vérifie la configuration complète de Caddy ; si elle est refusée, désactive
#                                  les fichiers supplémentaires un par un (renommés en .invalide) jusqu'à ce qu'elle passe.
#                                  Les fichiers *.global (options globales) ne peuvent contenir que les options de OPTIONS_PERMISES.
#                                  Code de sortie 1 : configuration refusée même sans aucun site supplémentaire.
#   preparer-caddy.sh --synchroniser : le Caddyfile est monté comme fichier seul ; quand une mise à jour le remplace,
#                                  le conteneur garde l'ancienne version. Compare les empreintes et recrée Caddy si elles diffèrent.
# À lancer depuis /opt/indemnite (docker-compose.yml, Caddyfile et .env de la version installée).
set -euo pipefail
SUPP=${CADDY_SITES_SUPPLEMENTAIRES:-/opt/caddy-sites-supplementaires}   # autre dossier : essais seulement
journal(){ echo "$*"; echo "$(date -u +%FT%TZ) $*" >> /var/log/indemnite-maj.log 2>/dev/null || true; }

install -d -m 755 "$SUPP"
docker network inspect caddy-partage >/dev/null 2>&1 || docker network create caddy-partage >/dev/null

if [ "${1:-}" = "--synchroniser" ]; then
  H=$(sha256sum Caddyfile | cut -c1-64)
  C=$(docker compose exec -T caddy sha256sum /etc/caddy/Caddyfile 2>/dev/null | cut -c1-64 || true)
  [ -z "$C" ] || [ "$H" = "$C" ] && exit 0   # Caddy arrêté (il lira le bon fichier au démarrage) ou déjà à jour
  journal "Caddyfile du conteneur différent de celui du serveur : Caddy est recréé (coupure de quelques secondes)"
  docker compose up -d --force-recreate caddy >/dev/null 2>&1
  [ "$(docker compose exec -T caddy sha256sum /etc/caddy/Caddyfile 2>/dev/null | cut -c1-64)" = "$H" ] \
    || { journal "Caddy recréé mais son Caddyfile diffère encore de celui du serveur"; exit 1; }
  exit 0
fi
[ "${1:-}" = "--valider" ] || exit 0

# Options globales permises aux autres sites : sans effet sur ce site (émetteur ACME, e-mail, ports, administration… refusés)
OPTIONS_PERMISES="default_sni fallback_sni"
for g in "$SUPP"/*.global; do
  [ -e "$g" ] || continue
  # Lignes utiles (sans commentaires ni lignes vides) : « option valeur », une valeur simple (nom ou adresse IP)
  REFUS=$(sed -e 's/[[:space:]]#.*$//' -e 's/^[[:space:]]*#.*$//' "$g" | grep -v '^[[:space:]]*$' | while read -r opt val reste; do
    case " $OPTIONS_PERMISES " in *" $opt "*) ;; *) echo "$opt"; continue;; esac
    [[ -z "$reste" && "$val" =~ ^[A-Za-z0-9.:_-]+$ ]] || echo "$opt (valeur)"
  done | head -1)
  if [ -n "$REFUS" ]; then
    mv -f "$g" "$g.invalide"
    journal "Site supplémentaire désactivé (option globale non autorisée : $REFUS) : $(basename "$g")"
  fi
done

valider(){ docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1; }
# Si Caddy ne peut même pas démarrer (Docker, image), on ne désactive rien : ce n'est pas un problème de configuration
docker compose run --rm --no-deps -T caddy caddy version >/dev/null 2>&1 || { journal "Caddy ne peut pas être lancé pour la vérification"; exit 1; }
while ! SORTIE=$(valider); do
  # Fichier en cause : celui que cite l'erreur, sinon le plus récent
  F=""
  for c in "$SUPP"/*.caddy "$SUPP"/*.global; do
    [ -e "$c" ] || continue
    grep -qF "sites-supplementaires/$(basename "$c")" <<<"$SORTIE" && { F="$c"; break; }
  done
  [ -n "$F" ] || F=$(ls -1t "$SUPP"/*.caddy "$SUPP"/*.global 2>/dev/null | head -1 || true)
  if [ -z "$F" ]; then
    echo "$SORTIE" | tail -3 >&2
    journal "Configuration de Caddy invalide (sans site supplémentaire)"
    exit 1
  fi
  mv -f "$F" "$F.invalide"
  journal "Site supplémentaire désactivé (configuration invalide) : $(basename "$F")"
done
