import { readFile } from 'node:fs/promises';

/** Résumé des robots écrit chaque heure sur le serveur par deploy/robots.sh (aucune adresse IP), monté en lecture seule */
const FICHIER = () => process.env.ROBOTS_FICHIER || '/app/robots/robots.json';
type Jour = { requetes: number; robots: Record<string, { type: string; requetes: number; pages: number }> };

/** Robots d'une période (aujourd'hui, 7 ou 30 jours ; au plus 30 jours, durée de conservation du journal du serveur) */
export async function robots(periode: string) {
  let d: { maj: string; jours: Record<string, Jour> };
  try { d = JSON.parse(await readFile(FICHIER(), 'utf8')); } catch { return null; }
  const n = periode === 'today' ? 1 : periode === '7d' ? 7 : 30;
  const depuis = new Date(Date.now() - (n - 1) * 86400_000).toISOString().slice(0, 10);
  const total = new Map<string, { type: string; requetes: number; pages: number }>();
  let requetes = 0;
  for (const [jour, v] of Object.entries(d.jours ?? {})) {
    if (jour < depuis) continue;
    requetes += v.requetes;
    for (const [nom, x] of Object.entries(v.robots ?? {})) {
      const t = total.get(nom) ?? { type: x.type, requetes: 0, pages: 0 };
      t.requetes += x.requetes; t.pages += x.pages; total.set(nom, t);
    }
  }
  const liste = [...total].map(([nom, x]) => ({ nom, ...x })).sort((a, b) => b.pages - a.pages || b.requetes - a.requetes);
  return {
    maj: d.maj, jours: n, requetes, requetesRobots: liste.reduce((s, x) => s + x.requetes, 0),
    distincts: liste.length, pages: liste.reduce((s, x) => s + x.pages, 0), liste: liste.slice(0, 40),
  };
}
