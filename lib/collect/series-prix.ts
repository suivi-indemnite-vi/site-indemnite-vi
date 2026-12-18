/**
 * Indice des prix (coût de la vie) utilisé pour chaque zone d'indemnité : seul fichier à entretenir.
 * - pays à une seule zone : indice national (FMI ; BRI quand le FMI ne le publie pas) ;
 * - pays à plusieurs zones : indice officiel de la ville ou de la région quand une source fiable existe, sinon indice national ;
 * - avertissement (« avert ») seulement quand l'indice ne correspond pas exactement à la zone.
 */
export type Src = 'statcan' | 'fmi' | 'bri' | 'bls' | 'ibge' | 'abs' | 'estat' | 'mospi' | 'istat' | 'zurich' | 'geneve'
  | 'hcp' | 'cameroun' | 'scad' | 'gus' | 'destatis' | 'cbr' | 'nigeria';
export type Niveau = 'ville' | 'region' | 'pays';
/** Une série d'indices : clé de stockage (colonne « zone » de cout_vie), libellé affiché, source, code chez la source */
export type Serie = { cle: string; lib: string; src: Src; code: string; niv: Niveau };

/** Nom et lien de chaque source (affichés sur le site) */
export const SOURCES: Record<Src, { nom: string; long: string; url: string }> = {
  statcan: { nom: 'Statistique Canada', long: 'Statistique Canada, IPC mensuel non désaisonnalisé, tableau 18-10-0004-01', url: 'https://www150.statcan.gc.ca/t1/tbl1/fr/tv.action?pid=1810000401' },
  fmi: { nom: 'FMI', long: 'Fonds monétaire international, jeu « Consumer Price Index » (indices nationaux)', url: 'https://data.imf.org/en/datasets/IMF.STA:CPI' },
  bri: { nom: 'BRI', long: 'Banque des règlements internationaux, indices des prix à la consommation (WS_LONG_CPI)', url: 'https://data.bis.org/topics/CPI' },
  bls: { nom: 'BLS', long: 'U.S. Bureau of Labor Statistics, CPI-U tous produits, non désaisonnalisé', url: 'https://www.bls.gov/cpi/' },
  ibge: { nom: 'IBGE', long: 'IBGE, IPCA (variations mensuelles par région métropolitaine, enchaînées)', url: 'https://sidra.ibge.gov.br/tabela/7060' },
  abs: { nom: 'ABS', long: 'Australian Bureau of Statistics, Consumer Price Index (mensuel ; trimestriel avant avril 2024)', url: 'https://www.abs.gov.au/statistics/economy/price-indexes-and-inflation' },
  estat: { nom: 'Bureau des statistiques du Japon', long: 'Statistics Bureau of Japan, indice des prix à la consommation (2025 = 100)', url: 'https://www.stat.go.jp/english/data/cpi/' },
  mospi: { nom: 'MoSPI', long: 'Ministère indien de la statistique (MoSPI), IPC urbain par État (base 2012, prolongé par la base 2024)', url: 'https://cpi.mospi.gov.in/' },
  istat: { nom: 'ISTAT', long: 'ISTAT, indice NIC par province (bases 2010, 2015 et 2025 raccordées)', url: 'https://esploradati.istat.it/' },
  zurich: { nom: 'Ville de Zurich', long: 'Statistik Stadt Zürich, indice zurichois des prix à la consommation (déc. 2010 = 100)', url: 'https://data.stadt-zuerich.ch/dataset/wir_preise_zik_totalindex_monatswerte_od6001' },
  geneve: { nom: 'OCSTAT Genève', long: 'Office cantonal de la statistique de Genève, indice genevois des prix à la consommation (déc. 2010 = 100)', url: 'https://statistique.ge.ch/domaines/05/05_02/tableaux.asp' },
  hcp: { nom: 'HCP Maroc', long: 'Haut-Commissariat au Plan, indice des prix à la consommation par ville (2017 = 100), via data.gov.ma', url: 'https://data.gov.ma/data/fr/dataset/7582f4fb-f157-414b-814a-4c1b474b8d87' },
  cameroun: { nom: 'INS Cameroun', long: 'Institut national de la statistique du Cameroun, IPC par ville (2022 = 100)', url: 'https://nso-cameroon.opendataforafrica.org/' },
  scad: { nom: 'Statistique Abou Dhabi', long: 'Statistics Centre Abu Dhabi (SCAD), indice des prix à la consommation (2024 = 100)', url: 'https://www.scad.gov.ae/' },
  gus: { nom: 'GUS', long: 'Office central de la statistique de Pologne (GUS), indice trimestriel par voïvodie, enchaîné', url: 'https://bdl.stat.gov.pl/' },
  destatis: { nom: 'Destatis', long: 'Office fédéral de la statistique allemand (Destatis), IPC par Land, tableau 61111-0011 (2020 = 100)', url: 'https://www-genesis.destatis.de/datenbank/online/statistic/61111/table/61111-0011' },
  cbr: { nom: 'Banque de Russie', long: 'Banque de Russie, variations mensuelles des prix par région (enchaînées)', url: 'https://www.cbr.ru/statistics/ddkp/aipd/' },
  nigeria: { nom: 'NBS Nigeria', long: 'National Bureau of Statistics du Nigeria, IPC par État (nov. 2009 = 100)', url: 'https://nigeria.opendataforafrica.org/' },
};

