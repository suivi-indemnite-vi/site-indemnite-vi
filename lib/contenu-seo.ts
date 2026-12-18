import { buildExports } from '@/lib/export';
import { PAGES, type Page } from '@/lib/pages';

/**
 * Contenu écrit par le serveur dans chaque page, lisible par les moteurs de recherche (et sans JavaScript).
 * Les visiteurs ne le voient pas : public/app.js le remplace par l'affichage complet dès que la page a chargé.
 * Tous les montants viennent de la base (arrêtés publiés au Journal officiel) : rien n'est inventé.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const nom = (z: string) => z.toLowerCase().replace(/(^|[\s(,-])([^\s(,-])/g, (_m, a, b) => a + b.toUpperCase());
const eur = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f/g, ' ') + ' €';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const moisTxt = (m: string) => { const [a, mm] = m.split('-'); return `${MOIS[Number(mm) - 1]} ${a}`; };
const p = (t: string) => `<p>${t}</p>`;
const lien = (vue: string, texte: string) => { const x = PAGES.find(q => q.vue === vue); return x ? `<a href="${x.chemin}">${esc(texte)}</a>` : esc(texte); };

type Ligne = { z: string; geo: number; total: number };

/** Montants VIE en vigueur : part fixe + part géographique de chaque zone */
async function montants() {
  const { data, histo } = await buildExports() as any;
  const fixes: [string, number][] = histo.fixe ?? [];
  const fixe = fixes.at(-1)?.[1];
  if (fixe == null || !data.zones?.length) return null;
  const effet: string | undefined = histo.arretes?.cur?.effet?.slice(0, 7);
  const lignes: Ligne[] = data.zones.map((x: any) => ({ z: x.z, geo: x.geo, total: fixe + x.geo }))
    .sort((a: Ligne, b: Ligne) => a.z.localeCompare(b.z, 'fr'));
  return { fixe, effet, lignes, fixes };
}

const tableau = (lignes: Ligne[], fixe: number, legende: string) =>
  `<table><caption>${esc(legende)}</caption><thead><tr><th>Pays / ville</th><th>Part fixe</th><th>Part géographique</th><th>Total mensuel</th></tr></thead><tbody>${
    lignes.map(l => `<tr><td>${esc(nom(l.z))}</td><td>${eur(fixe)}</td><td>${eur(l.geo)}</td><td>${eur(l.total)}</td></tr>`).join('')}</tbody></table>`;

