/**
 * Origine des visiteurs : classe le domaine du site d'origine (jamais l'adresse complète) en grandes catégories.
 * Utilisé par le bloc « Sources des visiteurs » des statistiques de l'espace admin.
 */
export type Categorie = 'direct' | 'recherche' | 'social' | 'ia' | 'messagerie' | 'autre';

export const NOMS_CATEGORIES: Record<Categorie, string> = {
  direct: 'Accès direct ou lien collé',
  recherche: 'Moteurs de recherche',
  social: 'Réseaux sociaux',
  ia: 'Assistants IA',
  messagerie: 'Messageries et e-mails',
  autre: 'Autres sites',
};

/** [motif du domaine, catégorie, nom lisible] : le premier motif qui correspond l'emporte */
const REGLES: [RegExp, Categorie, string][] = [
  [/(^|\.)google\.[a-z.]+$/, 'recherche', 'Google'],
  [/(^|\.)bing\.com$/, 'recherche', 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'recherche', 'DuckDuckGo'],
  [/(^|\.)qwant\.com$/, 'recherche', 'Qwant'],
  [/(^|\.)ecosia\.org$/, 'recherche', 'Ecosia'],
  [/(^|\.)search\.yahoo\.[a-z.]+$|(^|\.)yahoo\.[a-z.]+$/, 'recherche', 'Yahoo'],
  [/(^|\.)search\.brave\.com$/, 'recherche', 'Brave Search'],
  [/(^|\.)startpage\.com$/, 'recherche', 'Startpage'],
  [/(^|\.)yandex\.[a-z.]+$|(^|\.)ya\.ru$/, 'recherche', 'Yandex'],
  [/(^|\.)baidu\.com$/, 'recherche', 'Baidu'],
  [/(^|\.)naver\.com$/, 'recherche', 'Naver'],
  [/(^|\.)lilo\.org$/, 'recherche', 'Lilo'],
  [/(^|\.)search\.lilo\.org$|(^|\.)mojeek\.com$|(^|\.)swisscows\.com$|(^|\.)kagi\.com$/, 'recherche', 'Autre moteur'],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, 'ia', 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/, 'ia', 'Perplexity'],
  [/(^|\.)claude\.ai$/, 'ia', 'Claude'],
  [/(^|\.)gemini\.google\.com$/, 'ia', 'Gemini'],
  [/(^|\.)copilot\.microsoft\.com$/, 'ia', 'Copilot'],
  [/(^|\.)chat\.mistral\.ai$/, 'ia', 'Le Chat (Mistral)'],
  [/(^|\.)chat\.deepseek\.com$/, 'ia', 'DeepSeek'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.me$|(^|\.)fb\.com$/, 'social', 'Facebook'],
  [/(^|\.)instagram\.com$/, 'social', 'Instagram'],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, 'social', 'LinkedIn'],
  [/(^|\.)x\.com$|(^|\.)twitter\.com$|(^|\.)t\.co$/, 'social', 'X (Twitter)'],
  [/(^|\.)reddit\.com$/, 'social', 'Reddit'],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, 'social', 'YouTube'],
  [/(^|\.)tiktok\.com$/, 'social', 'TikTok'],
  [/(^|\.)pinterest\.[a-z.]+$/, 'social', 'Pinterest'],
  [/(^|\.)threads\.net$|(^|\.)threads\.com$/, 'social', 'Threads'],
  [/(^|\.)bsky\.app$/, 'social', 'Bluesky'],
  [/(^|\.)mastodon\.[a-z.]+$/, 'social', 'Mastodon'],
  [/(^|\.)snapchat\.com$/, 'social', 'Snapchat'],
  [/(^|\.)quora\.com$/, 'social', 'Quora'],
  [/(^|\.)discord\.com$|(^|\.)discord\.gg$/, 'social', 'Discord'],
  [/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/, 'messagerie', 'WhatsApp'],
  [/(^|\.)t\.me$|(^|\.)telegram\.org$/, 'messagerie', 'Telegram'],
  [/(^|\.)teams\.microsoft\.com$|(^|\.)teams\.live\.com$/, 'messagerie', 'Teams'],
  [/(^|\.)slack\.com$/, 'messagerie', 'Slack'],
  [/(^|\.)mail\.google\.com$/, 'messagerie', 'Gmail'],
  [/(^|\.)outlook\.(live|office|office365)\.com$/, 'messagerie', 'Outlook'],
  [/(^|\.)mail\.yahoo\.com$|(^|\.)mail\.proton\.me$|(^|\.)webmail\./, 'messagerie', 'Messagerie web'],
];

/** Catégorie et nom lisible d'un domaine d'origine (www. retiré) ; domaine vide = accès direct */
export function categorieSource(domaine: string | null | undefined): { categorie: Categorie; nom: string } {
  const d = (domaine ?? '').trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  if (!d) return { categorie: 'direct', nom: NOMS_CATEGORIES.direct };
  // Les règles des assistants IA et messageries (sous-domaines de Google, Microsoft…) passent avant celles des moteurs
  const tri = [...REGLES].sort((a, b) => (a[1] === 'ia' || a[1] === 'messagerie' ? 0 : 1) - (b[1] === 'ia' || b[1] === 'messagerie' ? 0 : 1));
  for (const [motif, categorie, nom] of tri) if (motif.test(d)) return { categorie, nom };
  return { categorie: 'autre', nom: d };
}

type Ligne = { x: string | null; y: number };

/**
 * Répartition des visiteurs par source.
 * @param visiteurs total des visiteurs de la période (robots exclus)
 * @param referents visiteurs par domaine d'origine (Umami, métrique « referrer »)
 * @param interne domaines du site lui-même, ignorés (navigation d'une page à l'autre)
 */
export function repartitionSources(visiteurs: number, referents: Ligne[], interne: string[] = []) {
  const parCat = new Map<Categorie, number>();
  const parNom = new Map<string, { x: string; categorie: string; y: number }>();
  let avecReferent = 0, directExplicite = 0;
  const propre = new Set(interne.map(x => x.toLowerCase().replace(/^www\./, '')));
  for (const r of referents) {
    const dom = (r.x ?? '').toLowerCase().replace(/^www\./, '');
    if (dom && [...propre].some(p => dom === p || dom.endsWith('.' + p))) continue;
    const { categorie, nom } = categorieSource(dom);
    if (categorie === 'direct') { directExplicite += r.y; continue; }
    avecReferent += r.y;
    parCat.set(categorie, (parCat.get(categorie) ?? 0) + r.y);
    const cle = categorie === 'autre' ? dom : nom;
    const e = parNom.get(cle) ?? { x: categorie === 'autre' ? dom : nom, categorie: NOMS_CATEGORIES[categorie], y: 0 };
    e.y += r.y; parNom.set(cle, e);
  }
  // Accès direct : visiteurs arrivés sans site d'origine (adresse tapée, favori, lien collé dans WhatsApp, un e-mail, un SMS…)
  const direct = Math.max(directExplicite, visiteurs - avecReferent, 0);
  parCat.set('direct', direct);
  const total = [...parCat.values()].reduce((s, y) => s + y, 0);
  const ordre: Categorie[] = ['direct', 'recherche', 'social', 'ia', 'messagerie', 'autre'];
  return {
    total,
    categories: ordre.map(c => ({ cle: c, x: NOMS_CATEGORIES[c], y: parCat.get(c) ?? 0, part: total ? (parCat.get(c) ?? 0) / total : 0 })),
    domaines: [...parNom.values()].sort((a, b) => b.y - a.y).slice(0, 15),
  };
}
