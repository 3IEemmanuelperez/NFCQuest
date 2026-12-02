import { describe, expect, it } from 'vitest';
import { appliquerClasse, nouveauHeros, subirDegats, type Heros } from '../src/domaine/heros';
import {
  chargerSorts,
  chercherSorts,
  ddConcentration,
  emplacementsPossibles,
  effetDuSort,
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

  it('effets : traits en plus, dés en plus, sorts mineurs par palier, modificateur', async () => {
    const g = await chargerSorts();
    const e = (id: string, emp: number, niv = 5, mod = 3) => effetDuSort(g.parId.get(id)!, emp, niv, mod)!;
    expect(e('projectile-magique', 1)).toMatchObject({ fois: 3, libelle: '3 × (1d4 + 1 force)' });
    expect(e('projectile-magique', 3).fois).toBe(5);
    expect(e('rayon-ardent', 4).fois).toBe(5);
    expect(e('boule-de-feu', 3).libelle).toBe('8d6 feu');
    expect(e('boule-de-feu', 5).libelle).toBe('10d6 feu');
    expect(e('colonne-de-flamme', 6).libelle).toBe('6d6 feu + 6d6 radiant');
    expect(e('couteau-de-glace', 2).libelle).toBe('1d10 perforant + 3d6 froid');
    expect(e('soins', 2)).toMatchObject({ soins: true, libelle: '4d8 + 3 soins' });
    expect(e('trait-de-feu', 0, 1).libelle).toBe('1d10 feu');
    expect(e('trait-de-feu', 0, 11).libelle).toBe('3d10 feu');
    expect(e('decharge-occulte', 0, 17).fois).toBe(4);
    expect(e('desintegration', 7).libelle).toBe('13d6 + 40 force');
    expect(effetDuSort(g.parId.get('agrandissement-rapetissement')!, 2, 5, 3)).toBeUndefined();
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

describe('le grimoire du Magicien', () => {
  it('6 sorts du 1er niveau, puis 2 par niveau, d’un niveau qu’il peut lancer à ce moment-là', async () => {
    const { plafondsDuLivre, peutCopier, regleDuLivre } = await import('../src/domaine/sorts');
    const g = await chargerSorts();
    expect(plafondsDuLivre(mage(1)).slice(1, 4)).toEqual([6, 0, 0]);
    expect(plafondsDuLivre(mage(5)).slice(1, 5)).toEqual([14, 6, 2, 0]);
    expect(regleDuLivre(mage(5))).toBe('14 sorts en tout, dont 6 au plus du niveau 2 ou plus, 2 au plus du niveau 3 ou plus.');
    const niv3 = chercherSorts(g.sorts, { classe: 'magicien', niveau: 3 });
    expect(peutCopier(mage(5), niv3[2]!, niv3.slice(0, 2))).toBe(false);
    expect(peutCopier(mage(5), niv3[1]!, niv3.slice(0, 1))).toBe(true);
  });
});
