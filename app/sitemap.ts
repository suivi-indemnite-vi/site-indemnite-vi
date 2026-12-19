import type { MetadataRoute } from 'next';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { PAGES_INDEXEES } from '@/lib/pages';
import { fichesPays } from '@/lib/fiches';

export const dynamic = 'force-dynamic';

/** Plan du site pour les moteurs de recherche : une adresse par page publique */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  // Date de la dernière mise à jour du site (installation de la version), stable d'un jour à l'autre :
  // une date qui change à chaque lecture finit par être ignorée par Google
  let maj: Date;
  try { maj = statSync(join(process.cwd(), 'public', 'app.js')).mtime; } catch { maj = new Date(); }
  const pages = PAGES_INDEXEES.map(p => ({ url: base + (p.chemin === '/' ? '/' : p.chemin), lastModified: maj, changeFrequency: p.frequence, priority: p.priorite }));
  // Une fiche par pays (/indemnite-vie/japon…)
  const fiches = (await fichesPays().catch(() => [])).map(f => ({ url: `${base}/indemnite-vie/${f.slug}`, lastModified: maj, changeFrequency: 'weekly' as const, priority: 0.7 }));
  return [...pages, ...fiches];
}