/** Textes propres à chaque page (après le titre et la description) */
async function corps(page: Page): Promise<string> {
  const m = await montants().catch(() => null);
  const quand = m?.effet ? ` au 1er ${moisTxt(m.effet)}` : '';
  const vie = p('L’indemnité mensuelle d’un volontaire international en entreprise (VIE) ou en administration (VIA) se compose de deux parts : une <strong>part fixe</strong>, identique dans tous les pays, et une <strong>part géographique</strong>, qui dépend du pays et parfois de la ville d’affectation. Les montants sont fixés par arrêtés publiés au Journal officiel et révisés chaque trimestre.');
  switch (page.vue) {
    case 'accueil': {
      if (!m) return vie;
      const tri = [...m.lignes].sort((a, b) => b.total - a.total);
      return vie + p(`Part fixe en vigueur${quand} : <strong>${eur(m.fixe)}</strong> par mois. Le site suit ${m.lignes.length} zones d’affectation (pays ou villes).`)
        + `<h2>Indemnités VIE les plus élevées</h2>${tableau(tri.slice(0, 10), m.fixe, `Les 10 zones où l’indemnité VIE est la plus élevée${quand}`)}`
        + `<h2>Indemnités VIE les plus basses</h2>${tableau(tri.slice(-10).reverse(), m.fixe, `Les 10 zones où l’indemnité VIE est la plus basse${quand}`)}`
        + p(`Tous les montants : ${lien('pays', 'grille détaillée des indemnités par pays et par ville')}. Pour savoir ce que vaut l’indemnité sur place : ${lien('remuneration', 'pouvoir d’achat en monnaie locale')}.`);
    }
    case 'pays':
      return vie + (m ? p(`Montants mensuels de l’indemnité VIE${quand}, part fixe de ${eur(m.fixe)} comprise, pour les ${m.lignes.length} zones d’affectation.`)
        + tableau(m.lignes, m.fixe, `Indemnité mensuelle VIE par pays et par ville${quand}`) : '');
    case 'comparaison': {
      if (!m) return vie;
      const tri = [...m.lignes].sort((a, b) => b.total - a.total);
      return vie + p('La carte et le classement comparent les pays selon l’indemnité en euros, le taux de change et l’évolution du coût de la vie sur place.')
        + `<h2>Les 20 zones les mieux indemnisées</h2>${tableau(tri.slice(0, 20), m.fixe, `Indemnité VIE la plus élevée${quand}`)}`
        + `<h2>Les 20 zones les moins indemnisées</h2>${tableau(tri.slice(-20).reverse(), m.fixe, `Indemnité VIE la plus basse${quand}`)}`
        + p(`Toutes les zones : ${lien('pays', 'grille détaillée des indemnités')}.`);
    }
    case 'historique':
      return vie + p('L’historique remonte à 2014 : part fixe, part géographique de chaque zone, taux de change mensuel de la Banque centrale européenne et inflation locale, avec un graphique et les données téléchargeables.')
        + (m && m.fixes.length ? `<h2>Évolution de la part fixe</h2><table><thead><tr><th>Depuis</th><th>Part fixe mensuelle</th></tr></thead><tbody>${
          [...m.fixes].reverse().map(([mo, v]) => `<tr><td>${moisTxt(mo)}</td><td>${eur(v)}</td></tr>`).join('')}</tbody></table>` : '');
    case 'remuneration':
      return vie + p('Le module Pouvoir d’achat convertit l’indemnité en monnaie locale au taux de change de la Banque centrale européenne, puis compare son évolution à l’inflation du pays : on voit si l’indemnité permet d’acheter plus ou moins qu’au début du volontariat.')
        + p(`Choisissez une zone pour voir le détail mois par mois. Les montants en euros sont dans la ${lien('pays', 'grille des indemnités')}.`);
    case 'methodo':
      return vie + p('Sources utilisées : arrêtés publiés au Journal officiel et sur Légifrance pour les montants, Banque centrale européenne pour les taux de change, instituts statistiques nationaux et FMI pour l’inflation. Chaque montant affiché indique le texte officiel dont il provient.');
    case 'epargne':
      return vie + p('Le simulateur calcule ce qu’il reste chaque mois une fois les dépenses payées (logement, alimentation, transports, loisirs), puis sur toute la durée du volontariat. Les dépenses sont estimées pour chaque pays et peuvent être modifiées : rien n’est enregistré.')
        + p(`Méthode de calcul des dépenses : ${lien('epargne-methodo', 'méthodologie de l’épargne')}.`);
    case 'epargne-pays':
      return vie + p('La comparaison classe les zones selon l’épargne possible chaque mois pour un même volontaire type : indemnité officielle moins dépenses estimées sur place.');
    case 'epargne-methodo':
      return p('Les dépenses estimées partent des dépenses des jeunes adultes en France (INSEE), ajustées au niveau des prix de chaque pays (Banque mondiale), puis mises à jour avec l’inflation locale et le taux de change.');
    case 'temoignages': case 'temoignages-pays':
      return p('Les témoignages viennent d’un questionnaire anonyme rempli par des volontaires internationaux : loyer, budget, fins de mois et satisfaction. Les résultats d’un pays ou d’une zone ne sont affichés qu’à partir de 5 réponses.')
        + p(`Vous êtes ou avez été volontaire ? ${lien('temoignages-repondre', 'Répondre au questionnaire')}.`);
    case 'temoignages-repondre':
      return p('Le questionnaire prend environ cinq minutes. Il ne demande ni nom ni adresse e-mail.');
    default:
      return '';
  }
}

/** HTML écrit par le serveur dans la zone principale de la page */
export async function contenuSeo(page: Page): Promise<string> {
  const autres = PAGES.filter(x => x.vue !== page.vue && x.indexer !== false);
  return `<article><h1>${esc(page.titre)}</h1><p>${esc(page.description)}</p>${await corps(page)}`
    + `<nav aria-label="Autres pages"><h2>Autres pages du site</h2><ul>${autres.map(x => `<li><a href="${x.chemin}">${esc(x.titre)}</a></li>`).join('')}</ul></nav></article>`;
}
