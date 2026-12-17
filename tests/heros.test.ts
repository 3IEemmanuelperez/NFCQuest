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
  soigner,
  jetContreLaMort,
  reposLong,
  reposCourt,
  depenserDeVie,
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

const soignerH = (h: Heros, n: number) => soigner(h, n, calculer(h).pvMax);

describe('à terre, et la mort', () => {
  const h0 = () => ({ ...paladin(1), pv: { actuels: 5, temporaires: 0 } });
  it('tomber à 0 : en péril ; dégâts massifs : mort sur le coup', () => {
    expect(subirDegats(h0(), 7, 12).agonie).toEqual({ succes: 0, echecs: 0, etat: 'en-peril' });
    expect(subirDegats(h0(), 5 + 12, 12).agonie?.etat).toBe('mort');
  });
  it('touché à terre : un échec, deux sur un critique', () => {
    const a = subirDegats(h0(), 7, 12);
    expect(subirDegats(a, 3, 12).agonie?.echecs).toBe(1);
    expect(subirDegats(a, 3, 12, true).agonie?.echecs).toBe(2);
  });
  it('jets contre la mort : 10+ réussit, 1 compte double, 20 relève, trois de chaque', () => {
    let h = subirDegats(h0(), 7, 12);
    h = jetContreLaMort(h, 12).h;
    h = jetContreLaMort(h, 1).h;
    expect(h.agonie).toEqual({ succes: 1, echecs: 2, etat: 'en-peril' });
    expect(jetContreLaMort(h, 4).h.agonie?.etat).toBe('mort');
    expect(jetContreLaMort(jetContreLaMort(h, 15).h, 10).h.agonie?.etat).toBe('stabilise');
    const releve = jetContreLaMort(h, 20).h;
    expect(releve.pv.actuels).toBe(1);
    expect(releve.agonie).toBeUndefined();
  });
  it('un soin efface l’agonie ; un mort ne se soigne pas', () => {
    const a = subirDegats(h0(), 7, 12);
    expect(soignerH(a, 3).agonie).toBeUndefined();
    const mort = subirDegats(h0(), 40, 12);
    expect(soignerH(mort, 3).pv.actuels).toBe(0);
  });
});

describe('repos et dés de vie', () => {
  it('repos long : tout revient ; repos court : les capacités courtes', () => {
    const h: Heros = {
      ...paladin(5),
      pv: { actuels: 3, temporaires: 0 },
      desDeVieUtilises: 4,
      emplacementsUtilises: [3, 1],
      capacites: [
        { id: 'c', nom: 'Conduit divin', max: 2, restant: 0, recup: 'court' },
        { id: 'i', nom: 'Imposition des mains', max: 25, restant: 5, recup: 'long' },
      ],
    };
    const long = reposLong(h);
    expect(long.pv.actuels).toBe(44);
    expect(long.desDeVieUtilises).toBe(0);
    expect(long.emplacementsUtilises).toEqual([]);
    expect(long.capacites.map((c) => c.restant)).toEqual([2, 25]);
    const court = reposCourt(h);
    expect(court.capacites.map((c) => c.restant)).toEqual([2, 5]);
    expect(court.emplacementsUtilises).toEqual([3, 1]);
    const occultiste = { ...h, classe: 'occultiste', emplacementsUtilises: [0, 2] };
    expect(reposCourt(occultiste).emplacementsUtilises).toEqual([]);
  });
  it('un dé de vie rend le dé + Con, au moins 1', () => {
    const h = { ...paladin(5), pv: { actuels: 10, temporaires: 0 } };
    const r = depenserDeVie(h, 4);
    expect(r.soin).toBe(6);
    expect(r.h.pv.actuels).toBe(16);
    expect(calculer(r.h).desDeVieRestants).toBe(4);
    const faible = { ...h, carac: { ...h.carac, con: 6 } };
    expect(depenserDeVie(faible, 1).soin).toBe(1);
    expect(depenserDeVie({ ...h, desDeVieUtilises: 5 }, 6).soin).toBe(0);
  });
});

