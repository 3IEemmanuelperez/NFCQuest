// Le contenu aléatoire (2.9) : abondant, sans doublon, sans trou, et sans « {jeton} » inconnu.
import { describe, expect, it } from 'vitest';
import evenements from '../data/evenements.json';
import fils from '../data/fils.json';
import lieux from '../data/lieux.json';
import meteo from '../data/meteo.json';
import nuits from '../data/nuits.json';
import oracle from '../data/oracle.json';
import pnj from '../data/pnj.json';
import trouvailles from '../data/trouvailles.json';
import voyage from '../data/voyage.json';

function textes(x: unknown, out: string[] = []): string[] {
  if (typeof x === 'string') out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => textes(y, out));
  else if (x && typeof x === 'object') Object.values(x).forEach((y) => textes(y, out));
  return out;
}
const sansDoublon = (l: unknown[]) => new Set(l.map((x) => JSON.stringify(x))).size === l.length;

describe('le contenu aléatoire', () => {
  it('chaque thème d’événement propose au moins 25 idées, toutes différentes', () => {
    for (const t of Object.values(evenements.themes)) {
      expect(t.idees.length).toBeGreaterThanOrEqual(25);
      expect(sansDoublon(t.idees)).toBe(true);
    }
    expect(Object.keys(evenements.themes).length).toBeGreaterThanOrEqual(12);
  });
  it('les tables de l’Oracle sont larges', () => {
    for (const [k, t] of Object.entries(oracle.tables)) {
      expect(t.length, k).toBeGreaterThanOrEqual(40);
      expect(sansDoublon(t), k).toBe(true);
    }
  });
  it('les fils n’utilisent que {pnj} et {lieu}', () => {
    for (const t of textes([fils.evolutions, fils.surprises])) for (const j of t.match(/\{[^}]*\}/g) ?? []) expect(['{pnj}', '{lieu}']).toContain(j);
  });
  it('aucun texte vide, nulle part', () => {
    for (const d of [evenements, fils, lieux, meteo, nuits, oracle, pnj, trouvailles, voyage]) for (const t of textes(d)) expect(t.trim()).not.toBe('');
  });
  it('chaque lieu a au moins 8 odeurs, sons et choses étranges', () => {
    for (const t of Object.values(lieux.types)) for (const l of [t.odeurs, t.sons, t.etranges]) expect(l.length).toBeGreaterThanOrEqual(8);
  });
  it('40 rêves, des présages pour chaque temps, des PNJ variés', () => {
    expect(meteo.reves.length).toBeGreaterThanOrEqual(40);
    for (const p of Object.values(meteo.presages)) expect(p.length).toBeGreaterThanOrEqual(10);
    for (const p of Object.values(pnj.peuples)) expect(p.prenomsF.length + p.prenomsM.length + p.noms.length).toBeGreaterThanOrEqual(45);
    expect(pnj.traits.length).toBeGreaterThanOrEqual(45);
    expect(pnj.envies.length).toBeGreaterThanOrEqual(45);
    expect(trouvailles.indices.length).toBeGreaterThanOrEqual(40);
  });
});
