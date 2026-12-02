import { describe, expect, it } from 'vitest';
import { appliquerClasse, nouveauHeros, subirDegats, type Heros } from '../src/domaine/heros';
import {
  chargerSorts,
  chercherSorts,
  ddConcentration,
  emplacementsPossibles,
  formuleDuSort,
  lancerSort,
  limites,
  nouveautesDuNiveau,
  pagesDuLivre,
} from '../src/domaine/sorts';

function mage(niveau: number): Heros {
  return { ...appliquerClasse({ ...nouveauHeros('m', new Date()), nom: 'Mira', niveau }, 'magicien'), carac: { for: 8, dex: 14, con: 12, int: 18, sag: 12, cha: 10 } };
}

describe('les sorts du SRD', () => {
  it('339 sorts, rangés par niveau et par classe', async () => {
    const g = await chargerSorts();
    expect(g.sorts).toHaveLength(339);
    expect(g.sorts.filter((s) => s.niveau === 0)).toHaveLength(27);
    const bdf = g.parId.get('boule-de-feu')!;
    expect(bdf).toMatchObject({ niveau: 3, ecole: 'Évocation', classes: ['ensorceleur', 'magicien'], concentration: false });
    expect(chercherSorts(g.sorts, { classe: 'paladin', niveau: 1 }).map((s) => s.nom)).toContain('Bouclier de la foi');
    expect(chercherSorts(g.sorts, { texte: 'boule de feu' })[0]!.id).toBe('boule-de-feu');
  });

  it('formules : emplacement supérieur, sort mineur selon le niveau, modificateur d’incantation', async () => {
    const g = await chargerSorts();
    expect(formuleDuSort(g.parId.get('boule-de-feu')!, 3, 5, 4)).toBe('8d6');
    expect(formuleDuSort(g.parId.get('boule-de-feu')!, 5, 9, 4)).toBe('10d6');
    expect(formuleDuSort(g.parId.get('soins')!, 2, 3, 3)).toBe('4d8 + 3');
    const trait = g.parId.get('trait-de-feu')!;
    expect(formuleDuSort(trait, 0, 1, 4)).toBe('1d10');
    expect(formuleDuSort(trait, 0, 5, 4)).toBe('2d10');
    expect(formuleDuSort(trait, 0, 17, 4)).toBe('4d10');
  });
});

describe('les règles de classe', () => {
  it('sorts mineurs, préparés et niveau de sort maximal suivent la table', () => {
    expect(limites(mage(1))).toEqual({ mineurs: 3, prepares: 4, niveauMax: 1 });
    expect(limites(mage(5))).toEqual({ mineurs: 4, prepares: 9, niveauMax: 3 });
    expect(limites(appliquerClasse(mage(5), 'paladin'))).toEqual({ mineurs: 0, prepares: 6, niveauMax: 2 });
    expect(limites(appliquerClasse(mage(5), 'guerrier')).prepares).toBe(0);
    expect(pagesDuLivre(1)).toBe(6);
    expect(pagesDuLivre(5)).toBe(14);
    expect(nouveautesDuNiveau(mage(5))).toContain('accès aux sorts du niveau 3');
  });

  it('lancer : l’emplacement est dépensé, la concentration change, tomber l’interrompt', async () => {
    const g = await chargerSorts();
    const h = mage(5);
    const bdf = g.parId.get('boule-de-feu')!;
    expect(emplacementsPossibles(h, bdf)).toEqual([{ niveau: 3, restants: 2 }]);
    const apres = lancerSort(lancerSort(h, bdf, 3), bdf, 3);
    expect(emplacementsPossibles(apres, bdf)).toEqual([]);
    const vol = g.sorts.find((s) => s.concentration && s.niveau === 3 && s.classes.includes('magicien'))!;
    const concentre = lancerSort(h, vol, 3);
    expect(concentre.grimoire.concentration).toBe(vol.id);
    const tombe = subirDegats({ ...concentre, pv: { actuels: 3, temporaires: 0 } }, 10, 30);
    expect(tombe.grimoire.concentration).toBeUndefined();
    expect(ddConcentration(8)).toBe(10);
    expect(ddConcentration(30)).toBe(15);
  });
});
