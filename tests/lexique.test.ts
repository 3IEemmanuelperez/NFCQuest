import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cleGlossaire,
  corriger,
  corrigerGlossaire,
  corrigerRegles,
  ecrireLexique,
  lireLexique,
  nettoyer,
  nombreDeCorrections,
  retablir,
  retablirTout,
  verifier,
} from '../src/domaine/lexique';
import { langue, t, texteOriginal, type Cle } from '../src/i18n';
import type { Regles, TermeGlossaire } from '../src/domaine/regles';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

const memoire = new Map<string, string>();
beforeEach(() => {
  memoire.clear();
  (globalThis as any).localStorage = {
    getItem: (k: string) => memoire.get(k) ?? null,
    setItem: (k: string, v: string) => void memoire.set(k, v),
    removeItem: (k: string) => void memoire.delete(k),
  };
  ecrireLexique({});
});
afterEach(() => ecrireLexique({}));

describe('lexiques éditables (6.13)', () => {
  it('une correction passe par-dessus le texte d’origine, sans le toucher', () => {
    const cle = 'commun.garder';
    const avant = t(cle as Cle);
    expect(corriger(cle, texteOriginal(cle)!, 'Conserver', langue())).toBe('ok');
    expect(t(cle as Cle)).toBe('Conserver');
    expect(texteOriginal(cle)).toBe(avant);
    retablir(cle, langue());
    expect(t(cle as Cle)).toBe(avant);
  });

  it('les variables doivent survivre ; une phrase vide est refusée', () => {
    expect(verifier('Bonjour {nom}, jour {n}', 'Salut {n} {nom}')).toBe('ok');
    expect(verifier('Bonjour {nom}', 'Bonjour')).toBe('variables');
    expect(verifier('Bonjour {nom}', 'Bonjour {nm}')).toBe('variables');
    expect(verifier('Bonjour', '   ')).toBe('vide');
    expect(corriger('x', 'Bonjour {nom}', 'Bonjour', 'fr')).toBe('variables');
    expect(nombreDeCorrections('fr')).toBe(0);
  });

  it('revenir au texte d’origine efface la correction ; tout rétablir vide une langue', () => {
    corriger('a', 'A', 'B', 'fr');
    corriger('b', 'C', 'D', 'fr');
    corriger('a', 'A', 'Z', 'en');
    corriger('a', 'A', 'A', 'fr');
    expect(lireLexique().fr).toEqual({ b: 'D' });
    retablirTout('fr');
    expect(lireLexique()).toEqual({ en: { a: 'Z' } });
  });

  it('le glossaire et sa section des règles suivent la correction', () => {
    const g: TermeGlossaire[] = [{ id: 'g--a', terme: 'À terre [État]', motif: 'À terre', blocs: [{ t: 'p', x: 'Un' }, { t: 'tab', l: [['x']] }, { t: 'p', x: 'Deux' }] }];
    const m = { [cleGlossaire('g--a', 'terme')]: 'Au sol [État]', [cleGlossaire('g--a', 2)]: 'Deux, mieux dit', [cleGlossaire('g--a', 1)]: 'tableau' };
    const c = corrigerGlossaire(g, m)[0]!;
    expect(c.terme).toBe('Au sol [État]');
    expect(c.motif).toBe('À terre');
    expect(c.blocs[2]).toEqual({ t: 'p', x: 'Deux, mieux dit' });
    expect(c.blocs[1]).toEqual({ t: 'tab', l: [['x']] });
    expect(corrigerGlossaire(g, {})).toBe(g);
    const r = { chapitres: [{ id: 'g', titre: 'G', sections: [{ id: 'g--a', titre: 'À terre [État]', niveau: 3, blocs: g[0]!.blocs }] }], objets: [] } as unknown as Regles;
    expect(corrigerRegles(r, m).chapitres[0]!.sections[0]!.titre).toBe('Au sol [État]');
  });

  it('un fichier abîmé ne casse rien', () => {
    expect(nettoyer({ fr: { a: 3, b: 'ok', c: '  ' }, de: { x: 'y' }, en: 'non' })).toEqual({ fr: { b: 'ok' } });
    memoire.set('nfcquest.lexique', '{pas du json');
    expect(nettoyer(null)).toEqual({});
  });

  it('les corrections voyagent dans la sauvegarde', async () => {
    corriger('commun.garder', texteOriginal('commun.garder')!, 'Conserver', 'fr');
    const db = new BaseQuete(`lex-${Math.random()}`);
    await db.open();
    const s = await exporterSauvegarde(db, 'x');
    expect(s.lexique?.fr?.['commun.garder']).toBe('Conserver');
    ecrireLexique({});
    await importerSauvegarde(db, s);
    expect(lireLexique().fr?.['commun.garder']).toBe('Conserver');
  });
});
