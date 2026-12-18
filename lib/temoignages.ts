import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, inArray, lt } from 'drizzle-orm';
import { getDb, schema } from './db';
import { buildExports } from './export';
import { clientKeys, clesLimite, readCookie } from './auth';
import { nettoyerTexte } from './contact';
import { TEM_DELAI_MOIS, temCleQuartier, temStats, temValider, temZonesActives } from './temoignages-commun';

/**
 * Module Témoignages : questionnaire des volontaires.
 * - Aucune donnée d'identité enregistrée avec une réponse (ni nom, ni e-mail, ni adresse IP).
 * - Le site public ne reçoit que des totaux par groupe (monde, pays, zone), à partir d'un nombre minimal de réponses.
 * - Une réponse par personne tous les 6 mois : cookie technique + empreinte illisible (connexion et appareil ensemble).
 * - Accès au questionnaire : une question d'entrée et un captcha, qui donnent un jeton signé valable quelques heures.
 */
const secret = (usage: string) => createHmac('sha256', process.env.SESSION_SECRET || 'dev-uniquement-pas-pour-la-production').update(`temoignages:${usage}`).digest();
const signer = (s: string) => createHmac('sha256', secret('jeton')).update(s).digest('base64url');

export const DELAI_MS = TEM_DELAI_MOIS * 30.5 * 86400_000, JETON_MS = 3 * 3600_000, COOKIE_FAIT = 'mi_tem';

/** Question d'entrée : l'assureur santé des volontaires (toutes les écritures contenant son nom sont acceptées) */
export const accesValide = (reponse: unknown) =>
  typeof reponse === 'string' && reponse.length <= 100 &&
  reponse.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '').includes('april');

/** Jeton remis après la question d'entrée et le captcha ; exigé à l'envoi du questionnaire */
export function creerJeton(maintenant = Date.now()) { const exp = String(maintenant + JETON_MS); return `${exp}.${signer(exp)}`; }
export function jetonValide(jeton: unknown, maintenant = Date.now()) {
  if (typeof jeton !== 'string' || jeton.length > 200) return false;
  const [exp, sig] = jeton.split('.'); if (!exp || !sig || !/^\d{10,16}$/.test(exp) || Number(exp) < maintenant) return false;
  const a = Buffer.from(sig), b = Buffer.from(signer(exp));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Empreintes servant à la limite des 6 mois : le cookie, et la connexion + l'appareil ensemble (jamais l'adresse IP seule) */
