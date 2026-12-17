import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  aventureEnCours,
  demarrerAventure,
  engagerRencontre,
  lieuAuCarnet,
  lieuxPrepares,
  lireAnnonces,
  nouvelleAventure,
  objectifAtteint,
  pnjAuCarnet,
  pnjsPrepares,
  rencontresPreparees,
  retirerAnnonce,
  terminerAventure,
  trouvaillesPreparees,
  trouverPrepare,
  verifierAventure,
  type Aventure,
} from '../src/domaine/aventure';
import { enregistrerHeros, xpDesHeros } from '../src/domaine/compagnie';
import { nouveauHeros } from '../src/domaine/heros';
import { arriver, lireBourse, noterCombat, rencontrer, traiterTap } from '../src/domaine/jeu';
import { exporterAventure, importerAventure, lireFichierAventure, nomFichierAventure } from '../src/domaine/partageAventure';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});

const T0 = new Date('2026-12-05T09:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);

/** Trois chapitres : le col (deux suites : la tour, déclenchée en y arrivant, ou la fuite) ; la tour ; la fin. */
function laDette(): Aventure {
  const a = nouvelleAventure(T0);
  const [c1] = a.chapitres;
  return {
    ...a,
    id: 'dette',
    titre: 'La dette du passeur',
    auteur: 'Emmanuel',
    accroche: 'Un messager ne revient pas.',
    introduction: 'Maître Corvin t’attend au bac.',
    objectif: 'Retrouver le messager',
    chapitres: [
      {
        ...c1!,
        id: 'c1',
        titre: 'Le col',
        texte: 'La brume tombe sur le col.',
        objectif: 'Trouver la piste du messager',
        recompense: { xp: 100, po: 5 },
        suites: [
          { id: 's1', vers: 'c2', libelle: 'Il trouve la tour', declencheur: { sorte: 'lieu', id: 'tour' } },
          { id: 's2', vers: 'c3', libelle: 'Il rebrousse chemin' },
        ],
      },
      {
        id: 'c2',
        titre: 'La tour',
        texte: 'Des loups gardent l’entrée.',
        objectif: 'Entrer dans la tour',
        suites: [{ id: 's3', vers: 'c3', libelle: 'Les loups sont vaincus', declencheur: { sorte: 'rencontre', id: 'loups' } }],
      },
      { id: 'c3', titre: 'Le retour', texte: 'Corvin paie sa dette.', objectif: '', suites: [], recompense: { xp: 50 } },
    ],
    lieux: [
      { id: 'tour', nom: 'La tour grise', type: 'ruines', eau: false, description: 'Une tour fendue en deux.' },
      { id: 'caverne', nom: 'La caverne', type: 'souterrain', eau: true, description: 'Humide.', chapitreId: 'c2' },
    ] as Aventure['lieux'],
    pnjs: [{ id: 'corvin', nom: 'Maître Corvin', description: 'Un vieux passeur aux yeux pâles.' }],
    fils: [
      { id: 'f1', titre: 'Le messager disparu', nature: 'mystere', description: 'Où est-il ?' },
      { id: 'f2', titre: 'Les loups', nature: 'menace', chapitreId: 'c2', horloge: 4 },
    ] as Aventure['fils'],
    indices: [{ id: 'sceau', texte: 'Un sceau brisé', description: 'Les armes de Corvin.', lieuId: 'tour' }],
    tresors: [{ id: 'bourse', nom: '', sorte: 'equipement', quantite: 1, pieces: { po: 12, pa: 0, pc: 0 }, description: 'Une bourse oubliée.' }] as Aventure['tresors'],
    rencontres: [{ id: 'loups', nom: 'Les loups de la tour', description: 'Trois loups.', adversaires: [{ creatureId: 'loup', nom: 'Loup', nombre: 3 }], chapitreId: 'c2' }],
  };
}

async function monde() {
  const db = new BaseQuete(`aventure-${n++}`);
  await db.open();
  bases.push(db);
  const h = await enregistrerHeros(db, { ...nouveauHeros('aldric', T0), nom: 'Aldric' });
  await db.aventures.put(laDette());
  return { db, h };
}

describe('écrire une aventure', () => {
  it('l’atelier signale les oublis', () => {
    const a = laDette();
    expect(verifierAventure(a)).toEqual([]);
    a.chapitres.push({ id: 'perdu', titre: 'Perdu', texte: '', objectif: '', suites: [{ id: 'x', vers: 'nulle-part', libelle: '' }] });
    const avis = verifierAventure(a);
    expect(avis.some((x) => x.includes('«\u00a0Perdu\u00a0» n’est atteint'))).toBe(true);
    expect(avis.some((x) => x.includes('chapitre effacé'))).toBe(true);
  });
});

describe('jouer une aventure', () => {
  it('le départ : une quête, le chapitre 1, ses annonces et son fil', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    const e = (await aventureEnCours(db))!;
    expect(e.quete.titre).toBe('La dette du passeur');
    expect(e.quete.objectif).toBe('Retrouver le messager');
    expect(e.chapitre.id).toBe('c1');
    expect((await lireAnnonces(db)).map((a) => a.sorte)).toEqual(['introduction', 'chapitre', 'fil']);
    expect((await db.fils.toArray()).map((f) => f.titre)).toEqual(['Le messager disparu']); // f2 attend le chapitre 2
    await retirerAnnonce(db);
    expect(await lireAnnonces(db)).toHaveLength(2);
  });

  it('rien d’un chapitre futur n’apparaît ; arriver à la tour la révèle et ouvre le chapitre 2', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    await db.meta.delete('annoncesAventure');
    expect((await lieuxPrepares(db)).map((l) => l.el.id)).toEqual(['tour']);
    expect(await rencontresPreparees(db)).toEqual([]);

    const t = await traiterTap(db, 'lieu', plus(10));
    const lieuId = (await lieuAuCarnet(db, 'tour', plus(10)))!;
    await arriver(db, t.entreeId!, { lieuId }, true, plus(10));

    const e = (await aventureEnCours(db))!;
    expect(e.chapitre.id).toBe('c2');
    expect(e.qa.parcours).toEqual(['c1', 'c2']);
    const annonces = await lireAnnonces(db);
    expect(annonces[0]).toMatchObject({ sorte: 'lieu', titre: 'La tour grise', texte: 'Une tour fendue en deux.' });
    expect(annonces[1]).toMatchObject({ sorte: 'chapitre', titre: 'Chapitre 2 : La tour' });
    // La récompense du chapitre 1 : 100 XP, 5 po.
    expect((await xpDesHeros(db)).get(h.id)).toBe(100);
    expect((await lireBourse(db)).po).toBe(5);
    // Le chapitre 2 ouvre son fil, sa caverne, ses loups.
    expect((await db.fils.toArray()).map((f) => f.titre).sort()).toEqual(['Le messager disparu', 'Les loups']);
    expect((await lieuxPrepares(db)).map((l) => l.el.id)).toEqual(['tour', 'caverne']);
    expect((await rencontresPreparees(db)).map((r) => r.id)).toEqual(['loups']);
  });

  it('indices et trésors se trouvent là où ils sont, une seule fois', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    // Hors de la tour : la bourse (n'importe où), pas le sceau.
    expect((await trouvaillesPreparees(db)).map((t) => t.el.id)).toEqual(['bourse']);
    const t = await traiterTap(db, 'trouvaille', plus(5));
    await trouverPrepare(db, t.entreeId!, (await trouvaillesPreparees(db))[0]!, plus(5));
    expect((await lireBourse(db)).po).toBe(12);
    expect(await trouvaillesPreparees(db)).toEqual([]);
    // À la tour : le sceau.
    const l = await traiterTap(db, 'lieu', plus(10));
    await arriver(db, l.entreeId!, { lieuId: (await lieuAuCarnet(db, 'tour'))! }, true, plus(10));
    const ici = await trouvaillesPreparees(db);
    expect(ici.map((x) => x.el.id)).toEqual(['sceau']);
    const t2 = await traiterTap(db, 'trouvaille', plus(20));
    await trouverPrepare(db, t2.entreeId!, ici[0]!, plus(20));
    expect((await db.indices.toArray()).map((i) => [i.texte, i.prepare])).toEqual([['Un sceau brisé', 'sceau']]);
    expect((await lireAnnonces(db)).some((a) => a.texte === 'Les armes de Corvin.')).toBe(true);
  });

  it('un PNJ préparé : au carnet une seule fois, révélé à la première rencontre', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    await db.meta.delete('annoncesAventure');
    expect((await pnjsPrepares(db)).map((p) => p.el.nom)).toEqual(['Maître Corvin']);
    const t = await traiterTap(db, 'rencontre', plus(5));
    const id = (await pnjAuCarnet(db, 'corvin'))!;
    expect(await pnjAuCarnet(db, 'corvin')).toBe(id);
    await rencontrer(db, t.entreeId!, { pnjId: id }, plus(5));
    expect((await lireAnnonces(db)).map((a) => a.texte)).toEqual(['Un vieux passeur aux yeux pâles.']);
    const t2 = await traiterTap(db, 'rencontre', plus(60));
    await rencontrer(db, t2.entreeId!, { pnjId: id }, plus(60));
    expect(await lireAnnonces(db)).toHaveLength(1); // pas deux fois
  });

  it('gagner la rencontre préparée ouvre la fin ; terminer donne la dernière récompense et clôt la quête', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    const l = await traiterTap(db, 'lieu', plus(10));
    await arriver(db, l.entreeId!, { lieuId: (await lieuAuCarnet(db, 'tour'))! }, true, plus(10));
    // Une défaite ne compte pas.
    await engagerRencontre(db, 'loups');
    const c = await traiterTap(db, 'combat', plus(20));
    await noterCombat(db, c.entreeId!, { adversaires: [{ nom: 'Loup', nombre: 3, fp: '1/4' }], issue: 'fuite-heros', xp: 0 }, plus(20));
    expect((await aventureEnCours(db))!.chapitre.id).toBe('c2');
    await engagerRencontre(db, 'loups');
    const c2 = await traiterTap(db, 'combat', plus(40));
    await noterCombat(db, c2.entreeId!, { adversaires: [{ nom: 'Loup', nombre: 3, fp: '1/4' }], issue: 'victoire', xp: 150 }, plus(40));
    const e = (await aventureEnCours(db))!;
    expect(e.chapitre.id).toBe('c3');
    expect(await rencontresPreparees(db)).toEqual([]);
    expect((await lireAnnonces(db)).at(-1)).toMatchObject({ sorte: 'fin' });
    await terminerAventure(db, plus(50));
    expect(await aventureEnCours(db)).toBeUndefined();
    const q = (await db.quetes.toArray())[0]!;
    expect(q.statut).toBe('accomplie');
    expect(q.aventure?.finie).toBe(true);
    expect((await xpDesHeros(db)).get(h.id)).toBe(100 + 150 + 50);
  });

  it('le joueur choisit la suite quand il atteint l’objectif', async () => {
    const { db, h } = await monde();
    await demarrerAventure(db, 'dette', { herosIds: [h.id] }, T0);
    await objectifAtteint(db, 's2', plus(5));
    expect((await aventureEnCours(db))!.chapitre.id).toBe('c3');
  });

  it('avec les prétirés de l’auteur', async () => {
    const { db } = await monde();
    const a = laDette();
    a.pretires = [{ ...nouveauHeros('p1', T0), nom: 'Ysolde' }];
    await db.aventures.put(a);
    await demarrerAventure(db, 'dette', { pretires: true }, T0);
    const e = (await aventureEnCours(db))!;
    const heros = await db.heros.bulkGet(e.quete.herosIds!);
    expect(heros.map((x) => x?.nom)).toEqual(['Ysolde']);
    expect(heros[0]!.id).not.toBe('p1'); // une copie : rejouer l'aventure redonne des prétirés neufs
  });
});

