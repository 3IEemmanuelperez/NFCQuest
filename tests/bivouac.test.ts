import { describe, expect, it } from 'vitest';
import { avancer, bonusCordee, estNuit, etageDuSommet, exigence, finDe, glissade, nouvelleAscension, planAscension, pointsDeLaVoie, reculer, resteAvant, sectionDe, tirerChemins, tirerPiege } from '../src/domaine/bivouac';

const hasard = (k = 5) => () => ((k = (k * 16807) % 2147483647), k / 2147483647);

describe('Bivouac (6.83)', () => {
  it('le plan : marche, pente (2 à 4 étapes), marche, paroi (2 à 5), sommet ; plus haut, plus long', () => {
    for (const cl of ['bas', 'moyen', 'haut', 'tresHaut'] as const)
      for (let i = 0; i < 20; i++) {
        const p = planAscension(cl, hasard(i + 1));
        expect(p.map((s) => s.sorte)).toEqual(['marche', 'pente', 'marche', 'paroi', 'sommet']);
        expect(p[1]!.etapes).toBeGreaterThanOrEqual(2);
        expect(p[1]!.etapes).toBeLessThanOrEqual(4);
        expect(p[3]!.etapes).toBeGreaterThanOrEqual(2);
        expect(p[3]!.etapes).toBeLessThanOrEqual(5);
      }
    expect(planAscension('tresHaut', hasard(3))[3]!.etapes).toBeGreaterThanOrEqual(planAscension('bas', hasard(3))[3]!.etapes);
  });

  it('la montagne décide : un jet en bas, les deux plus haut, et les DD montent', () => {
    let a = nouvelleAscension('haut', hasard());
    a = avancer(a, new Date()); // la pente
    expect(sectionDe(a).sorte).toBe('pente');
    const e0 = exigence(a);
    expect(e0.deux).toBe(false);
    while (sectionDe(a).sorte !== 'paroi') a = avancer(a, new Date());
    const p0 = exigence(a);
    expect(p0.dd).toBeGreaterThan(e0.dd);
    while (a.etape + 1 < sectionDe(a).etapes) a = avancer(a, new Date());
    const fin = exigence(a);
    expect(fin.deux).toBe(true);
    expect(fin.dd).toBeGreaterThan(p0.dd);
    a = avancer(a, new Date());
    expect(a.sommet).toBe(true);
    expect(sectionDe(a).sorte).toBe('sommet');
  });

  it('la cordée aide (+2 au plus), l’Épuisement gêne ; une glissade blesse et peut faire reculer', () => {
    expect(bonusCordee({ encordes: 3, epuisement: 0 })).toBe(2);
    expect(bonusCordee({ encordes: 1, epuisement: 2 })).toBe(-1);
    const a = { ...nouvelleAscension('moyen', hasard()), section: 3, etape: 2, encordes: 0 };
    const g = glissade(a, 12, hasard());
    expect(g.degats).toBeGreaterThanOrEqual(2);
    expect(g.recule).toBe(true);
    expect(glissade({ ...a, encordes: 1 }, 3, hasard()).recule).toBe(false);
    expect(reculer(a).etape).toBe(1);
  });

  it('le temps réel : chaque étape prend du temps, accéléré une minute vaut une heure ; la nuit, on bivouaque', () => {
    const t0 = new Date('2026-12-26T10:00:00');
    expect(new Date(finDe({ rythme: 1 }, 'paroi', t0)).getTime() - t0.getTime()).toBe(30 * 60000);
    expect(new Date(finDe({ rythme: 60 }, 'paroi', t0)).getTime() - t0.getTime()).toBe(30000);
    expect(resteAvant({ finEtape: new Date(t0.getTime() + 10 * 60000).toISOString() }, t0)).toBe(10);
    expect(estNuit(22)).toBe(true);
    expect(estNuit(5)).toBe(true);
    expect(estNuit(14)).toBe(false);
  });

  it('trois chemins, un piège, un donjon au sommet, et une voie de la plateforme au sommet', () => {
    expect([...tirerChemins(hasard())].sort()).toEqual(['calme', 'piege', 'rencontre']);
    expect(tirerPiege({ classe: 'tresHaut' }, hasard()).dd).toBe(14);
    expect(etageDuSommet('bas')).toBe(1);
    expect(etageDuSommet('tresHaut')).toBe(4);
    const nat = { a: { x: 32, y: 32 }, b: { x: 50, y: 40 } };
    const debut = pointsDeLaVoie(nat, nouvelleAscension('bas', hasard()));
    let a = nouvelleAscension('bas', hasard());
    while (!a.sommet) a = avancer(a, new Date());
    const fin = pointsDeLaVoie(nat, a);
    expect(Math.hypot(fin.x - 50.5, fin.y - 40.5)).toBeCloseTo(1.6);
    expect(Math.hypot(debut.x - 32.5, debut.y - 32.5)).toBeGreaterThan(2);
  });
});
