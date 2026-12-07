#!/usr/bin/env bash
# Robots qui visitent le site (toutes les heures) : lit le journal des visites de Caddy (lisible par root seulement) et
# écrit un résumé SANS adresse IP, jour par jour et robot par robot, dans /var/lib/indemnite-robots/robots.json.
# Ce résumé est lu par l'espace admin (module Statistiques). 30 jours au plus (durée de conservation du journal).
set -euo pipefail
DOSSIER=/var/log/indemnite-visites; SORTIE=/var/lib/indemnite-robots
install -d -m 0755 "$SORTIE"
[ -f "$DOSSIER/acces.log" ] || exit 0
find "$DOSSIER" -name 'acces.log*' -mtime -31 | sort -r | while read -r f; do
  case "$f" in *.gz) zcat "$f" ;; *) cat "$f" ;; esac
done | python3 -c '
import json, sys, re, collections, datetime, os
# Robots connus : (motif dans le navigateur annoncé, nom affiché, type)
CONNUS = [
  (r"Googlebot|Google-InspectionTool|GoogleOther|Storebot-Google|AdsBot-Google|Mediapartners-Google", "Google", "moteur de recherche"),
  (r"bingbot|BingPreview|msnbot", "Bing", "moteur de recherche"),
  (r"DuckDuckBot|DuckAssistBot", "DuckDuckGo", "moteur de recherche"),
  (r"YandexBot|YandexImages|Yandex", "Yandex", "moteur de recherche"),
  (r"Baiduspider", "Baidu", "moteur de recherche"),
  (r"Qwantbot|Qwant", "Qwant", "moteur de recherche"),
  (r"Applebot", "Apple", "moteur de recherche"),
  (r"SeznamBot", "Seznam", "moteur de recherche"),
  (r"PetalBot", "Petal (Huawei)", "moteur de recherche"),
  (r"GPTBot|ChatGPT-User|OAI-SearchBot", "OpenAI", "intelligence artificielle"),
  (r"ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai", "Anthropic", "intelligence artificielle"),
  (r"PerplexityBot|Perplexity-User", "Perplexity", "intelligence artificielle"),
  (r"Bytespider", "ByteDance", "intelligence artificielle"),
  (r"CCBot", "Common Crawl", "intelligence artificielle"),
  (r"Amazonbot", "Amazon", "intelligence artificielle"),
  (r"meta-externalagent|meta-externalfetcher|FacebookBot", "Meta", "intelligence artificielle"),
  (r"MistralAI-User", "Mistral", "intelligence artificielle"),
  (r"cohere-ai", "Cohere", "intelligence artificielle"),
  (r"AhrefsBot", "Ahrefs", "référencement"), (r"SemrushBot", "Semrush", "référencement"),
  (r"MJ12bot", "Majestic", "référencement"), (r"DotBot", "Moz", "référencement"),
  (r"DataForSeoBot", "DataForSEO", "référencement"), (r"BLEXBot", "BLEXBot", "référencement"),
  (r"facebookexternalhit", "Facebook (aperçu de lien)", "aperçu de lien"), (r"Twitterbot", "X / Twitter (aperçu de lien)", "aperçu de lien"),
  (r"LinkedInBot", "LinkedIn (aperçu de lien)", "aperçu de lien"), (r"Slackbot", "Slack (aperçu de lien)", "aperçu de lien"),
  (r"Discordbot", "Discord (aperçu de lien)", "aperçu de lien"), (r"WhatsApp", "WhatsApp (aperçu de lien)", "aperçu de lien"),
  (r"TelegramBot", "Telegram (aperçu de lien)", "aperçu de lien"),
  (r"UptimeRobot|Pingdom|StatusCake|BetterStack", "Surveillance de disponibilité", "surveillance"),
  (r"censys|CensysInspect|Expanse|Palo Alto|zgrab|masscan|Nmap|InternetMeasurement|ModatScanner|l9explore|Nuclei", "Scanners de sécurité", "scanner"),
  (r"HeadlessChrome|PhantomJS|Puppeteer|Playwright", "Navigateur automatisé", "outil automatique"),
  (r"^curl/|Wget|python-requests|python-httpx|aiohttp|Go-http-client|node-fetch|axios|okhttp|Java/|libwww-perl|Scrapy|undici", "Outils automatiques (scripts)", "outil automatique"),
]
CONNUS = [(re.compile(m, re.I), n, t) for m, n, t in CONNUS]
GENERIQUE = re.compile(r"([A-Za-z0-9._-]*(?:bot|crawler|spider|scraper)[A-Za-z0-9._-]*)", re.I)
STATIQUE = ("/_next/", "/u/", "/altcha.js", "/app.js", "/favicon", "/icon", "/countries-50m.json", "/robots.txt", "/api/")
def robot(ua):
    if not ua or ua == "-": return ("Sans navigateur annoncé", "outil automatique")
    for m, n, t in CONNUS:
        if m.search(ua): return (n, t)
    g = GENERIQUE.search(ua)
    if not g: return None
    n = re.sub(r"\.html?$", "", g.group(1))[:40]
    return ("Robot non identifié" if n.lower() in ("bot", "bots", "crawler", "spider", "scraper") else n, "autre robot")
jours = collections.defaultdict(lambda: {"requetes": 0, "robots": {}})
for ligne in sys.stdin:
    try: e = json.loads(ligne)
    except ValueError: continue
    r = e.get("request", {})
    j = datetime.datetime.fromtimestamp(e.get("ts", 0), datetime.timezone.utc).strftime("%Y-%m-%d")
    jours[j]["requetes"] += 1
    b = robot((r.get("headers", {}).get("User-Agent") or [""])[0])
    if not b: continue
    x = jours[j]["robots"].setdefault(b[0], {"type": b[1], "requetes": 0, "pages": 0})
    x["requetes"] += 1
    if not any(r.get("uri", "").startswith(s) for s in STATIQUE): x["pages"] += 1
res = {"maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "jours": dict(sorted(jours.items())[-31:])}
tmp = sys.argv[1] + ".tmp"
with open(tmp, "w") as f: json.dump(res, f, ensure_ascii=False)
os.chmod(tmp, 0o644); os.replace(tmp, sys.argv[1])
' "$SORTIE/robots.json"
