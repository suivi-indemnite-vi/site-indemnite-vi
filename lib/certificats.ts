import tls from 'node:tls';

/** Certificats https présentés par Caddy (la porte d'entrée), lus en s'y connectant depuis le réseau interne */
const CADDY = () => process.env.CADDY_HOTE || 'caddy';
const domaine = () => { try { return new URL(process.env.SITE_URL || '').hostname.replace(/^apercu\./, ''); } catch { return ''; } };

type Resultat = { nom: string; adresse: string; ok: boolean; reconnu?: boolean; erreur?: string; emetteur?: string; noms?: string[];
  debut?: string; fin?: string; joursRestants?: number; dureeJours?: number; renouvellement?: string; empreinte?: string };

function lire(nom: string, adresse: string, sni: string | null): Promise<Resultat> {
  return new Promise((ok) => {
    const s = tls.connect({ host: CADDY(), port: 443, servername: sni ?? undefined, rejectUnauthorized: false, timeout: 6000 });
    const fin = (r: Resultat) => { s.destroy(); ok(r); };
    s.once('secureConnect', () => {
      const c = s.getPeerCertificate();
      if (!c || !c.valid_to) return fin({ nom, adresse, ok: false, erreur: 'aucun certificat présenté' });
      const debut = new Date(c.valid_from), fin_ = new Date(c.valid_to);
      const duree = (fin_.getTime() - debut.getTime()) / 86400_000;
      // Caddy renouvelle quand il reste environ un tiers de la durée de validité
      const renouv = new Date(fin_.getTime() - (duree / 3) * 86400_000);
      fin({ nom, adresse, ok: true, reconnu: s.authorized || (sni === null && /IP_HOSTNAME|ERR_TLS_CERT_ALTNAME/.test(String(s.authorizationError))),
        emetteur: [c.issuer?.O, c.issuer?.CN].filter(Boolean).join(' · '),
        noms: (c.subjectaltname ?? '').split(', ').map((x) => x.replace(/^(DNS|IP Address):/, '')).filter(Boolean),
        debut: debut.toISOString(), fin: fin_.toISOString(), joursRestants: Math.floor((fin_.getTime() - Date.now()) / 86400_000),
        dureeJours: Math.round(duree), renouvellement: renouv.toISOString(), empreinte: c.fingerprint256 });
    });
    s.once('timeout', () => fin({ nom, adresse, ok: false, erreur: 'pas de réponse' }));
    s.once('error', (e) => fin({ nom, adresse, ok: false, erreur: sni === null ? 'aucun certificat pour un accès sans nom (normal si aucun site n’est servi sur l’adresse IP)' : e.message }));
  });
}

export async function certificats() {
  const d = domaine();
  if (!d) throw new Error('domaine du site inconnu');
  const liste: [string, string, string | null][] = [
    ['Site', d, d], ['Adresse www', `www.${d}`, `www.${d}`], ['Aperçu privé', `apercu.${d}`, `apercu.${d}`],
    ['Statistiques (Umami)', `stats.${d}`, `stats.${d}`], ['Accès par l’adresse IP (sans nom)', 'adresse IP du serveur', null],
  ];
  return { verifie: new Date().toISOString(), certificats: await Promise.all(liste.map(([n, a, s]) => lire(n, a, s))) };
}
