import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { ajouterTrouvaille, declarerQuete, dormir, faireHalte, listerObjets, partir, traiterTap } from '../src/domaine/jeu';
import { changerReglage, REGLAGES_DEFAUT, reglages, relireReglages } from '../src/domaine/reglages';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  relireReglages();
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const T0 = new Date('2026-12-15T07:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);
async function monde() {
  const db = new BaseQuete(`voyage-${n++}`);
  await db.open();
  bases.push(db);
  await declarerQuete(db, 'Q', '', T0);
  return db;
}

describe('Réglages du voyage (5.8)', () => {
  it('rations et marche forcée sont actives par défaut', () => {
    expect(REGLAGES_DEFAUT.rations).toBe(true);
    expect(REGLAGES_DEFAUT.marcheForcee).toBe(true);
    expect(reglages().rations).toBe(true);
  });

  it('sans les rations, le camp ne mange rien et changer d’avis ne rend rien', async () => {
    const db = await monde();
    changerReglage('rations', false);
    const t = await traiterTap(db, 'trouvaille', plus(5));
    await ajouterTrouvaille(db, t.entreeId!, { type: 'objet', nom: 'ration de voyage', sorte: 'consommable', quantite: 2 });
    const c = await traiterTap(db, 'crepuscule', plus(600));
    expect(await dormir(db, c.entreeId!, 'camp')).toEqual({});
    expect((await listerObjets(db))[0]?.quantite).toBe(2);
    await dormir(db, c.entreeId!, 'abri');
    expect((await listerObjets(db))[0]?.quantite).toBe(2);
  });

  it('avec les rations, une ration mangée au camp', async () => {
    const db = await monde();
    const t = await traiterTap(db, 'trouvaille', plus(5));
    await ajouterTrouvaille(db, t.entreeId!, { type: 'objet', nom: 'ration de voyage', sorte: 'consommable', quantite: 2 });
    const c = await traiterTap(db, 'crepuscule', plus(600));
    expect(await dormir(db, c.entreeId!, 'camp')).toEqual({ ration: { reste: 1 } });
  });

  it('sans la marche forcée, dix heures de route ne demandent aucun jet', async () => {
    const db = await monde();
    changerReglage('marcheForcee', false);
    const d = await traiterTap(db, 'route', plus(5));
    await partir(db, d.entreeId!, { destination: 'Loin', distanceKm: 200, terrain: 'plaine', allure: 'normale', eau: true, moyen: 'pied' });
    const t1 = await traiterTap(db, 'route', plus(60));
    expect((await faireHalte(db, t1.entreeId!, 10)).marcheForcee).toEqual([]);
    changerReglage('marcheForcee', true);
    const t2 = await traiterTap(db, 'route', plus(120));
    expect((await faireHalte(db, t2.entreeId!, 1)).marcheForcee).toEqual([13]);
  });
});
