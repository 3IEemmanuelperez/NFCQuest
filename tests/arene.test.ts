import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { campDe, prendreInstantane, restaurerInstantanes } from '../src/domaine/arene';
import { changerPv, creerAntagoniste, creerHeros, enregistrerHeros } from '../src/domaine/compagnie';
import type { Heros } from '../src/domaine/heros';

let db: BaseQuete;
let n = 0;
beforeEach(async () => {
  db = new BaseQuete(`arene-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

describe('les camps', () => {
  it('sans réglage : héros avec toi, le reste contre toi', () => {
    expect(campDe({ sorte: 'heros' })).toBe('nous');
    expect(campDe({ sorte: 'creature' })).toBe('eux');
    expect(campDe({ sorte: 'antagoniste' })).toBe('eux');
    expect(campDe({})).toBe('eux'); // combats d'avant la 0.14
  });
  it('un camp choisi l’emporte : un monstre allié, un héros dans l’autre camp (combat libre)', () => {
    expect(campDe({ sorte: 'creature', camp: 'nous' })).toBe('nous');
    expect(campDe({ sorte: 'heros', camp: 'eux' })).toBe('eux');
  });
});

describe('le combat libre remet les fiches comme avant', () => {
  it('PV, agonie, sorts, ressources, dés de vie et concentration', async () => {
    const mira: Heros = await enregistrerHeros(db, { ...creerHeros(), nom: 'Mira', classe: 'magicien', niveau: 5 });
    const avant = prendreInstantane(mira);

    // Le combat : elle se concentre, dépense un emplacement, une ressource, un dé de vie, puis tombe.
    await db.heros.update(mira.id, {
      emplacementsUtilises: [2, 1],
      ressourcesUtilisees: { 'Restauration arcanique': 1 },
      desDeVieUtilises: 2,
      grimoire: { ...mira.grimoire, concentration: 'Toile d’araignée' },
    });
    await changerPv(db, mira.id, -500);
    const tombee = (await db.heros.get(mira.id))!;
    expect(tombee.pv.actuels).toBe(0);
    expect(tombee.agonie).toBeDefined();

    expect(await restaurerInstantanes(db, { [mira.id]: avant })).toBe(1);
    const remise = (await db.heros.get(mira.id))!;
    expect(remise.pv).toEqual(mira.pv);
    expect(remise.agonie).toBeUndefined();
    expect(remise.emplacementsUtilises).toEqual(mira.emplacementsUtilises);
    expect(remise.ressourcesUtilisees).toEqual({});
    expect(remise.desDeVieUtilises).toBe(0);
    expect(remise.grimoire.concentration).toBeUndefined();
    expect(remise.nom).toBe('Mira'); // le reste de la fiche ne bouge pas
  });

  it('une concentration d’avant le combat revient ; un antagoniste aussi est remis', async () => {
    const a = await enregistrerHeros(db, { ...creerAntagoniste('srd'), nom: 'Auril', classe: 'druide', niveau: 12 });
    await db.heros.update(a.id, { grimoire: { ...a.grimoire, concentration: 'Mur de glace' } });
    const avant = prendreInstantane((await db.heros.get(a.id))!);
    await db.heros.update(a.id, { grimoire: { ...a.grimoire } });
    await changerPv(db, a.id, -30);

    await restaurerInstantanes(db, { [a.id]: avant });
    const remise = (await db.heros.get(a.id))!;
    expect(remise.grimoire.concentration).toBe('Mur de glace');
    expect(remise.pv.actuels).toBe(a.pv.actuels);
  });

  it('une fiche effacée pendant le combat est simplement ignorée', async () => {
    const h = await enregistrerHeros(db, { ...creerHeros(), nom: 'X' });
    const avant = prendreInstantane(h);
    await db.heros.delete(h.id);
    expect(await restaurerInstantanes(db, { [h.id]: avant })).toBe(0);
    expect(await db.heros.count()).toBe(0);
  });
});
