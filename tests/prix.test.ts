import { describe, it, expect } from 'vitest';
import { serieDeZone, serieParCle, seriesNationales, SERIES } from '../lib/collect/series-prix';
import { checkVal, allOk } from '../lib/checks';

describe('Coût de la vie : indice utilisé pour chaque zone', () => {
  it('ville avec son propre indice : pas d’avertissement', () => {
    expect(serieDeZone('JAPON (TOKYO)', 'JAPON', true)).toEqual({ cle: 'JAPON · TOKYO' });
    expect(serieDeZone('CANADA (AUTRES VILLES)', 'CANADA', true).cle).toBe('CANADA (AUTRES VILLES)');
  });
  it('pays à une seule zone : indice national sans avertissement', () => {
    const l = serieDeZone('BELGIQUE', 'BELGIQUE', false);
    expect(l.cle).toBe('BELGIQUE'); expect(l.avert).toBeUndefined();
  });
  it('ville d’un pays à plusieurs zones sans indice propre : indice national avec avertissement', () => {
    const l = serieDeZone('CHINE (PEKIN)', 'CHINE', true);
    expect(l.cle).toBe('CHINE'); expect(l.avert).toMatch(/pays entier/);
  });
  it('« autres villes » : indice national sans avertissement', () => {
    expect(serieDeZone('CHINE (AUTRES VILLES)', 'CHINE', true).avert).toBeUndefined();
  });
  it('Munich : indice de la Bavière avec avertissement', () => {
    const l = serieDeZone('ALLEMAGNE (MUNICH)', 'ALLEMAGNE', true);
    expect(l.cle).toBe('ALLEMAGNE · BAVIERE'); expect(l.avert).toMatch(/Bavière/);
  });
  it('chaque série a une clé unique et une source connue', () => {
    const all = [...SERIES, ...seriesNationales()], keys = all.map((s) => s.cle);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(serieParCle(k)?.cle).toBe(k);
  });
});

describe('Coût de la vie : contrôle des valeurs', () => {
  it('accepte un indice très élevé (forte inflation)', () => { expect(allOk(checkVal('cpi', '733714600000000', '2026-10', true))).toBe(true); });
  it('accepte jusqu’à 6 décimales', () => { expect(allOk(checkVal('cpi', '365.629', '2026-11', true))).toBe(true); });
  it('refuse zéro et les valeurs négatives', () => {
    expect(allOk(checkVal('cpi', '0', '2026-10', true))).toBe(false);
    expect(allOk(checkVal('cpi', '-3.2', '2026-10', true))).toBe(false);
  });
});
