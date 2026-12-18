/**
 * Quand interroger chaque source : seul endroit où sont fixées les fréquences de la collecte.
 * Lu par la collecte (une source qui n'est pas « due » n'est pas interrogée : aucune requête, aucune ligne de journal)
 * et par l'espace admin (bloc « Prochaines requêtes »). Une nouvelle source se déclare ici (voir REGLES et REGLE_PRIX).
 * Les imports lancés à la main depuis l'espace admin ignorent ces règles.
 */
import { asc, eq, gte, max, sql } from 'drizzle-orm';
import { schema } from '../db';
import { addMonths } from '../format';
import { SERIES, SOURCES, seriesNationales, type Src } from './series-prix';

/** La collecte passe chaque jour à 16 h 37 UTC (deploy/systemd/indemnite-collecte.timer) */
export const HEURE_UTC = [16, 37] as const;

export type Regle =
  | { type: 'quotidien' }                    // chaque jour
  | { type: 'hebdo' }                        // le lundi ; le lendemain après un échec
  | { type: 'mensuel'; debut: number }       // à partir du jour « debut » du mois, chaque jour jusqu'à réception
  | { type: 'trimestriel'; debut: number };  // chaque jour à partir du jour « debut » du dernier mois du trimestre jusqu'à l'arrêté, sinon le lundi

/** Une source « lente » (rien de nouveau depuis ce nombre de jours) n'est plus interrogée que le lundi */
export const JOURS_SOURCE_LENTE = 45;

/** Sources hors coût de la vie : nom dans le journal → donnée et règle */
const REGLES: { source: string; donnee: string; regle: Regle }[] = [
  { source: 'BCE', donnee: 'Taux de change', regle: { type: 'quotidien' } },
  { source: 'Frankfurter', donnee: 'Taux de change (devises hors BCE)', regle: { type: 'quotidien' } },
  { source: 'Journal officiel (DILA)', donnee: 'Part géographique (arrêtés)', regle: { type: 'trimestriel', debut: 5 } },
  { source: 'Légifrance (API PISTE)', donnee: 'Part fixe', regle: { type: 'hebdo' } },
];
/**
 * Coût de la vie : toutes les sources de series-prix.ts suivent la même règle (indice du mois précédent, publié en général
 * après le 10). Une source qui publie plus tôt ou plus tard reçoit ici son propre jour de début.
 */
const REGLE_PRIX: Partial<Record<Src, Regle>> = {};
export const regleDe = (source: string): Regle => {
  const r = REGLES.find((x) => x.source === source); if (r) return r.regle;
  const src = (Object.keys(SOURCES) as Src[]).find((k) => SOURCES[k].nom === source);
  return (src && REGLE_PRIX[src]) || { type: 'mensuel', debut: 10 };
};

export function rythme(r: Regle) {
  if (r.type === 'quotidien') return 'chaque jour';
  if (r.type === 'hebdo') return 'le lundi (le lendemain après un échec)';
  if (r.type === 'mensuel') return `chaque jour dès le ${r.debut} du mois, jusqu’à réception (le lundi si rien de nouveau depuis ${JOURS_SOURCE_LENTE} jours)`;
  return `chaque jour dès le ${r.debut} du dernier mois du trimestre, jusqu’à l’arrêté ; sinon le lundi`;
}

/** Passages précédents d'une source (du plus ancien au plus récent) et ce qu'on sait des données déjà reçues */
export type Etat = {
  passages: { at: Date; statut: string; recu: boolean }[];
  /** Coût de la vie : vrai si toutes les séries de la source ont l'indice du mois précédant « mois » */
  aJour?: (mois: string) => boolean;
  /** Journal officiel : vrai si l'arrêté trimestriel qui prend effet à cette date (AAAA-MM-JJ) est déjà enregistré */
  arreteRecu?: (effet: string) => boolean;
};

