// 6.101 : le voyage en temps réel : une durée sur l'horloge de l'appareil, un décor (le temps de jeu suit ses règles).
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { declarerQuete, partir, traiterTap } from '../src/domaine/jeu';
import { libelleDureeReelle, progressionReelle, resteReelMin } from '../src/domaine/voyage';
import { projeterProfil } from '../src/ui/silhouetteVehicule';
import { vehiculeDuTrajet, vehiculesIntegres } from '../src/domaine/vehicules';

describe('6.101 : le voyage en temps réel', () => {
  it('avance de 0 à 1 et compte les minutes qui restent', () => {
    const r = { debut: 1_000_000, dureeMin: 90 };
    expect(progressionReelle(r, 1_000_000)).toBe(0);
    expect(progressionReelle(r, 1_000_000 + 45 * 60_000)).toBeCloseTo(0.5);
    expect(progressionReelle(r, 1_000_000 + 200 * 60_000)).toBe(1);
    expect(resteReelMin(r, 1_000_000 + 30 * 60_000)).toBe(60);
    expect(resteReelMin(r, 1_000_000 + 30 * 60_000 + 1)).toBe(60);
    expect(resteReelMin(r, 1_000_000 + 300 * 60_000)).toBe(0);
  });
  it('dit la durée lisiblement', () => {
    expect(libelleDureeReelle(12)).toContain('12');
    expect(libelleDureeReelle(180)).toContain('3');
    expect(libelleDureeReelle(185)).toContain('05');
    expect(libelleDureeReelle(16 * 60)).toContain('16');
    expect(libelleDureeReelle(50 * 60)).toContain('2');
  });
  it('garde la durée réelle au départ, et la même horloge quand on reprend le même voyage', async () => {
    const db = new BaseQuete(`reel-${crypto.randomUUID()}`);
    await declarerQuete(db, 'Essai', '');
    await traiterTap(db, 'aube');
    const r = await traiterTap(db, 'route');
    const id = r.entreeId!;
    const v = vehiculesIntegres().find((x) => x.famille === 'navire')!;
    const tr = await partir(db, id, { destination: 'Ondine', distanceKm: 100, terrain: 'chemin', allure: 'normale', eau: true, moyen: 'bateau', vehicule: vehiculeDuTrajet(v), dureeReelleMin: 16 * 60 });
    expect(tr.reel?.dureeMin).toBe(960);
    const tr2 = await partir(db, id, { destination: 'Ondine', distanceKm: 100, terrain: 'chemin', allure: 'normale', eau: true, moyen: 'bateau', dureeReelleMin: 16 * 60 });
    expect(tr2.reel?.debut).toBe(tr.reel?.debut);
    const tr3 = await partir(db, id, { destination: 'Ondine', distanceKm: 100, terrain: 'chemin', allure: 'normale', eau: true, moyen: 'bateau' });
    expect(tr3.reel).toBeUndefined();
  });
  it('voit le véhicule de profil : la proue à droite', () => {
    // Un triangle à la proue (+Z) et un à la poupe (-Z) : la proue a le plus grand x à l'écran.
    const p = projeterProfil({ p: Float32Array.from([0, 0, 10, 1, 0, 10, 0, 1, 10, 0, 0, -10, 1, 0, -10, 0, 1, -10]), c: new Float32Array(6) });
    expect(p[0]!).toBeGreaterThan(p[9]!);
  });
});