export function clesTemoignage(req: Request) {
  const k = clientKeys(req), [cookie, reseau] = clesLimite(req, k.cookieId);
  return { cles: [`tem|${cookie}`, `tem|${reseau}|${k.sigHash}`], k };
}
export const cookieFait = (jusqua: Date) =>
  `${COOKIE_FAIT}=${jusqua.getTime()}; Path=/; Max-Age=${Math.round(DELAI_MS / 1000)}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

/** Date à partir de laquelle ce visiteur pourra répondre à nouveau, ou null s'il peut répondre maintenant */
export async function prochaineReponse(req: Request, cles: string[]): Promise<Date | null> {
  const c = Number(readCookie(req, COOKIE_FAIT)); if (c > Date.now() && c < Date.now() + DELAI_MS + 86400_000) return new Date(c);
  const db = await getDb() as any;
  await db.delete(schema.temoignagesLimites).where(lt(schema.temoignagesLimites.at, new Date(Date.now() - DELAI_MS)));
  const r = await db.select().from(schema.temoignagesLimites)
    .where(and(inArray(schema.temoignagesLimites.cle, cles), gt(schema.temoignagesLimites.at, new Date(Date.now() - DELAI_MS)))).orderBy(desc(schema.temoignagesLimites.at)).limit(1);
  return r.length ? new Date(new Date(r[0].at).getTime() + DELAI_MS) : null;
}

/** Zones, mois en cours et taux de change : tout ce qu'il faut pour contrôler une réponse */
export async function contexte() {
  const { histo } = await buildExports() as any, mois = new Date().toISOString().slice(0, 7);
  const fx = (dev: string) => { const a = histo.fx?.[dev]; if (!a) return null; for (let i = histo.months.length - 1; i >= 0; i--) if (histo.months[i] <= mois && a[i] != null) return a[i]; return null; };
  return { zones: temZonesActives(histo.zones) as Record<string, { p: string; d: string }>, mois, fx };
}

let cache: { at: number; stats: unknown } | null = null;
export const viderCache = () => { cache = null; };

const ligne = (r: any) => ({ id: r.id, at: new Date(r.at).toISOString(), type: r.type, zone: r.zone, pays: r.pays, debut: r.debut, fin: r.fin, quartier: r.quartier,
  dev: r.devise, r: r.reponses, m: r.eur, ml: r.montants, texte: r.texte, statut: r.statut });

/** Statistiques publiques (totaux par groupe, quartiers cités plusieurs fois, témoignages publiés), gardées une minute en mémoire */
export async function statistiques() {
  if (cache && Date.now() - cache.at < 60_000) return cache.stats;
  const db = await getDb() as any;
  const rows = (await db.select().from(schema.temoignages)).map(ligne);
  cache = { at: Date.now(), stats: temStats(rows) };
  return cache.stats;
}

/** Enregistre une réponse déjà autorisée (jeton et limite vérifiés par l'appelant) */
export async function enregistrer(corps: any, cles: string[]) {
  const b = { ...corps, texte: typeof corps?.texte === 'string' ? nettoyerTexte(corps.texte) : '' };
  const v = temValider(b, await contexte()) as { error?: string; row?: any };
  if (v.error) return { error: v.error as string };
  const x = v.row!, db = await getDb() as any;
  await db.insert(schema.temoignages).values({ type: x.type, zone: x.zone, pays: x.pays, debut: x.debut, fin: x.fin, quartier: x.quartier, devise: x.dev,
    reponses: x.r, montants: x.ml, eur: x.m, texte: x.texte, statut: x.texte ? 'attente' : 'aucun' });
  await db.insert(schema.temoignagesLimites).values(cles.map(cle => ({ cle })));
  viderCache();
  return { ok: true as const, prochain: new Date(Date.now() + DELAI_MS) };
}

/** Espace admin : les réponses les plus récentes, en entier */
export async function listerAdmin() {
  const db = await getDb() as any;
  return (await db.select().from(schema.temoignages).orderBy(desc(schema.temoignages.at)).limit(1000)).map(ligne);
}
export async function actionAdmin(id: number, action: 'publier' | 'refuser' | 'supprimer') {
  const db = await getDb() as any, t = schema.temoignages;
  const [r] = await db.select().from(t).where(eq(t.id, id)).limit(1);
  if (!r) return { error: 'Réponse introuvable.' };
  if (action === 'supprimer') await db.delete(t).where(eq(t.id, id));
  else { if (!r.texte) return { error: 'Cette réponse n’a pas de témoignage.' }; await db.update(t).set({ statut: action === 'publier' ? 'publie' : 'refuse' }).where(eq(t.id, id)); }
  viderCache();
  return { ok: true as const };
}
/** Retire un quartier de toutes les réponses d'une zone (faute de frappe, texte déplacé) : il n'est plus proposé, les réponses restent */
export async function retirerQuartier(zone: string, nom: string) {
  const db = await getDb() as any, t = schema.temoignages, cle = temCleQuartier(nom);
  const ids = (await db.select().from(t).where(eq(t.zone, zone))).filter((r: any) => r.quartier && temCleQuartier(r.quartier) === cle).map((r: any) => r.id);
  if (ids.length) await db.update(t).set({ quartier: null }).where(inArray(t.id, ids));
  viderCache();
  return { ok: true as const, n: ids.length };
}
