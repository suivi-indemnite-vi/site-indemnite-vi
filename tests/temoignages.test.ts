import { describe, it, expect } from 'vitest';
import { TEM_Q, TEM_SEUIL, temStats, temValider, temZonesActives } from '../lib/temoignages-commun';
import { accesValide, creerJeton, jetonValide, JETON_MS } from '../lib/temoignages';

const actif = { vie: [1000, 1000], via: [null, null] };
const ctx = { zones: { 'CANADA (AUTRES VILLES)': { p: 'CANADA', d: 'CAD' }, 'CANADA (TORONTO)': { p: 'CANADA', d: 'CAD' }, JAPON: { p: 'JAPON', d: 'JPY' } }, mois: '2026-12', fx: (d: string) => (d === 'CAD' ? 1.6 : null) };
const reponses = () => Object.fromEntries(TEM_Q.map((Q: any) => [Q.k, Q.t === 'note' ? 4 : Q.t === 'un' ? Q.o[0][0] : [Q.o[0][0]]]));
const corps = (plus: object = {}) => ({ type: 'vie', zone: 'CANADA (AUTRES VILLES)', debut: '2026-01', fin: '2026-12', quartier: 'Plateau', dev: 'CAD', m: { log: 1600, ali: 480 }, r: reponses(), texte: '', ...plus });
const ligne = (plus: object = {}, id = 1) => ({ ...(temValider(corps(plus), ctx) as any).row, id, statut: 'aucun' });

describe('témoignages : question d’entrée et jeton', () => {
  it('accepte le nom de l’assureur sous toutes ses écritures, refuse le reste', () => {
    for (const s of ['April International', 'APRIL', ' april inter ', 'Àpril-International', 'c’est April']) expect(accesValide(s)).toBe(true);
    for (const s of ['', 'Axa', 'avril', 'MSH', 42, null]) expect(accesValide(s)).toBe(false);
  });
  it('jeton valable quelques heures, infalsifiable', () => {
    const j = creerJeton(1_800_000_000_000);
    expect(jetonValide(j, 1_800_000_000_000 + 1000)).toBe(true);
    expect(jetonValide(j, 1_800_000_000_000 + JETON_MS + 1)).toBe(false);
    expect(jetonValide(`${1_900_000_000_000}.${j.split('.')[1]}`, 1_800_000_000_000)).toBe(false);
    expect(jetonValide('maquette')).toBe(false);
  });
});

describe('témoignages : contrôle d’une réponse', () => {
  it('accepte une réponse complète et convertit les montants en euros', () => {
    const v = temValider(corps(), ctx) as any;
    expect(v.error).toBeUndefined();
    expect(v.row.pays).toBe('CANADA'); expect(v.row.m).toEqual({ log: 1000, ali: 300 }); expect(v.row.ml.log).toBe(1600); expect(v.row.texte).toBeNull();
  });
  it('refuse zone inconnue, dates impossibles, question sans réponse, choix inventé', () => {
    const err = (p: object) => (temValider(corps(p), ctx) as any).error;
    expect(err({ zone: 'ATLANTIDE' })).toBeTruthy(); expect(err({ zone: 'constructor' })).toBeTruthy();
    expect(err({ debut: '2027-01', fin: '2027-06' })).toBeTruthy(); expect(err({ debut: '2024-01' })).toMatch(/24 mois/);
    expect(err({ debut: '2025-08', fin: '2027-08' })).toBeUndefined(); expect(err({ debut: '2025-08', fin: '2027-09' })).toMatch(/24 mois/);   // 24 mois de date à date
    expect(err({ fin: '2025-12' })).toMatch(/avant son début/); expect(err({ fin: null })).toMatch(/mois de fin/); expect(err({ fin: '' })).toMatch(/mois de fin/);
    expect(err({ debut: '2024-01', fin: '2025-06' })).toBeUndefined(); expect(err({ debut: '2026-06', fin: '2028-05' })).toBeUndefined();   // fin prévue dans le futur : VI en cours
    expect(err({ r: { ...reponses(), logt: undefined } })).toBeTruthy(); expect(err({ r: { ...reponses(), logt: 'chateau' } })).toBeTruthy();
    expect(err({ r: { ...reponses(), global: 6 } })).toBeTruthy(); expect(err({ r: { ...reponses(), aide: ['logement', 'rien'] } })).toMatch(/ne se combine pas/);
    expect(err({ m: { ali: 100 } })).toMatch(/loyer/); expect(err({ m: { log: -5 } })).toBeTruthy(); expect(err({ m: { log: 9_000_000 } })).toMatch(/trop élevé/);
    expect(err({ zone: 'JAPON', dev: 'JPY' })).toMatch(/Taux de change/); expect(err({ dev: 'USD' })).toBeTruthy();
  });
  it('quartier et témoignage libre : ni lien, ni e-mail, ni caractères spéciaux', () => {
    const err = (p: object) => (temValider(corps(p), ctx) as any).error;
    expect(err({ quartier: '<script>' })).toBeTruthy(); expect(err({ quartier: 'www.exemple.com' })).toBeTruthy(); expect(err({ quartier: 'Côte-des-Neiges' })).toBeUndefined();
    expect(err({ texte: 'trop court' })).toBeTruthy(); expect(err({ texte: 'Voir https://exemple.com pour en savoir plus sur mon expérience.' })).toMatch(/lien/);
    expect((temValider(corps({ texte: 'Un témoignage suffisamment long pour être accepté par le contrôle.' }), ctx) as any).row.texte).toContain('témoignage');
  });
});

