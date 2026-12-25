import { describe, expect, it } from 'vitest';
import { azimutDe, hauteurDe } from '../src/domaine/astronomie';
import { calculerCiel, directionDans, GUET, heureEquivalente, lieuDe } from '../src/domaine/cielReel';

const PARIS = { lat: 48.85, lon: 2.35 };

describe('6.88 · le vrai ciel', () => {
  it('l’Étoile du Guet est plein nord, à la hauteur de la latitude', () => {
    const c = calculerCiel(new Date('2026-12-26T00:00:00Z'), PARIS);
    const g = directionDans(c, GUET.ra, GUET.dec);
    expect(hauteurDe(g)).toBeGreaterThan(PARIS.lat - 1.2);
    expect(hauteurDe(g)).toBeLessThan(PARIS.lat + 1.2);
    const az = azimutDe(g);
    expect(Math.min(az, 360 - az)).toBeLessThan(1.5);
  });

  it('le soleil de midi au solstice d’hiver à Paris : plein sud, à 17-18°', () => {
    const c = calculerCiel(new Date('2026-12-21T11:50:00Z'), PARIS);
    expect(c.hauteurSoleil).toBeGreaterThan(16.5);
    expect(c.hauteurSoleil).toBeLessThan(18.5);
    expect(Math.abs(azimutDe(c.soleil) - 180)).toBeLessThan(5);
    expect(c.nuit).toBe(0);
    expect(heureEquivalente(c)).toBeGreaterThan(11);
  });

  it('la pleine lune du 24 décembre 2026, la nouvelle lune du 9 décembre', () => {
    expect(calculerCiel(new Date('2026-12-24T02:00:00Z'), PARIS).eclairee).toBeGreaterThan(0.97);
    expect(calculerCiel(new Date('2026-12-09T00:00:00Z'), PARIS).eclairee).toBeLessThan(0.05);
  });

  it('minuit : nuit noire, le soleil bien sous l’horizon', () => {
    const c = calculerCiel(new Date('2026-12-25T23:00:00Z'), PARIS);
    expect(c.hauteurSoleil).toBeLessThan(-50);
    expect(c.nuit).toBe(1);
    expect(lieuDe('n’importe quoi')).toEqual(PARIS);
    expect(lieuDe('-33.9,151.2')).toEqual({ lat: -33.9, lon: 151.2 });
  });
});
