import { describe, expect, it } from 'vitest';
import { collerPlans, couperPlans, nouveauPlan, plansChoisis, type PlanMontage } from '../src/domaine/montage';

const plan = (n: string): PlanMontage => ({ ...nouveauPlan({ famille: 'creature', cibleId: n, nom: n }, false), id: n });
const noms = (l: PlanMontage[]) => l.map((p) => p.nom);

describe('6.49 : couper, copier, coller des plans', () => {
  const l = ['A', 'B', 'C', 'D'].map(plan);
  it('les plans choisis gardent l’ordre du montage', () => {
    expect(noms(plansChoisis(l, new Set(['C', 'A'])))).toEqual(['A', 'C']);
  });
  it('couper retire les plans et les met de côté', () => {
    const { reste, presse } = couperPlans(l, new Set(['B', 'D']));
    expect(noms(reste)).toEqual(['A', 'C']);
    expect(noms(presse)).toEqual(['B', 'D']);
  });
  it('coller insère des copies fraîches, au début, au milieu ou à la fin', () => {
    let n = 0;
    const id = () => `copie${++n}`;
    const presse = [{ ...plan('X'), duree: 9, filtre: 'neon' as const, entree: 'iris' as const }];
    expect(noms(collerPlans(l, presse, -1, id))).toEqual(['X', 'A', 'B', 'C', 'D']);
    expect(noms(collerPlans(l, presse, 1, id))).toEqual(['A', 'B', 'X', 'C', 'D']);
    const fin = collerPlans(l, presse, 3, id);
    expect(noms(fin)).toEqual(['A', 'B', 'C', 'D', 'X']);
    expect(fin[4]).toMatchObject({ duree: 9, filtre: 'neon', entree: 'iris' });
    expect(fin[4]!.id).not.toBe('X');
    // Coller deux fois donne deux plans distincts, et le presse-papiers ne change pas.
    const deux = collerPlans(collerPlans(l, presse, 0, id), presse, 0, id);
    expect(new Set(deux.map((p) => p.id)).size).toBe(6);
    expect(presse[0]!.id).toBe('X');
  });
});
