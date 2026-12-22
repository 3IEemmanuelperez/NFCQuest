// 6.19 : l'Action, un morceau de récit joué en étapes.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { ajouterEtape, actionsOuvertes, actionDeLEntree, bilan, fermerAction, ouvrirAction, resumeAction, texteAction, trancher, trancherTest } from '../src/domaine/actionRecit';
import { declarerQuete, lireEtat } from '../src/domaine/jeu';
import { effacerEntree } from '../src/domaine/journal';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
async function monde() {
  const db = new BaseQuete(`action-${n++}`);
  await db.open();
  bases.push(db);
  await declarerQuete(db, 'La falaise', '', new Date('2026-12-14T08:00:00Z'));
  return db;
}

describe('l’Action (6.19)', () => {
  it('s’ouvre avec son entrée du journal, que chaque étape réécrit', async () => {
    const db = await monde();
    const a = await ouvrirAction(db, 'Escalader la falaise');
    let e = await db.entrees.get(a.entreeId);
    expect(e?.resume).toContain('Escalader la falaise');
    await ajouterEtape(db, a.id, { sorte: 'test', heros: 'Safa', quoi: { competence: 'Athlétisme' }, libelle: 'Athlétisme', total: 14, dd: 12, reussi: true });
    await ajouterEtape(db, a.id, { sorte: 'recit', texte: 'La prise cède sous sa main.' });
    e = await db.entrees.get(a.entreeId);
    expect(e?.texteJoueur).toContain('Safa');
    expect(e?.texteJoueur).toContain('La prise cède');
    expect((await actionsOuvertes(db, a.queteId)).map((x) => x.id)).toEqual([a.id]);
    expect((await actionDeLEntree(db, a.entreeId))?.id).toBe(a.id);
  });

  it('un défi se tranche au premier seuil ; un test sans DD se tranche à la main', async () => {
    expect(trancher(12, 12)).toBe(true);
    expect(trancher(11, 12)).toBe(false);
    expect(trancher(11)).toBeUndefined();
    const db = await monde();
    let a = await ouvrirAction(db, 'Le gué', { reussites: 2, echecs: 2 });
    const test = (reussi?: boolean) => ({ sorte: 'test' as const, heros: 'Vesper', quoi: { competence: 'Acrobaties' }, libelle: 'Acrobaties', total: 10, ...(reussi === undefined ? {} : { reussi }) });
    a = await ajouterEtape(db, a.id, test(true));
    a = await ajouterEtape(db, a.id, test());
    expect(bilan(a)).toEqual({ reussites: 1, echecs: 0 });
    a = await trancherTest(db, a.id, 1, true);
    expect(bilan(a).verdict).toBe('reussie');
    a = await fermerAction(db, a.id, 'reussie');
    expect(resumeAction(a)).toContain('2/2');
    expect(await actionsOuvertes(db, a.queteId)).toEqual([]);
  });

  it('le temps qui passe fait avancer l’heure ; l’Action dit le jour quand elle s’étend', async () => {
    const db = await monde();
    const avant = (await lireEtat(db)).journee;
    const a = await ouvrirAction(db, 'La traversée');
    const b = await ajouterEtape(db, a.id, { sorte: 'temps', heures: 3 });
    if (avant?.ouverte) expect((await lireEtat(db)).journee!.heure).toBe((avant.heure ?? 6) + 3);
    const plusTard = { ...b, etapes: [...b.etapes, { sorte: 'recit' as const, le: '', jour: b.jourOuverture + 1, texte: 'Au matin…' }] };
    expect(texteAction(plusTard)).toContain(String(b.jourOuverture + 1));
  });

  it('effacer l’entrée efface l’Action ; la sauvegarde la garde', async () => {
    const db = await monde();
    const a = await ouvrirAction(db, 'La crypte');
    const s = await exporterSauvegarde(db, 'x');
    expect(s.actionsRecit?.length).toBe(1);
    await effacerEntree(db, a.entreeId);
    expect(await db.actionsRecit.count()).toBe(0);
    await importerSauvegarde(db, s);
    expect(await db.actionsRecit.count()).toBe(1);
  });
});
