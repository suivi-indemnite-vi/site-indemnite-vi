/**
 * Chargement des données publiques de départ (dossier data/) dans la base.
 * Relançable sans risque : les tables de données sont vidées puis rechargées ;
 * le journal des requêtes et l'historique des modifications ne sont jamais touchés.
 */
import { readFileSync } from 'node:fs';
import { parseCsv } from '../lib/csv';
import { getDb, schema } from '../lib/db';
import { migrate } from '../lib/db/migrate';

const read = (f: string) => parseCsv(readFileSync(`data/${f}`, 'utf8'));
const num = (v: string) => (v === '' ? null : v);

async function insertAll<T>(db: Awaited<ReturnType<typeof getDb>>, table: any, rows: T[], size = 1000) {
  for (let i = 0; i < rows.length; i += size) await (db as any).insert(table).values(rows.slice(i, i + size));
}

async function main() {
  await migrate();
  const db = await getDb();
  const devises = new Map(read('pays-devises.csv').map((r) => [r.pays, r.devise || null]));
  const geo = read('indemnite-part-geo-trimestrielle.csv');

  await (db as any).delete(schema.partGeo);
  await (db as any).delete(schema.zones);
  await (db as any).delete(schema.partFixe);
  await (db as any).delete(schema.tauxChange);
  await (db as any).delete(schema.coutVie);

  const zones = [...new Map(geo.map((r) => [r.zone, { zone: r.zone, pays: r.pays, devise: devises.get(r.pays) ?? null }])).values()];
  await insertAll(db, schema.zones, zones);

  const pg = geo.flatMap((r) => (['vie', 'via'] as const).map((mode) => ({
    zone: r.zone, trimestre: r.trimestre, mode,
    montant: num(r[`${mode}_part_geo`]), statut: r[`${mode}_statut`] || 'manquant', source: r[`${mode}_source`] || null,
  })));
  await insertAll(db, schema.partGeo, pg);

  await insertAll(db, schema.partFixe, read('part-fixe.csv').map((r) => ({
    dateEffet: r.date_effet, indiceMajore: Number(r.indice_majore), traitementAnnuel: r.traitement_annuel,
    montant: r.part_fixe_tronquee, sourceIndices: r.source_ib_im, sourceTraitement: r.source_traitement,
  })));

  await insertAll(db, schema.tauxChange, read('taux-change-mensuel.csv').map((r) => ({
    mois: r.mois, devise: r.devise, taux: r.eur_vers_devise, source: r.source, nbJours: r.nb_jours ? Number(r.nb_jours) : null,
  })));

  await insertAll(db, schema.coutVie, read('cout-vie-mensuel.csv').map((r) => ({
    zone: r.zone, mois: r.mois, indice: r.indice, serie: r.serie, vecteur: r.vecteur || null, source: r.source, publieLe: r.publie_le || null,
  })));

  await (db as any).delete(schema.coursQuotidiens);
  await insertAll(db, schema.coursQuotidiens, read('cours-quotidiens.csv').map((r) => ({ date: r.date, devise: r.devise, taux: r.eur_vers_devise, source: r.source })));

  await (db as any).delete(schema.arretes);
  await insertAll(db, schema.arretes, read('arretes.csv').map((r) => ({
    cid: r.cid, type: r.type, publieLe: r.publie_le, signeLe: r.signe_le || null, effet: r.effet || null, titre: r.titre,
  })));

  // Le journal des requêtes et l'historique des modifications ne sont pas préremplis : ils se remplissent avec la collecte réelle.
  console.log(`zones=${zones.length} part_geo=${pg.length}`);
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
