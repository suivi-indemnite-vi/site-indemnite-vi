import { buildExports } from '@/lib/export';
import { PAGES, titrePage, type Page } from '@/lib/pages';
import { fichesPays, ficheParSlug, slugPays, nomPays, type Fiche } from '@/lib/fiches';

/**
 * Contenu écrit par le serveur dans chaque page, lisible par les moteurs de recherche (et sans JavaScript).
 * Les visiteurs ne le voient pas : public/app.js le remplace par l'affichage complet dès que la page a chargé.
 * Tous les montants viennent de la base (arrêtés publiés au Journal officiel) : rien n'est inventé.
 * Rédaction pensée pour les recherches réelles des internautes (« salaire VIE », « indemnité VIE Japon »,
 * « grille VIE 2026 », « combien gagne un VIE »…) : questions-réponses, fourchettes chiffrées, date de mise à jour.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const nom = (z: string) => z.toLowerCase().replace(/(^|[\s(,-])([^\s(,-])/g, (_m, a, b) => a + b.toUpperCase());
const eur = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f/g, ' ') + ' €';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const moisTxt = (m: string) => { const [a, mm] = m.split('-'); return `${MOIS[Number(mm) - 1]} ${a}`; };
const jourTxt = (d: string) => { const [a, mm, j] = d.split('-'); return `${Number(j)}${j === '01' ? 'er' : ''} ${MOIS[Number(mm) - 1]} ${a}`; };
const p = (t: string) => `<p>${t}</p>`;
const lien = (vue: string, texte: string) => { const x = PAGES.find(q => q.vue === vue); return x ? `<a href="${x.chemin}">${esc(texte)}</a>` : esc(texte); };

type Ligne = { z: string; pays: string; geo: number; total: number };
type Donnees = { fixe: number; effet?: string; maj?: string; lignes: Ligne[]; fixes: [string, number][] };

/** Montants VIE en vigueur : part fixe + part géographique de chaque zone */
async function montants(): Promise<Donnees | null> {
  const { data, histo } = await buildExports() as any;
  const fixes: [string, number][] = (histo.fixe ?? []).map((f: any[]) => [f[0], f[1]]);
  const fixe = fixes.at(-1)?.[1];
  if (fixe == null || !data.zones?.length) return null;
  const lignes: Ligne[] = data.zones.map((x: any) => ({ z: x.z, pays: x.pays, geo: x.geo, total: fixe + x.geo }))
    .sort((a: Ligne, b: Ligne) => a.z.localeCompare(b.z, 'fr'));
  return { fixe, effet: histo.arretes?.cur?.effet?.slice(0, 7), maj: data.generated, lignes, fixes };
}

/** Nom de zone avec le nom correct du pays : « ETATS-UNIS (NEW YORK) » → « États-Unis (New York) » */
const nomZoneSeo = (z: string, pays: string) => { const m = z.match(/^(.*?)\s*\((.*)\)$/); return nomPays(pays) + (m ? ` (${nom(m[2])})` : ''); };

const tableau = (lignes: Ligne[], fixe: number, legende: string) =>
  `<table><caption>${esc(legende)}</caption><thead><tr><th>Pays / ville</th><th>Part fixe</th><th>Part géographique</th><th>Indemnité VIE mensuelle</th></tr></thead><tbody>${
    lignes.map(l => `<tr><td><a href="/indemnite-vie/${slugPays(l.pays)}">${esc(nomZoneSeo(l.z, l.pays))}</a></td><td>${eur(fixe)}</td><td>${eur(l.geo)}</td><td>${eur(l.total)}</td></tr>`).join('')}</tbody></table>`;

/** Questions-réponses : affichées dans la page et décrites pour les moteurs (FAQPage) */
type QR = [string, string];
const faqHtml = (qr: QR[]) => qr.length ? `<h2>Questions fréquentes</h2>${qr.map(([q, r]) => `<h3>${esc(q)}</h3>${p(r)}`).join('')}` : '';

