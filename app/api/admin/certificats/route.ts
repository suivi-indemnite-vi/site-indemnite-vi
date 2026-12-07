import { guardAdmin } from '@/lib/admin-api';
import { certificats } from '@/lib/certificats';

export const dynamic = 'force-dynamic';

/** Certificats https du site (module global « Certificats » de l'espace admin) */
export async function GET(req: Request) {
  const g = await guardAdmin(req); if (g) return g;
  try { return Response.json(await certificats()); }
  catch (e) { console.error('Certificats :', e); return Response.json({ error: 'certificats illisibles' }, { status: 502 }); }
}
