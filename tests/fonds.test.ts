import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { COTE_FOND, ECRANS_FOND, ecranDuMoment, enregistrerFond, fondDepuisSauvegarde, fondVersSauvegarde, lireFond, listerFonds, oublierFond, tailleFond } from '../src/domaine/fonds';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';

describe('6.36 · les fonds d’écran', () => {
  it('sont décochés par défaut, et immobiles', () => {
    expect(REGLAGES_DEFAUT.fondsEcran).toBe(false);
    expect(REGLAGES_DEFAUT.fondsBouge).toBe(false);
  });
  it('suivent l’écran qu’on regarde', () => {
    expect(ecranDuMoment('quete', 'bestiaire', false)).toBe('quete');
    expect(ecranDuMoment('grimoire', 'bestiaire', false)).toBe('bestiaire');
    expect(ecranDuMoment('grimoire', 'compagnie', false)).toBe('compagnie');
    expect(ecranDuMoment('des', 'compagnie', false)).toBe('des');
    expect(ecranDuMoment('grimoire', 'sorts', true)).toBe('quete');
    expect(ECRANS_FOND).toContain('regles');
  });
  it('gardent une photo plus grande que l’écran, sans jamais l’agrandir', () => {
    expect(tailleFond(3024, 4032)).toEqual({ w: Math.round(3024 * (COTE_FOND / 4032)), h: COTE_FOND });
    expect(tailleFond(800, 600)).toEqual({ w: 800, h: 600 });
    expect(COTE_FOND).toBeGreaterThan(844 * 3);
  });
  it('se rangent, se relisent, s’oublient et passent par la sauvegarde', async () => {
    const db = new BaseQuete(`fonds-${Math.random()}`);
    const donnees = new Uint8Array([1, 2, 3]).buffer;
    await enregistrerFond(db, 'bestiaire', { type: 'image/jpeg', donnees }, new Date('2026-12-23T00:00:00Z'));
    const f = (await lireFond(db, 'bestiaire'))!;
    expect(f.priseLe).toBe('2026-12-23T00:00:00.000Z');
    const r = fondDepuisSauvegarde(JSON.parse(JSON.stringify(fondVersSauvegarde(f))));
    expect(new Uint8Array(r.donnees)).toEqual(new Uint8Array([1, 2, 3]));
    await oublierFond(db, 'bestiaire');
    expect(await listerFonds(db)).toHaveLength(0);
    db.close();
  });
});
