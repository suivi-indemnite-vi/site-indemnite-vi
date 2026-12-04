/**
 * Frankfurter : cours quotidiens des devises que la BCE ne publie pas (afghani, franc CFA, rial…) → table cours_quotidiens ;
 * moyenne du mois en cours (provisoire) et du mois précédent (définitive), même méthode que pour la BCE.
 * À chaque passage, les cours du mois en cours et des 3 mois précédents sont redemandés : un cours corrigé par Frankfurter
 * met à jour la moyenne du mois concerné, avec une ligne dans l'historique. Les mois plus anciens sont figés.
 * La BCE est prioritaire : une devise qu'elle publie n'est jamais demandée à Frankfurter.
 * API publique et gratuite, sans clé : https://frankfurter.dev (données de nombreuses banques centrales).
 */
import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { checkVal, allOk } from '../checks';
import { newEntry, log, fetchRetry, saveEntry, addHistory, type Value } from './core';
import { addMonths } from '../format';

export const FRANKFURTER_API = 'https://api.frankfurter.dev/v2';
const SOURCE = 'Frankfurter';
/** Mois passés revérifiés à chaque passage (en plus du mois en cours) : leurs cours sont redemandés et leur moyenne recalculée */
export const MOIS_REVERIFIES = 3;
const avg = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length * 1e6) / 1e6;
const dfr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/**
 * Devises suivies : celles dont la moyenne mensuelle la plus récente vient de Frankfurter.
 * La BCE est prioritaire : toute devise publiée par la BCE (cours quotidien depuis le début du mois précédent, ou dernière
 * moyenne mensuelle BCE) n'est jamais demandée à Frankfurter.
 */
export async function devisesFrankfurter(db: any, depuis: string): Promise<{ devises: string[]; bce: string[]; anciennes: string[] }> {
  const rows = await db.select({ devise: schema.tauxChange.devise, mois: schema.tauxChange.mois, source: schema.tauxChange.source }).from(schema.tauxChange);
  const last: Record<string, { mois: string; source: string }> = {};
  for (const r of rows) if (!last[r.devise] || r.mois > last[r.devise].mois) last[r.devise] = { mois: r.mois, source: String(r.source ?? '') };
  const daily = await db.select({ devise: schema.coursQuotidiens.devise }).from(schema.coursQuotidiens).where(and(gte(schema.coursQuotidiens.date, depuis), eq(schema.coursQuotidiens.source, 'BCE')));
  const bce = new Set<string>([...daily.map((r: any) => r.devise), ...Object.keys(last).filter((c) => last[c].source.startsWith('BCE'))]);
  bce.add('EUR');
  // Seules les devises utilisées par une zone d'indemnité (les anciennes devises, ex. BYR ou SLL, ne sont plus publiées)
  const used = new Set<string>((await db.select({ devise: schema.zones.devise }).from(schema.zones)).map((r: any) => r.devise).filter(Boolean));
  const cand = Object.keys(last).filter((c) => last[c].source.startsWith(SOURCE) && !bce.has(c));
  return { devises: cand.filter((c) => used.has(c)).sort(), bce: [...bce].sort(), anciennes: cand.filter((c) => !used.has(c)).sort() };
}