/** Repères chiffrés communs (fourchette, médiane, zones extrêmes) */
function reperes(m: Donnees) {
  const tri = [...m.lignes].sort((a, b) => b.total - a.total);
  const med = tri[Math.floor(tri.length / 2)];
  return { tri, haut: tri[0], bas: tri.at(-1)!, med };
}

const COMPOSITION = 'L’indemnité mensuelle d’un volontaire international en entreprise (VIE) ou en administration (VIA), souvent appelée « salaire VIE », se compose de deux parts : une <strong>part fixe</strong>, identique dans tous les pays, et une <strong>part géographique</strong>, qui dépend du pays et parfois de la ville d’affectation. Les montants sont fixés par arrêtés publiés au Journal officiel et révisés chaque trimestre.';

function faqCommune(m: Donnees | null): QR[] {
  if (!m) return [];
  const { haut, bas, med } = reperes(m); const nz = (l: Ligne) => nomZoneSeo(l.z, l.pays);
  const quand = m.effet ? ` au 1er ${moisTxt(m.effet)}` : '';
  return [
    ['Combien gagne un VIE par mois ?', `${quand ? 'Au' + quand.slice(3) : 'Actuellement'}, l’indemnité mensuelle d’un VIE va de ${eur(bas.total)} (${nz(bas)}) à ${eur(haut.total)} (${nz(haut)}), part fixe de ${eur(m.fixe)} comprise. La moitié des ${m.lignes.length} zones se situe au-dessus de ${eur(med.total)}.`],
    ['Comment est calculée l’indemnité VIE ?', 'Elle additionne une part fixe, la même partout, et une part géographique propre à chaque zone d’affectation, fixée par arrêté publié au Journal officiel et révisée chaque trimestre.'],
    ['Quelle différence entre l’indemnité VIE et l’indemnité VIA ?', 'Le calcul est le même (part fixe + part géographique), mais la part géographique du VIA peut différer de celle du VIE dans certaines zones. Le site affiche les deux barèmes.'],
    ['L’indemnité VIE suffit-elle pour vivre sur place ?', 'Cela dépend du pays : du coût de la vie, du loyer et du taux de change. Le module Pouvoir d’achat convertit l’indemnité en monnaie locale, le simulateur d’épargne estime ce qu’il reste chaque mois, et les témoignages de volontaires donnent les loyers et budgets réels.'],
  ];
}


