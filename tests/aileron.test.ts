// 6.62 : l'aileron du zeppelin à nos couleurs, et les sprites de la Compagnie.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { ecrireAileron, lireAileron, PROPORTION_AILERON, recadrage } from '../src/domaine/aileron';
import { lireReglages } from '../src/domaine/reglages';

describe('6.62 · l’aileron du zeppelin', () => {
  it('le recadrage garde le plus grand rectangle 16:10, au centre', () => {
    expect(recadrage(1600, 1000)).toEqual({ x: 0, y: 0, w: 1600, h: 1000 });
    const large = recadrage(4000, 1000);
    expect(large.h).toBe(1000);
    expect(large.w / large.h).toBeCloseTo(PROPORTION_AILERON);
    expect(large.x).toBeCloseTo((4000 - 1600) / 2);
    const haut = recadrage(1000, 3000);
    expect(haut.w).toBe(1000);
    expect(haut.w / haut.h).toBeCloseTo(PROPORTION_AILERON);
    expect(haut.y).toBeCloseTo((3000 - 625) / 2);
  });
  it('une image par côté, gardée puis retirée', async () => {
    const db = new BaseQuete('aileron');
    expect(await lireAileron(db, 'babord')).toBeUndefined();
    await ecrireAileron(db, 'babord', 'data:image/jpeg;base64,AAAA');
    expect(await lireAileron(db, 'babord')).toBe('data:image/jpeg;base64,AAAA');
    expect(await lireAileron(db, 'tribord')).toBeUndefined();
    await ecrireAileron(db, 'babord', undefined);
    expect(await lireAileron(db, 'babord')).toBeUndefined();
  });
});

describe('6.62 · la Compagnie qui marche', () => {
  it('les sprites animés sont proposés, et actifs par défaut', () => {
    expect(lireReglages().groupeAnime).toBe(true);
  });
});
