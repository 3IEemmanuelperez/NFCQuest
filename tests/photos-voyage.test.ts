import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { garderPhotoVoyage } from '../src/domaine/photosVoyage';
import { avecImage, FAMILLES, lireImage } from '../src/domaine/images';

describe('6.41 · les photos du voyage', () => {
  it('une photo du voyage ajoute une ligne au Journal et une image dans la famille « voyage »', async () => {
    const db = new BaseQuete(`voyage-${Math.random()}`);
    const id = await garderPhotoVoyage(db, { type: 'image/jpeg', donnees: new Uint8Array([7, 8]).buffer }, 'Haute montagne', new Date('2026-12-23T02:50:00'));
    const e = (await db.entrees.get(id))!;
    expect(e.badge).toBe('note');
    expect(e.resume).toContain('Haute montagne');
    expect(e.contexte.moment).toBe('nuit');
    expect((await avecImage(db, 'voyage')).has(id)).toBe(true);
    expect(new Uint8Array((await lireImage(db, 'voyage', id))!.donnees)).toEqual(new Uint8Array([7, 8]));
    db.close();
  });
  it('l’album « Voyage » est une famille de photos (Questadex, Songe, banc de montage)', () => {
    expect(FAMILLES.map((f) => f.f)).toContain('voyage');
  });
});