export async function collectFrankfurter() {
  const db = await getDb() as any;
  const today = new Date().toISOString().slice(0, 10), curM = today.slice(0, 7), firstM = addMonths(curM, -MOIS_REVERIFIES), start = `${firstM}-01`;
  const pastMs = Array.from({ length: MOIS_REVERIFIES }, (_, k) => addMonths(firstM, k));
  const { devises, bce, anciennes } = await devisesFrankfurter(db, start);
  const url = `${FRANKFURTER_API}/rates?base=EUR&quotes=${devises.join(',')}&from=${start}`;
  const e = newEntry('fx', SOURCE, 'Cours quotidiens (banques centrales)', url);
  log(e, 'info', `${devises.length} devises demandées, cours depuis le ${start} (mois en cours et ${MOIS_REVERIFIES} mois précédents) ; ${bce.length} devises exclues car publiées par la BCE (prioritaire)${anciennes.length ? ` ; anciennes devises plus utilisées par aucune zone, non demandées : ${anciennes.join(', ')}` : ''}`);
  if (!devises.length) { log(e, 'warn', 'Aucune devise à demander'); e.status = 'none'; await saveEntry(e); return e; }

  const body = await fetchRetry(e, url, { headers: { Accept: 'application/json' } }, 60);
  if (!body) { e.err = 'Frankfurter n’a pas répondu.'; e.todo = 'Rien à faire : les cours manquants seront demandés au prochain passage.'; await saveEntry(e); return e; }
  let rows: { date: string; quote: string; rate: number }[];
  try { rows = JSON.parse(body.toString('utf8')); if (!Array.isArray(rows)) throw new Error('pas une liste'); }
  catch (ex: any) {
    e.status = 'fail'; e.err = `Réponse illisible (${ex?.message ?? ex}).`; e.todo = 'Si cela se répète, vérifier que l’API Frankfurter n’a pas changé de format.';
    log(e, 'err', e.err); await saveEntry(e); return e;
  }
  const wanted = new Set(devises);
  rows = rows.filter((r) => r && wanted.has(r.quote));
  // Pour une devise sans cours le 1er, Frankfurter renvoie aussi son dernier cours connu, daté d'avant : on l'ignore
  const early = rows.filter((r) => String(r.date) < start);
  if (early.length) { rows = rows.filter((r) => String(r.date) >= start); log(e, 'info', `${early.length} cours datés d’avant le ${start} ignorés (dernier cours connu renvoyé en plus par Frankfurter) : ${[...new Set(early.map((r) => r.quote))].join(', ')}`); }
  log(e, 'info', `${rows.length} cours lus pour ${new Set(rows.map((r) => r.quote)).size} devises`);

  // Contrôle de chaque cours puis enregistrement des nouveaux
  const before = await db.select().from(schema.coursQuotidiens).where(and(gte(schema.coursQuotidiens.date, start), inArray(schema.coursQuotidiens.devise, devises)));
  const have = new Map<string, string>(before.map((r: any) => [`${String(r.date).slice(0, 10)}|${r.devise}`, String(r.taux)]));
  const avgBefore = (c: string) => { const v = before.filter((r: any) => r.devise === c && String(r.date).startsWith(curM)).map((r: any) => Number(r.taux)); return v.length ? avg(v) : null; };
  let added = 0, refused = 0; const fixed: string[] = [];
  const latest: Record<string, { d: string; raw: string; checks: ReturnType<typeof checkVal> }> = {};
  for (const r of rows) {
    const cur = r.quote, d = String(r.date), raw = String(r.rate);
    const ck = checkVal('fx', raw, d, /^\d{4}-\d\d-\d\d$/.test(d) && d >= start && d <= today);
    if (!latest[cur] || d > latest[cur].d) latest[cur] = { d, raw, checks: ck };
    if (!allOk(ck)) { refused++; log(e, 'warn', `${cur} du ${d} refusé au contrôle : ${ck.filter((x) => !x.ok).map((x) => `${x.c} (reçu ${x.got})`).join(', ')}`); continue; }
    const k = `${d}|${cur}`, old = have.get(k);
    if (old != null) {
      // Frankfurter peut encore corriger un cours récent (données arrivées en retard) : on suit la correction
      if (Number(old) !== Number(raw)) { await db.update(schema.coursQuotidiens).set({ taux: raw }).where(and(eq(schema.coursQuotidiens.date, d), eq(schema.coursQuotidiens.devise, cur))); have.set(k, raw); fixed.push(`${cur} du ${dfr(d)} : ${old} → ${raw}`); }
      continue;
    }
    await db.insert(schema.coursQuotidiens).values({ date: d, devise: cur, taux: raw, source: SOURCE }); have.set(k, raw); added++;
  }
  log(e, refused ? 'err' : 'info', `Contrôle type et format : ${rows.length - refused}/${rows.length} valeurs conformes${refused ? ` (${refused} refusées, non enregistrées)` : ''}`);
  if (refused) { e.status = 'check'; e.todo = 'Des cours ont été refusés au contrôle : voir le détail des valeurs.'; }
  if (fixed.length) log(e, 'warn', `${fixed.length} cours déjà enregistré(s) corrigé(s) par Frankfurter : ${fixed.slice(0, 20).join(' ; ')}${fixed.length > 20 ? ' ; …' : ''}`);
  const missing = devises.filter((c) => !latest[c]);
  if (missing.length) {
    log(e, 'warn', `Aucun cours reçu pour ${missing.length} devise(s) : ${missing.join(', ')}`);
    if (e.status === 'ok') { e.status = 'check'; e.todo = `Frankfurter n’a renvoyé aucun cours pour ${missing.join(', ')} : ces devises gardent leur dernière moyenne. Vérifier sur frankfurter.dev si elles sont toujours publiées.`; }
  }

  // Moyenne provisoire du mois en cours, par devise
  const after = await db.select().from(schema.coursQuotidiens).where(and(gte(schema.coursQuotidiens.date, `${curM}-01`), inArray(schema.coursQuotidiens.devise, devises)));
  let provChanged = 0;
  for (const [cur, l] of Object.entries(latest).sort()) {
    const vs = after.filter((r: any) => r.devise === cur).map((r: any) => Number(r.taux)), a = vs.length ? avg(vs) : null, b = avgBefore(cur);
    e.values.push({ key: cur, label: `1 € = ${cur} (cours du ${dfr(l.d)})`, v: Number(l.raw), raw: l.raw, dec: 4, avg: a, n: vs.length, date: l.d, checks: l.checks } as Value);
    if (a != null && b !== a && allOk(l.checks)) {
      provChanged++;
      await addHistory({ auteur: 'Collecte automatique', origine: 'frankfurter', donnee: 'fx', cle: cur, periode: curM, avant: b, apres: a, brut: `cours du ${l.d} : ${l.raw}`, controles: l.checks, enregistree: true, source: `Frankfurter · ${vs.length} cours jusqu’au ${dfr(l.d)}` });
    }
  }
  e.concerne = Object.values(latest).reduce((m, l) => (l.d > m ? l.d : m), '');

  // Mois passés : moyenne définitive de tous leurs cours quotidiens, recalculée à chaque passage (mise à jour seulement si elle change)
  const prev = await db.select().from(schema.coursQuotidiens).where(and(gte(schema.coursQuotidiens.date, start), lt(schema.coursQuotidiens.date, `${curM}-01`), inArray(schema.coursQuotidiens.devise, devises)));
  const old = await db.select().from(schema.tauxChange).where(and(inArray(schema.tauxChange.mois, pastMs), inArray(schema.tauxChange.devise, devises)));
  const oldBy = Object.fromEntries(old.map((r: any) => [`${r.mois}|${r.devise}`, r]));
  const finals: string[] = [];
  for (const m of pastMs) {
    const by: Record<string, number[]> = {}; for (const r of prev) if (String(r.date).startsWith(m)) (by[r.devise] ??= []).push(Number(r.taux));
    let n = 0;
    for (const [cur, vs] of Object.entries(by).sort()) {
      const a = avg(vs), o = oldBy[`${m}|${cur}`];
      if (o && Number(o.taux) === a && Number(o.nbJours) === vs.length && String(o.source).startsWith(SOURCE)) continue;
      await db.delete(schema.tauxChange).where(and(eq(schema.tauxChange.mois, m), eq(schema.tauxChange.devise, cur)));
      await db.insert(schema.tauxChange).values({ mois: m, devise: cur, taux: String(a), source: 'Frankfurter (moyenne des cours quotidiens)', nbJours: vs.length });
      const ck = checkVal('fx', String(a), m, true);
      await addHistory({ auteur: 'Collecte automatique', origine: 'frankfurter', donnee: 'fx', cle: cur, periode: m, avant: o ? Number(o.taux) : null, apres: a, brut: `moyenne de ${vs.length} cours`, controles: ck, enregistree: true, source: `Frankfurter · moyenne de ${vs.length} cours du mois` });
      n++;
    }
    if (n) finals.push(`${m} : ${n} devise(s)`);
  }
  log(e, finals.length ? 'ok' : 'info', finals.length ? `Moyennes des mois passés enregistrées ou corrigées — ${finals.join(' ; ')}` : `Moyennes de ${pastMs.join(', ')} vérifiées : inchangées`);
  log(e, 'ok', added || fixed.length ? `${added} nouveaux cours enregistrés${fixed.length ? `, ${fixed.length} corrigé(s)` : ''} ; moyennes provisoires de ${curM} mises à jour pour ${provChanged} devise(s)` : 'Aucun nouveau cours (déjà enregistrés)');
  if (!added && !fixed.length && !finals.length && e.status === 'ok') e.status = 'none';
  await saveEntry(e);
  return e;
}
