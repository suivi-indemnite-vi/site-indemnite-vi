import { and, count, desc, eq, inArray, like, or, sql } from 'drizzle-orm';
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

const NB = new Set([30, 100, 300]);
/** Type de donnée (« fx », « geo »…) : la colonne peut porter un suffixe (« geo-vie ») */
const typeIs = (t: string) => or(eq(schema.historique.donnee, t), like(schema.historique.donnee, `${t}-%`));

/**
 * Historique des modifications, filtré par le serveur (donnée, zone ou devise, origine, contrôle, période) et limité aux 30, 100 ou
 * 300 lignes les plus récentes : l'espace admin ne télécharge que ce qu'il affiche, quelle que soit la taille de la table.
 */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const q = new URL(req.url).searchParams, db = await getDb() as any, H = schema.historique;
  const t = q.get('t') || '', z = q.get('z') || '', o = q.get('o') || '', c = q.get('c') || '', n = NB.has(Number(q.get('n'))) ? Number(q.get('n')) : 30;
  // Période : jours de Montréal (AAAA-MM-JJ), « du » et « au » compris, l'un ou l'autre facultatif
  const jour = (k: string) => { const v = q.get(k) || ''; return /^\d{4}-\d\d-\d\d$/.test(v) ? v : ''; }, du = jour('du'), au = jour('au');
  const jourMtl = sql`(${H.at} AT TIME ZONE 'America/Toronto')::date`;
  const conds = [t ? typeIs(t) : undefined, z ? eq(H.cle, z) : undefined, o ? eq(H.origine, o) : undefined,
    c === 'ko' ? eq(H.enregistree, 0) : c === 'ok' ? eq(H.enregistree, 1) : undefined,
    du ? sql`${jourMtl} >= ${du}::date` : undefined, au ? sql`${jourMtl} <= ${au}::date` : undefined].filter(Boolean);
  const where = conds.length ? and(...conds) : undefined;
  const [rows, [{ total }], [{ nKo }], keys] = await Promise.all([
    db.select().from(H).where(where).orderBy(desc(H.at), desc(H.id)).limit(n),
    db.select({ total: count() }).from(H).where(where),
    db.select({ nKo: count() }).from(H).where(eq(H.enregistree, 0)),
    db.selectDistinct({ t: sql<string>`split_part(${H.donnee}, '-', 1)`, z: H.cle }).from(H),
  ]);
  const hist = rows.map((r: any) => {
    const t = String(r.donnee).split('-')[0], dec = t === 'fx' ? 4 : t === 'cpi' ? (Number(r.apres ?? r.avant ?? 0) % 1 ? 2 : 1) : 2;
    const src = r.source ? (/^JORFTEXT\d+$/.test(r.source) ? `<a href="https://www.legifrance.gouv.fr/jorf/id/${r.source}" target="_blank" rel="noopener">arrêté du Journal officiel</a>` : esc(r.source)) : '';
    const isNewMonth = t === 'cpi' && !['man', 'rest', 'val', 'unval'].includes(r.origine) && r.avant != null;
    return {
      id: r.id, at: atFr(new Date(r.at)), who: r.auteur, orig: r.origine, t, z: r.cle, m: r.periode, dec,
      old: isNewMonth ? null : r.avant == null ? null : Number(r.avant), prev: isNewMonth ? Number(r.avant) : undefined,
      nw: r.enregistree ? (r.apres == null ? null : Number(r.apres)) : null, raw: r.enregistree ? undefined : r.brut,
      chk: r.controles?.length ? r.controles : undefined, chkOn: r.brut ?? undefined, src,
    };
  });
  // rows : lignes affichées ; total : lignes correspondant aux filtres ; nKo : valeurs refusées (tous filtres confondus) ; zones : [donnée, zone ou devise]
  return Response.json({ rows: hist, total: Number(total), nKo: Number(nKo), zones: keys.map((k: any) => [k.t, k.z]) }, { headers: { 'Cache-Control': 'no-store' } });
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
