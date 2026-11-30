import { describe, expect, it } from 'vitest';
import { BADGES, adresseSansBadge, lireBadge } from '../src/badges';

describe('lireBadge', () => {
  it('sans paramètre : aucun badge', () => {
    expect(lireBadge('')).toEqual({ kind: 'aucun' });
    expect(lireBadge('?b=')).toEqual({ kind: 'aucun' });
  });

  it('reconnaît chacun des neuf badges', () => {
    for (const b of BADGES) {
      expect(lireBadge(`?b=${b}&v=1`)).toEqual({ kind: 'badge', badge: b, version: 1 });
    }
  });

  it('tolère majuscules et version absente', () => {
    expect(lireBadge('?b=Aube')).toEqual({ kind: 'badge', badge: 'aube', version: 1 });
  });

  it('signale un badge inconnu', () => {
    expect(lireBadge('?b=dragon')).toEqual({ kind: 'inconnu', brut: 'dragon' });
  });

  it('signale une version de badge non gérée', () => {
    expect(lireBadge('?b=aube&v=9')).toEqual({ kind: 'version', badge: 'aube', version: 9 });
  });
});

describe('adresseSansBadge', () => {
  it('efface b et v en gardant le chemin', () => {
    expect(adresseSansBadge('https://x.github.io/NFCQuest/?b=aube&v=1')).toBe('/NFCQuest/');
  });

  it('garde les autres paramètres', () => {
    expect(adresseSansBadge('https://x.github.io/NFCQuest/?b=aube&v=1&debug=1')).toBe(
      '/NFCQuest/?debug=1',
    );
  });
});
