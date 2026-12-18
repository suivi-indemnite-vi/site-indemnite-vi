import { sameOrigin } from '@/lib/admin-api';
import { blockedUntil, blockedResponse, idCookie } from '@/lib/auth';
import { clesTemoignage, cookieFait, enregistrer, jetonValide, prochaineReponse, statistiques } from '@/lib/temoignages';

export const dynamic = 'force-dynamic';

/** Statistiques publiques du questionnaire : totaux par groupe seulement, jamais de réponse individuelle */
export async function GET(req: Request) {
  const until = await blockedUntil(req); if (until) return blockedResponse(until);
  return Response.json(await statistiques(), { headers: { 'Cache-Control': 'private, max-age=60' } });
}

/** Nouvelle réponse : jeton de la question d'entrée (captcha compris), une réponse par personne tous les 6 mois, contenu contrôlé par le serveur */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  if ((Number(req.headers.get('content-length')) || 0) > 32_000) return Response.json({ error: 'réponse trop longue' }, { status: 413 });
  const until = await blockedUntil(req); if (until) return blockedResponse(until);
  const { cles, k } = clesTemoignage(req), headers = new Headers();
  if (k.isNew) headers.append('Set-Cookie', idCookie(k.cookieId));
  const corps = await req.json().catch(() => null);
  if (!corps || typeof corps !== 'object') return Response.json({ error: 'Réponse illisible.' }, { status: 400, headers });
  if (!jetonValide(corps.jeton)) return Response.json({ error: 'Vérification expirée : répondez à nouveau à la question d’entrée.', acces: true }, { status: 403, headers });
  const deja = await prochaineReponse(req, cles);
  if (deja) return Response.json({ error: 'Vous avez déjà répondu : une seule réponse par personne tous les 6 mois.', prochain: deja.toISOString() }, { status: 429, headers });
  const r = await enregistrer(corps, cles);
  if ('error' in r) return Response.json({ error: r.error }, { status: 400, headers });
  headers.append('Set-Cookie', cookieFait(r.prochain));
  return Response.json({ ok: true, prochain: r.prochain.toISOString() }, { headers });
}
