import { describe, expect, it } from 'vitest';
import { contourOuvert, glissement, HUB, miseEnPage, MISES_EN_PAGE, ouvertureCase } from '../src/domaine/hub';

describe('6.37 · le HUB effect, plan noir et cases', () => {
  it('chaque mise en page a des cases dans le cadre', () => {
    expect(MISES_EN_PAGE.length).toBeGreaterThanOrEqual(4);
    for (const page of MISES_EN_PAGE)
      for (const c of page) {
        expect(c.contour.length).toBeGreaterThanOrEqual(3);
        for (const [x, y] of c.contour) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1);
        }
      }
    expect(miseEnPage(MISES_EN_PAGE.length)).toBe(MISES_EN_PAGE[0]);
  });
  it('les cases s’ouvrent l’une après l’autre, puis se referment avant la fin', () => {
    expect(ouvertureCase(0, 3, 0, 6)).toBe(0);
    expect(ouvertureCase(0, 3, HUB.ouverture, 6)).toBeCloseTo(1);
    expect(ouvertureCase(1, 3, HUB.ouverture * 0.5, 6)).toBeLessThan(ouvertureCase(0, 3, HUB.ouverture * 0.5, 6));
    expect(ouvertureCase(2, 3, 3, 6)).toBeCloseTo(1);
    expect(ouvertureCase(0, 3, 6, 6)).toBe(0);
    // Un plan très court ne se referme pas avant d'avoir été vu.
    expect(ouvertureCase(0, 1, 1.2, 1.2)).toBeCloseTo(1);
  });
  it('une case se déplie depuis son côté de départ', () => {
    const c = { contour: [[0.2, 0.1], [0.8, 0.1], [0.8, 0.5], [0.2, 0.5]] as [number, number][], depuis: 'gauche' as const };
    expect(contourOuvert(c, 0).every(([x]) => x === 0.2)).toBe(true);
    expect(contourOuvert(c, 1)).toEqual(c.contour);
    const h = { ...c, depuis: 'bas' as const };
    expect(contourOuvert(h, 0).every(([, y]) => y === 0.5)).toBe(true);
  });
  it('l’image derrière glisse et grossit doucement, dans un sens puis dans l’autre', () => {
    expect(glissement(0, 0).s).toBeLessThan(glissement(1, 0).s);
    expect(glissement(1, 0).dx).toBeGreaterThan(0);
    expect(glissement(1, 1).dx).toBeLessThan(0);
  });
});