describe('armes magiques', () => {
  it('magique sans bonus : rien ne change aux nombres, mais elle est magique', () => {
    const h = paladin();
    h.armes[0]!.estMagique = true;
    const a = calculer(h).armes['marteau']!;
    expect(a.magique).toBe(true);
    expect(a.toucher).toBe(6);
    h.armes[0]!.estMagique = false;
    expect(calculer(h).armes['marteau']!.magique).toBe(false);
    h.armes[0]!.magique = 2;
    expect(calculer(h).armes['marteau']!.magique).toBe(true);
  });
});

describe('XP partagés dans la Compagnie', () => {
  const bases: BaseQuete[] = [];
  let n = 0;
  afterEach(async () => {
    await Promise.all(bases.splice(0).map((db) => db.delete()));
  });
  it('chaque combat se divise entre les héros présents ; la nuit réparatrice vaut un repos long', async () => {
    const { declarerQuete, traiterTap, noterCombat, accorderXpBonus } = await import('../src/domaine/jeu');
    const { xpDesHeros, niveauxCompagnie, reposDeLaNuit } = await import('../src/domaine/compagnie');
    const db = new BaseQuete(`xp-${n++}`);
    await db.open();
    bases.push(db);
    const a = await enregistrerHeros(db, { ...paladin(1), id: 'a', xpDepart: 0 });
    const b = await enregistrerHeros(db, { ...paladin(3), id: 'b', nom: 'Mira', xpDepart: 900 });
    await declarerQuete(db, 'Test', '', new Date('2026-12-01T08:00:00Z'));
    const t = await traiterTap(db, 'combat', new Date('2026-12-01T10:00:00Z'));
    await noterCombat(db, t.entreeId!, { adversaires: [], issue: 'victoire', xp: 301, herosIds: ['a', 'b'] });
    const t2 = await traiterTap(db, 'combat', new Date('2026-12-01T11:00:00Z'));
    await noterCombat(db, t2.entreeId!, { adversaires: [], issue: 'victoire', xp: 100, herosIds: ['b'] });
    await accorderXpBonus(db, 50, 'ruse', new Date('2026-12-01T12:00:00Z'), ['a', 'b']);
    const xp = await xpDesHeros(db);
    expect(xp.get('a')).toBe(150 + 25);
    expect(xp.get('b')).toBe(900 + 150 + 100 + 25);
    expect(await niveauxCompagnie(db)).toEqual([1, 3]);
    // Une nuit au camp, puis l'Aube : repos long.
    await changerPv(db, a.id, -10);
    await traiterTap(db, 'crepuscule', new Date('2026-12-01T20:00:00Z'));
    const { dormir, lireEtat } = await import('../src/domaine/jeu');
    const { journee } = await lireEtat(db);
    await dormir(db, (await db.entrees.toArray()).at(-1)!.id, 'abri');
    expect(journee).toBeDefined();
    await traiterTap(db, 'aube', new Date('2026-12-02T07:00:00Z'));
    expect(await reposDeLaNuit(db)).toEqual({
      sorte: 'long',
      heros: [
        { id: 'a', nom: 'Aldric', classe: 'paladin' },
        { id: 'b', nom: 'Mira', classe: 'paladin' },
      ],
    });
    expect((await lireHeros(db, a.id))!.pv.actuels).toBe(12);
    expect(await reposDeLaNuit(db)).toEqual({ sorte: 'aucun' });
    void b;
  });
});

