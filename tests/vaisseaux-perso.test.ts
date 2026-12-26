// 6.99 : ses propres vaisseaux, aux commandes.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { compacter, METRES_PAR_UNITE, poser } from '../src/domaine/modele3d';
import { enregistrerVehicule, nouveauVehicule } from '../src/domaine/vehicules';
import { chargerVaisseauxPerso, echelleCamera, LONGUEUR_QUESTERPRISE, vaisseauPerso } from '../src/ui/vaisseauxPerso';

describe('Ses propres vaisseaux (6.99)', () => {
  it('ceux du Garage, spatiaux, avec un modèle 3D ; leur longueur ; la caméra à leur mesure', async () => {
    const db = new BaseQuete(`perso-${Math.random()}`);
    // Un chasseur de 13,4 m, et un vaisseau sans modèle (il ne compte pas).
    const t = { p: Float32Array.from([-5, 0, -6.7, 5, 0, -6.7, 0, 2, 6.7]), c: Float32Array.from([1, 1, 1]) };
    await enregistrerVehicule(db, { ...nouveauVehicule(), nom: 'Aile', famille: 'spatial', modele3d: compacter('a.glb', poser(t, 13.4 / METRES_PAR_UNITE)) });
    await enregistrerVehicule(db, { ...nouveauVehicule(), nom: 'Sans modèle', famille: 'spatial' });
    const liste = await chargerVaisseauxPerso(db);
    expect(liste.map((v) => v.nom)).toEqual(['Aile']);
    expect(liste[0]!.longueur).toBeCloseTo(13.4, 1);
    expect(vaisseauPerso(liste[0]!.id)?.faces.length).toBe(33);
    expect(echelleCamera(liste[0]!.id)).toBeCloseTo(Math.max(0.15, 13.4 / LONGUEUR_QUESTERPRISE), 2);
    expect(echelleCamera(undefined)).toBe(1);
  });
});
