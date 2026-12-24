// 6.64 : les effets du banc de montage, combinables.
import { describe, expect, it } from 'vitest';
import { basculerEffet, effetsDe, filtreCss, matriceCss, rayures, scintillement, teindrePixels, tremblement } from '../src/domaine/effets';

describe('6.64 · les effets du banc de montage', () => {
  it('se combinent, sans doublon, dans un ordre fixe', () => {
    let e = basculerEffet(undefined, 'vignette');
    e = basculerEffet(e, 'muet');
    expect(e).toEqual(['muet', 'vignette']);
    expect(basculerEffet(e, 'muet')).toEqual(['vignette']);
    expect(effetsDe({ effets: ['vignette', 'nb', 'nb'] as never })).toEqual(['nb', 'vignette']);
    expect(effetsDe({})).toEqual([]);
  });

  it('les teintes : rien pour la vignette seule, le Polaroïd avant le noir et blanc', () => {
    expect(filtreCss(['vignette'])).toBe('');
    const f = filtreCss(['nb', 'polaroid']);
    expect(f.indexOf('sepia')).toBeLessThan(f.indexOf('grayscale'));
  });

  it('au pixel (repli du film) : le noir et blanc rend des gris, le Polaroïd réchauffe', () => {
    const px = new Uint8ClampedArray([200, 60, 30, 255, 30, 120, 220, 255]);
    teindrePixels(px, matriceCss(filtreCss(['nb'])));
    expect(Math.abs(px[0]! - px[1]!)).toBeLessThanOrEqual(1);
    expect(Math.abs(px[4]! - px[6]!)).toBeLessThanOrEqual(1);
    const gris = new Uint8ClampedArray([128, 128, 128, 255]);
    teindrePixels(gris, matriceCss(filtreCss(['polaroid'])));
    expect(gris[0]!).toBeGreaterThan(gris[2]!);
  });

  it('le cinéma muet : des rayures qui vivent quelques images, un scintillement et un tremblement mesurés', () => {
    expect(rayures(100)).toEqual(rayures(100));
    let vues = 0;
    for (let f = 0; f < 200; f++) {
      const r = rayures(f);
      expect(r.length).toBeLessThanOrEqual(4);
      for (const x of r) {
        expect(x.x).toBeGreaterThan(0);
        expect(x.x).toBeLessThan(1);
      }
      vues += r.length;
      expect(Math.abs(scintillement(f))).toBeLessThan(0.12);
      const tr = tremblement(f);
      expect(Math.abs(tr.dx)).toBeLessThan(0.01);
      expect(Math.abs(tr.dy)).toBeLessThan(0.02);
    }
    expect(vues).toBeGreaterThan(50);
  });
});
