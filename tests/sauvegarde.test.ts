import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { completerEntree, declarerQuete, lireEtat, toutesLesEntrees, traiterTap } from '../src/domaine/jeu';
import {
  derniereSauvegarde,
  enTexte,
  exporterSauvegarde,
  importerSauvegarde,
  lireSauvegarde,
  marquerSauvegarde,
  nomFichier,
  SauvegardeInvalide,
  sauvegardeConseillee,
} from '../src/donnees/sauvegarde';

const bases: BaseQuete[] = [];
let n = 0;
async function nouvelleBase(): Promise<BaseQuete> {
  const db = new BaseQuete(`sauvegarde-${n++}`);
  await db.open();
  bases.push(db);
  return db;
}
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});

function horloge(debut = '2026-12-01T08:00:00Z') {
  let t = new Date(debut).getTime();
  return () => new Date((t += 60_000));
}

/** Une partie de deux jours avec du texte, des accents et une journée ouverte. */
async function partie(db: BaseQuete) {
  const h = horloge();
  await declarerQuete(db, 'Le phare noir', 'Rallumer le phare « de Fort-Brume »', h());
  const r = await traiterTap(db, 'rencontre', h());
  await completerEntree(db, r.entreeId!, 'Maëlle — elle connaît le capitaine');
  await traiterTap(db, 'crepuscule', h());
  await traiterTap(db, 'aube', h());
  await traiterTap(db, 'route', h());
}

let source: BaseQuete;
beforeEach(async () => {
  source = await nouvelleBase();
});

describe('aller-retour export puis import', () => {
  it('une installation vide retrouve tout le journal et l’état exact', async () => {
    await partie(source);
    const texte = enTexte(await exporterSauvegarde(source, '0.3.0'));

    const vide = await nouvelleBase();
    await importerSauvegarde(vide, lireSauvegarde(texte, vide.verno));

    expect(await toutesLesEntrees(vide)).toEqual(await toutesLesEntrees(source));
    expect(await vide.journees.toArray()).toEqual(await source.journees.toArray());
    expect(await vide.quetes.toArray()).toEqual(await source.quetes.toArray());
    const etat = await lireEtat(vide);
    expect(etat.etat).toBe('E2');
    expect(etat.quete?.jourCourant).toBe(2);
    expect(etat.journee?.mode).toBe('en-route');
  });

  it('on peut continuer à jouer après une restauration', async () => {
    await partie(source);
    const vide = await nouvelleBase();
    await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
    const r = await traiterTap(vide, 'combat', new Date('2026-12-02T08:00:00Z'));
    expect(r.action.type).toBe('jalon');
    expect(await vide.entrees.count()).toBe((await source.entrees.count()) + 1);
  });

  it('l’import remplace les données existantes, sans mélange', async () => {
    await partie(source);
    const autre = await nouvelleBase();
    await declarerQuete(autre, 'Une autre histoire', '', new Date('2026-11-01T08:00:00Z'));
    await importerSauvegarde(autre, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), autre.verno));
    const titres = (await autre.quetes.toArray()).map((q) => q.titre);
    expect(titres).toEqual(['Le phare noir']);
  });

  it('l’import efface l’anti-doublon et le badge en attente', async () => {
    await partie(source);
    const texte = enTexte(await exporterSauvegarde(source, 'x'));
    await importerSauvegarde(source, lireSauvegarde(texte, source.verno));
    expect(await source.meta.get('dernierTap')).toBeUndefined();
    expect(await source.meta.get('enAttente')).toBeUndefined();
  });
});

