import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { etoileDuTrajet, etoilerVoyage, joursPour, listerVoyagesEtoiles, retirerVoyageEtoile, voyageDepuisSauvegarde, voyagePrepare, voyageVersSauvegarde } from '../src/domaine/voyagesEtoiles';
import { neigeDuMoment, NEIGE_PAR_JOUR, FACTEUR_TEMPETE } from '../src/domaine/paysage';
import { kmParJour } from '../src/domaine/voyage';

const quete = {
  id: 'q1', titre: 'La couronne', objectif: '', statut: 'active', debut: '2026-12-01', jourCourant: 7, saison: 'hiver', climat: 'froid', chaos: 5,
  trajet: { destination: 'Eauprofonde', distanceKm: 120, parcouruKm: 30, terrain: 'hauteMontagne', allure: 'normale', eau: false, depuisJour: 6, moyen: 'pied' },
} as any;

describe('6.42 · la tempête blanchit plus vite, d’heure en heure', () => {
  it('à la même heure, une tempête a déposé une fois et demie plus de neige', () => {
    const n = neigeDuMoment(0, true, 14, 0.1);
    const t = neigeDuMoment(0, true, 14, 0.1, FACTEUR_TEMPETE);
    expect(t).toBeCloseTo(n * FACTEUR_TEMPETE);
    expect(neigeDuMoment(0, true, 20, 0.1, FACTEUR_TEMPETE)).toBeCloseTo(NEIGE_PAR_JOUR * FACTEUR_TEMPETE);
  });
});

describe('6.42 · les voyages étoilés', () => {
  it('étoiler le trajet en cours, le retrouver, retirer l’étoile', async () => {
    const db = new BaseQuete(`etoiles-${Math.random()}`);
    const v = (await etoilerVoyage(db, quete, { numero: 7 } as any, { saison: 'hiver', climat: 'froid', meteo: 'tempete', heure: 10 }, { type: 'image/jpeg', donnees: new Uint8Array([1]).buffer }))!;
    expect(v.destination).toBe('Eauprofonde');
    expect(v.meteo).toBe('tempete');
    expect((await etoileDuTrajet(db, 'q1', quete.trajet))?.id).toBe(v.id);
    expect(await listerVoyagesEtoiles(db)).toHaveLength(1);
    const p = voyagePrepare(v);
    expect(p).not.toHaveProperty('photo');
    expect(p).toMatchObject({ destination: 'Eauprofonde', terrain: 'hauteMontagne', distanceKm: 120, saison: 'hiver', heure: 10 });
    const r = voyageDepuisSauvegarde(JSON.parse(JSON.stringify(voyageVersSauvegarde(v))));
    expect(new Uint8Array(r.photo!.donnees)).toEqual(new Uint8Array([1]));
    await retirerVoyageEtoile(db, v.id);
    expect(await etoileDuTrajet(db, 'q1', quete.trajet)).toBeUndefined();
    db.close();
  });
  it('sans trajet, rien à étoiler', async () => {
    const db = new BaseQuete(`etoiles-${Math.random()}`);
    expect(await etoilerVoyage(db, { ...quete, trajet: undefined }, undefined, { saison: 'ete', climat: 'tempere', heure: 12 })).toBeUndefined();
    db.close();
  });
  it('la Route retrouve le nombre de jours le plus proche', () => {
    expect(joursPour(kmParJour('pied') * 2, 'pied')).toBe(2);
    expect(joursPour(kmParJour('pied') * 6.4, 'pied')).toBe(7);
  });
});
