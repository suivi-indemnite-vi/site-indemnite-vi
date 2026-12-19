import { guardAdmin, sameOrigin } from '@/lib/admin-api';
import { SaisieBody, enregistrerSaisie, saisiesEpargne } from '@/lib/epargne';

export const dynamic = 'force-dynamic';

/** Saisies en place, avec leur date d'enregistrement */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  return Response.json({ saisies: await saisiesEpargne() });
}

/** Enregistre la dépense d'un poste pour une zone, ou la retire (retour à l'estimation automatique) */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'origine refusée' }, { status: 403 });
  const g = await guardAdmin(req); if (g) return g;
  const p = SaisieBody.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: 'requête invalide' }, { status: 400 });
  const r = await enregistrerSaisie(p.data, process.env.ADMIN_EMAIL ?? 'admin');
  return Response.json(r, { status: r.ok ? 200 : 400 });
}
