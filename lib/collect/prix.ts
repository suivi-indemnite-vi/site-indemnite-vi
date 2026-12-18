/**
 * Coût de la vie : collecte des indices des prix de toutes les zones d'indemnité (voir series-prix.ts).
 * Une entrée de journal par source ; une source en panne n'empêche pas les autres (nouvel essai au passage suivant).
 * La première fois, chaque série est remplie depuis janvier 2014 ; ensuite, seuls les mois manquants sont ajoutés.
 */
import { and, asc, eq } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { checkVal, allOk, type Check } from '../checks';
import { newEntry, log, fetchRetry, saveEntry, addHistory, type Entry } from './core';
import { addMonths } from '../format';
import { readXlsx, excelMonth } from './xlsx';
import { SERIES, SOURCES, seriesNationales, type Serie, type Src } from './series-prix';
import { chargerEtats, aInterroger, regleDe } from './calendrier';

/** Un point d'une série : niveau de l'indice (v), ou rapport au mois précédent (r = 1,004 pour +0,4 %) */
export type Pt = { m: string; v?: number; r?: number };
type Lu = Map<string, Pt[]>;
type Reader = (e: Entry, series: Serie[], last: Map<string, string | null>) => Promise<Lu | null>;

const DEBUT = '2014-01';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; collecte-indices/1.0)' };
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const curMonth = () => new Date().toISOString().slice(0, 7);
/** Une seule tentative par passage pour ces sources (la collecte repasse chaque jour) */
const get = (e: Entry, url: string, init: RequestInit = {}, t = 90) => fetchRetry(e, url, { ...init, headers: { ...UA, ...(init.headers ?? {}) } }, t, 1);
const getText = async (e: Entry, url: string, init?: RequestInit, enc: string = 'utf-8') => { const b = await get(e, url, init); return b ? new TextDecoder(enc).decode(b) : null; };
const getJson = async (e: Entry, url: string, init?: RequestInit) => { const t = await getText(e, url, init); if (t == null) return null; try { return JSON.parse(t); } catch { log(e, 'err', 'Réponse illisible (JSON attendu)'); return null; } };
const push = (lu: Lu, cle: string, p: Pt) => { if (!lu.has(cle)) lu.set(cle, []); lu.get(cle)!.push(p); };
const csvRows = (t: string) => { const [h, ...rows] = t.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(',')); return rows.map((r) => Object.fromEntries(h.map((k, i) => [k.replace(/"/g, ''), (r[i] ?? '').replace(/"/g, '')]))); };
/** Mois le plus ancien à redemander : 2 mois avant le plus ancien « dernier mois » connu (ou 2014-01 si une série est vide) */
const since = (series: Serie[], last: Map<string, string | null>) => { let s = '9999-99'; for (const x of series) { const l = last.get(x.cle); if (!l) return DEBUT; if (l < s) s = l; } return s === '9999-99' ? DEBUT : addMonths(s, -2); };
const MOIS_FR: Record<string, number> = { janv: 1, janvier: 1, févr: 2, fevr: 2, février: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juill: 7, juillet: 7, août: 8, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, déc: 12, dec: 12, décembre: 12 };
const MOIS_DE: Record<string, number> = { Januar: 1, Februar: 2, März: 3, April: 4, Mai: 5, Juni: 6, Juli: 7, August: 8, September: 9, Oktober: 10, November: 11, Dezember: 12 };
const MOIS_EN: Record<string, number> = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
const ym = (y: number | string, m: number) => `${y}-${String(m).padStart(2, '0')}`;

