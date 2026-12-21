import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { declarerQuete, faireHalte, lireEtat, partir, traiterTap } from '../src/domaine/jeu';
import { astre, couches, couleursCiel, crete, densiteEtoiles, lumiere, sceneDuVoyage, sonsDuPaysage, terrainParDefaut, volumeSelonVue } from '../src/domaine/paysage';
import { changerReglage, REGLAGES_DEFAUT, reglages, relireReglages } from '../src/domaine/reglages';
import type { Journee, Quete } from '../src/domaine/types';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  relireReglages();
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
const T0 = new Date('2026-12-15T07:00:00Z');
const plus = (min: number) => new Date(T0.getTime() + min * 60_000);

const quete = (q: Partial<Quete> = {}): Quete => ({
  id: 'q',
  titre: 'Q',
  objectif: '',
  statut: 'active',
  debut: T0.toISOString(),
  jourCourant: 3,
  saison: 'printemps',
  climat: 'tempere',
  ...q,
});
const journee = (j: Partial<Journee> = {}): Journee => ({
  id: 'j',
  queteId: 'q',
  numero: 3,
  ouverte: true,
  moment: 'matin',
  mode: 'indetermine',
  ouverteLe: T0.toISOString(),
  heure: 9,
  ...j,
});
const trajet = { destination: 'Loin', distanceKm: 100, parcouruKm: 0, terrain: 'montagne' as const, allure: 'normale' as const, eau: false, depuisJour: 3 };

