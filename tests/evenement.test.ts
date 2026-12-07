import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BADGES, lireBadge } from '../src/badges';
import { noterEvenement, troisIdees } from '../src/domaine/evenement';
import { hasardAGraine } from '../src/domaine/hasard';
import { declarerQuete, ouvrirFil, traiterTap } from '../src/domaine/jeu';
import { decider } from '../src/domaine/machine';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const T0 = new Date('2026-12-07T09:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);

async function monde() {
  const db = new BaseQuete(`evenement-${n++}`);
  await db.open();
  bases.push(db);
  await declarerQuete(db, 'Q', '', T0);
  return db;
}

describe('le badge Événement', () => {
  it('existe, se lit, et se note comme un fait', () => {
    expect(BADGES).toContain('evenement');
    expect(lireBadge('?b=evenement&v=1')).toEqual({ kind: 'badge', badge: 'evenement', version: 1 });
    expect(decider('E2', 'evenement')).toEqual({ type: 'jalon', badge: 'evenement' });
    expect(decider('E0', 'evenement')).toEqual({ type: 'proposer-quete', badge: 'evenement', horsQuete: true });
  });

  it('trois idées, de trois thèmes différents', () => {
    const h = hasardAGraine(5);
    for (let i = 0; i < 30; i++) {
      const idees = troisIdees(h);
      expect(idees).toHaveLength(3);
      expect(new Set(idees.map((x) => x.theme)).size).toBe(3);
    }
  });

  it('note le texte et l’étoile', async () => {
    const db = await monde();
    const t = await traiterTap(db, 'evenement', plus(5));
    await noterEvenement(db, t.entreeId!, { texte: '  Un orage éclate.  ', fort: true }, plus(5));
    const e = (await db.entrees.get(t.entreeId!))!;
    expect(e).toMatchObject({ badge: 'evenement', resume: 'Événement', texteJoueur: 'Un orage éclate.', fort: true });
    await noterEvenement(db, t.entreeId!, { texte: '', fort: false }, plus(6));
    const apres = (await db.entrees.get(t.entreeId!))!;
    expect(apres.fort).toBeUndefined();
    expect(apres.texteJoueur).toBeUndefined();
  });

  it('fait avancer un fil : l’événement rejoint son histoire', async () => {
    const db = await monde();
    const f = await traiterTap(db, 'fil', plus(1));
    const fil = await ouvrirFil(db, f.entreeId!, { titre: 'Le messager', nature: 'mystere', pnjIds: [], lieuIds: [], indiceIds: [] }, plus(1));
    const t = await traiterTap(db, 'evenement', plus(5));
    await noterEvenement(db, t.entreeId!, { texte: 'Un corbeau dépose une plume noire.', fort: false, filId: fil.id }, plus(5));
    const e = (await db.entrees.get(t.entreeId!))!;
    expect(e.resume).toBe('Événement · fil « Le messager »');
    const apres = (await db.fils.get(fil.id))!;
    expect(apres.evolutions.at(-1)).toMatchObject({ sorte: 'note', texte: 'Un corbeau dépose une plume noire.' });
  });
});
