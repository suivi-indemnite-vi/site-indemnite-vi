#!/usr/bin/env bash
# Point d'extension de Caddy (autres sites hébergés sur ce serveur, voir docs/autre-site.md).
#   preparer-caddy.sh            : crée, si besoin, le dossier des sites supplémentaires et le réseau partagé (sans effet s'ils existent)
#   preparer-caddy.sh --valider  : idem, puis vérifie la configuration complète de Caddy ; si elle est refusée, désactive
#                                  les fichiers supplémentaires un par un (renommés en .caddy.invalide) jusqu'à ce qu'elle passe.
#                                  Code de sortie 1 : configuration refusée même sans aucun site supplémentaire.
# À lancer depuis /opt/indemnite (docker-compose.yml, Caddyfile et .env de la version installée).
set -euo pipefail
SUPP=/opt/caddy-sites-supplementaires
journal(){ echo "$*"; echo "$(date -u +%FT%TZ) $*" >> /var/log/indemnite-maj.log 2>/dev/null || true; }

install -d -m 755 "$SUPP"
docker network inspect caddy-partage >/dev/null 2>&1 || docker network create caddy-partage >/dev/null

[ "${1:-}" = "--valider" ] || exit 0
valider(){ docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile 2>&1; }
# Si Caddy ne peut même pas démarrer (Docker, image), on ne désactive rien : ce n'est pas un problème de configuration
docker compose run --rm --no-deps -T caddy caddy version >/dev/null 2>&1 || { journal "Caddy ne peut pas être lancé pour la vérification"; exit 1; }
while ! SORTIE=$(valider); do
  # Fichier en cause : celui que cite l'erreur, sinon le plus récent
  F=""
  for c in "$SUPP"/*.caddy; do
    [ -e "$c" ] || continue
    grep -qF "sites-supplementaires/$(basename "$c")" <<<"$SORTIE" && { F="$c"; break; }
  done
  [ -n "$F" ] || F=$(ls -1t "$SUPP"/*.caddy 2>/dev/null | head -1 || true)
  if [ -z "$F" ]; then
    echo "$SORTIE" | tail -3 >&2
    journal "Configuration de Caddy invalide (sans site supplémentaire)"
    exit 1
  fi
  mv -f "$F" "$F.invalide"
  journal "Site supplémentaire désactivé (configuration invalide) : $(basename "$F")"
done