describe('B4 : la CA se calcule avec l’équipement', () => {
  it('armures légère, intermédiaire, lourde, bouclier, objets magiques', async () => {
    const { possessionArmure, possessionBouclier, possessionObjet } = await import('../src/domaine/heros');
    const h = { ...paladin(), carac: { ...paladin().carac, dex: 16 } };
    expect(calculer(h).ca).toBe(13);
    const cuir = possessionArmure({ nom: 'Armure de cuir', categorie: 'legere', base: 11, force: 0, discretion: false }, 'a');
    expect(calculer({ ...h, possessions: [cuir] }).ca).toBe(14);
    const cuirasse = possessionArmure({ nom: 'Cuirasse', categorie: 'intermediaire', base: 14, force: 0, discretion: false }, 'b');
    expect(calculer({ ...h, possessions: [cuirasse] }).ca).toBe(16);
    const cotte = possessionArmure({ nom: 'Cotte de mailles', categorie: 'lourde', base: 16, force: 13, discretion: true }, 'c');
    const cape = { ...possessionObjet('d'), nom: 'Cape de protection', equipe: true, magique: true, bonusCa: 1, bonusJs: 1, harmonisation: true };
    const v = calculer({ ...h, possessions: [{ ...cotte, bonusCa: 1 }, possessionBouclier('e'), cape] });
    expect(v.ca).toBe(16 + 1 + 2 + 1);
    expect(v.caDetail).toEqual(['Cotte de mailles 16', 'Bouclier 2', 'Cotte de mailles +1', 'Cape de protection +1']);
    expect(v.alertes).toEqual(['Cotte de mailles\u00a0: désavantage aux tests de Discrétion.']);
    expect(v.js.sag).toBe(1 + 3 + 1);
    const faible = calculer({ ...h, carac: { ...h.carac, for: 10 }, possessions: [cotte] });
    expect(faible.alertes[0]).toContain('Force 13 requise');
    expect(calculer({ ...h, possessions: [{ ...cotte, equipe: false }] }).ca).toBe(13);
  });
  it('défense sans armure du Barbare et du Moine ; une ancienne CA devient une correction', () => {
    const b = { ...appliquerClasse(paladin(), 'barbare'), carac: { ...paladin().carac, dex: 14, con: 16 } };
    expect(calculer(b).ca).toBe(10 + 2 + 3);
    const m = { ...appliquerClasse(paladin(), 'moine'), carac: { ...paladin().carac, dex: 16, sag: 14 } };
    expect(calculer(m).ca).toBe(10 + 3 + 2);
    const ancien = normaliserHeros({ ...paladin(), ca: 18 } as Heros);
    expect(ancien.corrections['ca']).toBe(18);
    expect(calculer(ancien).ca).toBe(18);
    expect(normaliserHeros({ ...paladin(), ca: 10 } as Heros).corrections['ca']).toBeUndefined();
  });
});

describe('5.21.1 · un « mort » remonté au-dessus de 0 PV', () => {
  // Le paladin restait à 26/36 : une agonie « mort » restée sur la fiche bloquait soins, dégâts et repos.
  const fige = (): Heros => ({ ...paladin(), pv: { actuels: 26, temporaires: 0 }, agonie: { succes: 0, echecs: 3, etat: 'mort' } });

  it('se soigne, prend des coups et récupère tout au repos long', () => {
    const max = calculer(fige()).pvMax;
    expect(soigner(fige(), 5, max).pv.actuels).toBe(31);
    expect(subirDegats(fige(), 5, max).pv.actuels).toBe(21);
    expect(reposLong(fige()).pv.actuels).toBe(max);
  });

  it('la fiche relue oublie l’agonie au-dessus de 0 PV, pas à 0 PV', () => {
    expect(normaliserHeros(fige()).agonie).toBeUndefined();
    const vraimentMort = { ...fige(), pv: { actuels: 0, temporaires: 0 } };
    expect(normaliserHeros(vraimentMort).agonie?.etat).toBe('mort');
    expect(soigner(vraimentMort, 5, 36).pv.actuels).toBe(0);
    expect(reposLong(vraimentMort).pv.actuels).toBe(0);
  });

  it('par la base aussi : les soins de la fiche remontent les PV', async () => {
    const db = new BaseQuete('pv-fige');
    await db.heros.put(fige());
    const apres = await changerPv(db, 'p', 4);
    expect(apres?.pv.actuels).toBe(30);
    expect((await lireHeros(db, 'p'))?.pv.actuels).toBe(30);
    db.close();
  });
});
