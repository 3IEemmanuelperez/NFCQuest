import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  allureEffective,
  distanceDepuisJours,
  dureeFloue,
  KM_PAR_JOUR_NORMAL,
  marcheForcee,
  marcher,
  momentDeLHeure,
  proposerIncidents,
  reglesTrajet,
  TERRAINS,
  tirerIncident,
  type Trajet,
} from '../src/domaine/voyage';

const trajet = (t: Partial<Trajet> = {}): Trajet => ({
  destination: 'Gué-du-Loup', distanceKm: 30, parcouruKm: 0, terrain: 'plaine',
  allure: 'normale', eau: false, depuisJour: 1, ...t,
});

describe('allures (PHB 2024) et terrains (DMG 2024)', () => {
  it('vitesses : lente 3 km/h, normale 4,5 km/h, rapide 6 km/h', () => {
    expect(marcher(trajet({ allure: 'lente' }), 2).km).toBe(6);
    expect(marcher(trajet({ allure: 'normale' }), 2).km).toBe(9);
    expect(marcher(trajet({ allure: 'rapide' }), 2).km).toBe(12);
    expect(KM_PAR_JOUR_NORMAL).toBe(36);
  });
  it('la montagne et le marais imposent l’allure lente ; la forêt, la normale', () => {
    expect(allureEffective('rapide', 'montagne')).toBe('lente');
    expect(allureEffective('rapide', 'marais')).toBe('lente');
    expect(allureEffective('rapide', 'foret')).toBe('normale');
    expect(allureEffective('rapide', 'route')).toBe('rapide');
    expect(allureEffective('lente', 'plaine')).toBe('lente');
    expect(marcher(trajet({ allure: 'rapide', terrain: 'montagne' }), 4).km).toBe(12);
  });
  it('rappel quand le terrain plafonne l’allure, et DD de navigation', () => {
    const r = reglesTrajet(trajet({ allure: 'rapide', terrain: 'foret' }));
    expect(r[0]).toMatch(/impose une allure normale/);
    expect(r.some((x) => x.includes('DD 15'))).toBe(true);
    expect(reglesTrajet(trajet({ terrain: 'route' })).some((x) => x.includes('Survie'))).toBe(false);
  });
});

describe('distance', () => {
  it('décompte jusqu’à l’arrivée, sans distance négative', () => {
    let t = trajet({ distanceKm: 20 });
    const a = marcher(t, 3);
    expect(a.reste).toBe(6.5);
    expect(a.arrive).toBe(false);
    t = a.trajet;
    const b = marcher(t, 2);
    expect(b.reste).toBe(0);
    expect(b.arrive).toBe(true);
  });
});

describe('temps', () => {
  it('l’heure donne le moment de la journée', () => {
    expect(momentDeLHeure(6)).toBe('matin');
    expect(momentDeLHeure(13)).toBe('apres-midi');
    expect(momentDeLHeure(19)).toBe('soir');
    expect(momentDeLHeure(22)).toBe('nuit');
    expect(momentDeLHeure(26)).toBe('nuit');
  });
  it('marche forcée : DD 10 + 1 par heure au-delà de 8', () => {
    expect(marcheForcee(4, 4)).toEqual([]);
    expect(marcheForcee(7, 3)).toEqual([11, 12]);
  });
});

describe('incidents de halte', () => {
  it('« rien » est un résultat possible, et la route est plus animée que la montagne', () => {
    const compte = (terrain: Trajet['terrain']) => {
      const h = hasardAGraine(11);
      let n = 0;
      for (let i = 0; i < 2000; i++) if (tirerIncident(terrain, undefined, 'matin', h)) n++;
      return n;
    };
    expect(compte('route')).toBeGreaterThan(compte('montagne'));
    expect(compte('montagne')).toBeLessThan(2000);
  });
  it('chaque terrain fournit 3 propositions différentes', () => {
    for (const t of TERRAINS) {
      const p = proposerIncidents(t, undefined, 'matin', hasardAGraine(4));
      expect(p).toHaveLength(3);
      expect(new Set(p.map((x) => x.signe)).size).toBe(3);
    }
  });
});

describe('sans kilomètres : durées floues et moyens de voyage', () => {
  it('le reste du voyage se dit en durée, jamais en km', () => {
    const j = KM_PAR_JOUR_NORMAL;
    expect(dureeFloue(0)).toBe('tu es à destination');
    expect(dureeFloue(j * 0.1)).toBe('la destination est toute proche');
    expect(dureeFloue(j * 0.25)).toBe('encore quelques heures');
    expect(dureeFloue(j * 0.5)).toBe('encore une demi-journée');
    expect(dureeFloue(j)).toBe('encore environ une journée');
    expect(dureeFloue(j * 1.5)).toBe('encore un jour et demi');
    expect(dureeFloue(j * 2)).toBe('encore environ deux jours');
    expect(dureeFloue(j * 5)).toBe('encore environ 5 jours');
  });
  it('« deux jours à cheval » : le cheval va plus loin, mais il reste deux jours de cheval', () => {
    const d = distanceDepuisJours(2, 'monture');
    expect(d).toBeGreaterThan(distanceDepuisJours(2, 'pied'));
    expect(dureeFloue(d, 'monture')).toBe('encore environ deux jours');
    expect(dureeFloue(d, 'pied')).not.toBe('encore environ deux jours');
  });
  it('le chariot plafonne à l’allure normale ; le bateau ignore la marche forcée', () => {
    expect(allureEffective('rapide', 'route', 'chariot')).toBe('normale');
    expect(marcheForcee(7, 3, 'bateau')).toEqual([]);
    expect(reglesTrajet(trajet({ allure: 'rapide', terrain: 'route', moyen: 'chariot' }))[0]).toMatch(
      /Voyager en chariot impose une allure normale/,
    );
  });
  it('aucune règle affichée ne parle de km', () => {
    for (const t of TERRAINS) {
      for (const r of reglesTrajet(trajet({ terrain: t }))) expect(r).not.toMatch(/km/);
    }
  });
});
