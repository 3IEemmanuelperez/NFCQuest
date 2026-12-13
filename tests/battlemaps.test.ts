import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  ajouterCarte, ajouterPion, BATAILLE, choisirCarte, cotePion, estBataille, initialeDe, listerCartes, modifierCarte, modifierPion,
  nomSuivant, parTerrain, remettreEnPlace, roundDe, terrainDe,
} from '../src/domaine/cartes';

let db: BaseQuete;
let n = 0;
beforeEach(() => {
  db = new BaseQuete(`bataille-${n++}`);
});
const image = () => ({ type: 'image/jpeg', donnees: new ArrayBuffer(8), largeur: 100, hauteur: 80 });
const pion = { nom: 'Gobelin', initiale: 'G', camp: 'ennemi' as const, taille: 'M' as const, x: 0.5, y: 0.5 };

describe('les battlemaps (5.4.0)', () => {
  it('se rangent à part des univers, par terrain', async () => {
    const a = await ajouterCarte(db, 'Col gelé', BATAILLE.id, image(), new Date(), { terrain: 'neige' });
    const b = await ajouterCarte(db, 'Clairière', BATAILLE.id, image(), new Date(), { terrain: 'foret' });
    const c = await ajouterCarte(db, 'Sans terrain', BATAILLE.id, image());
    expect(estBataille(a)).toBe(true);
    expect(terrainDe(c)).toBe('autre');
    expect(parTerrain([c, b, a]).map((g) => g.terrain.id)).toEqual(['neige', 'foret', 'autre']);
  });

  it('nomment les pions et leurs initiales', () => {
    expect(initialeDe('Gobelin 2')).toBe('G2');
    expect(initialeDe('Loup géant')).toBe('LG');
    expect(initialeDe('Seigneur des loups')).toBe('SL');
    expect(initialeDe('Aldric')).toBe('A');
    expect(nomSuivant('Gobelin', [])).toBe('Gobelin');
    expect(nomSuivant('Gobelin', [{ nom: 'Gobelin' }])).toBe('Gobelin 2');
    expect(nomSuivant('Gobelin', [{ nom: 'Gobelin' }, { nom: 'Gobelin 3' }])).toBe('Gobelin 4');
  });

  it('donnent aux pions la taille de la créature, en cases', () => {
    expect(cotePion('M', 20)).toBeCloseTo(0.05);
    expect(cotePion('G', 20)).toBeCloseTo(0.1);
    expect(cotePion('Gig', 20)).toBeCloseTo(0.2);
    expect(cotePion('M', undefined)).toBeUndefined();
  });

  it('posent, déplacent, mettent à terre et retirent les pions ; remettent en place', async () => {
    const c = await ajouterCarte(db, 'Col gelé', BATAILLE.id, image());
    const p = await ajouterPion(db, c.id, pion);
    await ajouterPion(db, c.id, { ...pion, nom: 'Aldric', camp: 'heros' });
    await modifierPion(db, c.id, p.id, { x: 1.4, y: 0.2, aTerre: true });
    let [lue] = await listerCartes(db);
    expect(lue!.pions!.find((x) => x.id === p.id)).toMatchObject({ x: 1, y: 0.2, aTerre: true });
    await modifierPion(db, c.id, p.id, { aTerre: false });
    [lue] = await listerCartes(db);
    expect(lue!.pions!.find((x) => x.id === p.id)!.aTerre).toBeUndefined();
    await modifierPion(db, c.id, p.id);
    [lue] = await listerCartes(db);
    expect(lue!.pions!.map((x) => x.nom)).toEqual(['Aldric']);
    await modifierCarte(db, c.id, { round: 4 });
    [lue] = await listerCartes(db);
    expect(roundDe(lue!)).toBe(4);
    await remettreEnPlace(db, c.id);
    [lue] = await listerCartes(db);
    expect(lue!.pions).toBeUndefined();
    expect(roundDe(lue!)).toBe(1);
  });

  it('ne deviennent pas la carte de la quête', async () => {
    const monde = await ajouterCarte(db, 'Faerûn', 'srd', image());
    const bataille = await ajouterCarte(db, 'Col gelé', BATAILLE.id, image());
    await choisirCarte(db, monde.id);
    await choisirCarte(db, bataille.id);
    expect((await db.meta.get('carteCourante'))?.valeur).toBe(bataille.id);
  });
});
