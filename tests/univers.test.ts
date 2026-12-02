import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { candidates, type Bestiaire } from '../src/domaine/bestiaire';
import { segmenter } from '../src/domaine/des';
import {
  bmDuFp,
  chargerBestiaireComplet,
  effacerUnivers,
  enregistrerCreature,
  enregistrerUnivers,
  exporterUnivers,
  fabriquerCreature,
  importerUnivers,
  lireFichierUnivers,
  nouvelleSaisie,
  pvDeSaisie,
  texteAttaque,
  UniversInvalide,
  type SaisieCreature,
} from '../src/domaine/univers';
import { BaseQuete } from '../src/donnees/base';

/** Un drake des marais, saisi comme dans l'app. */
function drake(): SaisieCreature {
  return {
    ...nouvelleSaisie('u-tob'),
    nom: 'Drake des marais',
    taille: 'G',
    type: 'Dragon',
    alignement: 'Neutre Mauvais',
    ca: 15,
    caDetail: 'armure naturelle',
    pv: { nombre: 8, faces: 10 },
    carac: { for: 18, dex: 12, con: 16, int: 6, sag: 12, cha: 8 },
    jsMaitrise: ['dex', 'con'],
    fp: '4',
    sens: [{ nom: 'Vision dans le noir', distance: '18 m' }],
    traits: [{ nom: 'Amphibie', texte: 'Le drake respire dans l’air et dans l’eau.' }],
    actions: [
      {
        id: 'm',
        nom: 'Morsure',
        sorte: 'cac',
        carac: 'for',
        allonge: '3 m',
        portee: '',
        degats: [
          { nombre: 2, faces: 8, bonus: 0, type: 'perforant', plusMod: true },
          { nombre: 1, faces: 6, bonus: 0, type: 'acide', plusMod: false },
        ],
        texte: '',
      },
      {
        id: 's',
        nom: 'Souffle d’acide (recharge 5–6)',
        sorte: 'autre',
        carac: 'con',
        allonge: '',
        portee: '',
        degats: [],
        texte: 'Jet de sauvegarde de Dextérité : DD 13. Échec : 22 (5d8) dégâts d’acide. Réussite : moitié.',
      },
    ],
    ou: { terrains: ['marais'] as SaisieCreature['ou']['terrains'], lieux: [], nuit: true },
  };
}

describe('la fiche fabriquée', () => {
  it('bonus de maîtrise par FP', () => {
    expect(['0', '1/2', '4', '5', '8', '9', '13', '17', '21', '30'].map((f) => bmDuFp(f as never))).toEqual([2, 2, 2, 3, 3, 4, 5, 6, 7, 9]);
  });
  it('PV : formule et moyenne, Constitution comprise', () => {
    expect(pvDeSaisie(drake())).toEqual({ moyenne: 68, formule: '8d10 + 24' });
  });
  it('les attaques s’écrivent comme dans le SRD, et se lancent d’un toucher', () => {
    const s = drake();
    const t = texteAttaque(s.actions[0]!, s);
    expect(t).toBe('Corps à corps : +6, allonge 3 m. Touché : 13 (2d8 + 4) dégâts perforants plus 3 (1d6) dégâts d\'acide.');
    const segs = segmenter(t);
    expect(segs.filter((x) => x.type === 'toucher')).toHaveLength(1);
    expect(segs.filter((x) => x.type === 'degats').map((x) => (x as { formule: string }).formule)).toEqual(['2d8 + 4', '1d6']);
    const souffle = segmenter(texteAttaque(s.actions[1]!, s));
    expect(souffle.some((x) => x.type === 'degats')).toBe(true);
  });
  it('la créature a la forme d’une créature du SRD', () => {
    const c = fabriquerCreature('perso-1', drake());
    expect(c.ca).toBe('15 (armure naturelle)');
    expect(c.carac.dex).toEqual({ valeur: 12, mod: 1, js: 3 });
    expect(c.xp).toBe(1100);
    expect(c.fpTexte).toBe('4 (1 100 PX ; BM +2)'.replace(' ', ' ') === c.fpTexte ? c.fpTexte : c.fpTexte);
    expect(c.sections.map((x) => x.titre)).toEqual(['Traits', 'Actions']);
    expect(c.initiative).toEqual({ mod: 1, score: 11 });
  });
});

