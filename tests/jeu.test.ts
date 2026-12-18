import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  cloreQuete,
  completerEntree,
  declarerQuete,
  dernieresEntrees,
  lireEtat,
  noterHorsQuete,
  ouvrirJournee,
  precedemment,
  toutesLesEntrees,
  traiterTap,
} from '../src/domaine/jeu';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`test-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

/** Une horloge de test : chaque appel avance d'une minute. */
function horloge(debut = '2026-12-01T08:00:00Z') {
  let t = new Date(debut).getTime();
  return () => new Date((t += 60_000));
}

describe('une quête de deux jours', () => {
  it('Aube, quête, Crépuscule, Aube\u00a0: jour 2 avec le résumé de la veille', async () => {
    const h = horloge();
    expect((await lireEtat(db)).etat).toBe('E0');

    const tap1 = await traiterTap(db, 'aube', h());
    expect(tap1.action.type).toBe('declarer-quete');
    expect(await toutesLesEntrees(db)).toHaveLength(0);

    await declarerQuete(db, 'Le phare noir', 'Rallumer le phare', h());
    let etat = await lireEtat(db);
    expect(etat.etat).toBe('E2');
    expect(etat.quete?.jourCourant).toBe(1);

    const rencontre = await traiterTap(db, 'rencontre', h());
    expect(rencontre.action.type).toBe('jalon');
    const soir = await traiterTap(db, 'crepuscule', h());
    expect(soir.action.type).toBe('fermer-journee');
    expect((await lireEtat(db)).etat).toBe('E1');

    const matin = await traiterTap(db, 'aube', h());
    expect(matin.action.type).toBe('ouvrir-journee');
    etat = await lireEtat(db);
    expect(etat.etat).toBe('E2');
    expect(etat.quete?.jourCourant).toBe(2);

    const veille = (await precedemment(db)).map((e) => e.resume);
    expect(veille).toEqual([
      'Aube\u00a0: jour 1 — début de la quête «\u00a0Le phare noir\u00a0»',
      'Rencontre',
      'Crépuscule\u00a0: fin du jour 1',
    ]);
  });

  it('Aube pendant une journée ouverte\u00a0: rien ne change', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const avant = await toutesLesEntrees(db);
    const tap = await traiterTap(db, 'aube', h());
    expect(tap.action.type).toBe('afficher-etat');
    expect(await toutesLesEntrees(db)).toHaveLength(avant.length);
  });
});

describe('anti-doublon', () => {
  it('le même badge deux fois en moins de 10 s ne crée qu’une entrée', async () => {
    const t0 = new Date('2026-12-01T08:00:00Z');
    await declarerQuete(db, 'Q', '', t0);
    const a = await traiterTap(db, 'combat', new Date(t0.getTime() + 1_000));
    const b = await traiterTap(db, 'combat', new Date(t0.getTime() + 5_000));
    expect(b.doublon).toBe(true);
    expect(b.entreeId).toBe(a.entreeId);
    expect(await toutesLesEntrees(db)).toHaveLength(2); // Aube + Combat
  });

  it('après 10 s, le même badge crée une nouvelle entrée', async () => {
    const t0 = new Date('2026-12-01T08:00:00Z');
    await declarerQuete(db, 'Q', '', t0);
    await traiterTap(db, 'combat', new Date(t0.getTime() + 1_000));
    const b = await traiterTap(db, 'combat', new Date(t0.getTime() + 12_000));
    expect(b.doublon).toBe(false);
    expect(await toutesLesEntrees(db)).toHaveLength(3);
  });

  it('Aube touchée deux fois au réveil n’ouvre qu’un seul jour', async () => {
    const t0 = new Date('2026-12-01T08:00:00Z');
    await declarerQuete(db, 'Q', '', t0);
    await traiterTap(db, 'crepuscule', new Date(t0.getTime() + 60_000));
    await traiterTap(db, 'aube', new Date(t0.getTime() + 120_000));
    const b = await traiterTap(db, 'aube', new Date(t0.getTime() + 125_000));
    expect(b.doublon).toBe(true);
    expect(b.action.type).toBe('ouvrir-journee');
    expect((await lireEtat(db)).quete?.jourCourant).toBe(2);
  });
});

describe('aucun tap n’est perdu', () => {
  it('un fait touché sans quête est rejoué après la déclaration', async () => {
    const h = horloge();
    const tap = await traiterTap(db, 'trouvaille', h());
    expect(tap.action).toEqual({ type: 'proposer-quete', badge: 'trouvaille', horsQuete: true });
    const r = await declarerQuete(db, 'Q', '', h());
    expect(r.rejoueeId).toBeDefined();
    const resumes = (await toutesLesEntrees(db)).map((e) => e.resume);
    expect(resumes).toEqual(['Trouvaille', 'Aube\u00a0: jour 1 — début de la quête «\u00a0Q\u00a0»']);
  });

  it('un fait touché journée fermée est rejoué après l’ouverture', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await traiterTap(db, 'crepuscule', h());
    const tap = await traiterTap(db, 'route', h());
    expect(tap.action.type).toBe('proposer-journee');
    const r = await ouvrirJournee(db, h());
    expect(r.rejoueeId).toBeDefined();
    const { journee } = await lireEtat(db);
    expect(journee?.numero).toBe(2);
    expect(journee?.mode).toBe('en-route');
  });

  it('noter hors quête', async () => {
    await traiterTap(db, 'rencontre', new Date('2026-12-01T15:00:00'));
    await noterHorsQuete(db, 'rencontre', new Date('2026-12-01T15:00:01'));
    const [e] = await toutesLesEntrees(db);
    expect(e?.resume).toBe('Rencontre (hors quête)');
    expect(e?.queteId).toBeUndefined();
    expect(e?.contexte.moment).toBe('apres-midi');
  });
});

describe('journal', () => {
  it('le texte du joueur complète la même entrée', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const tap = await traiterTap(db, 'rencontre', h());
    await completerEntree(db, tap.entreeId!, '  Maëlle, marchande  ');
    await completerEntree(db, tap.entreeId!, 'Maëlle, marchande — connaît le capitaine');
    const entrees = await toutesLesEntrees(db);
    expect(entrees).toHaveLength(2);
    expect(entrees[0]?.texteJoueur).toBe('Maëlle, marchande — connaît le capitaine');
  });

  it('Route et Lieu changent le mode, noté dans le contexte', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await traiterTap(db, 'route', h());
    await traiterTap(db, 'combat', h());
    await traiterTap(db, 'lieu', h());
    const [lieu, combat, route] = await toutesLesEntrees(db);
    expect(route?.resume).toBe('Route\u00a0: en route');
    expect(combat?.contexte.mode).toBe('en-route');
    expect(lieu?.contexte.mode).toBe('sur-place');
  });

  it('Mémoire\u00a0: les trois derniers faits', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    for (const b of ['rencontre', 'combat', 'trouvaille', 'fil'] as const) await traiterTap(db, b, h());
    const { quete } = await lireEtat(db);
    const d = await dernieresEntrees(db, quete!.id);
    expect(d.map((e) => e.badge)).toEqual(['fil', 'trouvaille', 'combat']);
  });
});

describe('clôture de quête', () => {
  it('clore pendant la journée\u00a0: la journée est fermée, retour en E0', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await cloreQuete(db, 'heroique', h());
    expect((await lireEtat(db)).etat).toBe('E0');
    const resumes = (await toutesLesEntrees(db)).map((e) => e.resume);
    expect(resumes[0]).toBe('Quête close\u00a0: accomplie de façon héroïque');
    expect(resumes[1]).toBe('Crépuscule\u00a0: fin du jour 1');
    const q = await db.quetes.toArray();
    expect(q[0]?.statut).toBe('heroique');
  });

  it('une nouvelle quête peut commencer ensuite', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q1', '', h());
    await cloreQuete(db, 'abandonnee', h());
    await traiterTap(db, 'aube', h());
    await declarerQuete(db, 'Q2', '', h());
    const { quete } = await lireEtat(db);
    expect(quete?.titre).toBe('Q2');
    expect(quete?.jourCourant).toBe(1);
  });

  it('impossible de déclarer une deuxième quête active', async () => {
    await declarerQuete(db, 'Q1');
    await expect(declarerQuete(db, 'Q2')).rejects.toThrow();
  });
});

describe('météo à l’Aube (V1)', () => {
  it('chaque journée reçoit une météo cohérente avec le climat et la saison', async () => {
    const h = horloge();
    const { hasardAGraine } = await import('../src/domaine/hasard');
    await declarerQuete(db, 'Q', '', h(), { saison: 'hiver', climat: 'froid', hasard: hasardAGraine(1) });
    let etat = await lireEtat(db);
    expect(etat.quete?.saison).toBe('hiver');
    expect(etat.quete?.climat).toBe('froid');
    expect(etat.journee?.meteo).toBeDefined();
    expect(etat.journee!.meteo!.temperature).toBeLessThanOrEqual(1);
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h(), hasardAGraine(2));
    etat = await lireEtat(db);
    expect(etat.journee?.numero).toBe(2);
    expect(etat.journee?.meteo).toBeDefined();
  });

  it('le joueur peut fixer la météo du jour', async () => {
    const { changerMeteo, meteoVeille } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await changerMeteo(db, { type: 'orage', temperature: 3 });
    expect((await lireEtat(db)).journee?.meteo).toEqual({ type: 'orage', temperature: 3 });
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h());
    expect(await meteoVeille(db)).toEqual({ type: 'orage', temperature: 3 });
  });
});

describe('badge Route (V1)', () => {
  it('départ, haltes, moment qui avance, arrivée, puis reprise le lendemain', async () => {
    const { partir, faireHalte } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const d = await traiterTap(db, 'route', h());
    expect(d.etape).toBe('depart');
    await partir(db, d.entreeId!, { destination: 'Gué-du-Loup', distanceKm: 40, terrain: 'plaine', allure: 'normale', eau: true, moyen: 'pied' });

    const t1 = await traiterTap(db, 'route', h());
    expect(t1.etape).toBe('halte');
    const r1 = await faireHalte(db, t1.entreeId!, 4); // 6 h → 10 h
    expect(r1.km).toBe(18);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Route\u00a0: halte après 4 h\u00a0; encore une demi-journée jusqu’à Gué-du-Loup');
    expect(r1.reste).toBe(22);
    expect((await lireEtat(db)).journee?.moment).toBe('matin');

    const t2 = await traiterTap(db, 'route', new Date(h().getTime() + 20_000));
    const r2 = await faireHalte(db, t2.entreeId!, 4); // 10 h → 14 h
    expect((await lireEtat(db)).journee?.moment).toBe('apres-midi');
    expect(r2.marcheForcee).toEqual([]);

    const t3 = await traiterTap(db, 'route', new Date(h().getTime() + 40_000));
    const r3 = await faireHalte(db, t3.entreeId!, 2); // 9e et 10e heures
    expect(r3.marcheForcee).toEqual([11, 12]);
    expect(r3.reste).toBe(0);
    expect(r3.arrive).toBe(true);

    // Le lendemain, la Route est un départ (mode indéterminé à l'Aube) et reprend le trajet.
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h());
    const d2 = await traiterTap(db, 'route', h());
    expect(d2.etape).toBe('depart');
    const t = await partir(db, d2.entreeId!, { destination: 'Gué-du-Loup', distanceKm: 50, terrain: 'foret', allure: 'normale', eau: false, moyen: 'pied' });
    expect(t.parcouruKm).toBe(45);
    expect(t.depuisJour).toBe(1);
    const resumes = (await toutesLesEntrees(db)).map((e) => e.resume);
    expect(resumes[0]).toBe('Route\u00a0: reprise vers Gué-du-Loup, à pied (forêt, allure normale)\u00a0; la destination est toute proche');
  });
});

it('Route après l’arrivée\u00a0: un nouveau départ, plus une halte', async () => {
  const { partir, faireHalte } = await import('../src/domaine/jeu');
  const h = horloge();
  await declarerQuete(db, 'Q', '', h());
  const d = await traiterTap(db, 'route', h());
  await partir(db, d.entreeId!, { destination: 'A', distanceKm: 4, terrain: 'plaine', allure: 'normale', eau: false, moyen: 'pied' });
  const t = await traiterTap(db, 'route', new Date(h().getTime() + 20_000));
  expect((await faireHalte(db, t.entreeId!, 1)).arrive).toBe(true);
  const ensuite = await traiterTap(db, 'route', new Date(h().getTime() + 40_000));
  expect(ensuite.etape).toBe('depart');
});

describe('badge Lieu (V1)', () => {
  it('arrivée à destination\u00a0: carnet, fin du voyage, climat du lieu, retour plus tard', async () => {
    const { partir, faireHalte, arriver, listerLieux, laisserPasserTemps } = await import('../src/domaine/jeu');
    const { hasardAGraine } = await import('../src/domaine/hasard');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h(), { saison: 'ete', climat: 'tempere' });
    const d = await traiterTap(db, 'route', h());
    await partir(db, d.entreeId!, { destination: 'Sable-Rouge', distanceKm: 18, terrain: 'plaine', allure: 'normale', eau: false, moyen: 'pied' });
    const t = await traiterTap(db, 'route', new Date(h().getTime() + 20_000));
    expect((await faireHalte(db, t.entreeId!, 4)).arrive).toBe(true);

    const l = await traiterTap(db, 'lieu', new Date(h().getTime() + 40_000));
    expect(l.etapeLieu).toBe('arrivee');
    const lieu = await arriver(db, l.entreeId!, { nouveau: { nom: 'Sable-Rouge', type: 'village', eau: false, climat: 'aride' } }, true);
    let etat = await lireEtat(db);
    expect(etat.quete?.trajet).toBeUndefined();
    expect(etat.quete?.climatActuel).toBe('aride');
    expect(etat.journee?.lieuId).toBe(lieu.id);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Lieu\u00a0: arrivée à Sable-Rouge (village)');

    // Le temps passe sur place, sans compter comme de la marche.
    expect(await laisserPasserTemps(db, 2)).toBe(12);
    expect((await lireEtat(db)).journee?.heuresMarche).toBe(4);

    // Second tap Lieu : on y est déjà.
    expect((await traiterTap(db, 'lieu', new Date(h().getTime() + 60_000))).etapeLieu).toBe('present');
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Lieu\u00a0: toujours à Sable-Rouge');

    // Nuit sur place : on se réveille au même lieu, sous le climat du lieu.
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h(), hasardAGraine(1));
    etat = await lireEtat(db);
    expect(etat.journee?.lieuId).toBe(lieu.id);
    expect(etat.journee?.mode).toBe('sur-place');
    expect(etat.journee?.meteo?.type).not.toBe('neige');

    // On repart, puis on revient : même fiche, deux visites, pas de doublon (accents près).
    const d2 = await traiterTap(db, 'route', h());
    await partir(db, d2.entreeId!, { destination: 'Oasis', distanceKm: 4, terrain: 'plaine', allure: 'normale', eau: false, moyen: 'pied' });
    expect((await lireEtat(db)).journee?.lieuId).toBeUndefined();
    await traiterTap(db, 'crepuscule', h());
    await traiterTap(db, 'aube', h());
    const l2 = await traiterTap(db, 'lieu', h());
    await arriver(db, l2.entreeId!, { nouveau: { nom: 'sable rouge', type: 'village', eau: false } }, false);
    const carnet = await listerLieux(db);
    expect(carnet).toHaveLength(1);
    expect(carnet[0]?.visites).toHaveLength(2);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Lieu\u00a0: Sable-Rouge (village), étape sur la route de Oasis');
  });

  it('un lieu en chemin ne termine pas le voyage', async () => {
    const { partir, arriver } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const d = await traiterTap(db, 'route', h());
    await partir(db, d.entreeId!, { destination: 'Loin', distanceKm: 100, terrain: 'plaine', allure: 'normale', eau: false, moyen: 'pied' });
    const l = await traiterTap(db, 'lieu', h());
    await arriver(db, l.entreeId!, { nouveau: { nom: 'Auberge du Pendu', type: 'auberge', eau: false } }, false);
    expect((await lireEtat(db)).quete?.trajet?.destination).toBe('Loin');
    const r = await traiterTap(db, 'route', h());
    expect(r.etape).toBe('depart'); // on reprend la route (reprise du même voyage)
  });
});

describe('badge Rencontre (V1)', () => {
  it('rencontre dans un lieu, retrouvailles, attitude, pas de doublon', async () => {
    const { arriver, rencontrer, changerAttitude, listerPnjs, contexteRencontre } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const l = await traiterTap(db, 'lieu', h());
    const lieu = await arriver(db, l.entreeId!, { nouveau: { nom: "L'Oie Grise", type: 'auberge', eau: false } }, false);
    expect((await contexteRencontre(db)).typeLieu).toBe('auberge');

    const r = await traiterTap(db, 'rencontre', h());
    const pnj = await rencontrer(db, r.entreeId!, {
      nouveau: { nom: 'Rosie Bonbarril', genre: 'f', peuple: 'halfelin', role: 'aubergiste', attitude: 'amicale' },
    });
    expect(pnj.lieuId).toBe(lieu.id);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Rencontre\u00a0: Rosie Bonbarril (aubergiste, halfeline), attitude amicale');

    await changerAttitude(db, pnj.id, 'mefiante', r.entreeId);
    expect((await toutesLesEntrees(db))[0]?.resume).toMatch(/attitude méfiante$/);

    const r2 = await traiterTap(db, 'rencontre', new Date(h().getTime() + 20_000));
    await rencontrer(db, r2.entreeId!, { nouveau: { nom: 'rosie bonbarril' } });
    const carnet = await listerPnjs(db);
    expect(carnet).toHaveLength(1);
    expect(carnet[0]?.rencontres).toHaveLength(2);
    expect((await toutesLesEntrees(db))[0]?.resume).toMatch(/^Rencontre\u00a0: retrouvailles avec Rosie Bonbarril/);
  });

  it('en chemin, la rencontre se fait selon le terrain', async () => {
    const { partir, contexteRencontre } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const d = await traiterTap(db, 'route', h());
    await partir(db, d.entreeId!, { destination: 'X', distanceKm: 40, terrain: 'route', allure: 'normale', eau: false, moyen: 'pied' });
    expect(await contexteRencontre(db)).toEqual({ terrain: 'route' });
  });
});

describe('badge Combat (V1)', () => {
  it('noter un combat, le corriger, XP bonus, niveau atteint', async () => {
    const { noterCombat, accorderXpBonus, progressionHeros, arriver } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const l = await traiterTap(db, 'lieu', h());
    const lieu = await arriver(db, l.entreeId!, { nouveau: { nom: 'Ruines de Valcreux', type: 'ruines', eau: false } }, false);

    const c = await traiterTap(db, 'combat', h());
    const r = await noterCombat(db, c.entreeId!, {
      adversaires: [{ nom: 'gobelins', fp: '1/4', nombre: 3 }, { nom: '', fp: '1', nombre: 1 }],
      issue: 'victoire', xp: 150, pvPerdus: 7, ressources: '1 potion de soins',
    });
    expect(r.combat.lieuId).toBe(lieu.id);
    expect(r.combat.adversaires).toHaveLength(1); // le groupe sans nom est ignoré
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Combat\u00a0: 3 gobelins (FP ¼)\u00a0; victoire\u00a0; 150 XP\u00a0; 7 PV perdus');
    expect(r.avant.niveau).toBe(1);

    // Corriger le même combat ne le compte pas deux fois.
    await noterCombat(db, c.entreeId!, { adversaires: [{ nom: 'gobelins', fp: '1/4', nombre: 4 }], issue: 'victoire', xp: 200 });
    expect(await db.combats.count()).toBe(1);
    expect((await progressionHeros(db)).xp).toBe(200);

    const p = await accorderXpBonus(db, 100, 'sauvetage audacieux');
    expect(p).toEqual({ xp: 300, niveau: 2, prochainPalier: 900, manque: 600 });
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('XP bonus\u00a0: 100 (sauvetage audacieux)');
  });
});

describe('badge Trouvaille (V1)', () => {
  it('objets empilés, pièces dans la bourse, indice au carnet, un seul résumé', async () => {
    const { ajouterTrouvaille, listerObjets, lireBourse, changerQuantite, ajusterBourse } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const t = await traiterTap(db, 'trouvaille', h());
    await ajouterTrouvaille(db, t.entreeId!, { type: 'objet', nom: 'torche', sorte: 'consommable', quantite: 2 });
    await ajouterTrouvaille(db, t.entreeId!, { type: 'pieces', pieces: { po: 12, pa: 3, pc: 0 } });
    await ajouterTrouvaille(db, t.entreeId!, { type: 'indice', texte: 'un sceau aux armes inconnues' });
    expect((await toutesLesEntrees(db))[0]?.resume).toBe(
      'Trouvaille\u00a0: 2 × torche, 12 po, 3 pa, indice\u00a0: un sceau aux armes inconnues',
    );
    const t2 = await traiterTap(db, 'trouvaille', new Date(h().getTime() + 20_000));
    await ajouterTrouvaille(db, t2.entreeId!, { type: 'objet', nom: 'torche', sorte: 'consommable', quantite: 1 });
    let objets = await listerObjets(db);
    expect(objets).toHaveLength(1);
    expect(objets[0]?.quantite).toBe(3);
    expect(await lireBourse(db)).toEqual({ po: 12, pa: 3, pc: 0 });
    expect(await db.indices.count()).toBe(1);

    await changerQuantite(db, objets[0]!.id, -3);
    objets = await listerObjets(db);
    expect(objets).toHaveLength(0);
    expect(await db.objets.count()).toBe(1); // gardé dans l'historique

    expect(await ajusterBourse(db, { po: -20, pa: 0, pc: 0 })).toEqual({ po: 0, pa: 3, pc: 0 });
  });
});

describe('badge Fil (V1)', () => {
  it('ouvrir, lier un indice, compliquer jusqu’à l’éclat, résoudre\u00a0; le fil survit à la quête', async () => {
    const { ouvrirFil, evoluerFil, filsOuverts, ajouterTrouvaille, cloreQuete, nomsDuFil, rencontrer } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const t = await traiterTap(db, 'trouvaille', h());
    await ajouterTrouvaille(db, t.entreeId!, { type: 'indice', texte: 'un sceau aux armes inconnues' });
    const indice = (await db.indices.toArray())[0]!;
    const r = await traiterTap(db, 'rencontre', h());
    const pnj = await rencontrer(db, r.entreeId!, { nouveau: { nom: 'Rosie' } });

    const f = await traiterTap(db, 'fil', h());
    const fil = await ouvrirFil(db, f.entreeId!, {
      titre: 'Qui a scellé la lettre ?', nature: 'mystere', pnjIds: [pnj.id], lieuIds: [], indiceIds: [indice.id], horloge: 2,
    });
    expect((await db.indices.get(indice.id))?.filId).toBe(fil.id);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Fil ouvert\u00a0: Qui a scellé la lettre ? (mystère)');
    expect(await nomsDuFil(db, fil)).toEqual({ pnjs: ['Rosie'], lieux: [] });

    const e1 = await traiterTap(db, 'fil', new Date(h().getTime() + 20_000));
    expect((await evoluerFil(db, e1.entreeId!, fil.id, 'complication', 'Rosie a disparu.')).eclate).toBe(false);
    const e2 = await traiterTap(db, 'fil', new Date(h().getTime() + 40_000));
    const r2 = await evoluerFil(db, e2.entreeId!, fil.id, 'complication', '');
    expect(r2.eclate).toBe(true);
    expect(r2.fil.horloge).toEqual({ segments: 2, remplis: 2 });
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Fil «\u00a0Qui a scellé la lettre ?\u00a0»\u00a0: complication');

    // La quête se termine : le fil reste ouvert.
    await cloreQuete(db, 'accomplie', h());
    expect((await filsOuverts(db)).map((x) => x.id)).toEqual([fil.id]);

    await declarerQuete(db, 'Q2', '', h());
    const e3 = await traiterTap(db, 'fil', h());
    await evoluerFil(db, e3.entreeId!, fil.id, 'resolution', 'Le sceau était celui du bourgmestre.');
    expect(await filsOuverts(db)).toHaveLength(0);
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Fil résolu\u00a0: Qui a scellé la lettre ?');
  });
});

describe('Crépuscule V1', () => {
  it('camp\u00a0: une ration mangée\u00a0; changer d’avis la rend\u00a0; abri dans un lieu', async () => {
    const { dormir, ajouterTrouvaille, listerObjets, arriver } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const t = await traiterTap(db, 'trouvaille', h());
    await ajouterTrouvaille(db, t.entreeId!, { type: 'objet', nom: 'ration de voyage', sorte: 'consommable', quantite: 2 });
    const c = await traiterTap(db, 'crepuscule', h());
    expect(await dormir(db, c.entreeId!, 'camp')).toEqual({ ration: { reste: 1 } });
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Crépuscule\u00a0: fin du jour 1, nuit au camp');
    // Re-choisir le camp ne mange pas une seconde ration.
    await dormir(db, c.entreeId!, 'camp');
    expect((await listerObjets(db))[0]?.quantite).toBe(1);
    // Changer d'avis rend la ration.
    await dormir(db, c.entreeId!, 'abri');
    expect((await listerObjets(db))[0]?.quantite).toBe(2);

    // Jour 2 : à l'auberge, abri nommé ; jour 3 : camp sans ration... après en avoir mangé deux.
    await traiterTap(db, 'aube', h());
    const l = await traiterTap(db, 'lieu', h());
    await arriver(db, l.entreeId!, { nouveau: { nom: "L'Oie Grise", type: 'auberge', eau: false } }, false);
    const c2 = await traiterTap(db, 'crepuscule', h());
    expect(await dormir(db, c2.entreeId!, 'abri')).toEqual({ lieu: "L'Oie Grise" });
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Crépuscule\u00a0: fin du jour 2, nuit à l’abri, à L\'Oie Grise');
    for (let j = 0; j < 2; j++) {
      await traiterTap(db, 'aube', h());
      const cx = await traiterTap(db, 'crepuscule', h());
      await dormir(db, cx.entreeId!, 'camp');
    }
    await traiterTap(db, 'aube', h());
    const c5 = await traiterTap(db, 'crepuscule', h());
    expect(await dormir(db, c5.entreeId!, 'camp')).toMatchObject({ ration: 'aucune' });
  });

  it('combat de nuit et fil résolu sans toucher au résumé du Crépuscule', async () => {
    const { dormir, entreeDeNuit, noterCombat, ouvrirFil, evoluerFil, marquerReposInterrompu } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    const f = await traiterTap(db, 'fil', h());
    const fil = await ouvrirFil(db, f.entreeId!, { titre: 'Une dette', nature: 'dette', pnjIds: [], lieuIds: [], indiceIds: [] });
    const c = await traiterTap(db, 'crepuscule', h());
    await dormir(db, c.entreeId!, 'camp');
    await evoluerFil(db, undefined, fil.id, 'resolution', '');
    const id = await entreeDeNuit(db, 'combat');
    await noterCombat(db, id, { adversaires: [{ nom: 'loups', fp: '1/4', nombre: 2 }], issue: 'victoire', xp: 100 });
    await marquerReposInterrompu(db, true);
    const resumes = (await toutesLesEntrees(db)).map((e) => e.resume);
    expect(resumes).toContain('Crépuscule\u00a0: fin du jour 1, nuit au camp');
    expect(resumes[0]).toBe('Combat\u00a0: 2 loups (FP ¼)\u00a0; victoire\u00a0; 100 XP');
    expect((await toutesLesEntrees(db))[0]?.contexte.moment).toBe('nuit');
    expect((await lireEtat(db)).journee?.reposInterrompu).toBe(true);
    expect((await lireEtat(db)).etat).toBe('E1');
  });
});

describe('Bestiaire (V1)', () => {
  it('le badge ne note rien\u00a0; un combat mené depuis le Bestiaire remplit le journal de Combat', async () => {
    const { combatDepuisBestiaire, combatDeLEntree, creaturesAffrontees } = await import('../src/domaine/jeu');
    const h = horloge();
    // Hors quête : rien n'est noté.
    expect(await combatDepuisBestiaire(db, [{ nom: 'Loup', fp: '1/4', nombre: 2, creatureId: 'loup' }])).toBeUndefined();
    await declarerQuete(db, 'Q', '', h());
    const t = await traiterTap(db, 'bestiaire', h());
    expect(t.action).toEqual({ type: 'bestiaire' });
    expect(t.entreeId).toBeUndefined();
    const id = await combatDepuisBestiaire(db, [{ nom: 'Loup', fp: '1/4', nombre: 2, creatureId: 'loup' }], h());
    const c = await combatDeLEntree(db, id!);
    expect(c?.xp).toBe(100);
    expect(c?.issue).toBe('victoire');
    expect((await toutesLesEntrees(db))[0]?.resume).toBe('Combat\u00a0: 2 × Loup (FP ¼)\u00a0; victoire\u00a0; 100 XP');
    expect(await creaturesAffrontees(db)).toEqual(new Set(['loup']));
    // De nuit (journée fermée), le combat est noté la nuit.
    await traiterTap(db, 'crepuscule', h());
    const id2 = await combatDepuisBestiaire(db, [{ nom: 'Goule', fp: '1', nombre: 1, creatureId: 'goule' }], h());
    expect((await db.entrees.get(id2!))?.contexte.moment).toBe('nuit');
  });
});
