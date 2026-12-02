import { describe, expect, it } from 'vitest';
import {
  aptitudesDuHeros,
  chargerAptitudes,
  desDeClasse,
  nouvellesAptitudes,
  recupererRessources,
  ressourcesDuHeros,
} from '../src/domaine/aptitudes';
import { appliquerClasse, nouveauHeros, type Heros } from '../src/domaine/heros';

const heros = (classe: string, niveau: number, sousClasse?: string): Heros => ({
  ...appliquerClasse({ ...nouveauHeros('x', new Date()), nom: 'X', niveau }, classe),
  carac: { for: 16, dex: 14, con: 14, int: 10, sag: 12, cha: 16 },
  ...(sousClasse ? { sousClasse } : {}),
});

describe('les aptitudes du SRD', () => {
  it('les douze classes, leur sous-classe et leurs tables', async () => {
    const a = await chargerAptitudes();
    expect(Object.keys(a.classes)).toHaveLength(12);
    expect(a.classes['paladin']!.sousClasse.nom).toBe('Serment de Dévotion');
    expect(a.classes['barbare']!.colonnes!['rages']!).toEqual(['2', '2', '3', '3', '3', '4', '4', '4', '4', '4', '4', '5', '5', '5', '5', '5', '6', '6', '6', '6']);
    expect(a.classes['roublard']!.colonnes!['attaqueSournoise']![4]).toBe('3d6');
    const rage = a.classes['barbare']!.aptitudes.find((x) => x.nom === 'Rage')!;
    expect(rage.texte[0]).toMatch(/^Vous pouvez vous animer d’une force primitive appelée Rage/);
  });

  it('les aptitudes acquises, celles de la sous-classe du SRD comprises', async () => {
    const a = await chargerAptitudes();
    const p = heros('paladin', 5, 'Serment de Dévotion');
    const noms = aptitudesDuHeros(p, a).map((x) => x.nom);
    expect(noms).toContain('Imposition des mains');
    expect(noms).toContain('Arme sacrée');
    expect(noms).not.toContain('Aura de protection');
    expect(aptitudesDuHeros(heros('paladin', 5, 'Serment des Anciens'), a).map((x) => x.nom)).not.toContain('Arme sacrée');
    expect(nouvellesAptitudes(p, a).map((x) => x.nom)).toEqual(['Attaque supplémentaire', 'Fidèle destrier']);
  });

  it('ressources et dés de classe suivent le niveau', async () => {
    const a = await chargerAptitudes();
    expect(ressourcesDuHeros(heros('paladin', 5), a)).toEqual([
      { cle: 'imposition', nom: 'Imposition des mains', max: 25, recup: 'long', unite: 'PV' },
      { cle: 'conduit', nom: 'Conduit divin', max: 2, recup: 'un-court' },
    ]);
    expect(ressourcesDuHeros(heros('guerrier', 9), a).map((r) => [r.nom, r.max])).toEqual([
      ['Second souffle', 3],
      ['Fougue', 1],
      ['Indomptable', 1],
    ]);
    expect(ressourcesDuHeros(heros('barde', 5), a)[0]).toMatchObject({ max: 3, recup: 'court' });
    expect(desDeClasse(heros('roublard', 5), a)).toEqual([{ nom: 'Attaque sournoise', formule: '3d6' }]);
    expect(desDeClasse(heros('barbare', 9), a)).toEqual([{ nom: 'Dégâts de Rage', valeur: '+3' }]);
    expect(desDeClasse(heros('moine', 5), a)[0]!.formule).toBe('1d8');
  });

  it('le repos court rend une utilisation (ou tout), le repos long tout', async () => {
    const a = await chargerAptitudes();
    const g = { ...heros('guerrier', 9), ressourcesUtilisees: { souffle: 3, fougue: 1, indomptable: 1 } };
    const r = ressourcesDuHeros(g, a);
    expect(recupererRessources(g, r, 'court')).toEqual({ souffle: 2, indomptable: 1 });
    expect(recupererRessources(g, r, 'long')).toEqual({});
  });
});