describe('vérification du fichier', () => {
  it('refuse un fichier qui n’est pas du JSON', () => {
    expect(() => lireSauvegarde('bonjour', 1)).toThrow(SauvegardeInvalide);
  });

  it('refuse un JSON qui n’est pas une sauvegarde', () => {
    expect(() => lireSauvegarde('{"nom":"x"}', 1)).toThrow(/pas une sauvegarde/);
  });

  it('refuse une sauvegarde venue d’une version plus récente', async () => {
    const s = await exporterSauvegarde(source, 'x');
    expect(() => lireSauvegarde(JSON.stringify({ ...s, version: 99 }), 1)).toThrow(/plus récente/);
    expect(() => lireSauvegarde(JSON.stringify({ ...s, schema: 99 }), 1)).toThrow(/plus récente/);
  });

  it('refuse une sauvegarde abîmée', async () => {
    const s = await exporterSauvegarde(source, 'x');
    expect(() => lireSauvegarde(JSON.stringify({ ...s, entrees: 'rien' }), source.verno)).toThrow(/abîmée/);
    expect(() => lireSauvegarde(JSON.stringify({ ...s, quetes: [{ titre: 'sans id' }] }), source.verno)).toThrow(
      /abîmée/,
    );
  });

  it('accepte une sauvegarde vide (aucune partie)', async () => {
    const s = await exporterSauvegarde(source, 'x');
    expect(lireSauvegarde(enTexte(s), source.verno).entrees).toEqual([]);
  });
});

describe('rappel de sauvegarde', () => {
  it('rien à protéger : pas de rappel', async () => {
    expect(await sauvegardeConseillee(source)).toBe(false);
  });

  it('jamais sauvegardé : rappel', async () => {
    await partie(source);
    expect(await sauvegardeConseillee(source)).toBe(true);
  });

  it('sauvegardé il y a 2 jours : pas de rappel ; il y a 4 jours : rappel', async () => {
    await partie(source);
    await marquerSauvegarde(source, new Date('2026-12-01T08:00:00Z'));
    expect(await sauvegardeConseillee(source, new Date('2026-12-03T08:00:00Z'))).toBe(false);
    expect(await sauvegardeConseillee(source, new Date('2026-12-05T08:00:00Z'))).toBe(true);
  });

  it('après une restauration, la date de la sauvegarde fait foi', async () => {
    await partie(source);
    const s = await exporterSauvegarde(source, 'x', new Date('2026-12-01T20:00:00Z'));
    const vide = await nouvelleBase();
    await importerSauvegarde(vide, lireSauvegarde(enTexte(s), vide.verno));
    expect((await derniereSauvegarde(vide))?.toISOString()).toBe('2026-12-01T20:00:00.000Z');
  });
});

it('une sauvegarde de la V0 (schéma 1) est mise à niveau à l’import', async () => {
  const v0 = {
    format: 'nfcquest-sauvegarde',
    version: 1,
    schema: 1,
    app: '0.3.0',
    creeLe: '2026-12-01T10:00:00.000Z',
    quetes: [{ id: 'q1', titre: 'Le phare noir', objectif: '', statut: 'active', debut: '2026-12-01T08:00:00.000Z', jourCourant: 1 }],
    journees: [{ id: 'j1', queteId: 'q1', numero: 1, ouverte: false, moment: 'soir', mode: 'indetermine', ouverteLe: '2026-12-01T08:00:00.000Z' }],
    entrees: [],
  };
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(JSON.stringify(v0), vide.verno));
  const [q] = await vide.quetes.toArray();
  expect(q?.saison).toBe('hiver');
  expect(q?.climat).toBe('tempere');
  // La partie continue : l'Aube ouvre le jour 2 avec une météo.
  await traiterTap(vide, 'aube', new Date('2026-12-02T08:00:00Z'));
  expect((await lireEtat(vide)).journee?.meteo).toBeDefined();
});

it('nom de fichier daté', () => {
  expect(nomFichier(new Date(2026, 11, 1, 9, 5))).toBe('questaria-2026-12-01-0905.json');
});

it('le carnet de lieux fait l’aller-retour de la sauvegarde', async () => {
  const { arriver } = await import('../src/domaine/jeu');
  await partie(source);
  const l = await traiterTap(source, 'lieu', new Date('2026-12-01T12:00:00Z'));
  await arriver(source, l.entreeId!, { nouveau: { nom: 'Gué-du-Loup', type: 'village', eau: true } }, false);
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await vide.lieux.toArray()).toEqual(await source.lieux.toArray());
});

