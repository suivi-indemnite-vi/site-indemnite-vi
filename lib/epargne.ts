import { asc, and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';

/** Postes de dépenses du module Épargne (mêmes codes que public/epargne.json) */
export const POSTES = ['log', 'ali', 'tra', 'tel', 'res', 'div'] as const;
export type Poste = (typeof POSTES)[number];
const donnee = (p: string) => `ep-${p}`;
const moisCourant = () => new Date().toISOString().slice(0, 7);

export type SaisieEpargne = { z: string; poste: Poste; m: string; v: number; src: string; at: string };

/** Dépenses saisies par l'admin encore en place : une par zone et par poste (la plus récente) */
export async function saisiesEpargne(): Promise<SaisieEpargne[]> {
  const db = await getDb() as any, last = new Map<string, any>();
  for (const o of await db.select().from(schema.valeursAdmin).orderBy(asc(schema.valeursAdmin.id))) {
    if (String(o.donnee).startsWith('ep-')) last.set(`${o.donnee}|${o.cle}`, o);
  }
  return [...last.values()].filter((o) => o.valeur != null && (POSTES as readonly string[]).includes(String(o.donnee).slice(3))).map((o) => ({
    z: o.cle, poste: String(o.donnee).slice(3) as Poste, m: o.periode, v: Number(o.valeur), src: o.source, at: new Date(o.at).toISOString(),
  }));
}

export const SaisieBody = z.object({
  z: z.string().min(1).max(120), poste: z.enum(POSTES),
  m: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), v: z.number().finite().min(0).max(50_000).optional(),
  src: z.string().trim().max(300).optional(), retirer: z.boolean().optional(),
});
export type SaisieDemande = z.infer<typeof SaisieBody>;

/** Enregistre (ou retire) la dépense d'un poste pour une zone ; chaque action est tracée dans l'historique */
export async function enregistrerSaisie(b: SaisieDemande, auteur: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = await getDb() as any;
  const [zone] = await db.select().from(schema.zones).where(eq(schema.zones.zone, b.z));
  if (!zone) return { ok: false, error: 'zone inconnue' };
  const actuelles = await saisiesEpargne(), avant = actuelles.find((s) => s.z === b.z && s.poste === b.poste);
  const trace = (vals: Record<string, unknown>) => db.insert(schema.historique).values({
    auteur, donnee: donnee(b.poste), cle: b.z, avant: avant ? String(avant.v) : null, controles: [], enregistree: 1, ...vals,
  });
  if (b.retirer) {
    if (!avant) return { ok: false, error: 'aucune saisie à retirer' };
    await db.delete(schema.valeursAdmin).where(and(eq(schema.valeursAdmin.donnee, donnee(b.poste)), eq(schema.valeursAdmin.cle, b.z)));
    await trace({ origine: 'retrait', periode: avant.m, apres: null, brut: '', source: 'saisie retirée : estimation automatique' });
    return { ok: true };
  }
  if (b.v == null || !b.m) return { ok: false, error: 'montant ou mois manquant' };
  if (b.m > moisCourant()) return { ok: false, error: 'mois dans le futur' };
  if (!b.src) return { ok: false, error: 'source manquante' };
  await db.delete(schema.valeursAdmin).where(and(eq(schema.valeursAdmin.donnee, donnee(b.poste)), eq(schema.valeursAdmin.cle, b.z)));
  await db.insert(schema.valeursAdmin).values({ donnee: donnee(b.poste), cle: b.z, periode: b.m, valeur: String(b.v), source: b.src });
  await trace({ origine: 'man', periode: b.m, apres: String(b.v), brut: String(b.v), source: b.src });
  return { ok: true };
}
