// 6.65 : les lieux préparés à l'avance, et le chien de garde de la base.
import { describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { destinationsProposees, listerLieux, preparerLieu } from '../src/domaine/jeu';
import { BaseQuete } from '../src/donnees/base';
import { CLIMATS } from '../src/domaine/meteo';
import { avant, noterRelance, relancesRecentes, sonder } from '../src/donnees/veille';

const nouvelleBase = () => new BaseQuete(`prep-${crypto.randomUUID()}`);

describe('6.65 · préparer un lieu à l’avance', () => {
  it('crée un lieu jamais visité, sans doublon de nom (aux accents près)', async () => {
    const db = nouvelleBase();
    const a = await preparerLieu(db, { nom: '  Château Noir ', type: 'village', eau: true, climat: CLIMATS[0]! });
    expect(a.nom).toBe('Château Noir');
    expect(a.visites).toEqual([]);
    expect(a.climat).toBe(CLIMATS[0]);
    const b = await preparerLieu(db, { nom: 'chateau noir', type: 'village', eau: false });
    expect(b.id).toBe(a.id);
    expect(await listerLieux(db)).toHaveLength(1);
    await expect(preparerLieu(db, { nom: '   ', type: 'village', eau: false })).rejects.toThrow();
  });

  it('une île préparée a une taille', async () => {
    const db = nouvelleBase();
    expect((await preparerLieu(db, { nom: 'Île aux Mouettes', type: 'ile', eau: true })).taille).toBe('moyenne');
  });

  it('les destinations proposées : filtrées par la saisie, sans le lieu où l’on est, ni celui déjà écrit', async () => {
    const db = nouvelleBase();
    const ici = await preparerLieu(db, { nom: 'Bourg-Lys', type: 'village', eau: false });
    await preparerLieu(db, { nom: 'Port-Écume', type: 'village', eau: true });
    await preparerLieu(db, { nom: 'Tour d’Écume', type: 'village', eau: false });
    const lieux = await listerLieux(db);
    expect(destinationsProposees(lieux, '', ici.id).map((l) => l.nom).sort()).toEqual(['Port-Écume', 'Tour d’Écume']);
    expect(destinationsProposees(lieux, 'ecume', ici.id)).toHaveLength(2);
    expect(destinationsProposees(lieux, 'Port-Écume', ici.id)).toHaveLength(0);
    expect(destinationsProposees(lieux, 'bourg')).toHaveLength(1);
  });
});

describe('6.65 · le chien de garde de la base', () => {
  it('une base qui répond est « ok »', async () => {
    expect(await sonder(nouvelleBase())).toBe('ok');
  });

  it('une promesse qui ne vient jamais est « trop tard »', async () => {
    expect(await avant(new Promise(() => undefined), 20)).toBe('trop-tard');
    expect(await avant(Promise.resolve(3), 20)).toBe(3);
  });

  it('pas plus de deux rechargements en trois minutes', () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(noterRelance(st, 1_000_000)).toBe(true);
    expect(noterRelance(st, 1_000_500)).toBe(true);
    expect(noterRelance(st, 1_001_000)).toBe(false);
    expect(noterRelance(st, 1_000_000 + 4 * 60_000)).toBe(true);
    expect(relancesRecentes('pas du json', 0)).toEqual([]);
  });
});

describe('6.66 · un lieu achetable', () => {
  it('se prépare achetable, se décoche, et la Compagnie peut l’acheter', async () => {
    const { acheterLieu, modifierLieu } = await import('../src/domaine/jeu');
    const db = nouvelleBase();
    const a = await preparerLieu(db, { nom: 'La Maison du Phare', type: 'village', eau: true, achetable: true });
    expect(a.achetable).toBe(true);
    const b = await preparerLieu(db, { nom: 'Le Moulin', type: 'village', eau: false });
    expect(b.achetable).toBeUndefined();
    await acheterLieu(db, b.id); // pas à vendre : rien ne change
    expect((await db.lieux.get(b.id))!.proprietaire).toBeUndefined();
    await acheterLieu(db, a.id);
    const achete = (await db.lieux.get(a.id))!;
    expect(achete.proprietaire).toBe('compagnie');
    expect(achete.achetable).toBeUndefined();
    await modifierLieu(db, b.id, { achetable: true });
    expect((await db.lieux.get(b.id))!.achetable).toBe(true);
    await modifierLieu(db, b.id, { achetable: false });
    expect('achetable' in (await db.lieux.get(b.id))!).toBe(false);
  });
});
