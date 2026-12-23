import { describe, expect, it } from 'vitest';
import {
  ajouterSousTitre,
  ecrireSousTitre,
  FONDU_SOUS_TITRE,
  instant,
  MAX_SOUS_TITRE,
  placerSousTitre,
  retirerSousTitre,
  sousTitreA,
  sousTitreAffiche,
} from '../src/domaine/sousTitres';
import { collerPlans, nouveauPlan } from '../src/domaine/montage';

let n = 0;
const id = () => `s${++n}`;

describe('6.51 : les sous-titres d’un plan', () => {
  const base = () => {
    let l = ajouterSousTitre([], 0, 10, id());
    l = ajouterSousTitre(l, 4, 10, id());
    l = ecrireSousTitre(l, l[0]!.id, 'Il était une fois');
    return ecrireSousTitre(l, l[1]!.id, 'un donjon');
  };
  it('chacun reste jusqu’au suivant, le dernier jusqu’à la fin du plan', () => {
    const l = base();
    expect(sousTitreA(l, 2)!.texte).toBe('Il était une fois');
    expect(sousTitreA(l, 4)!.texte).toBe('un donjon');
    expect(sousTitreAffiche(l, 2, 10)).toEqual({ texte: 'Il était une fois', alpha: 1 });
    expect(sousTitreAffiche(l, 9.9, 10)).toEqual({ texte: 'un donjon', alpha: 1 });
    expect(sousTitreAffiche(l, 10, 10)).toBeUndefined();
  });
  it('l’ancien s’efface en fondu avant le nouveau, qui apparaît en fondu', () => {
    const l = base();
    expect(sousTitreAffiche(l, 4 - FONDU_SOUS_TITRE / 2, 10)!.alpha).toBeCloseTo(0.5);
    expect(sousTitreAffiche(l, 4 - 0.001, 10)!.alpha).toBeLessThan(0.01);
    expect(sousTitreAffiche(l, 4 + FONDU_SOUS_TITRE / 2, 10)).toEqual({ texte: 'un donjon', alpha: expect.closeTo(0.5) as unknown as number });
    expect(sousTitreAffiche(l, 0, 10)!.alpha).toBe(0);
  });
  it('un sous-titre vide fait un silence', () => {
    const l = ajouterSousTitre(base(), 6, 10, id());
    expect(sousTitreAffiche(l, 7, 10)).toBeUndefined();
    expect(sousTitreAffiche(l, 5, 10)!.texte).toBe('un donjon');
  });
  it('600 caractères au plus ; placé au dixième, dans le plan ; jamais deux au même instant', () => {
    let l = base();
    l = ecrireSousTitre(l, l[0]!.id, 'x'.repeat(700));
    expect(l[0]!.texte).toHaveLength(MAX_SOUS_TITRE);
    l = placerSousTitre(l, l[1]!.id, 3.14159, 10);
    expect(l[1]!.debut).toBe(3.1);
    l = placerSousTitre(l, l[1]!.id, 99, 10);
    expect(l[1]!.debut).toBe(9.9);
    l = ajouterSousTitre(l, 9.9, 10, id());
    expect(new Set(l.map((s) => s.debut)).size).toBe(l.length);
    expect(retirerSousTitre(l, l[0]!.id)).toHaveLength(l.length - 1);
  });
  it('un instant lisible', () => {
    expect(instant(3.4)).toBe('0:03.4');
    expect(instant(75)).toBe('1:15.0');
  });
  it('un plan collé garde ses sous-titres', () => {
    const p = { ...nouveauPlan({ famille: 'creature', cibleId: 'a', nom: 'A' }, false), sousTitres: base() };
    const [c] = collerPlans([], [p], -1, () => 'copie');
    expect(c!.sousTitres!.map((s) => s.texte)).toEqual(['Il était une fois', 'un donjon']);
  });
});
