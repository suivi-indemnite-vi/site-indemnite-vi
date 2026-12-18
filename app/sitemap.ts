import type { MetadataRoute } from 'next';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { PAGES_INDEXEES } from '@/lib/pages';

export const dynamic = 'force-dynamic';

/** Plan du site pour les moteurs de recherche : une adresse par page publique */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  // Date de la dernière mise à jour du site (installation de la version), stable d'un jour à l'autre :
  // une date qui change à chaque lecture finit par être ignorée par Google
  let maj: Date;
  try { maj = statSync(join(process.cwd(), 'public', 'app.js')).mtime; } catch { maj = new Date(); }
  return PAGES_INDEXEES.map(p => ({ url: base + (p.chemin === '/' ? '/' : p.chemin), lastModified: maj, changeFrequency: p.frequence, priority: p.priorite }));
}
