import { saisiesEpargne } from '@/lib/epargne';
import { blockedUntil, blockedResponse } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Dépenses saisies par l'admin : elles remplacent l'estimation automatique du poste, pour la zone */
export async function GET(req: Request) {
  const until = await blockedUntil(req); if (until) return blockedResponse(until);
  const saisies = (await saisiesEpargne()).map(({ z, poste, m, v, src }) => ({ z, poste, m, v, src }));
  return Response.json({ saisies }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
