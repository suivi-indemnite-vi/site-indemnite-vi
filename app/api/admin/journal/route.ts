import { desc, gte, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { guardAdmin, sameOrigin } from '@/lib/admin-api';
import { IMPORT_MANUEL } from '@/lib/collect/core';
import { calendrier } from '@/lib/collect/calendrier';

export const dynamic = 'force-dynamic';

/**
 * Journal des requêtes des 7, 30 ou 160 derniers jours (7 par défaut : l'espace admin s'ouvre vite), au format attendu par l'interface admin,
 * avec le calendrier des prochaines requêtes de chaque source (bloc « Prochaines requêtes »)
 */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const db = await getDb() as any;
  const j = Number(new URL(req.url).searchParams.get('jours')), jours = [7, 30, 160].includes(j) ? j : 7;
  const since = new Date(Date.now() - jours * 86400_000);
  const [rows, cal] = await Promise.all([
    db.select().from(schema.journal).where(gte(schema.journal.at, since)).orderBy(desc(schema.journal.at)).limit(5000),
    calendrier(db),
  ]);
  const iso = (d: any) => new Date(d).toISOString().slice(0, 19);
  const entries = rows.reverse().map((r: any) => ({
    id: r.id, at: iso(r.at), type: r.donnee, src: r.source, title: r.titre, concerne: r.concerne ?? '', url: r.url, method: r.methode,
    http: r.http, ms: r.ms, size: r.taille, status: r.statut, values: r.valeurs, logs: r.etapes, err: r.cause, todo: r.queFaire, seen: !!r.vuLe,
  }));
  const last = entries.at(-1);
  const manuel = Array.isArray(last?.logs) && last.logs.some((l: unknown[]) => l?.[2] === IMPORT_MANUEL);
  return Response.json({ run: { start: last?.at ?? '', end: last?.at ?? '', from: manuel ? 'import manuel (espace admin)' : 'collecte automatique' }, entries, calendrier: cal },
    { headers: { 'Cache-Control': 'no-store' } });
}

/** Échecs « vus » : retirés de l'encadré « problèmes à traiter » ; les lignes du journal et leur détail ne changent pas */
export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const g = await guardAdmin(req); if (g) return g;
  const p = z.object({ ids: z.array(z.number().int().positive()).min(1).max(5000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const db = await getDb() as any;
  const vus = await db.update(schema.journal).set({ vuLe: new Date() }).where(inArray(schema.journal.id, p.data.ids)).returning({ id: schema.journal.id });
  return Response.json({ ok: true, n: vus.length });
}
