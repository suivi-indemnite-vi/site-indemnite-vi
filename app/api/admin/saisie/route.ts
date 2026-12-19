import { z } from 'zod';
import { and, asc, eq, desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { guardAdmin, sameOrigin } from '@/lib/admin-api';
import { checkVal, allOk } from '@/lib/checks';
import { quarterStart } from '@/lib/format';
import { resetExportCache } from '@/lib/export';

const Body = z.object({
  t: z.enum(['geo', 'fixe', 'fx', 'cpi']), z: z.string().max(120), m: z.string().regex(/^\d{4}-\d\d$/), mode: z.enum(['vie', 'via']).default('vie'),
  raw: z.string().max(40).optional(), src: z.string().max(300).default('saisie admin'), retirer: z.boolean().optional(),
});
const trunc2 = (x: number) => Math.floor(Math.round(x * 1e6) / 1e4) / 100;

/** Dernière saisie admin encore en place (null si aucune) */
async function adminValue(db: any, donnee: string, cle: string, periode: string) {
  const [o] = await db.select().from(schema.valeursAdmin).where(and(eq(schema.valeursAdmin.donnee, donnee), eq(schema.valeursAdmin.cle, cle), eq(schema.valeursAdmin.periode, periode))).orderBy(desc(schema.valeursAdmin.id)).limit(1);
  return o ? (o.valeur == null ? null : Number(o.valeur)) : undefined;
}

/** Valeur venant de la source (collecte ou base officielle), sans tenir compte des saisies admin */
async function sourceValue(db: any, donnee: string, cle: string, periode: string, mode: string) {
  if (donnee === 'fixe') { const f = await db.select().from(schema.partFixe); let v = null; for (const r of f) if (String(r.dateEffet).slice(0, 7) <= periode) v = Number(r.montant); return v; }
  if (donnee === 'fx') { const [r] = await db.select().from(schema.tauxChange).where(and(eq(schema.tauxChange.devise, cle), eq(schema.tauxChange.mois, periode))); return r ? Number(r.taux) : null; }
  if (donnee === 'cpi') { const [r] = await db.select().from(schema.coutVie).where(and(eq(schema.coutVie.zone, cle), eq(schema.coutVie.mois, periode))); return r ? Number(r.indice) : null; }
  const [g] = await db.select().from(schema.partGeo).where(and(eq(schema.partGeo.zone, cle), eq(schema.partGeo.trimestre, `${periode}-01`), eq(schema.partGeo.mode, mode as 'vie' | 'via')));
  return g?.montant == null ? null : Number(g.montant);
}

/** Valeur actuelle : dernière saisie admin, sinon valeur de la source */
async function current(db: any, donnee: string, cle: string, periode: string, mode: string) {
  const a = await adminValue(db, donnee, cle, periode);
  return a !== undefined ? a : sourceValue(db, donnee, cle, periode, mode);
}

const cible = (t: string, z: string, m: string, mode: string) => ({
  periode: t === 'geo' ? quarterStart(m) : m, cle: t === 'fixe' ? 'TOUTES' : z, donnee: t === 'geo' ? `geo-${mode}` : t,
});

/** Pour le formulaire : la saisie admin en place (ou null) et la valeur de la source qui reprendrait sa place si on la retire */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const q = new URL(req.url).searchParams;
  if (q.get('liste')) {
    // Saisies admin encore en place (la plus récente par donnée, clé et période), pour « Données collectées »
    const last = new Map<string, any>();
    for (const o of await (await getDb() as any).select().from(schema.valeursAdmin).orderBy(asc(schema.valeursAdmin.id))) last.set(`${o.donnee}|${o.cle}|${o.periode}`, o);
    const liste = [...last.values()].filter((o) => o.valeur != null && !String(o.donnee).startsWith('ep-')).map((o) => {   // ep-* : dépenses de l'épargne (admin Épargne)
      const [t, mode] = String(o.donnee).split('-');
      return { t, mode: mode ?? null, z: o.cle, m: o.periode, v: Number(o.valeur), src: o.source };
    });
    return Response.json({ liste });
  }
  const p = Body.pick({ t: true, z: true, m: true, mode: true }).safeParse({ t: q.get('t'), z: q.get('z') ?? '', m: q.get('m'), mode: q.get('mode') ?? 'vie' });
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const { periode, cle, donnee } = cible(p.data.t, p.data.z, p.data.m, p.data.mode), db = await getDb() as any;
  const a = await adminValue(db, donnee, cle, periode);
  return Response.json({ admin: a === undefined ? null : a, source: await sourceValue(db, donnee, cle, periode, p.data.mode) });
}

