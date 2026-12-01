import { describe, expect, it } from 'vitest';
import { libelleAdversaires, progression, xpCalcules, xpDuFp } from '../src/domaine/combat';

describe('XP par FP (2024)', () => {
  it('table des XP', () => {
    expect(xpDuFp('1/8')).toBe(25);
    expect(xpDuFp('1/4')).toBe(50);
    expect(xpDuFp('2')).toBe(450);
    expect(xpDuFp('10')).toBe(5900);
    expect(xpDuFp('30')).toBe(155000);
  });
  it('XP d’un combat : FP × nombre, seulement si les adversaires sont vaincus', () => {
    const g = [{ nom: 'gobelin', fp: '1/4' as const, nombre: 3 }, { nom: 'worg', fp: '1/2' as const, nombre: 1 }];
    expect(xpCalcules(g, 'victoire')).toBe(250);
    expect(xpCalcules(g, 'fuite-ennemis')).toBe(250);
    expect(xpCalcules(g, 'fuite-heros')).toBe(0);
    expect(xpCalcules(g, 'defaite')).toBe(0);
  });
  it('libellé des adversaires', () => {
    expect(libelleAdversaires([{ nom: 'gobelins', fp: '1/4', nombre: 3 }, { nom: 'worg', fp: '1/2', nombre: 1 }])).toBe(
      '3 gobelins (FP ¼), worg (FP ½)',
    );
  });
});

describe('progression (2024)', () => {
  it('paliers de niveau', () => {
    expect(progression(0)).toEqual({ xp: 0, niveau: 1, prochainPalier: 300, manque: 300 });
    expect(progression(300).niveau).toBe(2);
    expect(progression(899).niveau).toBe(2);
    expect(progression(900).niveau).toBe(3);
    expect(progression(6500).niveau).toBe(5);
    expect(progression(355000)).toEqual({ xp: 355000, niveau: 20 });
  });
});