describe('témoignages : zones proposées', () => {
  it('seules les zones qui ont une indemnité aujourd’hui sont gardées', () => {
    const z = temZonesActives({ CANADA: { p: 'CANADA', d: 'CAD', vie: [900, null, null], via: [null, null, null] }, 'CANADA (TORONTO)': { p: 'CANADA', d: 'CAD', ...actif }, VIA_SEUL: { p: 'X', d: 'EUR', vie: [null], via: [1200] } });
    expect(Object.keys(z)).toEqual(['CANADA (TORONTO)', 'VIA_SEUL']);
  });
});

describe('témoignages : statistiques publiques', () => {
  it('rien n’est détaillé en dessous du seuil de réponses', () => {
    const s = temStats(Array.from({ length: TEM_SEUIL - 1 }, (_, i) => ligne({}, i + 1))) as any;
    expect(s.n).toBe(TEM_SEUIL - 1); expect(s.monde).toBeNull(); expect(s.pays.CANADA.a).toBeNull(); expect(s.pays.CANADA.zones['CANADA (AUTRES VILLES)'].a).toBeNull();
  });
  it('totaux par pays et par zone, médianes, quartiers cités, témoignages publiés seulement', () => {
    const rows = [
      ...[1000, 1200, 1400, 1600, 1800].map((log, i) => ligne({ m: { log }, quartier: i < 2 ? 'Mile End' : i === 2 ? 'mile-end' : i === 3 ? 'Seul' : '' }, i + 1)),
      ligne({ zone: 'CANADA (TORONTO)', quartier: '' }, 6),
      { ...ligne({ texte: 'Un témoignage en attente de relecture par l’administrateur.' }, 7), statut: 'attente' },
      { ...ligne({ texte: 'Un témoignage publié après relecture par l’administrateur.' }, 8), statut: 'publie' },
    ];
    const s = temStats(rows) as any;
    expect(s.monde.n).toBe(8); expect(s.pays.CANADA.zones['CANADA (TORONTO)']).toEqual({ n: 1, a: null });
    const z = s.pays.CANADA.zones['CANADA (AUTRES VILLES)'].a;
    expect(z.n).toBe(7); expect(z.q.logt[(TEM_Q[0] as any).o[0][0]]).toBe(7); expect(z.notes.global.moy).toBe(4); expect(z.m.log.med).toBe(1000);
    expect(z.m.ali).toBeUndefined();   // montant renseigné par moins de 5 personnes : pas de médiane
    expect(s.quartiers['CANADA (AUTRES VILLES)'].map((q: any) => q[0])).toEqual(['Mile End', 'Plateau', 'Seul']);   // proposé dès la première saisie, les variantes d’écriture sont regroupées
    expect(z.parAn['2026'].n).toBe(7); expect(z.parAn['2026'].global).toBe(4); expect(Object.keys(z.parAn)).toEqual(['2026']);
    expect(Object.keys(z.parMois)[0]).toBe('2026-01'); expect(z.parMois['2026-06'].n).toBe(7); expect(z.parMois['2025-12']).toBeUndefined();
    expect(s.textes).toHaveLength(1); expect(s.textes[0].texte).toMatch(/publié/); expect(s.textes[0]).not.toHaveProperty('id');
    expect(JSON.stringify(s)).not.toContain('en attente de relecture');
  });
});
