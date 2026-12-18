import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { declarerQuete, lireEtat, peutRepartirDeNuit, repartirDeNuit, toutesLesEntrees, traiterTap } from '../src/domaine/jeu';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`nuit-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

/** Chaque appel avance d'une minute : jamais de doublon (10 s). */
function horloge(debut = '2026-12-01T08:00:00Z') {
  let t = new Date(debut).getTime();
  return () => new Date((t += 60_000));
}

describe('Crépuscule touché une seconde fois\u00a0: repartir de nuit', () => {
  it('rouvre la même journée en pleine nuit, sans repos long', async () => {
    const h = horloge();
    await declarerQuete(db, 'Le phare noir', '', h());
    await traiterTap(db, 'crepuscule', h());
    expect(await peutRepartirDeNuit(db)).toBe(true);

    const second = await traiterTap(db, 'crepuscule', h());
    expect(second.action.type).toBe('proposer-cloture');

    await repartirDeNuit(db, h());
    const etat = await lireEtat(db);
    expect(etat.etat).toBe('E2');
    expect(etat.quete?.jourCourant).toBe(1);
    expect(etat.journee?.moment).toBe('nuit');
    expect(etat.journee?.heure).toBe(22);
    expect(etat.journee?.reposInterrompu).toBe(true);

    // Les badges notent de nouveau, en pleine nuit.
    const r = await traiterTap(db, 'rencontre', h());
    expect(r.action.type).toBe('jalon');
    const entrees = await toutesLesEntrees(db);
    expect(entrees[0]!.contexte.moment).toBe('nuit');
    expect(entrees[1]!.resume).toBe('Crépuscule\u00a0: on repart de nuit, jour 1');
  });

  it('le Crépuscule suivant clôt la sortie de nuit\u00a0; l’Aube ouvre le jour 2', async () => {
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await traiterTap(db, 'crepuscule', h());
    await repartirDeNuit(db, h());

    const fin = await traiterTap(db, 'crepuscule', h());
    expect(fin.action.type).toBe('fermer-journee');
    let etat = await lireEtat(db);
    expect(etat.etat).toBe('E1');
    expect(etat.journee?.moment).toBe('nuit');
    expect((await toutesLesEntrees(db))[0]!.resume).toBe('Crépuscule\u00a0: fin de la sortie de nuit, jour 1');

    // On peut repartir encore, une nuit agitée.
    expect(await peutRepartirDeNuit(db)).toBe(true);

    await traiterTap(db, 'aube', h());
    etat = await lireEtat(db);
    expect(etat.quete?.jourCourant).toBe(2);
    expect(etat.journee?.moment).toBe('matin');
    expect(etat.journee?.sortieDeNuit).toBeFalsy();
  });

  it('sans quête, ou journée ouverte\u00a0: impossible', async () => {
    const h = horloge();
    expect(await peutRepartirDeNuit(db)).toBe(false);
    await declarerQuete(db, 'Q', '', h());
    expect(await peutRepartirDeNuit(db)).toBe(false);
    await expect(repartirDeNuit(db, h())).rejects.toThrow();
  });
});

describe('la fin d’une sortie de nuit, au camp', () => {
  it('le journal garde «\u00a0fin de la sortie de nuit\u00a0» et le repos reste interrompu', async () => {
    const { dormir } = await import('../src/domaine/jeu');
    const h = horloge();
    await declarerQuete(db, 'Q', '', h());
    await traiterTap(db, 'crepuscule', h());
    await repartirDeNuit(db, h());
    const fin = await traiterTap(db, 'crepuscule', h());
    await dormir(db, fin.entreeId!, 'camp');
    expect((await toutesLesEntrees(db))[0]!.resume).toBe('Crépuscule\u00a0: fin de la sortie de nuit, jour 1, nuit au camp');
    expect((await lireEtat(db)).journee?.reposInterrompu).toBe(true);
  });
});