// ---------- Lecteurs, un par source ----------
const R: Record<Src, Reader> = {
  /** Statistique Canada : coordonnées du tableau 18-10-0004-01, autant de mois que nécessaire */
  async statcan(e, series, last) {
    const lu: Lu = new Map(), url = 'https://www150.statcan.gc.ca/t1/wds/rest/getDataFromCubePidCoordAndLatestNPeriods';
    const n = (l: string | null) => { if (!l) return 200; let k = 0; for (let m = l; m < curMonth(); m = addMonths(m, 1)) k++; return Math.min(200, k + 2); };
    const body = await get(e, url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(series.map((s) => ({ productId: 18100004, coordinate: `${s.code}.2.0.0.0.0.0.0.0.0`, latestN: n(last.get(s.cle) ?? null) }))) });
    if (!body) return null;
    const res = JSON.parse(body.toString('utf8'));
    // Les réponses ne suivent pas forcément l'ordre des demandes : chaque série est retrouvée par sa coordonnée
    for (const x of res) { const s = series.find((y) => x.object?.coordinate === `${y.code}.2.0.0.0.0.0.0.0.0`); if (!s) continue;
      for (const p of x.object.vectorDataPoint ?? []) push(lu, s.cle, { m: String(p.refPer).slice(0, 7), v: Number(p.value) }); }
    return lu;
  },
  /** FMI : un seul fichier pour tous les pays (indice national, tous produits, mensuel) */
  async fmi(e, series, last) {
    const t = await getText(e, `https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/.CPI._T.IX.M?startPeriod=${since(series, last)}&detail=dataonly`, { headers: { Accept: 'application/vnd.sdmx.data+csv;version=1.0.0' } });
    if (t == null) return null;
    const by = new Map(series.map((s) => [s.code, s.cle])), lu: Lu = new Map();
    for (const r of csvRows(t)) { const cle = by.get(r.COUNTRY); if (cle && r.OBS_VALUE) push(lu, cle, { m: r.TIME_PERIOD.replace('-M', '-'), v: r6(Number(r.OBS_VALUE)) }); }
    return lu;
  },
  /** BRI : pays absents du FMI */
  async bri(e, series, last) {
    const t = await getText(e, `https://stats.bis.org/api/v2/data/dataflow/BIS/WS_LONG_CPI/1.0/M.${series.map((s) => s.code).join('+')}.628?startPeriod=${since(series, last)}`, { headers: { Accept: 'application/vnd.sdmx.data+csv;version=1.0.0' } });
    if (t == null) return null;
    const by = new Map(series.map((s) => [s.code, s.cle])), lu: Lu = new Map();
    for (const r of csvRows(t)) { const cle = by.get(r.REF_AREA); if (cle && r.OBS_VALUE) push(lu, cle, { m: r.TIME_PERIOD, v: r6(Number(r.OBS_VALUE)) }); }
    return lu;
  },
  /** BLS : une requête de 10 ans au plus (API sans clé : 25 séries par requête) */
  async bls(e, series, last) {
    const lu: Lu = new Map(), y1 = Number(since(series, last).slice(0, 4)), y2 = Number(curMonth().slice(0, 4));
    for (let a = y1; a <= y2; a += 10) {
      const j = await getJson(e, 'https://api.bls.gov/publicAPI/v1/timeseries/data/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seriesid: series.map((s) => s.code), startyear: String(a), endyear: String(Math.min(y2, a + 9)) }) });
      if (!j) return null;
      if (j.status !== 'REQUEST_SUCCEEDED') { log(e, 'err', `Réponse BLS : ${j.status} ${(j.message ?? []).join(' ')}`); return null; }
      for (const s of j.Results?.series ?? []) { const cle = series.find((x) => x.code === s.seriesID)?.cle; if (!cle) continue;
        for (const d of s.data ?? []) if (/^M(0[1-9]|1[0-2])$/.test(d.period) && d.value !== '-') push(lu, cle, { m: ym(d.year, Number(d.period.slice(1))), v: Number(d.value) }); }
    }
    return lu;
  },
  /** IBGE : variations mensuelles (tableau 1419 jusqu'en 2019, 7060 ensuite), enchaînées */
  async ibge(e, series, last) {
    const lu: Lu = new Map(), from = since(series, last), terr = (n: string) => series.filter((s) => s.code.startsWith(n)).map((s) => s.code.split('/')[1]).join(',');
    const parts: [string, string, string][] = [];
    if (from <= '2019-12') parts.push(['1419', from.replace('-', ''), '201912']);
    parts.push(['7060', (from > '2020-01' ? from : '2020-01').replace('-', ''), curMonth().replace('-', '')]);
    for (const [t, a, b] of parts) {
      const j = await getJson(e, `https://apisidra.ibge.gov.br/values/t/${t}/n7/${terr('n7')}/n6/${terr('n6')}/v/63/p/${a}-${b}/c315/7169`);
      if (!Array.isArray(j)) return null;
      for (const r of j.slice(1)) { const s = series.find((x) => x.code === `n${r.NC}/${r.D1C}`); if (s && /^-?\d/.test(r.V)) push(lu, s.cle, { m: `${r.D3C.slice(0, 4)}-${r.D3C.slice(4)}`, r: 1 + Number(r.V) / 100 }); }
    }
    return lu;
  },
  /** ABS : mensuel depuis avril 2024 ; avant, l'indice trimestriel vaut pour les 3 mois du trimestre */
  async abs(e, series, last) {
    const from = since(series, last), q = `${from.slice(0, 4)}-Q${Math.ceil(Number(from.slice(5)) / 3)}`;
    const t = await getText(e, `https://data.api.abs.gov.au/rest/data/ABS,CPI/1.10001.10.${series.map((s) => s.code).join('+')}.M+Q?startPeriod=${q}`, { headers: { Accept: 'application/vnd.sdmx.data+csv;labels=id' } });
    if (t == null) return null;
    const lu: Lu = new Map(), mens = new Map<string, number>(), trim = new Map<string, number>();
    for (const r of csvRows(t)) { if (!r.OBS_VALUE) continue; const cle = series.find((s) => s.code === r.REGION)?.cle; if (!cle) continue;
      if (r.FREQ === 'M') mens.set(`${cle}|${r.TIME_PERIOD}`, Number(r.OBS_VALUE));
      else { const [y, k] = r.TIME_PERIOD.split('-Q'); for (let i = 0; i < 3; i++) trim.set(`${cle}|${ym(y, (Number(k) - 1) * 3 + 1 + i)}`, Number(r.OBS_VALUE)); } }
    for (const [k, v] of trim) if (!mens.has(k)) mens.set(k, v);
    for (const [k, v] of [...mens].sort()) { const [cle, m] = k.split('|'); if (m >= from) push(lu, cle, { m, v }); }
    return lu;
  },
  /** Bureau des statistiques du Japon : fichiers CSV de la série longue (Tokyo et Japon) */
  async estat(e, series) {
    const lu: Lu = new Map();
    for (const s of series) {
      const t = await getText(e, `https://www.e-stat.go.jp/stat-search/file-download?statInfId=${s.code}&fileKind=1`, undefined, 'shift_jis');
      if (t == null) return null;
      for (const l of t.split(/\r?\n/)) { const c = l.split(','); if (/^\d{6}$/.test(c[0]) && c[0] >= '201401' && /^\d/.test(c[1] ?? '')) push(lu, s.cle, { m: `${c[0].slice(0, 4)}-${c[0].slice(4)}`, v: Number(c[1]) }); }
    }
    return lu;
  },
  /** MoSPI : base 2012 jusqu'en 2025, prolongée par la base 2024 (raccord sur décembre 2025) */
  async mospi(e, series, last) {
    const lu: Lu = new Map(), y2 = Number(curMonth().slice(0, 4));
    const one = async (url: string) => { const j = await getJson(e, url, undefined); return j && Array.isArray(j.data) ? j.data : null; };
    for (const s of series) {
      const [c12, c24] = s.code.split('|'), b12 = new Map<string, number>(), b24 = new Map<string, number>();
      if (!last.get(s.cle)) for (let y = 2014; y <= 2025; y++) {
        const d = await one(`https://api.mospi.gov.in/api/cpi/getCPIIndex?base_year=2012&series=Current&year=${y}&state_code=${c12}&sector_code=2&group_code=0&Format=JSON&limit=100`);
        if (!d) return null; for (const r of d) if (r.subgroup === 'General-Overall' && MOIS_EN[r.month]) b12.set(ym(y, MOIS_EN[r.month]), Number(r.index));
      }
      for (let y = 2025; y <= y2; y++) {
        const d = await one(`https://api.mospi.gov.in/api/cpi/getCPIData?base_year=2024&level=Group&series=Current&year=${y}&state_code=${c24}&sector_code=2&division_code=0&limit=100`);
        if (!d) return null; for (const r of d) if (/General/.test(r.division ?? '') && MOIS_EN[r.month]) b24.set(ym(y, MOIS_EN[r.month]), Number(r.index));
      }
      for (const [m, v] of [...b12].sort()) push(lu, s.cle, { m, v });
      // Après 2025 : variation de la base 2024 appliquée à la série (raccord sur décembre 2025)
      const ref = b24.get('2025-12');
      if (ref) for (const [m, v] of [...b24].sort()) if (m > '2025-12') { const prev = b24.get(addMonths(m, -1)); if (prev) push(lu, s.cle, { m, r: v / prev }); }
    }
    return lu;
  },
  /** ISTAT : indice NIC par province ; tout est ramené à la base 2025 = 100 */
  async istat(e, series, last) {
    const lu: Lu = new Map(), cur = (s: Serie) => s.code.split('|')[0], old = (s: Serie) => s.code.split('|').at(-1)!, areas = series.map(cur).join('+'), oldAreas = series.map(old).join('+'), H = { headers: { Accept: 'application/vnd.sdmx.data+csv;version=1.0.0', 'Accept-Language': 'it' } };   // « Accept-Language: * » (valeur par défaut de Node) fait échouer l'ISTAT
    const read = async (flow: string, key: string, from?: string) => { const t = await getText(e, `https://esploradati.istat.it/SDMXWS/rest/data/IT1,${flow},1.0/${key}${from ? '?startPeriod=' + from : ''}`, H); if (t == null) return null;
      const m = new Map<string, Map<string, number>>(); for (const r of csvRows(t)) if (r.OBS_VALUE) { if (!m.has(r.REF_AREA)) m.set(r.REF_AREA, new Map()); m.get(r.REF_AREA)!.set(r.TIME_PERIOD, Number(r.OBS_VALUE)); } return m; };
    const avg = (m: Map<string, number> | undefined, y: string) => { const v = [...(m ?? new Map())].filter(([k]) => k.startsWith(y)).map(([, x]) => x); return v.length === 12 ? v.reduce((a, b) => a + b, 0) / 12 : null; };
    const b25 = await read('167_745_DF_DCSP_NIC1B2025_3', `M.${areas}.85.4.00`); if (!b25) return null;
    const full = series.some((s) => !last.get(s.cle));
    type T = Map<string, Map<string, number>>; let b15: T | null = null, b10: T | null = null;
    if (full) { b15 = await read('167_744_DF_DCSP_NIC1B2015_3', `M.${oldAreas}.39.4.00`); if (!b15) return null; b10 = await read('167_33_DF_DCSP_NICUNOBB2010_2', `.${oldAreas}..4.00`, '2014-01'); if (!b10) return null; }
    for (const s of series) {
      const k15 = b15 ? avg(b15.get(old(s)), '2025') : null, k10 = b10 ? avg(b10.get(old(s)), '2015') : null;
      if (full && k15 && k10) {
        for (const [m, v] of [...(b10!.get(old(s)) ?? [])].sort()) if (m >= DEBUT && m <= '2015-12') push(lu, s.cle, { m, v: r6(v * 100 / k10 * 100 / k15) });
        for (const [m, v] of [...(b15!.get(old(s)) ?? [])].sort()) push(lu, s.cle, { m, v: r6(v * 100 / k15) });
      } else if (full) log(e, 'warn', `${s.lib} : moyennes annuelles incomplètes, raccord des anciennes bases impossible`);
      for (const [m, v] of [...(b25.get(cur(s)) ?? [])].sort()) push(lu, s.cle, { m, v });
    }
    return lu;
  },
  /** Ville de Zurich : fichier CSV, base décembre 2010 = 100 */
  async zurich(e, series) {
    const t = await getText(e, 'https://data.stadt-zuerich.ch/dataset/wir_preise_zik_totalindex_monatswerte_od6001/download/WIR600OD6001.csv');
    if (t == null) return null;
    const lu: Lu = new Map();
    for (const r of csvRows(t)) if (r.Basis_noDM === '2010-12-31' && r.Datum_noDM.slice(0, 7) >= DEBUT) push(lu, series[0].cle, { m: r.Datum_noDM.slice(0, 7), v: r6(Number(r.Indexstand_noDM)) });
    return lu;
  },
  /** OCSTAT Genève : tableau Excel, colonne « décembre 2010 = 100 » */
  async geneve(e, series) {
    const b = await get(e, 'https://statistique.ge.ch/tel/domaines/05/05_02/T_05_02_03.xlsx'); if (!b) return null;
    const rows = readXlsx(b).get('Indice genevois'); if (!rows) { log(e, 'err', 'Feuille « Indice genevois » absente'); return null; }
    const col = rows.slice(0, 20).map((r) => r.findIndex((c) => /^2010 = 100$/.test(c.trim()))).find((i) => i >= 0);
    if (col == null || col < 0) { log(e, 'err', 'Colonne « 2010 = 100 » introuvable : mise en page du fichier changée'); return null; }
    const lu: Lu = new Map(); let y = '';
    for (const r of rows) { const a = (r[0] ?? '').trim(); if (/^\d{4}$/.test(a)) { y = a; continue; }
      const mo = MOIS_FR[a.toLowerCase()]; const v = Number(r[col]); if (y && mo && r[col] && isFinite(v) && ym(y, mo) >= DEBUT) push(lu, series[0].cle, { m: ym(y, mo), v: Math.round(v * 1e4) / 1e4 }); }
    return lu;
  },
  /** HCP Maroc : fichier Excel de data.gov.ma (adresse relue à chaque fois), ligne « (GR) GENERAL » de la ville */
  async hcp(e, series) {
    const p = await getJson(e, 'https://data.gov.ma/data/api/3/action/package_show?id=7582f4fb-f157-414b-814a-4c1b474b8d87'); if (!p) return null;
    const url = (p.result?.resources ?? []).find((r: any) => /_data\.xlsx$/i.test(r.url))?.url; if (!url) { log(e, 'err', 'Fichier de données introuvable dans le jeu data.gov.ma'); return null; }
    const b = await get(e, url); if (!b) return null;
    const rows = [...readXlsx(b).values()][0] ?? [], head = rows.find((r) => r[0] === 'Villes') ?? [], lu: Lu = new Map();
    for (const s of series) { const r = rows.find((x) => x[0] === s.code && /^\(GR\)/.test(x[1] ?? '')); if (!r) { log(e, 'warn', `Ville « ${s.code} » absente du fichier`); continue; }
      head.forEach((h, i) => { const mm = /^([^-]+)-(\d{4})$/.exec(h.trim()); const mo = mm && MOIS_FR[mm[1].toLowerCase().replace(/\.$/, '')]; if (mo && r[i] && isFinite(Number(r[i]))) push(lu, s.cle, { m: ym(mm![2], mo), v: Number(r[i]) }); }); }
    for (const v of lu.values()) v.sort((a, b) => a.m.localeCompare(b.m));
    return lu;
  },
  /** INS Cameroun : portail de données ouvertes (indicateur par ville) */
  async cameroun(e, series) {
    const j = await getJson(e, 'https://nso-cameroon.opendataforafrica.org/api/1.0/data/pivot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ Dataset: 'jtrsmxd', Header: [{ DimensionId: 'Time', Members: [], UiMode: 'allData' }], Stub: [{ DimensionId: 'indicateur', Members: series.map((s) => Number(s.code)) }], Filter: [], Frequencies: ['M'] }) });
    if (!j || !Array.isArray(j.data)) return null;
    const lu: Lu = new Map();
    for (const r of j.data) { const m = String(r.Time).slice(0, 7); if (r.Value != null && m >= DEBUT) push(lu, series[0].cle, { m, v: r6(Number(r.Value)) }); }
    return lu;
  },
  /** Statistique Abou Dhabi : indice général (« Good and Services »), 2024 = 100 */
  async scad(e, series) {
    const j = await getJson(e, `https://www.scad.gov.ae/o/communication?url=${encodeURIComponent(`Statistics/GetClickhouseIndicatorDetail?indicatorId=${series[0].code}&lang=en`)}`);
    const d = j?.Data?.Data; if (!Array.isArray(d)) { if (j) log(e, 'err', 'Format de réponse inattendu'); return null; }
    const lu: Lu = new Map();
    for (const r of d.filter((x: any) => x.ACTIVITIES_EN === 'Good and Services').sort((a: any, b: any) => a.OBS_DT.localeCompare(b.OBS_DT))) push(lu, series[0].cle, { m: String(r.OBS_DT).slice(0, 7), v: r6(Number(r.VALUE)) });
    return lu;
  },
  /** GUS : indice trimestriel (trimestre précédent = 100) de la voïvodie, enchaîné et appliqué aux 3 mois */
  async gus(e, series) {
    // Variables T1 à T4 : nomenclature jusqu'en 2025, puis nomenclature 2026
    const VARS: [number, number][] = [[64424, 1], [64425, 2], [64426, 3], [64427, 4], [1753083, 1], [1753101, 2], [1753119, 3], [1753137, 4]];
    const j = await getJson(e, `https://bdl.stat.gov.pl/api/v1/data/by-unit/${series[0].code}?${VARS.map(([v]) => 'var-id=' + v).join('&')}&format=json`);
    if (!j || !Array.isArray(j.results)) { if (j) log(e, 'err', `Réponse GUS : ${JSON.stringify(j).slice(0, 160)}`); return null; }
    const q = new Map<string, number>();
    for (const r of j.results) { const k = VARS.find(([v]) => v === r.id)?.[1]; for (const x of r.values ?? []) if (k && x.val != null) q.set(`${x.year}-${k}`, Number(x.val)); }
    const lu: Lu = new Map();
    for (const [k, v] of [...q].sort()) { const [y, t] = k.split('-').map(Number); if (y < 2014) continue;
      // le rapport du trimestre s'applique au 1er mois du trimestre ; les 2 autres mois gardent la même valeur
      push(lu, series[0].cle, { m: ym(y, (t - 1) * 3 + 1), r: v / 100 }); push(lu, series[0].cle, { m: ym(y, (t - 1) * 3 + 2), r: 1 }); push(lu, series[0].cle, { m: ym(y, (t - 1) * 3 + 3), r: 1 }); }
    for (const v of lu.values()) v.sort((a, b) => a.m.localeCompare(b.m));
    return lu;
  },
  /** Destatis : tableau public 61111-0011 (5 dernières années) ; avant 2022, copie DBnomics du même tableau (une fois) */
  async destatis(e, series, last) {
    const t = await getText(e, 'https://genesis.destatis.de/genesisWS/downloads/00/tables/61111-0011_00.csv', undefined, 'latin1'); if (t == null) return null;
    const lines = t.split(/\r?\n/).map((l) => l.split(';')), head = lines.find((l) => l.includes('Berlin')) ?? [], lu: Lu = new Map();
    for (const s of series) { const [land, nr] = s.code.split('|'), i = head.indexOf(land); if (i < 0) { log(e, 'err', `Colonne « ${land} » introuvable`); return null; }
      if (!last.get(s.cle)) { const d = await getJson(e, `https://api.db.nomics.world/v22/series/DESTATIS/61111LM001/${nr}.PREIS1?observations=1`); const doc = d?.series?.docs?.[0]; if (!doc) return null;
        doc.period.forEach((m: string, k: number) => { if (m >= DEBUT && m < '2022-01' && doc.value[k] != null && doc.value[k] !== 'NA') push(lu, s.cle, { m, v: Number(doc.value[k]) }); }); }
      for (const l of lines) { const mo = MOIS_DE[l[1]]; if (/^\d{4}$/.test(l[0]) && mo && /^\d+,\d+$/.test(l[i] ?? '')) push(lu, s.cle, { m: ym(l[0], mo), v: Number(l[i].replace(',', '.')) }); } }
    return lu;
  },
  /** Banque de Russie : fichier Excel, feuille « мм » (variation en % sur le mois précédent, non corrigée), enchaînée */
  async cbr(e, series) {
    const page = await getText(e, 'https://www.cbr.ru/statistics/ddkp/aipd/'); if (page == null) return null;
    const href = /href="([^"]*reg_cpd\.xlsx)"/.exec(page)?.[1]; if (!href) { log(e, 'err', 'Lien du fichier reg_cpd.xlsx introuvable sur la page'); return null; }
    const b = await get(e, new URL(href, 'https://www.cbr.ru').toString()); if (!b) return null;
    const rows = readXlsx(b).get('мм'); if (!rows) { log(e, 'err', 'Feuille « мм » absente'); return null; }
    const lu: Lu = new Map();
    for (const s of series) { const r = rows.find((x) => (x[0] ?? '').trim() === s.code); if (!r) { log(e, 'warn', `Région « ${s.code} » absente`); continue; }
      rows[0].forEach((h, i) => { if (i && /^\d+$/.test(h) && r[i] !== '' && isFinite(Number(r[i]))) push(lu, s.cle, { m: excelMonth(Number(h)), r: 1 + Number(r[i]) / 100 }); }); }
    return lu;
  },
  /** NBS Nigeria : base nov. 2009 = 100 jusqu'en 2024, prolongée par la base 2024 = 100 (raccord sur la moyenne 2024) */
  async nigeria(e, series) {
    const q = (measure: number) => getJson(e, 'https://nigeria.opendataforafrica.org/api/1.0/data/pivot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ Dataset: 'NGNBSNCPIR2017', Header: [{ DimensionId: 'Time', Members: [], UiMode: 'allData' }], Stub: [{ DimensionId: 'location', Members: [Number(series[0].code)] }], Filter: [{ DimensionId: 'item', Members: [1000000] }, { DimensionId: 'indicator', Members: [1000000] }, { DimensionId: 'measure', Members: [measure] }], Frequencies: ['M'] }) });
    const pts = (j: any) => new Map<string, number>((j?.data ?? []).filter((r: any) => r.Value != null).map((r: any) => [String(r.Time).slice(0, 7), Number(r.Value)]));
    const a = await q(1000020); if (!a) return null; const b = await q(1000160); if (!b) return null;
    const old = pts(a), neu = pts(b), lu: Lu = new Map();
    const y24 = [...old].filter(([m]) => m.startsWith('2024')).map(([, v]) => v), k = y24.length === 12 ? y24.reduce((x, y) => x + y, 0) / 1200 : null;
    for (const [m, v] of [...old].sort()) if (m >= DEBUT) push(lu, series[0].cle, { m, v: r6(v) });
    if (k) for (const [m, v] of [...neu].sort()) if (m > '2024-12') push(lu, series[0].cle, { m, v: r6(v * k) });
    return lu;
  },
};

