import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { robots } from '../lib/robots';

const jour = (n: number) => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);

describe('résumé des robots (espace admin)', () => {
  beforeAll(() => {
    const f = join(mkdtempSync(join(tmpdir(), 'robots-')), 'robots.json');
    writeFileSync(f, JSON.stringify({ maj: new Date().toISOString(), jours: {
      [jour(0)]: { requetes: 100, robots: { Google: { type: 'moteur de recherche', requetes: 10, pages: 4 } } },
      [jour(3)]: { requetes: 50, robots: { Google: { type: 'moteur de recherche', requetes: 5, pages: 2 }, OpenAI: { type: 'intelligence artificielle', requetes: 8, pages: 8 } } },
      [jour(20)]: { requetes: 40, robots: { Ahrefs: { type: 'référencement', requetes: 3, pages: 1 } } },
    } }));
    process.env.ROBOTS_FICHIER = f;
  });
  it('additionne les jours de la période et compte les robots différents', async () => {
    const a = await robots('today');
    expect(a).toMatchObject({ jours: 1, requetes: 100, requetesRobots: 10, distincts: 1, pages: 4 });
    const s = await robots('7d');
    expect(s).toMatchObject({ requetes: 150, requetesRobots: 23, distincts: 2, pages: 14 });
    expect(s!.liste[0]).toMatchObject({ nom: 'OpenAI', pages: 8 });   // trié par pages vues
    expect((await robots('12month'))!.distincts).toBe(3);             // 30 jours au plus
  });
  it('fichier absent : aucun résumé', async () => {
    process.env.ROBOTS_FICHIER = join(tmpdir(), 'absent-robots.json');
    expect(await robots('30d')).toBeNull();
  });
});
