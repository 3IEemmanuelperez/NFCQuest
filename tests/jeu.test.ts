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
  it('Aube, quête, Crépuscule, Aube : jour 2 avec le résumé de la veille', async () => {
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
      'Aube : jour 1 — début de la quête « Le phare noir »',
      'Rencontre',
      'Crépuscule : fin du jour 1',
    ]);
  });

  it('Aube pendant une journée ouverte : rien ne change', async () => {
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
    expect(resumes).toEqual(['Trouvaille', 'Aube : jour 1 — début de la quête « Q »']);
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
    expect(route?.resume).toBe('Route : en route');
    expect(combat?.contexte.mode).toBe('en-route');
    expect(lieu?.contexte.mode).toBe('sur-place');
  });

  it('Mémoire : les trois derniers faits', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    for (const b of ['rencontre', 'combat', 'trouvaille', 'fil'] as const) await traiterTap(db, b, h());
    const { quete } = await lireEtat(db);
    const d = await dernieresEntrees(db, quete!.id);
    expect(d.map((e) => e.badge)).toEqual(['fil', 'trouvaille', 'combat']);
  });
});

describe('clôture de quête', () => {
  it('clore pendant la journée : la journée est fermée, retour en E0', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await cloreQuete(db, 'heroique', h());
    expect((await lireEtat(db)).etat).toBe('E0');
    const resumes = (await toutesLesEntrees(db)).map((e) => e.resume);
    expect(resumes[0]).toBe('Quête close : accomplie de façon héroïque');
    expect(resumes[1]).toBe('Crépuscule : fin du jour 1');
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
