import { ImageResponse } from 'next/og';
import { reglagesSite } from '@/lib/site';
import { ficheParSlug } from '@/lib/fiches';

export const dynamic = 'force-dynamic';
export const alt = 'Indemnité VIE du pays';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const eur = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }).replace(/[\u202f\u00a0]/g, ' ') + ' €';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Image affichée quand le lien d'une fiche pays est partagé (WhatsApp, LinkedIn…) : le pays et son indemnité VIE du mois */
export default async function Image({ params }: { params: Promise<{ pays: string }> }) {
  const site = reglagesSite();
  const f = await ficheParSlug((await params).pays);
  const t = (f?.zones ?? []).map(z => z.vie?.total).filter((x): x is number => x != null);
  const mn = t.length ? Math.min(...t) : null, mx = t.length ? Math.max(...t) : null;
  const q = f?.zones.find(z => z.vie)?.vie?.q;
  const montant = mn == null || mx == null ? "" : mn === mx ? eur(mn) : `${eur(mn)} à ${eur(mx)}`;
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80,
      background: '#0f172a', color: '#f1f5f9', fontSize: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ width: 64, height: 64, borderRadius: 14, background: '#8fb3e8', color: '#0f172a', display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 700 }}>€</div>
        <div style={{ fontSize: 40, fontWeight: 700, color: '#cbd5e1' }}>{site.nom}</div>
      </div>
      <div style={{ marginTop: 44, fontSize: 60, fontWeight: 700, lineHeight: 1.15 }}>{f ? `Indemnité VIE ${f.dans}` : 'Indemnité VIE par pays'}</div>
      {montant && <div style={{ marginTop: 26, display: 'flex', alignItems: 'baseline', gap: 18 }}>
        <div style={{ fontSize: 76, fontWeight: 700, color: '#86efac' }}>{montant}</div>
        <div style={{ fontSize: 38, color: '#94a3b8' }}>par mois</div>
      </div>}
      <div style={{ marginTop: 30, fontSize: 30, color: '#94a3b8' }}>
        {`${q ? `Montant officiel au 1er ${MOIS[Number(q.slice(5, 7)) - 1]} ${q.slice(0, 4)} · ` : ''}évolution, pouvoir d’achat, épargne, témoignages`}
      </div>
    </div>,
    size,
  );
}
