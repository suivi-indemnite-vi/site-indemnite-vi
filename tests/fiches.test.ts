import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { slugPays, pageFiche, nomPays, dansPays } from '../lib/fiches';
import NOMS from '../lib/pays-noms.json';

describe('fiches pays', () => {
  it('nom d’adresse d’un pays : minuscules, sans accent, tirets', () => {
    expect(slugPays('JAPON')).toBe('japon');
    expect(slugPays('ETATS-UNIS')).toBe('etats-unis');
    expect(slugPays('COREE DU SUD')).toBe('coree-du-sud');
    expect(slugPays("COTE D'IVOIRE")).toBe('cote-d-ivoire');
    expect(slugPays('République Tchèque')).toBe('republique-tcheque');
  });
  it('le code du site (public/app.js) utilise la même règle et la même adresse que le serveur', () => {
    const js = readFileSync('public/app.js', 'utf8');
    const regle = ".toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')";
    expect(js).toContain('const ficheSlug=p=>String(p)' + regle + ';');
    expect(js).toContain("const ficheHref=slug=>'/indemnite-vie/'+slug;");
  });
  it('titre, adresse et description d’une fiche', () => {
    const p = pageFiche({ p: 'JAPON', slug: 'japon', nom: 'Japon', dans: 'au Japon', zones: [
      { z: 'JAPON (TOKYO)', label: 'Japon (Tokyo)', vie: { q: '2026-10', geo: 3000, fixe: 772.87, total: 3772.87 }, via: null, annees: [] },
      { z: 'JAPON', label: 'Japon', vie: { q: '2026-10', geo: 2500, fixe: 772.87, total: 3272.87 }, via: null, annees: [] }] });
    expect(p.chemin).toBe('/indemnite-vie/japon');
    expect(p.titre).toContain('Indemnité VIE au Japon');
    expect(p.description).toContain('de 3 273 € à 3 773 € par mois selon la ville');
    expect(p.description.length).toBeLessThanOrEqual(165);
  });
  it('noms corrects des pays, avec la bonne préposition', () => {
    expect(nomPays('ETATS-UNIS')).toBe('États-Unis');
    expect(dansPays('ETATS-UNIS')).toBe('aux États-Unis');
    expect(dansPays('JAPON')).toBe('au Japon');
    expect(dansPays('ALLEMAGNE')).toBe('en Allemagne');
    expect(dansPays('SINGAPOUR')).toBe('à Singapour');
    for (const [k, v] of Object.entries(NOMS as Record<string, string[]>)) {
      expect(v.length, k).toBe(2);
      expect(['au', 'en', 'aux', 'à', 'à la'], k).toContain(v[1]);
    }
  });
});
