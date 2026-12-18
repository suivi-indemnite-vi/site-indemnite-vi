import { describe, it, expect } from 'vitest';
import { aInterroger, prochaine, passageSuivant, regleDe, type Etat } from '../lib/collect/calendrier';

const at = (s: string) => new Date(s + 'T16:37:00Z');
const passage = (s: string, statut = 'none', recu = false) => ({ at: at(s), statut, recu });

describe('Calendrier : coût de la vie (à partir du 10, jusqu’à réception)', () => {
  const r = regleDe('Statistique Canada'), enRetard: Etat = { passages: [passage('2026-12-05', 'ok', true)], aJour: () => false };
  it('rien avant le 10', () => { expect(aInterroger(r, at('2027-01-09'), enRetard).oui).toBe(false); });
  it('chaque jour à partir du 10', () => { expect(aInterroger(r, at('2027-01-10'), enRetard).oui).toBe(true); expect(aInterroger(r, at('2027-01-11'), enRetard).oui).toBe(true); });
  it('pause après réception dans le mois', () => {
    const e: Etat = { passages: [passage('2027-01-14', 'ok', true)], aJour: () => false };
    expect(aInterroger(r, at('2027-01-15'), e).oui).toBe(false);
    expect(prochaine(r, at('2027-01-15'), e).at.toISOString().slice(0, 10)).toBe('2027-02-10');
  });
  it('pause quand toutes les séries sont à jour, reprise le 10 du mois suivant', () => {
    const e: Etat = { passages: [passage('2026-12-14', 'ok', true)], aJour: (m) => m === '2026-12' };
    const p = prochaine(r, new Date('2026-12-17T20:00:00Z'), e);
    expect(p.at.toISOString()).toBe('2027-01-10T16:37:00.000Z');
    expect(p.pause).toBe('indice du mois reçu');
  });
  it('source lente (rien depuis 45 jours) : le lundi seulement', () => {
    const e: Etat = { passages: [passage('2026-10-01'), passage('2026-12-10')], aJour: () => false };
    expect(aInterroger(r, at('2026-12-15'), e).oui).toBe(false);   // mardi
    expect(aInterroger(r, at('2026-12-14'), e).oui).toBe(true);    // lundi
  });
});

describe('Calendrier : part fixe (Légifrance, le lundi)', () => {
  const r = regleDe('Légifrance (API PISTE)');
  it('le lundi', () => { expect(aInterroger(r, at('2026-12-21'), { passages: [passage('2026-12-14')] }).oui).toBe(true); });
  it('pas le mardi après un passage réussi', () => { expect(aInterroger(r, at('2026-12-15'), { passages: [passage('2026-12-14')] }).oui).toBe(false); });
  it('le lendemain d’un échec', () => {
    const e: Etat = { passages: [passage('2026-12-17', 'none'), { at: new Date('2026-12-17T16:39:00Z'), statut: 'fail', recu: false }] };
    expect(aInterroger(r, at('2026-12-18'), e).oui).toBe(true);
  });
});

describe('Calendrier : Journal officiel (fin de trimestre, sinon le lundi)', () => {
  const r = regleDe('Journal officiel (DILA)'), sans: Etat = { passages: [passage('2026-11-30')], arreteRecu: () => false };
  it('4 décembre (vendredi) : pas interrogé', () => { expect(aInterroger(r, at('2026-12-04'), sans).oui).toBe(false); });
  it('5 décembre : chaque jour jusqu’à l’arrêté du 1er janvier', () => { expect(aInterroger(r, at('2026-12-05'), sans).oui).toBe(true); });
  it('arrêté reçu : retour au lundi', () => {
    const recu: Etat = { passages: [passage('2026-12-17')], arreteRecu: (d) => d === '2027-01-01' };
    expect(aInterroger(r, at('2026-12-18'), recu).oui).toBe(false);
    expect(aInterroger(r, at('2026-12-21'), recu).oui).toBe(true);
  });
  it('arrêté en retard : on continue chaque jour en janvier', () => { expect(aInterroger(r, at('2027-01-06'), sans).oui).toBe(true); });
});

describe('Calendrier : prochain passage', () => {
  it('le jour même avant 16 h 37 UTC, sinon le lendemain', () => {
    expect(passageSuivant(new Date('2026-12-17T10:00:00Z')).toISOString()).toBe('2026-12-17T16:37:00.000Z');
    expect(passageSuivant(new Date('2026-12-17T16:37:00Z')).toISOString()).toBe('2026-12-18T16:37:00.000Z');
  });
  it('taux de change : chaque jour', () => { expect(aInterroger(regleDe('BCE'), at('2026-12-19'), { passages: [] }).oui).toBe(true); });
});
