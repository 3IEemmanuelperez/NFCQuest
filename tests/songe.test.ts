import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  effacerSonge,
  enregistrerSonge,
  listerSonges,
  MIN_PORTRAITS,
  nouveauSonge,
  pret,
  programme,
  retenues,
  SONGE_QUESTARIA,
  cleFigure,
  type Figure,
} from '../src/domaine/songe';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';

const CATS = ['commun', 'peu-commun', 'rare', 'tres-rare', 'legendaire'] as const;
const figures = (n: number, univers = 'srd'): Figure[] =>
  Array.from({ length: n }, (_, i) => ({ famille: 'creature' as const, cibleId: `${univers}-${i}`, nom: `Monstre ${String.fromCharCode(90 - (i % 26))}${i}`, universId: univers, categorie: CATS[i % 5]! }));

describe('le Songe', () => {
  it('ne se lance qu’à partir de 25 portraits', () => {
    expect(MIN_PORTRAITS).toBe(25);
    expect(pret(SONGE_QUESTARIA, figures(24))).toEqual({ ok: false, n: 24, raison: 'Il faut au moins 25 photos\u00a0: 24 pour l’instant.' });
    expect(pret(SONGE_QUESTARIA, figures(25)).ok).toBe(true);
  });

  it('compte les portraits après ses filtres', () => {
    const s = { ...SONGE_QUESTARIA, univers: ['iwd'] };
    const l = [...figures(30), ...figures(10, 'iwd')];
    expect(retenues(s, l)).toHaveLength(10);
    expect(pret(s, l)).toMatchObject({ ok: false, n: 10 });
    expect(retenues({ univers: [], categories: ['legendaire'] }, l)).toHaveLength(8);
  });

  it('puise dans les familles choisies : 25 photos en tout, toutes familles confondues', () => {
    const autres: Figure[] = [
      ...Array.from({ length: 10 }, (_, i) => ({ famille: 'heros' as const, cibleId: `h${i}`, nom: `Héros ${i}` })),
      ...Array.from({ length: 5 }, (_, i) => ({ famille: 'lieu' as const, cibleId: `l${i}`, nom: `Lieu ${i}` })),
    ];
    const l = [...figures(12), ...autres];
    expect(pret(SONGE_QUESTARIA, l)).toMatchObject({ ok: true, n: 27 });
    // Un filtre de catégorie ne retient que des créatures légendaires, mais garde les héros et les lieux.
    expect(retenues({ ...SONGE_QUESTARIA, categories: ['legendaire'] }, l)).toHaveLength(2 + 15);
    expect(pret({ ...SONGE_QUESTARIA, familles: ['heros', 'lieu'] }, l)).toMatchObject({ ok: false, n: 15, raison: 'Il faut au moins 25 photos (avec ses choix)\u00a0: 15 pour l’instant.' });
    // Un songe d'avant la 4.0 (sans familles) reste celui des créatures.
    const ancien = { ...SONGE_QUESTARIA } as Partial<typeof SONGE_QUESTARIA>;
    delete ancien.familles;
    expect(retenues(ancien as typeof SONGE_QUESTARIA, l)).toHaveLength(12);
    const p = programme(SONGE_QUESTARIA, l, hasardAGraine(3));
    expect(new Set(p.map((x) => cleFigure(x.figure))).size).toBe(27);
  });

  it('passe chaque portrait une fois par tour, sans deux tableaux identiques de suite', () => {
    const p = programme(SONGE_QUESTARIA, figures(40), hasardAGraine(7));
    expect(new Set(p.map((x) => x.figure.cibleId)).size).toBe(40);
    for (let i = 1; i < p.length; i++) expect(p[i]!.tableau).not.toBe(p[i - 1]!.tableau);
    const seul = programme({ ...SONGE_QUESTARIA, tableaux: ['phosphore'] }, figures(5), hasardAGraine(1));
    expect(seul.every((x) => x.tableau === 'phosphore')).toBe(true);
  });

  it('range de A à Z, ou du commun au légendaire', () => {
    const alpha = programme({ ...SONGE_QUESTARIA, ordre: 'alpha' }, figures(30), hasardAGraine(2)).map((x) => x.figure.nom);
    expect(alpha).toEqual([...alpha].sort((a, b) => a.localeCompare(b)));
    const rangs = programme({ ...SONGE_QUESTARIA, ordre: 'categorie' }, figures(30), hasardAGraine(2)).map((x) => CATS.indexOf(x.figure.categorie as (typeof CATS)[number]));
    expect(rangs).toEqual([...rangs].sort((a, b) => a - b));
  });

  it('garde ses songes, et la sauvegarde les emporte', async () => {
    const db = new BaseQuete(`songe-${Math.random()}`);
    const s = { ...nouveauSonge(new Date('2026-12-10')), nom: 'Salle d’attente', duree: 15 };
    await enregistrerSonge(db, s);
    await enregistrerSonge(db, SONGE_QUESTARIA); // celui de base ne s'enregistre pas
    expect((await listerSonges(db)).map((x) => x.nom)).toEqual(['Le Songe de Questaria', 'Salle d’attente']);
    const lu = lireSauvegarde(JSON.stringify(await exporterSauvegarde(db, 'test')), db.verno);
    expect(lu.songes).toEqual([s]);
    await effacerSonge(db, s.id);
    expect(await listerSonges(db)).toHaveLength(1);
  });
});
