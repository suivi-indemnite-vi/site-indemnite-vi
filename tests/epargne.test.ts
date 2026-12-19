import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Base embarquée vide, propre à ce test
process.env.PGLITE_DIR = mkdtempSync(join(tmpdir(), 'epargne-'));

describe('dépenses de l’épargne saisies par l’admin', () => {
  let E: typeof import('../lib/epargne'), db: any, schema: typeof import('../lib/db').schema;
  beforeAll(async () => {
    await (await import('../lib/db/migrate')).migrate();
    E = await import('../lib/epargne');
    const m = await import('../lib/db'); db = await m.getDb(); schema = m.schema;
    await db.insert(schema.zones).values({ zone: 'ROYAUME-UNI (LONDRES)', pays: 'ROYAUME-UNI', devise: 'GBP' }).onConflictDoNothing();
  }, 60_000);

  it('une saisie remplace le poste de la zone et elle est tracée', async () => {
    expect(await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'log', m: '2026-10', v: 1400, src: 'annonces' }, 'admin')).toEqual({ ok: true });
    expect(await E.saisiesEpargne()).toMatchObject([{ z: 'ROYAUME-UNI (LONDRES)', poste: 'log', m: '2026-10', v: 1400, src: 'annonces' }]);
    const h = await db.select().from(schema.historique);
    expect(h.some((x: any) => x.donnee === 'ep-log' && x.origine === 'man')).toBe(true);
  });
  it('une nouvelle saisie remplace l’ancienne (une seule par zone et poste)', async () => {
    await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'log', m: '2026-11', v: 1500, src: 'agence' }, 'admin');
    const s = await E.saisiesEpargne();
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ m: '2026-11', v: 1500 });
  });
  it('retirer la saisie revient à l’estimation automatique', async () => {
    expect(await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'log', retirer: true }, 'admin')).toEqual({ ok: true });
    expect(await E.saisiesEpargne()).toHaveLength(0);
    expect((await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'log', retirer: true }, 'admin')).ok).toBe(false);
  });
  it('refus : zone inconnue, mois futur, source vide, poste ou montant invalides', async () => {
    expect((await E.enregistrerSaisie({ z: 'NULLE PART', poste: 'ali', m: '2026-10', v: 100, src: 'x' }, 'admin')).ok).toBe(false);
    expect((await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'ali', m: '2999-01', v: 100, src: 'x' }, 'admin')).ok).toBe(false);
    expect((await E.enregistrerSaisie({ z: 'ROYAUME-UNI (LONDRES)', poste: 'ali', m: '2026-10', v: 100, src: '' }, 'admin')).ok).toBe(false);
    expect(E.SaisieBody.safeParse({ z: 'ROYAUME-UNI (LONDRES)', poste: 'xyz', m: '2026-10', v: 100 }).success).toBe(false);
    expect(E.SaisieBody.safeParse({ z: 'ROYAUME-UNI (LONDRES)', poste: 'ali', m: '2026-10', v: -5 }).success).toBe(false);
  });
});
