import { notFound } from 'next/navigation';
import PageSite, { metadonnees } from '../../PageSite';
import { ficheParSlug, pageFiche } from '@/lib/fiches';

export const dynamic = 'force-dynamic';
type Params = { params: Promise<{ pays: string }> };

/** Fiche d'un pays : /indemnite-vie/japon… (pays inconnu : vraie page introuvable, code 404) */
export async function generateMetadata({ params }: Params) {
  const f = await ficheParSlug((await params).pays);
  return f ? metadonnees(pageFiche(f)) : {};
}
export default async function Fiche({ params }: Params) {
  const f = await ficheParSlug((await params).pays);
  if (!f) notFound();
  return <PageSite page={pageFiche(f)} />;
}
