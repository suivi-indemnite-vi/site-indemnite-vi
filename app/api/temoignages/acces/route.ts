import { z } from 'zod';
import { sameOrigin } from '@/lib/admin-api';
import { blockedUntil, blockedResponse } from '@/lib/auth';
import { captchaValide } from '@/lib/altcha';
import { accesValide, clesTemoignage, creerJeton, prochaineReponse } from '@/lib/temoignages';

export const dynamic = 'force-dynamic';

const Body = z.object({ reponse: z.string().max(100), altcha: z.string().max(10_000) }).strict();

/** Question d'entrée du questionnaire (réservé aux volontaires) : captcha puis réponse ; donne un jeton valable quelques heures */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const until = await blockedUntil(req); if (until) return blockedResponse(until);
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'Indiquez le nom de l’assureur.' }, { status: 400 });
  if (!await captchaValide(p.data.altcha)) return Response.json({ error: 'Vérification anti-robot non valide : cochez-la à nouveau.' }, { status: 400 });
  if (!accesValide(p.data.reponse)) return Response.json({ ok: false });
  const deja = await prochaineReponse(req, clesTemoignage(req).cles);
  if (deja) return Response.json({ ok: false, error: 'Vous avez déjà répondu : une seule réponse par personne tous les 6 mois.', prochain: deja.toISOString() });
  return Response.json({ ok: true, jeton: creerJeton() }, { headers: { 'Cache-Control': 'no-store' } });
}