/** Saisie d'une valeur par l'admin : contrôle du type et du format, puis enregistrement (ou refus tracé dans l'historique) */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const g = await guardAdmin(req); if (g) return g;
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const b = p.data, db = await getDb() as any;
  const euro = b.t === 'geo' || b.t === 'fixe';
  const { periode, cle, donnee } = cible(b.t, b.z, b.m, b.mode);
  const cur = await current(db, donnee, cle, periode, b.mode);

  // Retrait d'une saisie admin : la valeur de la source reprend sa place (ou le mois reste sans valeur)
  if (b.retirer) {
    if ((await adminValue(db, donnee, cle, periode)) === undefined) return Response.json({ error: 'aucune saisie admin à retirer' }, { status: 400 });
    await db.delete(schema.valeursAdmin).where(and(eq(schema.valeursAdmin.donnee, donnee), eq(schema.valeursAdmin.cle, cle), eq(schema.valeursAdmin.periode, periode)));
    const src = await sourceValue(db, donnee, cle, periode, b.mode);
    await db.insert(schema.historique).values({
      auteur: process.env.ADMIN_EMAIL ?? 'admin', origine: 'retrait', donnee: b.t, cle, periode, avant: cur == null ? null : String(cur),
      apres: src == null ? null : String(src), brut: '', controles: [], enregistree: 1, source: src == null ? 'saisie retirée : aucune valeur de source' : 'saisie retirée : valeur de la source',
    });
    resetExportCache();
    return Response.json({ ok: true, value: src });
  }
  if (!b.raw) return Response.json({ error: 'valeur manquante' }, { status: 400 });

  const raw = b.raw, isPct = euro && /%/.test(raw), norm = raw.replace(/[\s€%]/g, '').replace(',', '.').replace(/^\+/, '');
  let chk = checkVal(isPct ? 'geo' : (b.t === 'geo' ? 'geoEur' : b.t), norm, b.m, true);
  if (!euro && /%/.test(raw)) chk = [...chk, { c: 'Format', exp: 'valeur, sans %', got: raw, ok: false }];
  let value: number | null = allOk(chk) ? (isPct ? (cur == null ? NaN : trunc2(cur * (1 + Number(norm) / 100))) : Number(norm)) : null;
  if (isPct && cur == null) { chk = [...chk, { c: 'Référence', exp: 'valeur actuelle connue', got: 'aucune', ok: false }]; value = null; }
  const ok = allOk(chk);
  await db.insert(schema.historique).values({
    auteur: process.env.ADMIN_EMAIL ?? 'admin', origine: 'man', donnee: b.t, cle, periode, avant: cur == null ? null : String(cur),
    apres: ok && value != null ? String(value) : null, brut: raw, controles: chk, enregistree: ok ? 1 : 0, source: b.src,
  });
  if (ok) { await db.insert(schema.valeursAdmin).values({ donnee, cle, periode, valeur: value == null ? null : String(value), source: b.src }); resetExportCache(); }
  return Response.json({ ok, refused: !ok, value, failed: chk.filter((c) => !c.ok).map((c) => c.c.toLowerCase()).join(', ') });
}