/** Fiche pays : montants de chaque zone, évolution depuis 2014, questions fréquentes propres au pays */
function corpsFiche(f: Fiche): { html: string; faq: QR[] } {
  const zs = f.zones.filter(z => z.vie), plus = zs.length > 1, q = zs[0]?.vie?.q;
  const quand = q ? ` au 1er ${moisTxt(q)}` : '';
  const tab = `<table><caption>${esc(`Indemnité mensuelle VIE et VIA ${f.dans}${quand}`)}</caption><thead><tr><th>Zone</th><th>Part fixe</th><th>Part géographique VIE</th><th>Indemnité VIE</th><th>Indemnité VIA</th></tr></thead><tbody>${
    f.zones.map(z => `<tr><td>${esc(z.label)}</td><td>${z.vie ? eur(z.vie.fixe) : '—'}</td><td>${z.vie ? eur(z.vie.geo) : '—'}</td><td>${z.vie ? eur(z.vie.total) : '—'}</td><td>${z.via ? eur(z.via.total) : '—'}</td></tr>`).join('')}</tbody></table>`;
  const cols = zs.slice(0, 4), ans = [...new Set(cols.flatMap(z => z.annees.map(a => a.annee)))].sort().reverse();
  const evo = ans.length ? `<h2>${esc(`Évolution de l’indemnité VIE ${f.dans} depuis ${ans.at(-1)}`)}</h2><table><thead><tr><th>Janvier</th>${cols.map(z => `<th>${esc(z.label)}</th>`).join('')}</tr></thead><tbody>${
    ans.map(a => `<tr><td>${a}</td>${cols.map(z => { const v = z.annees.find(x => x.annee === a); return `<td>${v ? eur(v.total) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>` : '';
  const montants = zs.map(z => `${z.label} : ${eur(z.vie!.total)}`).join(' ; ');
  const faq: QR[] = [];
  if (zs.length) faq.push([`Combien gagne un VIE ${f.dans} par mois ?`, `${quand ? 'Au' + quand.slice(3) : 'Actuellement'}, l’indemnité mensuelle d’un VIE ${plus ? 'dépend de la zone (' + montants + ')' : 'est de ' + eur(zs[0].vie!.total)}, part fixe de ${eur(zs[0].vie!.fixe)} comprise (montants fixés par arrêté au Journal officiel).`]);
  const diff = f.zones.filter(z => z.vie && z.via && Math.abs(z.vie.total - z.via.total) > 0.005);
  if (zs.length) faq.push([`L’indemnité VIA est-elle la même que l’indemnité VIE ${f.dans} ?`, diff.length ? `Non, pas partout : ${diff.map(z => `${z.label} : ${eur(z.via!.total)} en VIA contre ${eur(z.vie!.total)} en VIE`).join(' ; ')}.` : 'Oui : les montants VIA sont actuellement identiques aux montants VIE dans ce pays.']);
  const z0 = zs[0], a0 = z0?.annees[0], a1 = z0?.annees.at(-1);
  if (a0 && a1 && a0.annee !== a1.annee) faq.push([`Comment l’indemnité VIE a-t-elle évolué ${f.dans} ?`, `${plus ? z0.label + ' : l' : 'L'}’indemnité VIE est passée de ${eur(a0.total)} en janvier ${a0.annee} à ${eur(a1.total)} en janvier ${a1.annee} (${((a1.total / a0.total - 1) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %). Le pouvoir d’achat dépend aussi du taux de change et de l’inflation sur place.`]);
  return { faq, html: p(COMPOSITION) + `<h2>${esc(`Indemnité VIE et VIA ${f.dans}${plus ? ', par zone' : ''}`)}</h2>` + tab + evo
    + `<h2>Sur place</h2>` + p(`Pour savoir ce que vaut cette indemnité dans le pays : ${lien('remuneration', 'pouvoir d’achat en monnaie locale')}, ${lien('epargne', 'simulateur d’épargne')} et ${lien('temoignages-pays', 'témoignages de volontaires par pays')}.`)
    + faqHtml(faq) + p(`<a href="/indemnite-vie">Toutes les fiches pays</a>`) };
}

/** Textes propres à chaque page (après le titre et la description) ; renvoie aussi la FAQ de la page */
async function corps(page: Page): Promise<{ html: string; faq: QR[] }> {
  const m = await montants().catch(() => null);
  const quand = m?.effet ? ` au 1er ${moisTxt(m.effet)}` : '';
  const maj = m?.maj ? p(`<small>Données mises à jour le ${jourTxt(m.maj)}.</small>`) : '';
  const base = p(COMPOSITION);
  switch (page.vue) {
    case 'fiche': {
      const f = page.pays ? await ficheParSlug(page.pays) : null;
      return f ? corpsFiche(f) : { html: '', faq: [] };
    }
    case 'fiches': {
      const l = await fichesPays().catch(() => [] as Fiche[]);
      return { faq: [], html: base + maj + `<h2>Fiche de chaque pays</h2><ul>${l.map(f => { const t = f.zones.map(z => z.vie?.total).filter((x): x is number => x != null);
        const mn = Math.min(...t), mx = Math.max(...t);
        return `<li><a href="/indemnite-vie/${f.slug}">${esc(`Indemnité VIE ${f.dans}`)}</a>${t.length ? ` : ${mn === mx ? eur(mn) : `${eur(mn)} à ${eur(mx)}`} par mois` : ''}</li>`; }).join('')}</ul>` };
    }
    case 'accueil': {
      if (!m) return { html: base, faq: [] };
      const { tri } = reperes(m), faq = faqCommune(m);
      return { faq, html: base + maj
        + `<h2>Combien gagne un VIE en ${m.effet?.slice(0, 4) ?? ''} ?</h2>` + p(faq[0][1] + ` Montant par pays et par ville : ${lien('pays', 'grille complète des indemnités VIE et VIA')}.`)
        + `<h2>Pays où l’indemnité VIE est la plus élevée</h2>${tableau(tri.slice(0, 10), m.fixe, `Les 10 zones les mieux indemnisées${quand}`)}`
        + `<h2>Pays où l’indemnité VIE est la plus basse</h2>${tableau(tri.slice(-10).reverse(), m.fixe, `Les 10 zones les moins indemnisées${quand}`)}`
        + `<h2>Ce que vaut vraiment l’indemnité sur place</h2>` + p(`Un montant élevé en euros ne garantit pas un bon niveau de vie : tout dépend des prix et du taux de change. Voir le ${lien('remuneration', 'pouvoir d’achat en monnaie locale')}, le ${lien('epargne', 'simulateur d’épargne')}, le ${lien('comparaison', 'classement des pays')} et les ${lien('temoignages', 'témoignages de volontaires')}.`)
        + faqHtml(faq) };
    }
    case 'pays': {
      if (!m) return { html: base, faq: [] };
      const faq = faqCommune(m).slice(0, 3);
      return { faq, html: base + maj
        + p(`Montant mensuel de l’indemnité VIE${quand} pour chacune des ${m.lignes.length} zones d’affectation, part fixe de ${eur(m.fixe)} comprise. Certains pays ont plusieurs zones (capitale, grandes villes, reste du pays). Pour le barème VIA et les sources de chaque montant, utilisez la grille interactive.`)
        + tableau(m.lignes, m.fixe, `Indemnité mensuelle VIE par pays et par ville${quand}`) + faqHtml(faq) };
    }
    case 'comparaison': {
      if (!m) return { html: base, faq: [] };
      const { tri } = reperes(m);
      return { faq: [], html: base + maj
        + p('La carte du monde et le classement comparent les pays selon l’indemnité en euros, le taux de change et l’évolution du coût de la vie sur place. Une indemnité élevée compense souvent un coût de la vie élevé ou des conditions de vie difficiles : le classement par pouvoir d’achat est donc différent du classement en euros.')
        + `<h2>Les 20 zones les mieux indemnisées</h2>${tableau(tri.slice(0, 20), m.fixe, `Indemnité VIE la plus élevée${quand}`)}`
        + `<h2>Les 20 zones les moins indemnisées</h2>${tableau(tri.slice(-20).reverse(), m.fixe, `Indemnité VIE la plus basse${quand}`)}`
        + p(`Toutes les zones : ${lien('pays', 'grille détaillée des indemnités')}. Méthode : ${lien('methodo', 'calcul et sources')}.`) };
    }
    case 'historique': {
      const f = m?.fixes ?? [];
      const evo = f.length > 1 ? p(`La part fixe est passée de ${eur(f[0][1])} (${moisTxt(f[0][0])}) à ${eur(f.at(-1)![1])} (${moisTxt(f.at(-1)![0])}), soit ${((f.at(-1)![1] / f[0][1] - 1) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % d’augmentation.`) : '';
      return { faq: [], html: base + maj
        + p('L’historique remonte à 2014 : part fixe, part géographique de chaque zone, taux de change mensuel de la Banque centrale européenne et inflation locale, avec un graphique et les données téléchargeables. Il permet de voir si l’indemnité a suivi la hausse des prix dans votre pays d’affectation.')
        + (f.length ? `<h2>Évolution de la part fixe de l’indemnité VIE</h2>${evo}<table><thead><tr><th>Depuis</th><th>Part fixe mensuelle</th></tr></thead><tbody>${
          [...f].reverse().map(([mo, v]) => `<tr><td>${moisTxt(mo)}</td><td>${eur(v)}</td></tr>`).join('')}</tbody></table>` : '') };
    }
    case 'remuneration':
      return { faq: [], html: base + maj
        + `<h2>Indemnité VIE en monnaie locale</h2>` + p('Le module Pouvoir d’achat convertit l’indemnité en monnaie locale au taux de change de la Banque centrale européenne, puis compare son évolution à l’inflation du pays : on voit si l’indemnité permet d’acheter plus ou moins qu’au début du volontariat.')
        + `<h2>Pourquoi le pouvoir d’achat change</h2>` + p('Deux effets se combinent : le taux de change (si l’euro baisse face à la monnaie locale, l’indemnité convertie diminue) et l’inflation sur place (les prix montent). La part géographique est révisée chaque trimestre, avec un décalage.')
        + p(`Choisissez une zone pour voir le détail mois par mois. Les montants en euros sont dans la ${lien('pays', 'grille des indemnités')}.`) };
    case 'methodo':
      return { faq: [], html: base
        + `<h2>Calcul de l’indemnité</h2>` + p('Indemnité mensuelle = part fixe + part géographique de la zone d’affectation. La part géographique est fixée par arrêté pour chaque trimestre ; quand l’arrêté du trimestre n’est pas encore publié, le site l’indique et affiche le montant précédent.')
        + `<h2>Sources officielles</h2><ul><li>Montants : arrêtés publiés au Journal officiel et sur Légifrance (chaque montant affiché renvoie au texte dont il provient).</li><li>Taux de change : Banque centrale européenne.</li><li>Inflation et coût de la vie : instituts statistiques nationaux et Fonds monétaire international (FMI).</li></ul>`
        + p(`Résultats : ${lien('pays', 'grille des indemnités')}, ${lien('comparaison', 'classement des pays')}, ${lien('historique', 'historique depuis 2014')}.`) };
    case 'epargne':
      return { faq: [], html: base
        + `<h2>Combien peut-on épargner en VIE ?</h2>` + p('Le simulateur calcule ce qu’il reste chaque mois une fois les dépenses payées (logement, alimentation, transports, loisirs), puis sur toute la durée du volontariat. Les dépenses sont estimées pour chaque pays et peuvent être modifiées : rien n’est enregistré.')
        + p(`Méthode : ${lien('epargne-methodo', 'dépenses estimées par pays')}. Comparer les pays : ${lien('epargne-pays', 'où épargne-t-on le plus en VIE ?')}.`) };
    case 'epargne-pays':
      return { faq: [], html: base + p('La comparaison classe les zones selon l’épargne possible chaque mois pour un même volontaire type : indemnité officielle moins dépenses estimées sur place. Les zones les mieux indemnisées ne sont pas toujours celles où l’on épargne le plus.') };
    case 'epargne-methodo':
      return { faq: [], html: p('Les dépenses estimées partent des dépenses des jeunes adultes en France (INSEE), ajustées au niveau des prix de chaque pays (Banque mondiale), puis mises à jour avec l’inflation locale et le taux de change.') };
    case 'temoignages': case 'temoignages-pays':
      return { faq: [], html: p('Les témoignages viennent d’un questionnaire anonyme rempli par des volontaires internationaux (VIE et VIA) : loyer, budget, fins de mois et satisfaction. Les résultats d’un pays ou d’une zone ne sont affichés qu’à partir de 5 réponses.')
        + p(`Vous êtes ou avez été volontaire ? ${lien('temoignages-repondre', 'Répondre au questionnaire')}.`) };
    case 'temoignages-repondre':
      return { faq: [], html: p('Le questionnaire prend environ cinq minutes. Il ne demande ni nom ni adresse e-mail.') };
    default:
      return { faq: [], html: '' };
  }
}

/** HTML écrit par le serveur dans la zone principale, et FAQ de la page (pour les données structurées) */
export async function contenuSeo(page: Page): Promise<{ html: string; faq: QR[] }> {
  const autres = PAGES.filter(x => x.vue !== page.vue && x.indexer !== false);
  const { html, faq } = await corps(page);
  return { faq, html: `<article><h1>${esc(titrePage(page))}</h1><p>${esc(page.description)}</p>${html}`
    + `<nav aria-label="Autres pages"><h2>Autres pages du site</h2><ul>${autres.map(x => `<li><a href="${x.chemin}">${esc(titrePage(x))}</a></li>`).join('')}</ul></nav></article>` };
}

/** Données structurées FAQPage (questions-réponses affichées dans la page) */
export const faqJsonLd = (faq: QR[]) => faq.length ? { '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r.replace(/<[^>]+>/g, '') } })) } : null;
