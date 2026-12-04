import { desc, gte } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { guardAdmin } from '@/lib/admin-api';
import { IMPORT_MANUEL } from '@/lib/collect/core';

export const dynamic = 'force-dynamic';

/** Journal des requêtes des 7, 30 ou 160 derniers jours (7 par défaut : l'espace admin s'ouvre vite), au format attendu par l'interface admin */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const db = await getDb() as any;
  const j = Number(new URL(req.url).searchParams.get('jours')), jours = [7, 30, 160].includes(j) ? j : 7;
  const since = new Date(Date.now() - jours * 86400_000);
  const rows = await db.select().from(schema.journal).where(gte(schema.journal.at, since)).orderBy(desc(schema.journal.at)).limit(5000);
  const iso = (d: any) => new Date(d).toISOString().slice(0, 19);
  const entries = rows.reverse().map((r: any) => ({
    id: r.id, at: iso(r.at), type: r.donnee, src: r.source, title: r.titre, concerne: r.concerne ?? '', url: r.url, method: r.methode,
    http: r.http, ms: r.ms, size: r.taille, status: r.statut, values: r.valeurs, logs: r.etapes, err: r.cause, todo: r.queFaire,
  }));
  const last = entries.at(-1);
  const manuel = Array.isArray(last?.logs) && last.logs.some((l: unknown[]) => l?.[2] === IMPORT_MANUEL);
  return Response.json({ run: { start: last?.at ?? '', end: last?.at ?? '', from: manuel ? 'import manuel (espace admin)' : 'collecte automatique' }, entries });
}
