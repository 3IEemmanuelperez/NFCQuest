// 6.10 : l'altitude. Les terrains de montagne, la neige cochée, les règles de la haute altitude.
import { describe, expect, it } from 'vitest';
import { couches, sceneDuVoyage } from '../src/domaine/paysage';
import { REGLAGES_DEFAUT } from '../src/domaine/reglages';
import type { Journee, Quete } from '../src/domaine/types';
import {
  allureEffective,
  enAltitude,
  marcheForcee,
  nomTerrain,
  peutEtreEnneige,
  proposerIncidents,
  reglesTrajet,
  TERRAINS,
  type Trajet,
} from '../src/domaine/voyage';
import { candidates, chargerBestiaire } from '../src/domaine/bestiaire';

const quete = (q: Partial<Quete> = {}): Quete => ({ id: 'q', titre: 'Q', objectif: '', statut: 'active', debut: '2026-12-21T07:00:00Z', jourCourant: 2, saison: 'ete', climat: 'tempere', ...q });
const journee = (j: Partial<Journee> = {}): Journee => ({ id: 'j', queteId: 'q', numero: 2, ouverte: true, moment: 'matin', mode: 'en-route', ouverteLe: '2026-12-21T07:00:00Z', heure: 10, ...j });
const trajet = (t: Partial<Trajet> = {}): Trajet => ({ destination: 'Caradhras', distanceKm: 50, parcouruKm: 0, terrain: 'hauteMontagne', allure: 'rapide', eau: false, depuisJour: 2, ...t });

describe('les terrains d’altitude', () => {
  it('quatre terrains nouveaux, nommés, au choix du badge Route', () => {
    for (const x of ['hauteMontagne', 'escarpe', 'col', 'glacier'] as const) {
      expect(TERRAINS).toContain(x);
      expect(nomTerrain(x).length).toBeGreaterThan(2);
      expect(proposerIncidents(x, undefined, 'matin', () => 0.3)).toHaveLength(3);
    }
    expect(allureEffective('rapide', 'hauteMontagne')).toBe('lente');
  });

  it('en haute altitude, chaque heure de marche compte double pour l’épuisement', () => {
    expect(enAltitude('hauteMontagne')).toBe(true);
    expect(enAltitude('escarpe')).toBe(false);
    // 4 h déjà, 2 h de plus : 12 heures « comptées » au lieu de 6, donc 4 jets (9e à 12e heure).
    expect(marcheForcee(4, 2, 'pied', 'hauteMontagne')).toEqual([11, 12, 13, 14]);
    expect(marcheForcee(4, 2, 'pied', 'montagne')).toEqual([]);
  });

  it('sous la neige cochée : pas d’allure rapide, et la règle rappelée', () => {
    expect(peutEtreEnneige('foret')).toBe(true);
    expect(peutEtreEnneige('glacier')).toBe(false);
    expect(allureEffective('rapide', 'plaine', 'pied', true)).toBe('normale');
    expect(reglesTrajet(trajet({ terrain: 'plaine', enneige: true })).length).toBeGreaterThan(reglesTrajet(trajet({ terrain: 'plaine' })).length);
  });

  it('les rencontres d’altitude puisent dans la montagne et les neiges', async () => {
    const b = await chargerBestiaire();
    const hm = candidates(b, { terrain: 'hauteMontagne', moment: 'matin' } as never);
    const m = candidates(b, { terrain: 'montagne', moment: 'matin' } as never);
    expect(hm.length).toBeGreaterThanOrEqual(m.length);
    expect(hm.length).toBeLessThan(b.creatures.length);
  });
});

describe('le paysage d’altitude', () => {
  it('la haute montagne : des sommets enneigés au-dessus d’une mer de nuages, en relief', () => {
    const s = sceneDuVoyage(quete({ trajet: trajet() }), journee(), undefined);
    expect(s.enneige).toBe(true);
    const c = couches(s);
    expect(c.some((x) => x.nuages)).toBe(true);
    expect(c[0]!.neige).toBeDefined();
    expect(c.some((x) => x.relief)).toBe(true);
  });

  it('l’escarpé a ses falaises, le glacier sa glace, le col son creux au milieu', () => {
    const s = sceneDuVoyage(quete({ trajet: trajet({ terrain: 'escarpe' }) }), journee(), undefined);
    expect(couches(s).some((x) => x.falaises)).toBe(true);
    expect(couches({ ...s, terrain: 'glacier' }).some((x) => x.glace)).toBe(true);
    const col = couches({ ...s, terrain: 'col' });
    const creux = col[1]!.col!;
    expect(creux).toBeGreaterThan(0.3);
    expect(creux).toBeLessThan(0.7);
  });

  it('une forêt cochée enneigée blanchit, ou quand il neige ; sinon non', () => {
    const verte = sceneDuVoyage(quete({ trajet: trajet({ terrain: 'foret' }) }), journee(), undefined);
    const blanche = sceneDuVoyage(quete({ trajet: trajet({ terrain: 'foret', enneige: true }) }), journee(), undefined);
    const neigeQuiTombe = sceneDuVoyage(quete({ trajet: trajet({ terrain: 'foret' }) }), journee({ meteo: { type: 'neige' } as never }), undefined);
    expect(verte.enneige).toBeUndefined();
    expect(blanche.enneige).toBe(true);
    expect(neigeQuiTombe.enneige).toBe(true);
    const somme = (x: number[]) => x.reduce((a, b) => a + b, 0);
    expect(somme(couches(blanche).at(-1)!.couleur)).toBeGreaterThan(somme(couches(verte).at(-1)!.couleur) + 150);
  });

  it('le ciel en temps réel reste décoché par défaut', () => {
    expect(REGLAGES_DEFAUT.paysageHeureReelle).toBe(false);
  });
});
