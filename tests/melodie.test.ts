// The melody is computed: the bars add up, the strings are in tune, and the loop closes seamlessly.
import { describe, expect, it } from 'vitest';
import { CADENCE, CHANT, composer, DUREE_BOUCLE, flute, frequence, harpe, SUITE } from '../src/domaine/melodie';

/** How strongly a frequency sounds in a signal (Goertzel, on one second). */
function force(voix: (t: number) => number, f: number): number {
  let re = 0, im = 0;
  for (let k = 0; k < CADENCE; k++) {
    const v = voix(k / CADENCE);
    re += v * Math.cos((2 * Math.PI * f * k) / CADENCE);
    im += v * Math.sin((2 * Math.PI * f * k) / CADENCE);
  }
  return Math.hypot(re, im);
}

describe('la mélodie du générique', () => {
  it('a seize mesures de trois temps, une par accord', () => {
    expect(CHANT.length).toBe(SUITE.length);
    for (const m of CHANT) expect(m.reduce((n, [, d]) => n + d, 0)).toBe(3);
  });

  it('accorde la harpe et la flûte', () => {
    expect(frequence('A4')).toBe(440);
    for (const nom of ['G2', 'D3', 'A4']) {
      const f = frequence(nom);
      const juste = force(harpe(f, 3), f);
      expect(juste).toBeGreaterThan(force(harpe(f, 3), f * 1.015));
      expect(juste).toBeGreaterThan(force(harpe(f, 3), f / 1.015));
    }
    const f = frequence('E5');
    expect(force(flute(f, 2, 3, 0), f)).toBeGreaterThan(5 * force(flute(f, 2, 3, 0), f * 1.03));
  });

  it('boucle sans couture et ne sature jamais', async () => {
    const { gauche, droite } = await composer();
    expect(gauche.length).toBe(Math.round(DUREE_BOUCLE * CADENCE));
    let pas = 0;
    for (const v of [gauche, droite]) {
      for (let k = 1; k < v.length; k++) {
        if (!(Math.abs(v[k]!) <= 0.801)) throw new Error(`sature en ${k}`);
        pas = Math.max(pas, Math.abs(v[k]! - v[k - 1]!));
      }
      expect(Math.abs(v[0]! - v[v.length - 1]!)).toBeLessThan(pas);
    }
  }, 30000);
});

describe('6.30 · le chant du voyage', () => {
  it('a vingt-quatre mesures de six croches, une par accord', async () => {
    const { CHANT_VOYAGE, SUITE_VOYAGE } = await import('../src/domaine/melodie');
    expect(CHANT_VOYAGE.length).toBe(SUITE_VOYAGE.length);
    for (const m of CHANT_VOYAGE) expect(m.reduce((n, [, d]) => n + d, 0)).toBe(6);
  });

  it('connaît les dièses (ré mixolydien : fa dièse, do dièse)', () => {
    expect(frequence('F#4') / frequence('F4')).toBeCloseTo(2 ** (1 / 12), 6);
    expect(frequence('Bb3') / frequence('B3')).toBeCloseTo(2 ** (-1 / 12), 6);
    expect(frequence('D5')).toBeCloseTo(587.33, 1);
  });

  it('boucle sans couture et ne sature jamais', async () => {
    const { composerVoyage, DUREE_VOYAGE } = await import('../src/domaine/melodie');
    const { gauche, droite } = await composerVoyage();
    expect(gauche.length).toBe(Math.round(DUREE_VOYAGE * CADENCE));
    let pas = 0;
    for (const v of [gauche, droite]) {
      for (let k = 1; k < v.length; k++) {
        if (!(Math.abs(v[k]!) <= 0.801)) throw new Error(`sature en ${k}`);
        pas = Math.max(pas, Math.abs(v[k]! - v[k - 1]!));
      }
      expect(Math.abs(v[0]! - v[v.length - 1]!)).toBeLessThan(pas);
    }
  }, 60000);
});
