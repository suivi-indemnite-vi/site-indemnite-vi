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

describe('Coût de la vie : changement d’année de base du FMI sans mois commun', () => {
  // Libye (FMI) : base 2008 = 100 jusqu'en déc. 2024, puis base 2024 = 100 dès janv. 2025
  const libye2024 = [297.3, 297.9, 298.6, 300, 301.2, 301.8, 302.5, 302.9, 303.8, 303.7, 303.5, 303.7];
  const have = () => new Map(libye2024.map((v, i) => [`2024-${String(i + 1).padStart(2, '0')}`, v]));
  it('raccorde les nouveaux mois par la moyenne de l’année de base (cas réel de la Libye)', async () => {
    const { raccordBaseAnnuelle } = await import('../lib/collect/prix');
    const pts = [{ m: '2024-12', v: 303.7 }, { m: '2025-01', v: 101.1 }];
    const k = raccordBaseAnnuelle(pts, have(), '2024');
    expect(k).toBeCloseTo(3.0141, 3);
    expect(pts[0].v).toBe(303.7);
    expect(pts[1].v).toBeCloseTo(304.73, 1);
    const x = pts[1].v! / 303.7 - 1;
    expect(x > -0.5 && x < 9).toBe(true);
  });
  it('sans les 12 mois de l’année de base : pas de raccord', async () => {
    const { raccordBaseAnnuelle } = await import('../lib/collect/prix');
    const h = have(); h.delete('2024-03');
    const pts = [{ m: '2025-01', v: 101.1 }];
    expect(raccordBaseAnnuelle(pts, h, '2024')).toBeNull();
    expect(pts[0].v).toBe(101.1);
  });
  it('série déjà dans la base annoncée (moyenne ≈ 100) : pas de raccord', async () => {
    const { raccordBaseAnnuelle } = await import('../lib/collect/prix');
    const h = new Map(Array.from({ length: 12 }, (_, i) => [`2024-${String(i + 1).padStart(2, '0')}`, 99.5 + i / 11]));
    const pts = [{ m: '2025-01', v: 101.1 }];
    expect(raccordBaseAnnuelle(pts, h, '2024')).toBeNull();
    expect(pts[0].v).toBe(101.1);
  });
});
