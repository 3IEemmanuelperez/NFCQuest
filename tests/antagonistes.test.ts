import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  creerAntagoniste,
  creerHeros,
  enregistrerHeros,
  herosPresents,
  listerAntagonistes,
  listerHeros,
  reposDeLaCompagnie,
  xpDesHeros,
} from '../src/domaine/compagnie';
import { calculer, estAntagoniste, type Heros } from '../src/domaine/heros';
import { combatDepuisBestiaire, declarerQuete } from '../src/domaine/jeu';
import { effacerUnivers, enregistrerUnivers, exporterUnivers, importerUnivers } from '../src/domaine/univers';
import { BaseQuete } from '../src/donnees/base';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`antagonistes-${n++}`);
  await db.open();
  await enregistrerUnivers(db, { id: 'u-iwd', nom: 'Icewind Dale', couleur: '#4f8fc0', creeLe: '2026-12-03' });
});
afterEach(async () => {
  await db.delete();
});

/** Auril, saisie comme dans l'app : une fiche de héros rangée dans un univers. */
function auril(): Heros {
  const h = creerAntagoniste('u-iwd');
  return { ...h, nom: 'Auril', classe: 'druide', niveau: 12, antagoniste: { universId: 'u-iwd', fp: '9' } };
}

function aldric(): Heros {
  return { ...creerHeros(), nom: 'Aldric', classe: 'paladin', niveau: 5 };
}

describe('les antagonistes', () => {
  it('vivent au Bestiaire, jamais dans la Compagnie', async () => {
    await enregistrerHeros(db, aldric());
    const a = await enregistrerHeros(db, auril());
    expect(estAntagoniste(a)).toBe(true);
    expect(a.pv.actuels).toBe(calculer(a).pvMax); // créé avec tous ses PV, comme un héros

    expect((await listerHeros(db)).map((h) => h.nom)).toEqual(['Aldric']);
    expect((await herosPresents(db)).map((h) => h.nom)).toEqual(['Aldric']);
    expect((await listerAntagonistes(db)).map((h) => h.nom)).toEqual(['Auril']);
    expect(await listerAntagonistes(db, 'autre')).toEqual([]);

    // Ni repos ni XP pour l'antagoniste.
    const reposes = await reposDeLaCompagnie(db, 'long');
    expect(reposes.map((h) => h.nom)).toEqual(['Aldric']);
    expect((await xpDesHeros(db)).has(a.id)).toBe(false);
  });

  it('vaincu, il rapporte les PX de son FP, partagés entre les héros seulement', async () => {
    const h = await enregistrerHeros(db, aldric());
    await declarerQuete(db, 'Le Dit de l’Hiver', '');
    const avant = (await xpDesHeros(db)).get(h.id)!;
    await combatDepuisBestiaire(db, [{ nom: 'Auril', fp: '9', nombre: 1 }], new Date(), { herosIds: [h.id] });
    expect((await xpDesHeros(db)).get(h.id)! - avant).toBe(5000);
  });

  it('voyagent avec leur univers : export, import (PV remis à neuf), effacement', async () => {
    const a = await enregistrerHeros(db, auril());
    await db.heros.put({ ...a, pv: { actuels: 3, temporaires: 0 } });
    const fichier = await exporterUnivers(db, 'u-iwd');
    expect(fichier.antagonistes?.map((h) => h.nom)).toEqual(['Auril']);

    await effacerUnivers(db, 'u-iwd');
    expect(await listerAntagonistes(db)).toEqual([]);

    const nb = await importerUnivers(db, JSON.parse(JSON.stringify(fichier)));
    expect(nb).toBe(1);
    const [revenue] = await listerAntagonistes(db, 'u-iwd');
    expect(revenue?.nom).toBe('Auril');
    expect(revenue?.antagoniste?.fp).toBe('9');
    expect(revenue?.pv.actuels).toBe(calculer(revenue!).pvMax);
    expect(await listerHeros(db)).toEqual([]);
  });

  it('un univers d’avant la 1.1 (sans antagonistes) s’importe toujours', async () => {
    const fichier = await exporterUnivers(db, 'u-iwd');
    expect(fichier.antagonistes).toBeUndefined();
    expect(await importerUnivers(db, fichier)).toBe(0);
  });
});