/** Libellé de la base, enregistré avec la source (affiché sur le site) */
const BASE: Partial<Record<Src, string>> = { statcan: '2002 = 100', bls: '1982-84 = 100', ibge: 'déc. 2013 = 100', abs: 'sept. 2025 = 100', estat: '2025 = 100', mospi: '2012 = 100', istat: '2025 = 100', zurich: 'déc. 2010 = 100', geneve: 'déc. 2010 = 100', hcp: '2017 = 100', cameroun: '2022 = 100', scad: '2024 = 100', gus: '4e trim. 2013 = 100', destatis: '2020 = 100', cbr: 'déc. 2015 = 100', nigeria: 'nov. 2009 = 100', bri: '2010 = 100' };

/** Raccord d'un changement d'année de base sans mois commun : « base Y = 100 » veut dire que la moyenne des 12 mois de Y vaut 100.
 *  Si les 12 mois de Y sont connus dans la série enregistrée et que leur moyenne s'écarte de 100 de plus de 0,5 %, les nouveaux mois
 *  (après le dernier mois enregistré) sont multipliés par moyenne ÷ 100. Renvoie le coefficient appliqué, ou null. */
export function raccordBaseAnnuelle(pts: Pt[], have: Map<string, number>, y: string): number | null {
  const vals = Array.from({ length: 12 }, (_, i) => have.get(`${y}-${String(i + 1).padStart(2, '0')}`));
  if (vals.some((v) => v == null)) return null;
  const k = vals.reduce((a: number, v) => a + (v ?? 0), 0) / 1200;
  if (Math.abs(k - 1) <= 0.005) return null;
  let last = ''; for (const m of have.keys()) if (m > last) last = m;
  let n = 0; for (const p of pts) if (p.v != null && p.m > last) { p.v = r6(p.v * k); n++; }
  return n ? k : null;
}

