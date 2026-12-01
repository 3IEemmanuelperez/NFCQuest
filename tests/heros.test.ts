import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { changerPv, creerHeros, enregistrerHeros, lireHeros, listerHeros } from '../src/domaine/compagnie';
import { lancerDegats } from '../src/domaine/des';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  appliquerClasse,
  bonusMaitrise,
  calculer,
  emplacementsDeClasse,
  libelleDegats,
  modificateur,
  normaliserHeros,
  nouveauHeros,
  pvMaxCalcules,
  sansCorrection,
  subirDegats,
  armeDepuisSrd,
  tirer4d6,
  type ArmeSrd,
  type Heros,
} from '../src/domaine/heros';

/** Le paladin d'Emmanuel : marteau de guerre 1d8 + 3 contondant, plus 1d6 de foudre. */
function paladin(niveau = 5): Heros {
  const h = appliquerClasse({ ...nouveauHeros('p', new Date('2026-12-01')), nom: 'Aldric', niveau }, 'paladin');
  return {
    ...h,
    carac: { for: 16, dex: 10, con: 14, int: 8, sag: 12, cha: 15 },
    competences: { Athlétisme: 1, Persuasion: 2 },
    armes: [
      {
        id: 'marteau',
        nom: 'Marteau de guerre du dragonnet',
        carac: 'for',
        maitrise: true,
        magique: 0,
        degats: [
          { nombre: 1, faces: 8, bonus: 0, type: 'contondant', plusMod: true },
          { nombre: 1, faces: 6, bonus: 0, type: 'foudre', plusMod: false },
        ],
      },
    ],
  };
}