/** Séries propres à une ville ou une région (les séries nationales sont créées à partir de ISO ci-dessous) */
export const SERIES: Serie[] = [
  // Canada (Statistique Canada) : clés historiques = noms des zones
  { cle: 'CANADA (AUTRES VILLES)', lib: 'Montréal (Québec)', src: 'statcan', code: '13', niv: 'ville' },
  { cle: 'CANADA (OTTAWA, MONCTON)', lib: 'Ottawa-Gatineau, partie ontarienne', src: 'statcan', code: '15', niv: 'ville' },
  { cle: 'CANADA (TORONTO)', lib: 'Toronto (Ontario)', src: 'statcan', code: '16', niv: 'ville' },
  { cle: 'CANADA (VANCOUVER)', lib: 'Vancouver (C.-B.)', src: 'statcan', code: '27', niv: 'ville' },
  { cle: 'CANADA', lib: 'Canada, pays entier', src: 'statcan', code: '2', niv: 'pays' },
  // États-Unis (BLS, CPI-U)
  { cle: 'ETATS-UNIS · NEW YORK', lib: 'New York-Newark-Jersey City', src: 'bls', code: 'CUURS12ASA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · LOS ANGELES', lib: 'Los Angeles-Long Beach-Anaheim', src: 'bls', code: 'CUURS49ASA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · CHICAGO', lib: 'Chicago-Naperville-Elgin', src: 'bls', code: 'CUURS23ASA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · SAN FRANCISCO', lib: 'San Francisco-Oakland-Hayward', src: 'bls', code: 'CUURS49BSA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · SAN DIEGO', lib: 'San Diego-Carlsbad', src: 'bls', code: 'CUURS49ESA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · HOUSTON', lib: 'Houston-The Woodlands-Sugar Land', src: 'bls', code: 'CUURS37BSA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · ATLANTA', lib: 'Atlanta-Sandy Springs-Roswell', src: 'bls', code: 'CUURS35CSA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · BOSTON', lib: 'Boston-Cambridge-Newton', src: 'bls', code: 'CUURS11ASA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · HAWAI', lib: 'Hawaï (zones urbaines)', src: 'bls', code: 'CUURS49FSA0', niv: 'region' },
  { cle: 'ETATS-UNIS · WASHINGTON', lib: 'Washington-Arlington-Alexandria', src: 'bls', code: 'CUURS35ASA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · MIAMI', lib: 'Miami-Fort Lauderdale-West Palm Beach', src: 'bls', code: 'CUURS35BSA0', niv: 'ville' },
  { cle: 'ETATS-UNIS · NORD-EST', lib: 'Région Nord-Est des États-Unis', src: 'bls', code: 'CUUR0100SA0', niv: 'region' },
  { cle: 'ETATS-UNIS · MIDWEST', lib: 'Région Midwest des États-Unis', src: 'bls', code: 'CUUR0200SA0', niv: 'region' },
  { cle: 'ETATS-UNIS · SUD', lib: 'Région Sud des États-Unis', src: 'bls', code: 'CUUR0300SA0', niv: 'region' },
  { cle: 'ETATS-UNIS · OUEST', lib: 'Région Ouest des États-Unis', src: 'bls', code: 'CUUR0400SA0', niv: 'region' },
  { cle: 'ETATS-UNIS · MOYENNE', lib: 'Moyenne des villes des États-Unis', src: 'bls', code: 'CUUR0000SA0', niv: 'pays' },
  // Brésil (IBGE)
  { cle: 'BRESIL · BRASILIA', lib: 'Brasília', src: 'ibge', code: 'n6/5300108', niv: 'ville' },
  { cle: 'BRESIL · RIO DE JANEIRO', lib: 'Rio de Janeiro (région métropolitaine)', src: 'ibge', code: 'n7/3301', niv: 'ville' },
  { cle: 'BRESIL · SAO PAULO', lib: 'São Paulo (région métropolitaine)', src: 'ibge', code: 'n7/3501', niv: 'ville' },
  // Australie (ABS)
  { cle: 'AUSTRALIE · SYDNEY', lib: 'Sydney', src: 'abs', code: '1', niv: 'ville' },
  { cle: 'AUSTRALIE · CAPITALES', lib: 'Moyenne des 8 capitales australiennes', src: 'abs', code: '50', niv: 'pays' },
  // Japon
  { cle: 'JAPON · TOKYO', lib: 'Tokyo (23 arrondissements)', src: 'estat', code: '000040482965', niv: 'ville' },
  { cle: 'JAPON · PAYS', lib: 'Japon, pays entier', src: 'estat', code: '000040482943', niv: 'pays' },
  // Inde (MoSPI, indice urbain par État) : code = État en base 2012 | État en base 2024
  { cle: 'INDE · DELHI', lib: 'Delhi (zones urbaines)', src: 'mospi', code: '7|25', niv: 'region' },
  { cle: 'INDE · KARNATAKA', lib: 'Karnataka (zones urbaines)', src: 'mospi', code: '29|15', niv: 'region' },
  { cle: 'INDE · MAHARASHTRA', lib: 'Maharashtra (zones urbaines)', src: 'mospi', code: '27|20', niv: 'region' },
  { cle: 'INDE · PAYS', lib: 'Inde entière (zones urbaines)', src: 'mospi', code: '99|1', niv: 'pays' },
  // Italie (ISTAT, province)
  { cle: 'ITALIE · NAPLES', lib: 'Naples (province)', src: 'istat', code: 'ITF33', niv: 'ville' },
  { cle: 'ITALIE · ROME', lib: 'Rome (province)', src: 'istat', code: 'ITE43', niv: 'ville' },
  { cle: 'ITALIE · TURIN', lib: 'Turin (province)', src: 'istat', code: 'ITC11', niv: 'ville' },
  // Suisse
  { cle: 'SUISSE · ZURICH', lib: 'Ville de Zurich', src: 'zurich', code: 'WIR600OD6001', niv: 'ville' },
  { cle: 'SUISSE · GENEVE', lib: 'Canton de Genève', src: 'geneve', code: 'T_05_02_03', niv: 'ville' },
  // Maroc, Cameroun, Émirats, Pologne, Allemagne, Russie, Nigeria
  { cle: 'MAROC · AGADIR', lib: 'Agadir', src: 'hcp', code: 'Agadir', niv: 'ville' },
  { cle: 'CAMEROUN · DOUALA', lib: 'Douala', src: 'cameroun', code: '1000010', niv: 'ville' },
  { cle: 'EMIRATS ARABES UNIS · ABOU DHABI', lib: 'Émirat d’Abou Dhabi', src: 'scad', code: '3886', niv: 'ville' },
  { cle: 'POLOGNE · PETITE-POLOGNE', lib: 'Voïvodie de Petite-Pologne (Cracovie)', src: 'gus', code: '011200000000', niv: 'region' },
  { cle: 'ALLEMAGNE · BERLIN', lib: 'Berlin', src: 'destatis', code: 'Berlin|11', niv: 'ville' },
  { cle: 'ALLEMAGNE · HAMBOURG', lib: 'Hambourg', src: 'destatis', code: 'Hamburg|02', niv: 'ville' },
  { cle: 'ALLEMAGNE · BAVIERE', lib: 'Bavière (Land)', src: 'destatis', code: 'Bayern|09', niv: 'region' },
  { cle: 'RUSSIE · MOSCOU', lib: 'Moscou', src: 'cbr', code: 'Москва', niv: 'ville' },
  { cle: 'RUSSIE · SAINT-PETERSBOURG', lib: 'Saint-Pétersbourg', src: 'cbr', code: 'Санкт-Петербург', niv: 'ville' },
  { cle: 'NIGERIA · LAGOS', lib: 'État de Lagos', src: 'nigeria', code: '1000250', niv: 'region' },
];