describe('partager une aventure', () => {
  it('un fichier .questaria, relu et importé à l’identique', async () => {
    const { db } = await monde();
    const f = await exporterAventure(db, 'dette');
    expect(nomFichierAventure(f.aventure)).toBe('la-dette-du-passeur.questaria');
    const autre = new BaseQuete(`aventure-${n++}`);
    await autre.open();
    bases.push(autre);
    const lu = lireFichierAventure(JSON.stringify(f));
    const a = await importerAventure(autre, lu, plus(1));
    expect(a.importeeLe).toBe(plus(1).toISOString());
    expect(a.chapitres.map((c) => c.titre)).toEqual(['Le col', 'La tour', 'Le retour']);
    expect(verifierAventure(a)).toEqual([]);
  });
  it('refuse ce qui n’est pas une aventure', () => {
    expect(() => lireFichierAventure('{"format":"autre"}')).toThrow('pas une aventure');
    expect(() => lireFichierAventure('pas du json')).toThrow('pas une aventure');
  });
});

describe('l’aventure d’exemple', () => {
  it('se lit, tient debout, et n’utilise que des valeurs connues de l’app', async () => {
    const brut = (await import('../data/aventure-exemple.json')).default;
    const { aventure: a } = lireFichierAventure(JSON.stringify(brut));
    expect(verifierAventure(a)).toEqual([]);
    const { chargerBestiaire } = await import('../src/domaine/bestiaire');
    const b = await chargerBestiaire();
    for (const r of a.rencontres) for (const x of r.adversaires) expect(b.creatures.some((c) => c.id === x.creatureId)).toBe(true);
    const { TYPES_LIEU } = await import('../src/domaine/lieux');
    const { PEUPLES, ATTITUDES } = await import('../src/domaine/pnj');
    const { NATURES } = await import('../src/domaine/fils');
    const { SORTES } = await import('../src/domaine/trouvailles');
    for (const l of a.lieux) expect(TYPES_LIEU).toContain(l.type);
    for (const p of a.pnjs) {
      if (p.peuple) expect(PEUPLES).toContain(p.peuple);
      if (p.attitude) expect(ATTITUDES).toContain(p.attitude);
    }
    for (const f of a.fils) expect(NATURES).toContain(f.nature);
    for (const t of a.tresors) expect(SORTES).toContain(t.sorte);
    const ids = new Set([...a.chapitres.map((c) => c.id)]);
    for (const el of [...a.lieux, ...a.pnjs, ...a.fils, ...a.indices, ...a.tresors, ...a.rencontres]) if (el.chapitreId) expect(ids.has(el.chapitreId)).toBe(true);
  });
});