describe('règles de base', () => {
  it('modificateur et bonus de maîtrise', () => {
    expect([1, 8, 9, 10, 11, 15, 16, 20, 30].map(modificateur)).toEqual([-5, -1, -1, 0, 0, 2, 3, 5, 10]);
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(bonusMaitrise)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
  it('PV max : dé plein au niveau 1, puis la moyenne', () => {
    expect(pvMaxCalcules('paladin', 1, 14)).toBe(12);
    expect(pvMaxCalcules('paladin', 5, 14)).toBe(12 + 4 * 8);
    expect(pvMaxCalcules('magicien', 1, 8)).toBe(5);
  });
  it('emplacements : complet, demi (D&D 2024), pacte', () => {
    expect(emplacementsDeClasse('magicien', 5)).toEqual([4, 3, 2]);
    expect(emplacementsDeClasse('magicien', 20)).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    expect(emplacementsDeClasse('paladin', 1)).toEqual([2]);
    expect(emplacementsDeClasse('paladin', 5)).toEqual([4, 2]);
    expect(emplacementsDeClasse('occultiste', 5)).toEqual([0, 0, 2]);
    expect(emplacementsDeClasse('occultiste', 11)).toEqual([0, 0, 0, 0, 3]);
    expect(emplacementsDeClasse('guerrier', 5)).toEqual([]);
  });
});

describe('la fiche calculée', () => {
  it('le paladin : JS, compétences, marteau, magie', () => {
    const v = calculer(paladin());
    expect(v.maitrise).toBe(3);
    expect(v.js.sag).toBe(1 + 3);
    expect(v.js.for).toBe(3);
    expect(v.comp['Athlétisme']).toBe(6);
    expect(v.comp['Persuasion']).toBe(2 + 6);
    expect(v.perceptionPassive).toBe(11);
    expect(v.armes['marteau']!.toucher).toBe(6);
    expect(libelleDegats(v.armes['marteau']!.lignes)).toBe('1d8 + 3 contondant + 1d6 foudre');
    expect(v.ddSorts).toBe(8 + 3 + 2);
    expect(v.emplacements).toEqual([4, 2]);
  });
  it('le bonus magique monte le toucher et la première ligne', () => {
    const h = paladin();
    h.armes[0]!.magique = 1;
    const a = calculer(h).armes['marteau']!;
    expect(a.toucher).toBe(7);
    expect(libelleDegats(a.lignes)).toBe('1d8 + 4 contondant + 1d6 foudre');
  });
  it('une correction l’emporte sur le calcul, et se retire', () => {
    const h = { ...paladin(), corrections: { pvMax: 50, 'arme.marteau.toucher': 8, 'comp.Survie': 4 } };
    const v = calculer(h);
    expect(v.pvMax).toBe(50);
    expect(v.armes['marteau']!.toucher).toBe(8);
    expect(v.comp['Survie']).toBe(4);
    expect(sansCorrection(h, 'pvMax')).toBe(44);
    expect(sansCorrection(h, 'comp.Survie')).toBe(1);
  });
  it('changer de classe règle les JS et la magie', () => {
    const h = appliquerClasse(nouveauHeros('x', new Date()), 'magicien');
    expect(h.jsMaitrise).toEqual(['int', 'sag']);
    expect(h.sorts).toBe(true);
    expect(h.caracSorts).toBe('int');
    expect(appliquerClasse(h, 'barbare').sorts).toBe(false);
  });
  it('une vieille fiche est complétée', () => {
    const h = normaliserHeros({ id: 'v', nom: 'Mira', carac: { for: 12 } as Heros['carac'] });
    expect(h.carac.dex).toBe(10);
    expect(h.carac.for).toBe(12);
    expect(h.armes).toEqual([]);
  });
});

describe('dégâts de plusieurs types', () => {
  it('un seul lancer, le détail par type, tout doublé au critique', () => {
    const lignes = calculer(paladin()).armes['marteau']!.lignes;
    const h = hasardAGraine(4);
    const l = lancerDegats('Marteau', lignes, h);
    expect(l.des).toHaveLength(2);
    expect(l.total).toBe(l.des[0]!.valeur + 3 + l.des[1]!.valeur);
    expect(l.detail).toBe(`${l.des[0]!.valeur + 3} contondant + ${l.des[1]!.valeur} foudre`);
    const c = lancerDegats('Marteau', lignes, h, true);
    expect(c.des).toHaveLength(4);
    expect(c.des.filter((d) => d.faces === 6)).toHaveLength(2);
  });
});

describe('points de vie', () => {
  it('les temporaires d’abord, jamais sous zéro', () => {
    const h = { ...paladin(), pv: { actuels: 20, temporaires: 5 } };
    expect(subirDegats(h, 3).pv).toEqual({ actuels: 20, temporaires: 2 });
    expect(subirDegats(h, 8).pv).toEqual({ actuels: 17, temporaires: 0 });
    expect(subirDegats(h, 100).pv).toEqual({ actuels: 0, temporaires: 0 });
  });
});

describe('la Compagnie en base', () => {
  const bases: BaseQuete[] = [];
  let n = 0;
  afterEach(async () => {
    await Promise.all(bases.splice(0).map((db) => db.delete()));
  });
  async function nouvelleBase() {
    const db = new BaseQuete(`heros-${n++}`);
    await db.open();
    bases.push(db);
    return db;
  }

  it('un héros neuf arrive avec tous ses PV ; un niveau gagné ajoute la différence', async () => {
    const db = await nouvelleBase();
    const h = await enregistrerHeros(db, paladin(1));
    expect(h.pv.actuels).toBe(12);
    await changerPv(db, h.id, -5);
    const blesse = (await lireHeros(db, h.id))!;
    expect(blesse.pv.actuels).toBe(7);
    const monte = await enregistrerHeros(db, { ...blesse, niveau: 2 });
    expect(monte.pv.actuels).toBe(7 + 8);
    expect((await changerPv(db, h.id, 100))!.pv.actuels).toBe(20);
  });

  it('ceux de la Compagnie d’abord, ceux au repos ensuite', async () => {
    const db = await nouvelleBase();
    const a = await enregistrerHeros(db, { ...creerHeros(new Date('2026-12-01')), nom: 'A', actif: false });
    const b = await enregistrerHeros(db, { ...creerHeros(new Date('2026-12-02')), nom: 'B' });
    expect((await listerHeros(db)).map((h) => h.id)).toEqual([b.id, a.id]);
  });
});

describe('armes : bonus par ligne, armes du SRD, anciennes fiches', () => {
  it('le marteau d’Emmanuel : 1d8 + 3 contondant et 1d6 + 2 foudre, sans le mod', () => {
    const h = paladin();
    h.armes[0]!.degats = [
      { nombre: 1, faces: 8, bonus: 3, type: 'contondant', plusMod: false },
      { nombre: 1, faces: 6, bonus: 2, type: 'foudre', plusMod: false },
    ];
    expect(libelleDegats(calculer(h).armes['marteau']!.lignes)).toBe('1d8 + 3 contondant + 1d6 + 2 foudre');
  });
  it('une arme du SRD remplit dés, type, caractéristique et propriétés', async () => {
    const { armes } = (await import('../data/armes.json')).default as { armes: ArmeSrd[] };
    expect(armes).toHaveLength(38);
    const h = paladin();
    const marteau = armeDepuisSrd(armes.find((a) => a.nom === 'Marteau de guerre')!, h, 'm');
    expect(marteau.carac).toBe('for');
    expect(marteau.notes).toContain('Polyvalente (1d10)');
    h.armes = [marteau];
    expect(libelleDegats(calculer(h).armes['m']!.lignes)).toBe('1d8 + 3 contondant');
    const rapiere = armeDepuisSrd(armes.find((a) => a.nom === 'Rapière')!, { ...h, carac: { ...h.carac, dex: 18 } }, 'r');
    expect(rapiere.carac).toBe('dex');
    expect(armeDepuisSrd(armes.find((a) => a.nom === 'Arc long')!, h, 'a').carac).toBe('dex');
    const sarbacane = armeDepuisSrd(armes.find((a) => a.nom === 'Sarbacane')!, h, 's');
    h.armes = [{ ...sarbacane, carac: 'dex' }];
    const lignes = calculer(h).armes['s']!.lignes;
    expect(lignes[0]!.formule).toBe('1');
    expect(lancerDegats('Sarbacane', lignes, hasardAGraine(1)).total).toBe(1);
  });
  it('une fiche de la 0.13 passe au nouveau format sans rien perdre', () => {
    const ancienne = {
      ...paladin(),
      armes: [
        {
          id: 'm', nom: 'Marteau', carac: 'for', maitrise: true, magique: 0,
          degats: [
            { des: '1d8', type: 'contondant', plusMod: true },
            { des: '2d6', type: 'foudre', plusMod: false },
          ],
        },
      ],
      corrections: { 'arme.m.1': 2, pvMax: 50 },
    } as unknown as Heros;
    const h = normaliserHeros(ancienne);
    expect(h.armes[0]!.degats).toEqual([
      { nombre: 1, faces: 8, bonus: 0, type: 'contondant', plusMod: true },
      { nombre: 2, faces: 6, bonus: 2, type: 'foudre', plusMod: false },
    ]);
    expect(h.corrections).toEqual({ pvMax: 50 });
  });
  it('4d6 : le plus faible est écarté', () => {
    const h = hasardAGraine(9);
    for (let i = 0; i < 100; i++) {
      const t = tirer4d6(h);
      const tries = [...t.des].sort((a, b) => a - b);
      expect(t.total).toBe(tries[1]! + tries[2]! + tries[3]!);
      expect(t.total).toBeGreaterThanOrEqual(3);
      expect(t.total).toBeLessThanOrEqual(18);
    }
  });
});
