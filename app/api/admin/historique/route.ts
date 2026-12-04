import { desc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';
import { guardAdmin, sameOrigin } from '@/lib/admin-api';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const MTL = new Intl.DateTimeFormat('fr-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Date et heure de Montréal, « JJ/MM/AAAA HH:MM » */
const atFr = (d: Date) => {
  const g = Object.fromEntries(MTL.formatToParts(d).map((x) => [x.type, x.value]));
  return `${g.day}/${g.month}/${g.year} ${g.hour}:${g.minute}`;
};

/** Historique des modifications, au format attendu par l'interface admin */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const db = await getDb() as any;
  const rows = await db.select().from(schema.historique).orderBy(desc(schema.historique.at), desc(schema.historique.id)).limit(5000);
  const hist = rows.map((r: any) => {
    const t = String(r.donnee).split('-')[0], dec = t === 'fx' ? 4 : t === 'cpi' ? 1 : 2;
    const src = r.source ? (/^JORFTEXT\d+$/.test(r.source) ? `<a href="https://www.legifrance.gouv.fr/jorf/id/${r.source}" target="_blank" rel="noopener">arrêté du Journal officiel</a>` : esc(r.source)) : '';
    const isNewMonth = r.origine === 'statcan' && r.avant != null;
    return {
      id: r.id, at: atFr(new Date(r.at)), who: r.auteur, orig: r.origine, t, z: r.cle, m: r.periode, dec,
      old: isNewMonth ? null : r.avant == null ? null : Number(r.avant), prev: isNewMonth ? Number(r.avant) : undefined,
      nw: r.enregistree ? (r.apres == null ? null : Number(r.apres)) : null, raw: r.enregistree ? undefined : r.brut,
      chk: r.controles?.length ? r.controles : undefined, chkOn: r.brut ?? undefined, src,
    };
  });
  return Response.json(hist);
}

/** Suppression de lignes de l'historique (les valeurs enregistrées ne changent pas) */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const g = await guardAdmin(req); if (g) return g;
  const p = z.object({ ids: z.array(z.number().int().positive()).min(1).max(5000) }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const db = await getDb() as any;
  const del = await db.delete(schema.historique).where(inArray(schema.historique.id, p.data.ids)).returning({ id: schema.historique.id });
  return Response.json({ ok: true, n: del.length });
}