/** Code ISO des pays (noms du site) pour l'indice national ; absent = aucun indice national */
export const ISO: Record<string, string> = {
  'AFGHANISTAN': 'AFG', 'AFRIQUE DU SUD': 'ZAF', 'ALBANIE': 'ALB', 'ALGERIE': 'DZA', 'ALLEMAGNE': 'DEU', 'ANGOLA': 'AGO', 'ANTIGUA-ET-BARBUDA': 'ATG',
  'ARABIE SAOUDITE': 'SAU', 'ARGENTINE': 'ARG', 'ARMENIE': 'ARM', 'AUSTRALIE': 'AUS', 'AUTRICHE': 'AUT', 'AZERBAIDJAN': 'AZE', 'BAHAMAS': 'BHS',
  'BAHREIN': 'BHR', 'BANGLADESH': 'BGD', 'BARBADE': 'BRB', 'BELGIQUE': 'BEL', 'BELIZE': 'BLZ', 'BENIN': 'BEN', 'BHOUTAN': 'BTN', 'BIELORUSSIE': 'BLR',
  'BIRMANIE': 'MMR', 'BOLIVIE': 'BOL', 'BOSNIE-HERZEGOVINE': 'BIH', 'BOTSWANA': 'BWA', 'BRESIL': 'BRA', 'BRUNEI': 'BRN', 'BULGARIE': 'BGR',
  'BURKINA FASO': 'BFA', 'BURUNDI': 'BDI', 'CAMBODGE': 'KHM', 'CAMEROUN': 'CMR', 'CAP-VERT': 'CPV', 'CHILI': 'CHL', 'CHINE': 'CHN', 'CHYPRE': 'CYP',
  'COLOMBIE': 'COL', 'COMORES': 'COM', 'CONGO': 'COG', 'CONGO RDC': 'COD', 'COREE DU SUD': 'KOR', 'COSTA RICA': 'CRI', "COTE D'IVOIRE": 'CIV',
  'CROATIE': 'HRV', 'DANEMARK': 'DNK', 'DJIBOUTI': 'DJI', 'DOMINIQUE': 'DMA', 'EGYPTE': 'EGY', 'EMIRATS ARABES UNIS': 'ARE', 'EQUATEUR': 'ECU',
  'ESPAGNE': 'ESP', 'ESTONIE': 'EST', 'ESWATINI': 'SWZ', 'ETHIOPIE': 'ETH', 'FIDJI': 'FJI', 'FINLANDE': 'FIN', 'FRANCE': 'FRA', 'GABON': 'GAB',
  'GAMBIE': 'GMB', 'GEORGIE': 'GEO', 'GHANA': 'GHA', 'GRECE': 'GRC', 'GRENADE': 'GRD', 'GUATEMALA': 'GTM', 'GUINEE': 'GIN', 'GUINEE EQUATORIALE': 'GNQ',
  'GUINEE-BISSAO': 'GNB', 'GUYANA': 'GUY', 'HAITI': 'HTI', 'HONDURAS': 'HND', 'HONGRIE': 'HUN', 'HONG KONG': 'HKG', 'INDONESIE': 'IDN', 'IRAK': 'IRQ',
  'IRAN': 'IRN', 'IRLANDE': 'IRL', 'ISLANDE': 'ISL', 'ISRAEL': 'ISR', 'ITALIE': 'ITA', 'JAMAIQUE': 'JAM', 'JERUSALEM': 'WBG', 'JORDANIE': 'JOR',
  'KAZAKHSTAN': 'KAZ', 'KENYA': 'KEN', 'KIRGHIZISTAN': 'KGZ', 'KIRGHIZSTAN': 'KGZ', 'KOSOVO': 'KOS', 'KOWEIT': 'KWT', 'LAOS': 'LAO', 'LESOTHO': 'LSO',
  'LETTONIE': 'LVA', 'LIBAN': 'LBN', 'LIBERIA': 'LBR', 'LIBYE': 'LBY', 'LITUANIE': 'LTU', 'LUXEMBOURG': 'LUX', 'MACAO': 'MAC', 'MACEDOINE DU NORD': 'MKD',
  'MADAGASCAR': 'MDG', 'MALAISIE': 'MYS', 'MALAWI': 'MWI', 'MALDIVES': 'MDV', 'MALI': 'MLI', 'MALTE': 'MLT', 'MAROC': 'MAR', 'MAURICE': 'MUS',
  'MAURITANIE': 'MRT', 'MEXIQUE': 'MEX', 'MOLDAVIE': 'MDA', 'MONGOLIE': 'MNG', 'MONTENEGRO': 'MNE', 'MOZAMBIQUE': 'MOZ', 'NAMIBIE': 'NAM',
  'NEPAL': 'NPL', 'NICARAGUA': 'NIC', 'NIGER': 'NER', 'NIGERIA': 'NGA', 'NORVEGE': 'NOR', 'NOUVELLE-ZELANDE': 'NZL', 'OMAN': 'OMN', 'OUGANDA': 'UGA',
  'OUZBEKISTAN': 'UZB', 'PAKISTAN': 'PAK', 'PANAMA': 'PAN', 'PARAGUAY': 'PRY', 'PAYS-BAS': 'NLD', 'PEROU': 'PER', 'PHILIPPINES': 'PHL', 'POLOGNE': 'POL',
  'PORTUGAL': 'PRT', 'QATAR': 'QAT', 'REPUBLIQUE CENTRAFRICAINE': 'CAF', 'REPUBLIQUE DOMINICAINE': 'DOM', 'REPUBLIQUE TCHEQUE': 'CZE', 'ROUMANIE': 'ROU',
  'ROYAUME-UNI': 'GBR', 'RUSSIE': 'RUS', 'RWANDA': 'RWA', 'SAINT-CHRISTOPHE-ET-NIEVES': 'KNA', 'SAINTE-LUCIE': 'LCA', 'SAINT-VINCENT-ET-LES GRENADINES': 'VCT',
  'SAINT-VINCENT-ET-LES-GRENADINES': 'VCT', 'SALVADOR': 'SLV', 'SAMOA': 'WSM', 'SAO TOME ET PRINCIPE': 'STP', 'SAO TOME-ET-PRINCIPE': 'STP', 'SENEGAL': 'SEN',
  'SERBIE': 'SRB', 'SEYCHELLES': 'SYC', 'SIERRA LEONE': 'SLE', 'SINGAPOUR': 'SGP', 'SLOVAQUIE': 'SVK', 'SLOVENIE': 'SVN', 'SOMALIE': 'SOM', 'SOUDAN': 'SDN',
  'SOUDAN DU SUD': 'SSD', 'SRI LANKA': 'LKA', 'SUEDE': 'SWE', 'SUISSE': 'CHE', 'SURINAME': 'SUR', 'SWAZILAND': 'SWZ', 'SYRIE': 'SYR', 'TADJIKISTAN': 'TJK',
  'TANZANIE': 'TZA', 'TCHAD': 'TCD', 'THAILANDE': 'THA', 'TIMOR ORIENTAL': 'TLS', 'TOGO': 'TGO', 'TRINITE-ET-TOBAGO': 'TTO', 'TUNISIE': 'TUN',
  'TURQUIE': 'TUR', 'UKRAINE': 'UKR', 'URUGUAY': 'URY', 'VENEZUELA': 'VEN', 'VIETNAM': 'VNM', 'YEMEN': 'YEM', 'ZAMBIE': 'ZMB', 'ZIMBABWE': 'ZWE',
};
/** Pays absents du FMI mais publiés par la BRI (code BRI à 2 lettres) */
export const BRI: Record<string, string> = { NZL: 'NZ' };
/** Libellé lisible d'un pays (pour « Japon, pays entier ») */
const titre = (p: string) => p.toLowerCase().replace(/(^|[\s'-])\S/g, (c) => c.toUpperCase()).replace(/\bEt\b/g, 'et').replace(/\bDu\b/g, 'du').replace(/\bDe\b/g, 'de');
const LIB_PAYS: Record<string, string> = { 'ETATS-UNIS': 'États-Unis', 'EMIRATS ARABES UNIS': 'Émirats arabes unis', 'EGYPTE': 'Égypte', 'EQUATEUR': 'Équateur', 'ETHIOPIE': 'Éthiopie', 'JERUSALEM': 'Territoires palestiniens', 'COTE D\'IVOIRE': 'Côte d’Ivoire', 'HONG KONG': 'Hong Kong', 'BRESIL': 'Brésil', 'ALGERIE': 'Algérie', 'COREE DU SUD': 'Corée du Sud', 'GRECE': 'Grèce', 'MEXIQUE': 'Mexique', 'NORVEGE': 'Norvège', 'SUEDE': 'Suède', 'PEROU': 'Pérou', 'REPUBLIQUE TCHEQUE': 'République tchèque', 'REPUBLIQUE DOMINICAINE': 'République dominicaine', 'REPUBLIQUE CENTRAFRICAINE': 'République centrafricaine', 'SENEGAL': 'Sénégal', 'YEMEN': 'Yémen', 'NIGERIA': 'Nigeria', 'ISRAEL': 'Israël', 'COMORES': 'Comores', 'TCHAD': 'Tchad', 'GUINEE': 'Guinée', 'GUINEE EQUATORIALE': 'Guinée équatoriale', 'GUINEE-BISSAO': 'Guinée-Bissau', 'BIELORUSSIE': 'Biélorussie', 'ARMENIE': 'Arménie', 'GEORGIE': 'Géorgie', 'MACEDOINE DU NORD': 'Macédoine du Nord', 'BOSNIE-HERZEGOVINE': 'Bosnie-Herzégovine', 'MONTENEGRO': 'Monténégro', 'NEPAL': 'Népal', 'NOUVELLE-ZELANDE': 'Nouvelle-Zélande', 'ROYAUME-UNI': 'Royaume-Uni', 'THAILANDE': 'Thaïlande', 'TIMOR ORIENTAL': 'Timor oriental', 'INDONESIE': 'Indonésie', 'MAURITANIE': 'Mauritanie', 'HAITI': 'Haïti', 'JAMAIQUE': 'Jamaïque', 'KOWEIT': 'Koweït', 'BAHREIN': 'Bahreïn', 'SLOVENIE': 'Slovénie', 'ERYTHREE': 'Érythrée', 'AZERBAIDJAN': 'Azerbaïdjan', 'CONGO RDC': 'Congo (RDC)', 'SAO TOME ET PRINCIPE': 'Sao Tomé-et-Principe', 'SAO TOME-ET-PRINCIPE': 'Sao Tomé-et-Principe' };
export const libPays = (p: string) => LIB_PAYS[p] ?? titre(p);

/** Série nationale d'un pays (clé = nom du pays) */
export function serieNationale(pays: string): Serie | null {
  if (pays === 'CANADA') return SERIES.find((s) => s.cle === 'CANADA')!;
  if (pays === 'ETATS-UNIS') return SERIES.find((s) => s.cle === 'ETATS-UNIS · MOYENNE')!;
  if (pays === 'JAPON') return SERIES.find((s) => s.cle === 'JAPON · PAYS')!;
  if (pays === 'INDE') return SERIES.find((s) => s.cle === 'INDE · PAYS')!;
  const iso = ISO[pays]; if (!iso) return null;
  const cle = Object.keys(ISO).find((p) => ISO[p] === iso)!;   // une seule série par pays, même si le site l'écrit de deux façons
  return BRI[iso] ? { cle, lib: `${libPays(cle)}, pays entier`, src: 'bri', code: BRI[iso], niv: 'pays' }
    : { cle, lib: iso === 'WBG' ? 'Territoires palestiniens (Cisjordanie, Gaza, Jérusalem-Est)' : `${libPays(cle)}, pays entier`, src: 'fmi', code: iso, niv: 'pays' };
}
/** Toutes les séries nationales à collecter (une seule fois par code) */
export function seriesNationales(): Serie[] {
  const seen = new Set<string>(), out: Serie[] = [];
  for (const p of Object.keys(ISO)) { const s = serieNationale(p); if (s && (s.src === 'fmi' || s.src === 'bri') && !seen.has(s.code)) { seen.add(s.code); out.push(s); } }
  return out;
}

// ---------- Zone → série ----------
const US_GROUPE = 'aucun indice officiel ne couvre exactement ces États : indice de la grande région';
type Lien = { cle: string; avert?: string };
/** Zones dont l'indice est fixé à la main (noms actuels et anciens noms des zones) */
const ZONE: Record<string, Lien> = {
  'CANADA (AUTRES VILLES)': { cle: 'CANADA (AUTRES VILLES)' }, 'CANADA (OTTAWA, MONCTON)': { cle: 'CANADA (OTTAWA, MONCTON)' },
  'CANADA (TORONTO)': { cle: 'CANADA (TORONTO)' }, 'CANADA (VANCOUVER)': { cle: 'CANADA (VANCOUVER)' },
  'ETATS-UNIS (NEW YORK)': { cle: 'ETATS-UNIS · NEW YORK' }, 'ETATS-UNIS (NEW-YORK)': { cle: 'ETATS-UNIS · NEW YORK' }, 'ETATS-UNIS (NEW-YORK AIRE METROPOLITAINE)': { cle: 'ETATS-UNIS · NEW YORK' },
  'ETATS-UNIS (LOS ANGELES, VANDENBERG)': { cle: 'ETATS-UNIS · LOS ANGELES' }, 'ETATS-UNIS (CHICAGO)': { cle: 'ETATS-UNIS · CHICAGO' },
  'ETATS-UNIS (SAN FRANCISCO)': { cle: 'ETATS-UNIS · SAN FRANCISCO' }, 'ETATS-UNIS (SAN DIEGO)': { cle: 'ETATS-UNIS · SAN DIEGO' },
  'ETATS-UNIS (HOUSTON)': { cle: 'ETATS-UNIS · HOUSTON' }, 'ETATS-UNIS (ATLANTA)': { cle: 'ETATS-UNIS · ATLANTA' },
  'ETATS-UNIS (BOSTON ET AUTRES VILLES DU MASSACHUSETTS)': { cle: 'ETATS-UNIS · BOSTON' }, 'ETATS-UNIS (MASSACHUSETTS)': { cle: 'ETATS-UNIS · BOSTON' },
  'ETATS-UNIS (HAWAI)': { cle: 'ETATS-UNIS · HAWAI' }, 'ETATS-UNIS (WASHINGTON, NORFOLK, FORT EUSTIS)': { cle: 'ETATS-UNIS · WASHINGTON' },
  'ETATS-UNIS (MIAMI, F. WALT. B., PHIL., TAMPA)': { cle: 'ETATS-UNIS · MIAMI', avert: 'Indice de Miami, la plus grande ville de la zone (Fort Walton Beach, Philadelphie et Tampa ont des prix différents)' },
  'ETATS-UNIS (AUTRES VILLES)': { cle: 'ETATS-UNIS · MOYENNE' },
  'ETATS-UNIS (CALIFORNIE)': { cle: 'ETATS-UNIS · OUEST', avert: 'Indice de la grande région Ouest des États-Unis : pas d’indice pour la Californie hors grandes villes' },
  'ETATS-UNIS (FLORIDE, NEW JERSEY, ETAT DE NEW YORK-HORS NYC-, CONNECTICUT, ALASKA)': { cle: 'ETATS-UNIS · NORD-EST', avert: `Zone de plusieurs États : ${US_GROUPE} Nord-Est` },
  'ETATS-UNIS (FLORIDE, NEW JERSEY, ETAT DE NEW YORK-HORS NYC-, CONNECTICUT ALASKA)': { cle: 'ETATS-UNIS · NORD-EST', avert: `Zone de plusieurs États : ${US_GROUPE} Nord-Est` },
  'ETATS-UNIS (NEW JERSEY, ETAT DE NEW YORK-HORS NYC-, CONNECTICUT)': { cle: 'ETATS-UNIS · NORD-EST', avert: `Zone de plusieurs États : ${US_GROUPE} Nord-Est` },
  'ETATS-UNIS (PENNSYLVANIE)': { cle: 'ETATS-UNIS · NORD-EST', avert: 'Indice de la grande région Nord-Est des États-Unis : pas d’indice pour la Pennsylvanie seule' },
  'ETATS-UNIS (MICHIGAN, ILLINOIS, TEXAS)': { cle: 'ETATS-UNIS · MIDWEST', avert: `Zone de plusieurs États : ${US_GROUPE} Midwest` },
  'ETATS-UNIS (MISSISSIPI, OKLAHOMA, ALABAMA, IOWA, GEORGIE, OHIO, VIRGINIE OCCIDENTALE)': { cle: 'ETATS-UNIS · SUD', avert: `Zone de plusieurs États : ${US_GROUPE} Sud` },
  'ETATS-UNIS (MISSISSIPI, OKLAHOMA, ALABAMA, KANSAS, IOWA, GEORGIE, OHIO, VIRGINIE OCCIDENTALE)': { cle: 'ETATS-UNIS · SUD', avert: `Zone de plusieurs États : ${US_GROUPE} Sud` },
  'ETATS-UNIS (NEVADA, UTAH, COLORADO, MONTANA, DELAWARE, ARIZONA, RHODE ISLAND)': { cle: 'ETATS-UNIS · OUEST', avert: `Zone de plusieurs États : ${US_GROUPE} Ouest` },
  'ETATS-UNIS (PORTO RICO)': { cle: 'ETATS-UNIS · MOYENNE', avert: 'Indice moyen des villes des États-Unis : Porto Rico n’a pas d’indice officiel accessible' },
  'BRESIL (BRASILIA)': { cle: 'BRESIL · BRASILIA' }, 'BRESIL (RIO DE JANEIRO)': { cle: 'BRESIL · RIO DE JANEIRO' },
  'BRESIL (SAO PAULO)': { cle: 'BRESIL · SAO PAULO' }, 'BRESIL (SA~O PAULO)': { cle: 'BRESIL · SAO PAULO' },
  'AUSTRALIE (SYDNEY)': { cle: 'AUSTRALIE · SYDNEY' }, 'AUSTRALIE (AUTRES VILLES)': { cle: 'AUSTRALIE · CAPITALES' },
  'JAPON (TOKYO)': { cle: 'JAPON · TOKYO' },
  'INDE (NEW DELHI)': { cle: 'INDE · DELHI' }, 'INDE (NEW DEHLI)': { cle: 'INDE · DELHI' },
  'INDE (BANGALORE)': { cle: 'INDE · KARNATAKA', avert: 'Indice urbain de l’État du Karnataka (pas d’indice pour Bangalore seule)' },
  'INDE (BOMBAY, CALCUTTA)': { cle: 'INDE · MAHARASHTRA', avert: 'Indice urbain de l’État du Maharashtra (Bombay) ; Calcutta a des prix différents' },
  'ITALIE (BAGNOLI)': { cle: 'ITALIE · NAPLES' }, 'ITALIE (TURIN)': { cle: 'ITALIE · TURIN' },
  'SAINT-SIEGE': { cle: 'ITALIE · ROME' },
  'SUISSE (ZURICH)': { cle: 'SUISSE · ZURICH' }, 'SUISSE (GENEVE)': { cle: 'SUISSE · GENEVE' },
  'MAROC (AGADIR)': { cle: 'MAROC · AGADIR' }, 'CAMEROUN (DOUALA, GAROUA)': { cle: 'CAMEROUN · DOUALA', avert: 'Indice de Douala (Garoua a des prix différents)' },
  'EMIRATS ARABES UNIS (ABOU DHABI)': { cle: 'EMIRATS ARABES UNIS · ABOU DHABI' },
  'POLOGNE (CRACOVIE)': { cle: 'POLOGNE · PETITE-POLOGNE', avert: 'Indice trimestriel de la voïvodie de Petite-Pologne (Cracovie), appliqué à chaque mois du trimestre' },
  'ALLEMAGNE (BERLIN)': { cle: 'ALLEMAGNE · BERLIN' }, 'ALLEMAGNE (HAMBOURG)': { cle: 'ALLEMAGNE · HAMBOURG' },
  'ALLEMAGNE (MUNICH)': { cle: 'ALLEMAGNE · BAVIERE', avert: 'Indice du Land de Bavière (pas d’indice pour Munich seule)' },
  'RUSSIE (MOSCOU)': { cle: 'RUSSIE · MOSCOU' }, 'RUSSIE (SAINT-PETERSBOURG)': { cle: 'RUSSIE · SAINT-PETERSBOURG' },
  'NIGERIA (LAGOS)': { cle: 'NIGERIA · LAGOS' },
  'CHINE (HONG-KONG)': { cle: 'HONG KONG' },
  'MONACO': { cle: 'FRANCE', avert: 'Indice de la France : Monaco ne publie pas d’indice mensuel accessible' },
  'JERUSALEM': { cle: 'JERUSALEM', avert: 'Indice des territoires palestiniens (Cisjordanie, Gaza, Jérusalem-Est)' },
  'ROYAUME-UNI (SAINTE-HELENE)': { cle: '' },
};

/** Indice d'une zone : clé de la série et avertissement éventuel ; multi = le pays a plusieurs zones */
export function serieDeZone(zone: string, pays: string, multi: boolean): Lien {
  if (ZONE[zone]) return ZONE[zone];
  const nat = serieNationale(pays);
  if (!nat) return { cle: '' };
  const ville = /\(([^)]*)\)/.exec(zone)?.[1];
  if (multi && ville && ville !== 'AUTRES VILLES')
    return { cle: nat.cle, avert: `Indice du pays entier (${libPays(pays)}) : pas d’indice officiel accessible pour ${titre(ville)}` };
  return { cle: nat.cle };
}
export const serieParCle = (cle: string): Serie | null => SERIES.find((s) => s.cle === cle) ?? (Object.keys(ISO).includes(cle) ? serieNationale(cle) : null);
