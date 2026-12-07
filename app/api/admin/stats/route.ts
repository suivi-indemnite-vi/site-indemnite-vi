import { guardAdmin } from '@/lib/admin-api';
import { robots } from '@/lib/robots';
import { statistiques, umamiConfigure } from '@/lib/umami';

export const dynamic = 'force-dynamic';

/** Statistiques de visite (module global de l'espace admin) ; lues dans Umami côté serveur, robots dans le résumé du serveur */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  const periode = new URL(req.url).searchParams.get('period') ?? '30d';
  const rob = await robots(periode);
  if (!umamiConfigure()) return Response.json({ error: 'mesure d’audience pas encore installée', robots: rob }, { status: rob ? 200 : 503 });
  try { return Response.json({ ...(await statistiques(periode)), robots: rob }); }
  catch (e) { console.error('Statistiques :', e); return Response.json({ error: 'Umami indisponible', robots: rob }, { status: rob ? 200 : 502 }); }
}