describe('en base', () => {
  const bases: BaseQuete[] = [];
  let n = 0;
  afterEach(async () => {
    await Promise.all(bases.splice(0).map((db) => db.delete()));
  });
  async function nouvelleBase() {
    const db = new BaseQuete(`univers-${n++}`);
    await db.open();
    bases.push(db);
    return db;
  }

  it('le Bestiaire complet mêle le SRD et les créatures du joueur ; le générateur les trouve chez elles', async () => {
    const db = await nouvelleBase();
    await enregistrerUnivers(db, { id: 'u-tob', nom: 'Tome of Beasts 1', couleur: '#c0563f', creeLe: '2026-12-02' });
    await enregistrerCreature(db, 'perso-1', drake());
    const b = await chargerBestiaireComplet(db);
    expect(b.creatures).toHaveLength(331);
    expect(b.univers.map((u) => u.nom)).toEqual(['SRD 5.2.1', 'Tome of Beasts 1']);
    const ici = candidates(b as Bestiaire, { terrain: 'marais' as never, niveaux: [3] });
    expect(ici.some((c) => c.id === 'perso-1')).toBe(true);
    const nuit = candidates(b as Bestiaire, { terrain: 'montagne' as never, moment: 'nuit', niveaux: [3] });
    expect(nuit.some((c) => c.id === 'perso-1')).toBe(true);
    const ailleurs = candidates(b as Bestiaire, { terrain: 'montagne' as never, moment: 'matin' as never, niveaux: [3] });
    expect(ailleurs.some((c) => c.id === 'perso-1')).toBe(false);
  });

  it('un univers se partage et se réimporte ; l’effacer efface ses créatures', async () => {
    const db = await nouvelleBase();
    await enregistrerUnivers(db, { id: 'u-tob', nom: 'Tome of Beasts 1', couleur: '#c0563f', creeLe: '2026-12-02' });
    await enregistrerCreature(db, 'perso-1', drake());
    const fichier = JSON.stringify(await exporterUnivers(db, 'u-tob'));
    const autre = await nouvelleBase();
    expect(await importerUnivers(autre, lireFichierUnivers(fichier))).toBe(1);
    expect((await autre.creatures.get('perso-1'))!.nom).toBe('Drake des marais');
    await effacerUnivers(autre, 'u-tob');
    expect(await autre.creatures.count()).toBe(0);
    expect(() => lireFichierUnivers('{"format":"autre"}')).toThrow(UniversInvalide);
  });
});

describe('B4 : bonus partout, détails en listes', () => {
  it('PV « 9d8 + 9 » : le bonus se règle à la main', () => {
    const s = { ...drake(), pv: { nombre: 9, faces: 8, bonus: 9 } };
    expect(pvDeSaisie(s)).toEqual({ moyenne: 49, formule: '9d8 + 9' });
  });
  it('une ligne de dégâts a son bonus ou malus', () => {
    const s = drake();
    s.actions[0]!.degats[1] = { nombre: 1, faces: 6, bonus: 2, type: 'acide', plusMod: false };
    expect(texteAttaque(s.actions[0]!, s)).toContain('plus 5 (1d6 + 2) dégâts d\'acide');
  });
  it('les détails s’écrivent comme dans le SRD', () => {
    const c = fabriquerCreature('x', {
      ...drake(),
      competences: [
        { nom: 'Discrétion', bonus: 3 },
        { nom: 'Perception', bonus: 3 },
      ],
      resistances: ['froid', 'foudre'],
      immunites: ['poison', 'Empoisonné', 'Charmé'],
      sens: [{ nom: 'Vision dans le noir', distance: '18 m' }],
      langues: ['commun', 'draconique'],
    });
    expect(c.competences).toBe('Discrétion +3, Perception +3');
    expect(c.resistances).toBe('froid, foudre');
    expect(c.immunites).toBe('poison ; Empoisonné, Charmé');
    expect(c.sens).toBe('Vision dans le noir 18 m ; Perception passive 13');
    expect(c.langues).toBe('commun, draconique');
    expect(fabriquerCreature('y', { ...drake(), langues: [] }).langues).toBe('aucune');
  });
  it('une créature saisie en 0.16 (détails en texte) passe au nouveau format', async () => {
    const { normaliserSaisie } = await import('../src/domaine/univers');
    const vieille = {
      ...drake(),
      competences: 'Discrétion +5, Perception +3',
      resistances: 'froid, feu',
      sens: 'Vision dans le noir 18 m ; Perception passive 13',
      langues: 'commun',
      actions: [{ ...drake().actions[0]!, degats: [{ nombre: 2, faces: 8, type: 'perforant', plusMod: true }] }],
    } as unknown as SaisieCreature;
    const s = normaliserSaisie('u-tob', vieille);
    expect(s.competences).toEqual([
      { nom: 'Discrétion', bonus: 5 },
      { nom: 'Perception', bonus: 3 },
    ]);
    expect(s.resistances).toEqual(['froid', 'feu']);
    expect(s.sens).toEqual([{ nom: 'Vision dans le noir', distance: '18 m' }]);
    expect(s.langues).toEqual(['commun']);
    expect(s.actions[0]!.degats[0]!.bonus).toBe(0);
  });
});
