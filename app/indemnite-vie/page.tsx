import PageSite, { metadonnees } from '../PageSite';
import { pageParChemin } from '@/lib/pages';

export const dynamic = 'force-dynamic';
const liste = pageParChemin('/indemnite-vie')!;

/** Module Fiche pays : liste de tous les pays */
export const generateMetadata = () => metadonnees(liste);
export default function Fiches() { return <PageSite page={liste} />; }