describe('Le paysage du voyage (6.7)', () => {
  it('en route, le terrain du trajet ; sur place, celui du dernier trajet ; sinon celui du climat', () => {
    expect(sceneDuVoyage(quete({ trajet }), journee({ mode: 'en-route' }), undefined).terrain).toBe('montagne');
    const lieu = { type: 'village' as const, eau: false };
    const s = sceneDuVoyage(quete({ dernierTerrain: 'foret' }), journee({ mode: 'sur-place', lieuId: 'l' }), lieu);
    expect(s.terrain).toBe('foret');
    expect(s.decor).toBe('village');
    expect(sceneDuVoyage(quete({ climat: 'froid' }), journee(), undefined).terrain).toBe('neige');
    expect(terrainParDefaut('aride')).toBe('plaine');
    expect(terrainParDefaut('tropical')).toBe('foret');
  });

  it('même journée, même halte : même paysage ; une halte de plus, un autre horizon', () => {
    const a = sceneDuVoyage(quete({ trajet }), journee({ mode: 'en-route', heuresMarche: 2 }), undefined);
    const b = sceneDuVoyage(quete({ trajet }), journee({ mode: 'en-route', heuresMarche: 2 }), undefined);
    const c = sceneDuVoyage(quete({ trajet }), journee({ mode: 'en-route', heuresMarche: 5 }), undefined);
    expect(a.graine).toBe(b.graine);
    expect(c.graine).not.toBe(a.graine);
    expect(couches(a)).toEqual(couches(b));
  });

  it('le ciel suit le moment de la quête, la nuit au camp, ou l’heure réelle si on la demande', () => {
    expect(sceneDuVoyage(quete(), journee({ heure: 15 }), undefined).heure).toBe(15);
    expect(sceneDuVoyage(quete(), journee({ heure: undefined, moment: 'soir' }), undefined).heure).toBe(19.5);
    const camp = sceneDuVoyage(quete(), journee({ ouverte: false }), undefined);
    expect(camp.camp).toBe(true);
    expect(camp.heure).toBe(23);
    expect(sceneDuVoyage(quete(), journee(), undefined, new Date(2026, 11, 21, 22, 30)).heure).toBe(22.5);
  });

  it('le ciel d’HorizonEngine : clair à midi, sombre à minuit, gris sous les nuages', () => {
    const somme = (c: number[]) => c.reduce((a, b) => a + b, 0);
    expect(somme(couleursCiel(13).haut)).toBeGreaterThan(somme(couleursCiel(0).haut) * 4);
    const clair = couleursCiel(13).haut;
    const gris = couleursCiel(13, 'couvert').haut;
    expect(Math.abs(gris[0] - gris[2])).toBeLessThan(Math.abs(clair[0] - clair[2]));
    expect(lumiere(13)).toBe(1);
    expect(lumiere(1)).toBeLessThan(0.3);
  });

  it('le soleil le jour, la lune la nuit, et leur arc', () => {
    expect(astre(13).sorte).toBe('soleil');
    expect(astre(13).hauteur).toBeGreaterThan(0.95);
    expect(astre(6).hauteur).toBeLessThan(0.15);
    expect(astre(1).sorte).toBe('lune');
    expect(astre(1).x).toBeGreaterThan(0.3);
    expect(densiteEtoiles(13)).toBe(0);
    expect(densiteEtoiles(1)).toBeGreaterThan(0);
    expect(densiteEtoiles(1, 'pluie')).toBe(0);
  });

  it('les crêtes fractales : reproductibles, en couches selon le terrain', () => {
    expect(crete(hasardAGraine(7), 64, 0.5, 1)).toEqual(crete(hasardAGraine(7), 64, 0.5, 1));
    expect(crete(hasardAGraine(7), 64, 0.5, 1)).toHaveLength(65);
    const s = sceneDuVoyage(quete({ trajet }), journee({ mode: 'en-route' }), undefined);
    const m = couches(s);
    expect(m).toHaveLength(5);
    expect(m[0]!.neige).toBeDefined();
    // Du lointain au premier plan, les couches descendent.
    expect(Math.max(...m[0]!.y)).toBeLessThan(Math.max(...m[4]!.y));
    const foret = couches({ ...s, terrain: 'foret' });
    expect(foret.slice(1).every((c) => c.arbres?.densite)).toBe(true);
    // La nuit éteint les couleurs.
    const jour = couches({ ...s, heure: 13 })[4]!.couleur;
    const nuit = couches({ ...s, heure: 1 })[4]!.couleur;
    expect(nuit[1]).toBeLessThan(jour[1]);
  });

  it('le désert et la jungle repeignent le paysage', () => {
    const s = sceneDuVoyage(quete({ climat: 'aride', trajet: { ...trajet, terrain: 'plaine' } }), journee({ mode: 'en-route', heure: 13 }), undefined);
    expect(couches(s)[1]!.arbres?.sorte).toBe('cactus');
    expect(couches({ ...s, climat: 'tropical' })[1]!.arbres?.sorte).toBe('palmier');
  });

  it('le départ en voyage retient le terrain, qui reste après l’arrivée', async () => {
    const db = new BaseQuete(`paysage-${n++}`);
    await db.open();
    bases.push(db);
    await declarerQuete(db, 'Q', '', T0);
    const d = await traiterTap(db, 'route', plus(5));
    await partir(db, d.entreeId!, { destination: 'Près', distanceKm: 4, terrain: 'marais', allure: 'normale', eau: true, moyen: 'pied' });
    const h = await traiterTap(db, 'route', plus(60));
    await faireHalte(db, h.entreeId!, 2);
    const { quete: q } = await lireEtat(db);
    expect(q?.dernierTerrain).toBe('marais');
  });

  it('réglages : le paysage est montré en couches, l’heure réelle reste éteinte', () => {
    const m = new Map<string, string>();
    const stockage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    (globalThis as { localStorage?: unknown }).localStorage = stockage;
    relireReglages();
    expect(REGLAGES_DEFAUT.paysage).toBe(true);
    expect(REGLAGES_DEFAUT.paysageStyle).toBe('couches');
    expect(REGLAGES_DEFAUT.paysageHeureReelle).toBe(false);
    changerReglage('paysageStyle', 'filDeFer');
    changerReglage('paysage', false);
    relireReglages();
    expect(reglages().paysageStyle).toBe('filDeFer');
    expect(reglages().paysage).toBe(false);
    stockage.setItem('nfcquest.paysageStyle', 'n’importe quoi');
    relireReglages();
    expect(reglages().paysageStyle).toBe('couches');
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('Les sons du paysage (6.7.1)', () => {
  const s = sceneDuVoyage(quete(), journee({ heure: 13 }), undefined);
  it('par beau temps : les oiseaux le jour, les grillons la nuit, le feu au camp', () => {
    expect(sonsDuPaysage(s)).toEqual(['oiseaux']);
    expect(sonsDuPaysage({ ...s, heure: 23 })).toEqual(['grillons']);
    expect(sonsDuPaysage({ ...s, heure: 23, camp: true })).toEqual(['feu', 'grillons']);
    // Pas de grillons dans le froid.
    expect(sonsDuPaysage({ ...s, heure: 23, saison: 'hiver' })).toEqual([]);
  });
  it('la météo a sa propre voix, et le feu brûle toujours au camp', () => {
    expect(sonsDuPaysage({ ...s, meteo: 'pluie' })).toEqual(['pluie']);
    expect(sonsDuPaysage({ ...s, meteo: 'orage', camp: true })).toEqual(['orage', 'feu']);
    expect(sonsDuPaysage({ ...s, meteo: 'couvert' })).toEqual(['oiseaux']);
  });
  it('les sons de l’accueil sont décochés par défaut', () => {
    expect(REGLAGES_DEFAUT.paysageSon).toBe(false);
  });
});

describe('Le son suit le défilement (6.7.2)', () => {
  it('plein son face au paysage, discret quand on s’en éloigne, jamais tout à fait muet', () => {
    expect(volumeSelonVue(1)).toBe(1);
    expect(volumeSelonVue(0)).toBeCloseTo(0.12);
    expect(volumeSelonVue(0.5)).toBeLessThan(0.5);
    expect(volumeSelonVue(0.5)).toBeGreaterThan(volumeSelonVue(0.2));
    expect(volumeSelonVue(3)).toBe(1);
  });
});
