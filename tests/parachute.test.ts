import { describe, expect, it } from 'vitest';
import { allureVoile, CHUTE_LIBRE, douceur, nouveauSaut, OUVERTURE, pasDeSaut, sauter, VOILE, type EtatSaut } from '../src/domaine/parachute';

const plat = () => ({ h: 100, sur: 'sol' as const });
const calme = { x: 0, z: 0 };
const avancer = (e: EtatSaut, s: number, vent = calme, sol = plat) => {
  for (let k = 0; k < s * 20; k++) e = pasDeSaut(e, 0.05, vent, sol, 50);
  return e;
};

describe('le saut en parachute (6.130)', () => {
  it('à bord, rien ne bouge tant qu’on n’a pas sauté', () => {
    const e = nouveauSaut(0, 1100, 0, 0);
    expect(pasDeSaut(e, 1, calme, plat)).toBe(e);
  });

  it('chute libre, ouverture, puis la voile', () => {
    let e = sauter(nouveauSaut(0, 1100, 0, 0));
    e = avancer(e, CHUTE_LIBRE - 0.2);
    expect(e.phase).toBe('chute');
    expect(e.vy).toBeLessThan(-20);
    e = avancer(e, 0.5);
    expect(e.phase).toBe('ouverture');
    e = avancer(e, OUVERTURE + 0.1);
    expect(e.phase).toBe('voile');
    e = avancer(e, 10);
    expect(e.vy).toBeCloseTo(-VOILE.chute, 0);
  });

  it('une descente longue : d’environ 1 000 m sous voile, plus de trois minutes', () => {
    let e = sauter(nouveauSaut(0, 1100, 0, 0));
    let s = 0;
    while (e.phase !== 'sol' && s < 5000) {
      e = pasDeSaut(e, 0.1, calme, plat, 50);
      s++;
    }
    expect(e.phase).toBe('sol');
    expect(e.t).toBeGreaterThan(180);
    expect(e.parcouru).toBeGreaterThan(1500);
  });

  it('les freins ralentissent et adoucissent ; le virage fait plonger', () => {
    const libre = allureVoile(0, 0);
    const freine = allureVoile(1, 0);
    expect(freine.avance).toBeLessThan(libre.avance);
    expect(freine.chute).toBeLessThan(libre.chute);
    expect(allureVoile(0, 1).chute).toBeGreaterThan(libre.chute);
  });

  it('on tourne du côté que l’on tire, et le vent nous porte', () => {
    let e = avancer(sauter(nouveauSaut(0, 3000, 0, 0)), 8);
    e = { ...e, virage: 1 };
    const cap0 = e.cap;
    e = avancer(e, 3);
    expect(e.cap).toBeGreaterThan(cap0);
    let f = avancer(sauter(nouveauSaut(0, 3000, 0, 0)), 8);
    const z0 = f.z;
    f = avancer(f, 10, { x: 0, z: 5 });
    expect(f.z - z0).toBeGreaterThan(40);
  });

  it('l’arrondi, freins tirés, pose comme une plume ; sinon plus ferme', () => {
    const arrivee = (freins: number) => {
      let e = { ...avancer(sauter(nouveauSaut(0, 300, 0, 0)), 8), freins };
      while (e.phase !== 'sol') e = pasDeSaut(e, 0.05, calme, plat, 50);
      return douceur(e.contact!.vy);
    };
    expect(arrivee(1)).toBe('plume');
    expect(['douce', 'ferme']).toContain(arrivee(0));
    expect(douceur(-8)).toBe('rude');
  });

  it('l’eau et les arbres comptent', () => {
    let e = avancer(sauter(nouveauSaut(0, 300, 0, 0)), 8);
    while (e.phase !== 'sol') e = pasDeSaut(e, 0.05, calme, () => ({ h: 0, sur: 'eau' }), 50);
    expect(e.contact?.sur).toBe('eau');
  });
});
