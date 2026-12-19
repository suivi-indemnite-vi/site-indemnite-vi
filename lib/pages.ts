/**
 * Pages publiques : une vraie adresse par page (pour les moteurs de recherche et le partage de liens),
 * avec un titre et une description propres. La même table est reprise dans public/app.js (ROUTES) :
 * un test vérifie qu'elles restent identiques.
 */
export type Page = { vue: string; chemin: string; titre: string; description: string; frequence: 'daily' | 'weekly' | 'monthly'; priorite: number; indexer?: boolean; pays?: string };   // pays : nom d'adresse d'une fiche pays

export const PAGES: Page[] = [
  { vue: 'accueil', chemin: '/', titre: 'Salaire VIE et VIA {annee} : indemnité par pays, évolution, pouvoir d’achat',
    description: 'Combien gagne un VIE ou un VIA ? Indemnité mensuelle par pays et par ville, son évolution et le pouvoir d’achat sur place, d’après le Journal officiel. Gratuit.',
    frequence: 'daily', priorite: 1 },
  { vue: 'fiches', chemin: '/indemnite-vie', titre: 'Indemnité VIE {annee} par pays : la fiche de chaque pays',
    description: 'Fiche de chaque pays : indemnité VIE et VIA par ville, évolution depuis 2014, pouvoir d’achat, épargne possible et témoignages de volontaires.',
    frequence: 'weekly', priorite: 0.9 },
  { vue: 'remuneration', chemin: '/pouvoir-achat', titre: 'Salaire VIE en monnaie locale : pouvoir d’achat, change et inflation',
    description: 'Indemnité VIE / VIA convertie en monnaie locale au taux de la BCE, comparée à l’inflation du pays : votre pouvoir d’achat sur place, mois par mois.',
    frequence: 'daily', priorite: 0.9 },
  { vue: 'historique', chemin: '/historique', titre: 'Évolution de l’indemnité VIE depuis 2014, mois par mois',
    description: 'Historique de l’indemnité VIE / VIA depuis 2014 : part fixe, part géographique de chaque zone, taux de change et inflation, avec graphique et données.',
    frequence: 'weekly', priorite: 0.8 },
  { vue: 'pays', chemin: '/grille-indemnites', titre: 'Grille des indemnités VIE et VIA {annee} par pays et par ville',
    description: 'Montant de l’indemnité mensuelle VIE et VIA dans chaque pays et chaque ville (part fixe + part géographique), d’après les arrêtés du Journal officiel.',
    frequence: 'weekly', priorite: 0.9 },
  { vue: 'comparaison', chemin: '/comparaison-pays', titre: 'Classement des pays VIE : indemnité, change et coût de la vie',
    description: 'Carte du monde et classement des pays où partir en VIE / VIA : indemnité en euros, taux de change, coût de la vie et pouvoir d’achat sur place.',
    frequence: 'weekly', priorite: 0.8 },
  { vue: 'proposer', chemin: '/proposer', titre: 'Proposer une valeur d’indemnité',
    description: 'Partager le montant d’une indemnité VIE ou VIA pas encore publié au Journal officiel, pour la rendre publique sans aucune donnée personnelle.',
    frequence: 'monthly', priorite: 0.4, indexer: false },
  { vue: 'methodo', chemin: '/methodologie', titre: 'Calcul de l’indemnité VIE / VIA : méthode et sources officielles',
    description: 'Comment est calculée l’indemnité VIE / VIA (part fixe, part géographique) et d’où viennent les données : Journal officiel, Légifrance, BCE, instituts et FMI.',
    frequence: 'monthly', priorite: 0.6 },
  { vue: 'indices', chemin: '/villes-cout-de-la-vie', titre: 'Indice du coût de la vie utilisé pour chaque zone',
    description: 'Indice des prix retenu pour chaque zone d’indemnité (ville, région ou pays entier), sa source officielle et sa dernière valeur.',
    frequence: 'monthly', priorite: 0.3, indexer: false },
  { vue: 'epargne', chemin: '/epargne', titre: 'Combien épargner en VIE ? Simulateur d’épargne par pays',
    description: 'Combien pouvez-vous mettre de côté pendant votre VIE ou VIA ? Épargne par mois et sur toute la mission selon le pays, vos dépenses et le taux de change.',
    frequence: 'weekly', priorite: 0.8 },
  { vue: 'epargne-pays', chemin: '/epargne-comparaison', titre: 'Où épargner le plus en VIE ? Comparaison des pays',
    description: 'Carte et classement des pays VIE / VIA selon l’épargne possible chaque mois pour un même volontaire : indemnité officielle moins dépenses estimées sur place.',
    frequence: 'weekly', priorite: 0.7 },
  { vue: 'epargne-methodo', chemin: '/epargne-methodologie', titre: 'Méthodologie de l’épargne : dépenses estimées par pays',
    description: 'Calcul des dépenses estimées de chaque zone : dépenses des jeunes en France (INSEE), prix par pays (Banque mondiale), inflation et taux de change.',
    frequence: 'monthly', priorite: 0.4 },
  { vue: 'temoignages', chemin: '/temoignages', titre: 'Témoignages de VIE et VIA : loyer, budget et vie sur place',
    description: 'Loyers, budget, fins de mois et satisfaction : réponses anonymes de volontaires internationaux (VIE, VIA) en poste dans le monde entier.',
    frequence: 'weekly', priorite: 0.8 },
  { vue: 'temoignages-pays', chemin: '/temoignages-pays', titre: 'Témoignages de volontaires par pays et par zone',
    description: 'Loyer médian, budget, épargne et satisfaction des VIE et VIA pays par pays, puis zone par zone, d’après leurs réponses anonymes.',
    frequence: 'weekly', priorite: 0.7 },
  { vue: 'temoignages-repondre', chemin: '/temoignages-questionnaire', titre: 'Questionnaire des volontaires internationaux',
    description: 'Volontaire en cours ou ancien : cinq minutes pour partager, sans nom ni e-mail, votre logement, votre budget et votre satisfaction.',
    frequence: 'monthly', priorite: 0.5 },
  { vue: 'roadmap', chemin: '/nouveautes', titre: 'Nouveautés et feuille de route',
    description: 'Dernières nouveautés du site et prochaines fonctionnalités prévues pour les volontaires internationaux.',
    frequence: 'weekly', priorite: 0.3, indexer: false },
  { vue: 'dons', chemin: '/dons', titre: 'Dons pour l’hébergement',
    description: 'Un site bénévole et gratuit : coûts réels d’hébergement et possibilité de faire un don, entièrement facultatif.',
    frequence: 'monthly', priorite: 0.2, indexer: false },
  { vue: 'legal', chemin: '/mentions-legales', titre: 'Mentions légales et contact',
    description: 'Éditeur, hébergeur, sources et licences, formulaire de contact.', frequence: 'monthly', priorite: 0.2, indexer: false },
  { vue: 'confidentialite', chemin: '/confidentialite', titre: 'Confidentialité',
    description: 'Données recueillies (très peu), leur durée de conservation et vos choix, dont le refus de la mesure d’audience.',
    frequence: 'monthly', priorite: 0.2, indexer: false },
];

/** Pages proposées aux moteurs de recherche (plan du site) */
export const PAGES_INDEXEES = PAGES.filter(p => p.indexer !== false);

/** Titre affiché : « {annee} » remplacé par l'année en cours (titres toujours à jour) */
export const titrePage = (p: Page) => p.titre.replace('{annee}', String(new Date().getUTCFullYear()));

export const pageParChemin = (chemin: string) => PAGES.find(p => p.chemin === chemin);
export const ROUTES: Record<string, string> = Object.fromEntries(PAGES.map(p => [p.vue, p.chemin]));
