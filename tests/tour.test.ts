import { describe, expect, it } from 'vitest';
import { tourSuivant, type Combattant } from '../src/ui/melee';

const c = (cle: string, pv = 5): Combattant => ({ cle, nom: cle, pv, pvMax: 5, etats: [] });
const hors = (x: Combattant) => x.pv <= 0;

describe('le tour de combat', () => {
  it('passe au suivant, puis recommence un round au bout de la liste', () => {
    const cs = [c('Aldric'), c('Loup 1'), c('Loup 2')];
    expect(tourSuivant(cs, { round: 1, cle: 'Aldric' }, hors)).toEqual({ round: 1, cle: 'Loup 1' });
    expect(tourSuivant(cs, { round: 1, cle: 'Loup 2' }, hors)).toEqual({ round: 2, cle: 'Aldric' });
  });
  it('saute qui est hors combat, même en changeant de round', () => {
    const cs = [c('Aldric'), c('Loup 1', 0), c('Loup 2')];
    expect(tourSuivant(cs, { round: 1, cle: 'Aldric' }, hors)).toEqual({ round: 1, cle: 'Loup 2' });
    const fin = [c('Loup 1', 0), c('Aldric'), c('Loup 2', 0)];
    expect(tourSuivant(fin, { round: 3, cle: 'Aldric' }, hors)).toEqual({ round: 4, cle: 'Aldric' });
  });
  it('si son tour a quitté le combat, on repart du haut sans sauter de round', () => {
    expect(tourSuivant([c('Aldric'), c('Loup 2')], { round: 2, cle: 'parti' }, hors)).toEqual({ round: 2, cle: 'Aldric' });
  });
});
