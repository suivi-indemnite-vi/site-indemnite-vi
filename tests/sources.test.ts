import { describe, it, expect } from 'vitest';
import { categorieSource, repartitionSources } from '../lib/sources';

describe('sources des visiteurs (statistiques de l’espace admin)', () => {
  it('classe les domaines d’origine', () => {
    expect(categorieSource('www.google.fr')).toEqual({ categorie: 'recherche', nom: 'Google' });
    expect(categorieSource('qwant.com').categorie).toBe('recherche');
    expect(categorieSource('www.ecosia.org').nom).toBe('Ecosia');
    expect(categorieSource('duckduckgo.com').nom).toBe('DuckDuckGo');
    expect(categorieSource('l.facebook.com')).toEqual({ categorie: 'social', nom: 'Facebook' });
    expect(categorieSource('lnkd.in').nom).toBe('LinkedIn');
    expect(categorieSource('t.co').nom).toBe('X (Twitter)');
    expect(categorieSource('gemini.google.com')).toEqual({ categorie: 'ia', nom: 'Gemini' });
    expect(categorieSource('chatgpt.com').categorie).toBe('ia');
    expect(categorieSource('mail.google.com').categorie).toBe('messagerie');
    expect(categorieSource('forum-expat.example')).toEqual({ categorie: 'autre', nom: 'forum-expat.example' });
    expect(categorieSource('').categorie).toBe('direct');
    expect(categorieSource(null).categorie).toBe('direct');
  });
  it('répartit les visiteurs : le reste sans site d’origine est l’accès direct', () => {
    const r = repartitionSources(100, [
      { x: 'www.google.com', y: 30 }, { x: 'google.fr', y: 10 }, { x: 'linkedin.com', y: 8 },
      { x: 'forum-expat.example', y: 2 }, { x: 'monsite.example', y: 40 },   // le site lui-même : ignoré
    ], ['monsite.example']);
    const cat = Object.fromEntries(r.categories.map(c => [c.cle, c.y]));
    expect(cat).toMatchObject({ direct: 50, recherche: 40, social: 8, autre: 2, ia: 0 });
    expect(r.total).toBe(100);
    expect(r.domaines[0]).toMatchObject({ x: 'Google', y: 40, categorie: 'Moteurs de recherche' });
    expect(r.domaines.map(d => d.x)).not.toContain('monsite.example');
  });
  it('jamais de nombre négatif', () => {
    const r = repartitionSources(3, [{ x: 'bing.com', y: 5 }]);
    expect(r.categories.find(c => c.cle === 'direct')!.y).toBe(0);
  });
});
