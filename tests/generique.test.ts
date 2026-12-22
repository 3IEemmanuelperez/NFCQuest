// The end credits: the duration follows the length of the text, so the speed never changes.
import { describe, expect, it } from 'vitest';
import { chronologie } from '../src/ui/finale';
import { parcours } from '../src/ui/generique';
import { chemin, entree } from '../src/ui/nef';

describe('générique', () => {
  it('garde la même vitesse, texte court ou long', () => {
    const a = parcours(2000, 800, 40);
    const b = parcours(5000, 800, 40);
    expect(b.course / b.duree).toBeCloseTo(a.course / a.duree);
    expect(b.duree).toBeGreaterThan(a.duree);
  });

  it('laisse la dernière ligne s’éloigner avant de s’effacer', () => {
    expect(parcours(2000, 800, 40).course).toBeGreaterThan(2800);
  });
});

describe('final', () => {
  it('tient ses secondes : 26, 73, puis 9', () => {
    for (const duree of [30, 57.3]) {
      const c = chronologie(duree);
      expect(c.nef).toBe(26);
      expect(c.phrase - c.nef).toBe(73);
      expect(c.fin).toBeGreaterThan(c.finPhrase);
      expect(c.coupe - c.fin).toBeCloseTo(9);
    }
  });

  it('la Nef s’éloigne toujours, sans à-coup, téléphone ou tablette', () => {
    for (const aspect of [0.46, 1.44, 2.1]) {
      const d = entree(aspect);
      let avant = chemin(0, d, 73, 137);
      let pas = 0;
      for (let t = 0.1; t <= 137; t += 0.1) {
        const s = chemin(t, d, 73, 137);
        expect(s).toBeGreaterThan(avant);
        if (pas) expect((s - avant) / pas).toBeLessThan(1.05);
        pas = s - avant;
        avant = s;
      }
    }
  });
});