it('le carnet de PNJ fait l’aller-retour de la sauvegarde', async () => {
  const { rencontrer } = await import('../src/domaine/jeu');
  await partie(source);
  const r = await traiterTap(source, 'rencontre', new Date('2026-12-01T12:00:00Z'));
  await rencontrer(source, r.entreeId!, { nouveau: { nom: 'Thorgrim', peuple: 'nain', genre: 'm' } });
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await vide.pnjs.toArray()).toEqual(await source.pnjs.toArray());
});

it('combats et XP bonus font l’aller-retour de la sauvegarde', async () => {
  const { noterCombat, accorderXpBonus, xpTotal } = await import('../src/domaine/jeu');
  await partie(source);
  const c = await traiterTap(source, 'combat', new Date('2026-12-01T12:00:00Z'));
  await noterCombat(source, c.entreeId!, { adversaires: [{ nom: 'loups', fp: '1/4', nombre: 2 }], issue: 'victoire', xp: 100 });
  await accorderXpBonus(source, 50, 'ruse');
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await xpTotal(vide)).toBe(150);
});

it('inventaire, indices et bourse font l’aller-retour de la sauvegarde', async () => {
  const { ajouterTrouvaille, lireBourse, listerObjets } = await import('../src/domaine/jeu');
  await partie(source);
  const t = await traiterTap(source, 'trouvaille', new Date('2026-12-01T12:00:00Z'));
  await ajouterTrouvaille(source, t.entreeId!, { type: 'objet', nom: 'corde', sorte: 'equipement', quantite: 1 });
  await ajouterTrouvaille(source, t.entreeId!, { type: 'pieces', pieces: { po: 5, pa: 0, pc: 0 } });
  await ajouterTrouvaille(source, t.entreeId!, { type: 'indice', texte: 'une plume noire' });
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await listerObjets(vide)).toHaveLength(1);
  expect(await lireBourse(vide)).toEqual({ po: 5, pa: 0, pc: 0 });
  expect(await vide.indices.count()).toBe(1);
});

it('les fils font l’aller-retour de la sauvegarde', async () => {
  const { ouvrirFil } = await import('../src/domaine/jeu');
  await partie(source);
  const f = await traiterTap(source, 'fil', new Date('2026-12-01T12:00:00Z'));
  await ouvrirFil(source, f.entreeId!, { titre: 'Une dette', nature: 'dette', pnjIds: [], lieuIds: [], indiceIds: [] });
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await vide.fils.toArray()).toEqual(await source.fils.toArray());
});

it('la Compagnie fait l’aller-retour de la sauvegarde', async () => {
  const { creerHeros, enregistrerHeros } = await import('../src/domaine/compagnie');
  await partie(source);
  await enregistrerHeros(source, { ...creerHeros(), nom: 'Aldric' });
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await vide.heros.toArray()).toEqual(await source.heros.toArray());
});

it('les univers et les créatures du joueur font l’aller-retour de la sauvegarde', async () => {
  const { enregistrerUnivers, enregistrerCreature, nouvelleSaisie } = await import('../src/domaine/univers');
  await partie(source);
  await enregistrerUnivers(source, { id: 'u1', nom: 'Héros & Dragons', couleur: '#4f8fc0', creeLe: '2026-12-02' });
  await enregistrerCreature(source, 'perso-1', { ...nouvelleSaisie('u1'), nom: 'Vouivre des brumes' });
  const vide = await nouvelleBase();
  await importerSauvegarde(vide, lireSauvegarde(enTexte(await exporterSauvegarde(source, 'x')), vide.verno));
  expect(await vide.univers.toArray()).toEqual(await source.univers.toArray());
  expect(await vide.creatures.toArray()).toEqual(await source.creatures.toArray());
});
