// 6.1 : le genre d'un héros ou d'un PNJ accorde les mots du jeu ; non précisé, rien ne change.
import { afterEach, describe, expect, it } from 'vitest';
import { choisirLangue } from '../src/i18n';
import { genreValide, nomGenre } from '../src/domaine/genre';
import {
  especesSrd,
  estSousClasseSrd,
  nomClasse,
  nomClasseSrd,
  nomEspece,
  nomSousClasse,
  normaliserHeros,
  nouveauHeros,
  ORDRE_CLASSES,
  type Heros,
} from '../src/domaine/heros';
import { chargerAptitudes, sousClasseConnue } from '../src/domaine/aptitudes';
import { descriptionPnj } from '../src/domaine/pnj';

const heros = (x: Partial<Heros>): Heros => ({ ...nouveauHeros('h1', new Date('2026-12-19')), ...x });

afterEach(() => choisirLangue('fr'));

describe('le genre (6.1)', () => {
  it('trois choix, dans chaque langue', () => {
    expect([nomGenre('f'), nomGenre('m'), nomGenre(undefined)]).toEqual(['Féminin', 'Masculin', 'Non précisé']);
    choisirLangue('en');
    expect([nomGenre('f'), nomGenre('m'), nomGenre(undefined)]).toEqual(['Female', 'Male', 'Unspecified']);
    choisirLangue('es');
    expect([nomGenre('f'), nomGenre('m'), nomGenre(undefined)]).toEqual(['Femenino', 'Masculino', 'Sin especificar']);
  });

  it('accorde la classe, la sous-classe et l’espèce ; non précisé ou masculin, le nom officiel', () => {
    const safa = heros({ nom: 'Safa', genre: 'f', classe: 'magicien', sousClasse: 'Évocateur', espece: 'Elfe' });
    expect(nomClasse(safa)).toBe('Magicienne (Évocatrice)');
    expect(nomEspece('Nain', 'f')).toBe('Naine');
    const sansGenre = heros({ classe: 'magicien', sousClasse: 'Évocateur' });
    expect(nomClasse(sansGenre)).toBe('Magicien (Évocateur)');
    expect(nomClasse({ ...sansGenre, genre: 'm' })).toBe('Magicien (Évocateur)');
    expect(nomEspece('Nain')).toBe('Nain');
    choisirLangue('es');
    expect(nomClasse(safa)).toBe('Maga (Evocadora)');
    expect(nomEspece('Elfe', 'f')).toBe('Elfa');
    expect(especesSrd('f')).toContain('Enana');
    choisirLangue('en');
    expect(nomClasse(safa)).toBe('Wizard (Evoker)');
    expect(nomEspece('Naine', 'f')).toBe('Dwarf');
  });

  it('chaque classe a sa forme féminine dans les trois langues', () => {
    for (const l of ['fr', 'en', 'es'] as const) {
      choisirLangue(l);
      for (const c of ORDRE_CLASSES) expect(nomClasseSrd(c, 'f')).toMatch(/\S/);
    }
  });

  it('une sous-classe ou une espèce écrite au féminin, dans n’importe quelle langue, est reconnue', async () => {
    expect(estSousClasseSrd('roublard', 'Voleuse')).toBe(true);
    expect(estSousClasseSrd('roublard', 'Ladrona')).toBe(true);
    expect(nomSousClasse('rodeur', 'Chasseresse')).toBe('Chasseur');
    expect(nomSousClasse('rodeur', 'Chasseur', 'f')).toBe('Chasseresse');
    expect(nomEspece('Humana')).toBe('Humain');
    const a = await chargerAptitudes();
    expect(sousClasseConnue(heros({ classe: 'roublard', sousClasse: 'Voleuse', genre: 'f' }), a)).toBe(true);
  });

  it('une sauvegarde sans genre, ou avec un genre inconnu, reste non précisée', () => {
    expect(normaliserHeros({ id: 'a', nom: 'Aldric' }).genre).toBeUndefined();
    expect(normaliserHeros({ id: 'a', nom: 'Safa', genre: 'f' }).genre).toBe('f');
    expect(normaliserHeros({ id: 'a', nom: 'X', genre: 'x' as never }).genre).toBeUndefined();
    expect(genreValide('m')).toBe('m');
    expect(genreValide('n')).toBeUndefined();
  });

  it('un PNJ non précisé garde le nom officiel de son peuple', () => {
    expect(descriptionPnj({ role: 'forgeronne', peuple: 'nain', genre: 'f' })).toBe('forgeronne, naine');
    expect(descriptionPnj({ role: 'forgeron', peuple: 'nain' })).toBe('forgeron, nain');
  });
});
