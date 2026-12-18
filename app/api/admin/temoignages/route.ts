import { z } from 'zod';
import { guardAdmin, sameOrigin } from '@/lib/admin-api';
import { actionAdmin, listerAdmin } from '@/lib/temoignages';

export const dynamic = 'force-dynamic';

/** Réponses au questionnaire, les plus récentes d'abord (témoignages libres à relire compris) */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  return Response.json(await listerAdmin(), { headers: { 'Cache-Control': 'no-store' } });
}

/** Publier ou refuser un témoignage libre, retirer le quartier d'une réponse, supprimer une réponse */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const g = await guardAdmin(req); if (g) return g;
  const p = z.object({ id: z.number().int().positive(), action: z.enum(['publier', 'refuser', 'quartier', 'supprimer']) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const r = await actionAdmin(p.data.id, p.data.action);
  return Response.json(r, { status: 'error' in r ? 400 : 200 });
}
