import { buildExports } from './export';
import type { Page } from './pages';
import NOMS from './pays-noms.json';   // copié de la maquette par outils/port_maquette.py

/**
 * Module « Fiche pays » : une page par pays (/indemnite-vie/japon…), construite à partir des données déjà chargées
 * par le site (aucune donnée en plus). Mêmes règles que public/app.js (ficheSlug, fichePaysListe) : un test le vérifie.
 */

/** Nom d'adresse d'un pays : minuscules, sans accent, tirets (même règle que ficheSlug dans public/app.js) */
export const slugPays = (p: string) => String(p).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const titre = (z: string) => z.toLowerCase().replace(/(^|[\s(,-])([^\s(,-])/g, (_m, a, b) => a + b.toUpperCase());
const TABLE = NOMS as unknown as Record<string, [string, string]>;
/** Nom correct du pays (« États-Unis ») et tournure avec préposition (« aux États-Unis ») */
export const nomPays = (p: string) => TABLE[p]?.[0] ?? titre(p);
export const dansPays = (p: string) => TABLE[p] ? `${TABLE[p][1]} ${TABLE[p][0]}` : titre(p);
/** Zone : « JAPON (TOKYO) » → « Japon (Tokyo) » (même règle que ficheZone dans public/app.js) */
const nomZone = (z: string) => { const m = z.match(/^(.*?)\s*\((.*)\)$/), p = m ? m[1] : z; return nomPays(p) + (m ? ` (${titre(m[2])})` : ''); };

type Montant = { q: string; geo: number; fixe: number; total: number } | null;
export type ZoneFiche = { z: string; label: string; vie: Montant; via: Montant; annees: { annee: string; total: number }[] };
export type Fiche = { p: string; slug: string; nom: string; dans: string; zones: ZoneFiche[] };

/** Tous les pays ayant au moins une zone d'indemnité en vigueur (VIE ou VIA publiée sur l'un des 2 derniers trimestres) */
export async function fichesPays(): Promise<Fiche[]> {
  const { data, histo } = await buildExports() as any;
  const quarters: string[] = histo.quarters ?? [];
  const fixes: [string, number][] = (histo.fixe ?? []).map((f: any[]) => [f[0], Number(f[1])]);
  const fixeAt = (m: string) => { let v: number | null = null; for (const [d, x] of fixes) if (d <= m) v = x; return v; };
  const dernier = (a: (number | null)[] | undefined): Montant => {
    if (!Array.isArray(a)) return null;
    for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) {
      const q = quarters[i], fixe = fixeAt(q); if (fixe == null) return null;
      return { q, geo: Number(a[i]), fixe, total: +(fixe + Number(a[i])).toFixed(2) };
    }
    return null;
  };
  const par = new Map<string, { p: string; zones: ZoneFiche[] }>();
  for (const [z, Z] of Object.entries<any>(histo.zones ?? {})) {
    if (![Z.vie, Z.via].some((a: any) => Array.isArray(a) && a.slice(-2).some((v: any) => v != null))) continue;
    const annees = quarters.map((q, i) => [q, Z.vie?.[i]] as const).filter(([q, v]) => q.endsWith('-01') && v != null)
      .map(([q, v]) => ({ annee: q.slice(0, 4), total: +((fixeAt(q) ?? 0) + Number(v)).toFixed(2) }));
    const zf: ZoneFiche = { z, label: data.canada?.[z]?.label || nomZone(z), vie: dernier(Z.vie), via: dernier(Z.via), annees };
    // Regroupement par nom d'adresse : un même pays écrit de deux façons dans la base donne une seule fiche
    const k = slugPays(Z.p); (par.get(k) ?? par.set(k, { p: Z.p, zones: [] }).get(k)!).zones.push(zf);
  }
  return [...par].map(([slug, { p, zones }]) => ({ p, slug, nom: nomPays(p), dans: dansPays(p), zones: zones.sort((a, b) => a.label.localeCompare(b.label, 'fr')) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export async function ficheParSlug(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  return (await fichesPays().catch(() => [])).find(f => f.slug === slug) ?? null;
}

const eur = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).replace(/\u202f/g, ' ') + ' €';

/** Page (titre, description, adresse) d'une fiche, pour les moteurs de recherche */
export function pageFiche(f: Fiche): Page {
  const t = f.zones.map(z => z.vie?.total).filter((x): x is number => x != null), mn = Math.min(...t), mx = Math.max(...t);
  const montant = !t.length ? '' : mn === mx ? `${eur(mn)} par mois` : `de ${eur(mn)} à ${eur(mx)} par mois selon la ville`;
  return {
    vue: 'fiche', chemin: '/indemnite-vie/' + f.slug, pays: f.slug, frequence: 'weekly', priorite: 0.7,
    titre: `Indemnité VIE ${f.dans} {annee} : montant et salaire mensuel`,
    description: `Indemnité VIE ${f.dans}${montant ? ' : ' + montant : ''} (Journal officiel). Évolution depuis 2014, pouvoir d’achat, épargne et témoignages.`.slice(0, 165),
  };
}