const JOUR = 86400_000;
const jourDe = (d: Date) => d.toISOString().slice(0, 10);
const dfr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** Après un échec (ou une valeur à vérifier) au dernier passage, ou sans passage depuis 7 jours : interroger au passage suivant */
function relance(d: Date, e: Etat) {
  const der = e.passages.at(-1); if (!der) return true;
  if (d.getTime() - der.at.getTime() > 7 * JOUR - 3600_000) return true;
  const dernierPassage = e.passages.filter((p) => p.at.getTime() >= der.at.getTime() - 30 * 60_000);
  return jourDe(der.at) < jourDe(d) && dernierPassage.some((p) => p.statut === 'fail' || p.statut === 'check');
}
const lundi = (d: Date) => d.getUTCDay() === 1;

/** La source doit-elle être interrogée au passage du moment « d » ? Sinon, pourquoi (texte affiché dans l'espace admin) */
export function aInterroger(r: Regle, d: Date, e: Etat): { oui: boolean; pourquoi: string } {
  const hebdo = (pourquoi: string) => lundi(d) || relance(d, e) ? { oui: true, pourquoi: '' } : { oui: false, pourquoi };
  if (r.type === 'quotidien') return { oui: true, pourquoi: '' };
  if (r.type === 'hebdo') return hebdo('vérification une fois par semaine');
  const iso = jourDe(d), mois = iso.slice(0, 7), jour = Number(iso.slice(8, 10)), m = Number(iso.slice(5, 7));
  if (r.type === 'mensuel') {
    if (e.aJour?.(mois)) return { oui: false, pourquoi: 'indice du mois reçu' };
    if (jour < r.debut) return { oui: false, pourquoi: `parution attendue après le ${r.debut} du mois` };
    const fenetre = Date.UTC(Number(iso.slice(0, 4)), m - 1, r.debut);
    if (e.passages.some((p) => p.recu && p.at.getTime() >= fenetre)) return { oui: false, pourquoi: 'nouvel indice reçu ce mois-ci' };
    const premier = e.passages[0]?.at.getTime(), dernierRecu = e.passages.filter((p) => p.recu).at(-1)?.at.getTime();
    const depuis = d.getTime() - JOURS_SOURCE_LENTE * JOUR;
    if (premier != null && premier < depuis && !(dernierRecu != null && dernierRecu > depuis))
      return lundi(d) ? { oui: true, pourquoi: '' } : { oui: false, pourquoi: `rien de nouveau depuis plus de ${JOURS_SOURCE_LENTE} jours : vérification le lundi` };
    return { oui: true, pourquoi: '' };
  }
  // Journal officiel : arrêté trimestriel publié en général entre le 17 et le 28 du dernier mois du trimestre
  const debutTrim = (y: number, mm: number) => `${y + (mm > 12 ? 1 : 0)}-${String(((mm - 1) % 12) + 1).padStart(2, '0')}-01`;
  const y = Number(iso.slice(0, 4));
  if (m % 3 === 0 && jour >= r.debut) {
    const effet = debutTrim(y, m + 1);
    if (!e.arreteRecu?.(effet)) return { oui: true, pourquoi: '' };
    return hebdo(`arrêté du ${dfr(effet)} reçu : vérification une fois par semaine`);
  }
  if (m % 3 === 1 && !e.arreteRecu?.(`${mois}-01`)) return { oui: true, pourquoi: '' };   // arrêté en retard : on continue chaque jour
  return hebdo('vérification une fois par semaine en dehors des fins de trimestre');
}

/** Prochain passage de la collecte strictement après « apres » */
export function passageSuivant(apres: Date) {
  const d = new Date(Date.UTC(apres.getUTCFullYear(), apres.getUTCMonth(), apres.getUTCDate(), HEURE_UTC[0], HEURE_UTC[1]));
  return d.getTime() > apres.getTime() ? d : new Date(d.getTime() + JOUR);
}