/** Enregistre les nouveaux mois d'une série ; renvoie [ajoutés, refusés] */
async function enregistrer(db: any, e: Entry, s: Serie, pts: Pt[], baseFmi: Map<string, string>) {
  const rows = await db.select().from(schema.coutVie).where(eq(schema.coutVie.zone, s.cle)).orderBy(asc(schema.coutVie.mois));
  const have = new Map<string, number>(rows.map((r: any) => [r.mois, Number(r.indice)]));
  // Jamais deux sources dans la même série (les bases ne seraient pas comparables)
  if (rows.length && !String(rows.at(-1).source).startsWith(SOURCES[s.src].nom)) { log(e, 'warn', `${s.lib} : série déjà alimentée par une autre source (« ${rows.at(-1).source} »), rien ajouté`); return [0, 0]; }
  const initial = !rows.length, base = s.src === 'fmi' ? baseFmi.get(s.code) : BASE[s.src];
  let raccorde = false, sansCommun = false;
  let added = 0, refused = 0, prevM: string | null = null, refusees: Set<string> | undefined;
  const sorted = [...new Map(pts.map((p) => [p.m, p])).values()].filter((p) => p.m >= DEBUT && p.m <= curMonth()).sort((a, b) => a.m.localeCompare(b.m));
  // Changement d'année de base chez la source : raccord sur le dernier mois connu des deux côtés (les petites révisions sont ignorées)
  const common = sorted.filter((p) => p.v != null && have.has(p.m)).at(-1);
  if (common) { const k = have.get(common.m)! / common.v!;
    if (Math.abs(k - 1) > 0.005) { log(e, 'warn', `${s.lib} : la source a changé de base (${common.m} : ${common.v} au lieu de ${have.get(common.m)}) ; nouveaux mois raccordés (× ${k.toFixed(6)})`); for (const p of sorted) if (p.v != null && p.m > common.m) p.v = r6(p.v * k); raccorde = true; } }
  // Changement de base sans mois commun (FMI, ex. Libye : base 2008 jusqu'en déc. 2024 puis base 2024 dès janv. 2025)
  const y = s.src === 'fmi' ? /^(\d{4}) = 100$/.exec(base ?? '')?.[1] : undefined;
  if (y && !raccorde) { const k = raccordBaseAnnuelle(sorted, have, y);
    if (k != null) { log(e, 'warn', `${s.lib} : la source est passée à la base ${y} = 100 sans mois commun ; nouveaux mois raccordés par la moyenne de ${y} (× ${k.toFixed(6)})`); raccorde = sansCommun = true; } }
  const source = `${SOURCES[s.src].nom}${sansCommun ? ` (ancienne base, raccordé depuis la base ${base})` : base ? ` (${base})` : ''}${pts.some((p) => p.r != null) ? ', variations enchaînées' : ''}`;
  for (const p of sorted) {
    if (have.has(p.m)) { prevM = p.m; continue; }
    let prev: number | null = null, pm = prevM; if (pm == null) for (const m of have.keys()) if (m < p.m) pm = m; if (pm != null) prev = have.get(pm) ?? null;
    let v = p.v ?? null;
    if (p.r != null) {
      // Variation : il faut la valeur du mois précédent (ou démarrer la série à 100 la première fois)
      const before = addMonths(p.m, -1);
      if (have.has(before)) v = have.get(before)! * p.r; else if (initial && !have.size) v = 100 * p.r; else { log(e, 'warn', `${s.lib} ${p.m} : mois précédent manquant, variation non enchaînée`); continue; }
      v = r6(v);
    }
    if (v == null || !isFinite(v)) continue;
    const raw = String(v), ck: Check[] = checkVal('cpi', raw, p.m, /^\d{4}-\d\d$/.test(p.m));
    // Cohérence : une baisse de plus de 50 % ou une hausse de plus de 900 % sur un mois signale une erreur de lecture ou un changement de base
    // (les fortes inflations, même de plus de 100 % par mois, restent acceptées)
    if (prev != null) { const x = v / prev - 1; ck.push({ c: 'Cohérence', exp: 'entre −50 % et +900 % par rapport à la valeur précédente', got: `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)} %`, ok: x > -0.5 && x < 9 }); }
    const ok = allOk(ck);
    // Valeur déjà refusée avec le même chiffre lors d'un passage précédent : pas de nouvelle ligne d'historique chaque jour
    if (!ok) { refusees ??= new Set((await db.select().from(schema.historique).where(and(eq(schema.historique.cle, s.cle), eq(schema.historique.enregistree, 0)))).map((h: any) => `${h.periode}|${h.brut}`));
      if (refusees.has(`${p.m}|${raw}`)) { refused++; continue; } }
    if (ok) { await db.insert(schema.coutVie).values({ zone: s.cle, mois: p.m, indice: raw, serie: s.lib, vecteur: s.code, source, publieLe: new Date().toISOString().slice(0, 10) }); have.set(p.m, v); added++; prevM = p.m; }
    else refused++;
    // Les nouveaux mois (pas le remplissage initial) vont dans l'historique et le détail du journal
    if (!initial || !ok) {
      await addHistory({ auteur: 'Collecte automatique', origine: s.src, donnee: 'cpi', cle: s.cle, periode: p.m, avant: prev, apres: ok ? v : null, brut: raw, controles: ck, enregistree: ok, source: SOURCES[s.src].long });
      e.values.push({ key: s.cle, label: `${s.lib}, ${p.m}`, v, raw, dec: 4, checks: ck, per: p.m });
      log(e, ok ? 'ok' : 'err', ok ? `${s.lib} ${p.m} = ${raw} enregistré` : `${s.lib} ${p.m} = ${raw} refusé au contrôle : non enregistré`);
    }
  }
  if (initial && added) log(e, 'ok', `${s.lib} : historique rempli (${added} mois, ${sorted[0].m} → ${sorted.at(-1)!.m})`);
  return [added, refused];
}

