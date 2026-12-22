import { afterEach, describe, expect, it, vi } from 'vitest';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';
import { colonne, defilerA, hauteurDefilee, REQUETE_GRIMOIRE } from '../src/ui/grimoireOuvert';

afterEach(() => vi.unstubAllGlobals());

describe('mode grimoire (6.12)', () => {
  it('ouvert par défaut, à partir d’un écran large tenu à l’horizontale', () => {
    expect(REGLAGES_DEFAUT.grimoireOuvert).toBe(true);
    expect(REQUETE_GRIMOIRE).toContain('landscape');
    // Un téléphone en paysage (≈ 850 px) reste en onglets ; un iPad (1024 px et plus) s'ouvre.
    const seuil = Number(/min-width: (\d+)px/.exec(REQUETE_GRIMOIRE)![1]);
    expect(seuil).toBeGreaterThan(932);
    expect(seuil).toBeLessThanOrEqual(1024);
  });

  it('sans colonnes, le défilement reste celui de la page', () => {
    const vers = vi.fn();
    vi.stubGlobal('scrollTo', vers);
    vi.stubGlobal('scrollY', 120);
    expect(colonne('grimoire')).toBeNull();
    expect(hauteurDefilee('grimoire')).toBe(120);
    defilerA('des', 0);
    expect(vers).toHaveBeenCalledWith(0, 0);
  });
});