/** Prochain passage où la source sera interrogée et, s'il est plus tard que le prochain passage, la raison de la pause */
export function prochaine(r: Regle, maintenant: Date, e: Etat): { at: Date; pause: string | null } {
  let d = passageSuivant(maintenant), pause: string | null = null;
  for (let k = 0; k < 400; k++, d = new Date(d.getTime() + JOUR)) {
    const a = aInterroger(r, d, e);
    if (a.oui) return { at: d, pause };
    pause ??= a.pourquoi;
  }
  return { at: d, pause };
}

/** État de chaque source, lu dans la base (journal des 200 derniers jours, indices et arrêtés enregistrés) */
export async function chargerEtats(db: any) {
  const J = schema.journal, depuis = new Date(Date.now() - 200 * JOUR);
  const [rows, derniers, arretes] = await Promise.all([
    db.select({ source: J.source, at: J.at, statut: J.statut, v: sql<boolean>`jsonb_array_length(${J.valeurs}) > 0` }).from(J).where(gte(J.at, depuis)).orderBy(asc(J.at)),
    db.select({ zone: schema.coutVie.zone, mois: max(schema.coutVie.mois) }).from(schema.coutVie).groupBy(schema.coutVie.zone),
    db.select({ effet: schema.arretes.effet }).from(schema.arretes).where(eq(schema.arretes.type, 'trim_pct')),
  ]);
  const etats = new Map<string, Etat>();
  const de = (s: string) => { if (!etats.has(s)) etats.set(s, { passages: [] }); return etats.get(s)!; };
  for (const r of rows) de(r.source).passages.push({ at: new Date(r.at), statut: r.statut, recu: !!r.v && ['ok', 'retry', 'check'].includes(r.statut) });
  const effets = new Set(arretes.map((a: any) => String(a.effet).slice(0, 10)));
  de('Journal officiel (DILA)').arreteRecu = (effet) => effets.has(effet);
  const dernier = new Map<string, string>(derniers.map((r: any) => [r.zone, r.mois]));
  const series = [...SERIES, ...seriesNationales()];
  for (const src of Object.keys(SOURCES) as Src[]) {
    const ss = series.filter((s) => s.src === src); if (!ss.length) continue;
    de(SOURCES[src].nom).aJour = (mois) => ss.every((s) => (dernier.get(s.cle) ?? '') >= addMonths(mois, -1));
  }
  return { etats, series, dernier };
}

/** La source doit-elle être interrogée maintenant ? (appelé par chaque collecteur, sauf import manuel) */
export async function aInterrogerMaintenant(db: any, source: string) {
  const { etats } = await chargerEtats(db);
  return aInterroger(regleDe(source), new Date(), etats.get(source) ?? { passages: [] });
}

/** Bloc « Prochaines requêtes » de l'espace admin : une ligne par source, dates en UTC (affichées à l'heure de Montréal) */
export async function calendrier(db: any, maintenant = new Date()) {
  const { etats, series, dernier } = await chargerEtats(db);
  const ligne = (source: string, donnee: string, attente?: string[]) => {
    const r = regleDe(source), e = etats.get(source) ?? { passages: [] }, p = prochaine(r, maintenant, e), der = e.passages.at(-1);
    return { source, donnee, rythme: rythme(r), derniere: der ? der.at.toISOString().slice(0, 19) : null, derniereStatut: der?.statut ?? null,
      prochaine: p.at.toISOString().slice(0, 19), pause: p.pause, attente };
  };
  const out = REGLES.map((x) => ligne(x.source, x.donnee));
  const attendu = addMonths(maintenant.toISOString().slice(0, 7), -1);
  for (const src of Object.keys(SOURCES) as Src[]) {
    const ss = series.filter((s) => s.src === src); if (!ss.length) continue;
    const enRetard = ss.filter((s) => (dernier.get(s.cle) ?? '') < attendu).map((s) => `${s.lib} (dernier indice : ${dernier.get(s.cle) ?? 'aucun'})`);
    out.push(ligne(SOURCES[src].nom, `Coût de la vie · ${ss.length > 1 ? ss.length + ' séries' : ss[0].lib}`, enRetard));
  }
  return out;
}