/** Base de l'indice de chaque pays au FMI (année de référence), relue avec la dernière valeur */
async function basesFmi(e: Entry) {
  const t = await getText(e, 'https://api.imf.org/external/sdmx/2.1/data/IMF.STA,CPI/.CPI._T.IX.M?lastNObservations=1', { headers: { Accept: 'application/vnd.sdmx.data+csv;version=1.0.0' } });
  const out = new Map<string, string>();
  if (t) for (const line of t.split(/\r?\n/).slice(1)) { const c = line.split(','); const ref = /^(\d{4})A$/.exec(c[16] ?? '')?.[1]; if (c[1] && ref) out.set(c[1], `${ref} = 100`); }
  return out;
}

/** Collecte de toutes les sources (ou de celles demandées) ; « force » (import manuel) ignore le calendrier de calendrier.ts */
export async function collectPrix(seules?: Src[], force = false) {
  const db = await getDb() as any, out: Entry[] = [], expected = addMonths(curMonth(), -1);
  const etats = force ? null : (await chargerEtats(db)).etats;
  const all = [...SERIES, ...seriesNationales()];
  const lastRows = await db.select({ zone: schema.coutVie.zone, mois: schema.coutVie.mois }).from(schema.coutVie);
  const last = new Map<string, string | null>(); for (const r of lastRows) if (!last.has(r.zone) || r.mois > last.get(r.zone)!) last.set(r.zone, r.mois);
  for (const src of Object.keys(R) as Src[]) {
    if (seules && !seules.includes(src)) continue;
    const series = all.filter((s) => s.src === src); if (!series.length) continue;
    if (series.every((s) => (last.get(s.cle) ?? '') >= expected)) continue;   // tout est à jour : pas d'appel inutile
    if (etats) { const a = aInterroger(regleDe(SOURCES[src].nom), new Date(), etats.get(SOURCES[src].nom) ?? { passages: [] }); if (!a.oui) { console.log(`${SOURCES[src].nom} : pas interrogé (${a.pourquoi})`); continue; } }
    const e = newEntry('cpi', SOURCES[src].nom, `Indice des prix à la consommation · ${series.length > 3 ? series.length + ' séries' : series.map((s) => s.lib).join(', ')}`, SOURCES[src].url);
    let lu: Lu | null = null;
    try { lu = await R[src](e, series, last); } catch (ex: any) { log(e, 'err', `Lecture impossible : ${ex?.message ?? ex}`); }
    if (!lu) { e.status = 'fail'; e.err ??= `${SOURCES[src].nom} n’a pas répondu ou sa réponse est illisible.`; e.todo ??= 'Rien à faire si cela ne dure pas : nouvel essai au prochain passage. Sinon, vérifier si la source a changé son format ou son adresse.'; await saveEntry(e); out.push(e); continue; }
    const bases = src === 'fmi' ? await basesFmi(e) : new Map<string, string>();
    let added = 0, refused = 0;
    for (const s of series) { const [a, r] = await enregistrer(db, e, s, lu.get(s.cle) ?? [], bases); added += a; refused += r; }
    const lastSeen = [...lu.values()].flat().map((p) => p.m).sort().at(-1) ?? '';
    e.concerne = lastSeen;
    if (refused) { e.status = 'check'; e.todo = 'Des valeurs ont été refusées au contrôle : voir le détail.'; }
    else if (!added && e.status === 'ok') e.status = 'none';
    log(e, refused ? 'warn' : 'info', `${added} indice(s) ajouté(s)${refused ? `, ${refused} refusé(s)` : ''} · dernier mois publié par la source : ${lastSeen || '—'}`);
    await saveEntry(e); out.push(e);
  }
  return out;
}
