import { describe, expect, it } from 'vitest';
import { aretes, aReviser, fonctionsEveillees, INTERVALLES, noterTrace, palier, sommets, type EtatCiel } from '../src/domaine/apprentissageCiel';
import { calculerCiel, courseDeLaLune } from '../src/domaine/cielReel';

const JOUR = 86400000;

describe('6.92 · apprendre le ciel', () => {
  it('les figures : le Paladin (8 étoiles, 8 traits), la Couronne en W (5 étoiles, 4 traits)', () => {
    expect(sommets('paladin')).toHaveLength(8);
    expect(aretes('paladin')).toHaveLength(8);
    expect(sommets('couronne')).toHaveLength(5);
    expect(aretes('couronne')).toHaveLength(4);
    expect(aretes('chariot').length).toBeGreaterThanOrEqual(6);
  });

  it('les révisions espacées : de mémoire on monte, avec des erreurs on redescend, avec le modèle rien ne bouge', () => {
    const t0 = 1_000_000;
    const a = noterTrace(undefined, false, 0, t0);
    expect(a.boite).toBe(0);
    const b = noterTrace(a, true, 1, t0);
    expect(b).toEqual({ boite: 1, prochaine: t0 + INTERVALLES[1]! * JOUR });
    const c = noterTrace(b, true, 0, t0);
    expect(c.boite).toBe(2);
    expect(noterTrace(c, true, 3, t0).boite).toBe(1);
    const e: EtatCiel = { fiches: { chariot: b } };
    expect(aReviser(e, 'chariot', t0)).toBe(false);
    expect(aReviser(e, 'chariot', t0 + 2 * JOUR)).toBe(true);
  });

  it('les paliers et le Météograph qui s’éveille', () => {
    const f = { boite: 1, prochaine: 0 };
    expect(palier({ fiches: {} })).toBe(0);
    expect(palier({ fiches: { chariot: f, guet: f } })).toBe(1);
    const quatre = { chariot: f, guet: f, couronne: f, paladin: f };
    expect(palier({ fiches: quatre })).toBe(2);
    expect(palier({ fiches: quatre, lune: true })).toBe(3);
    expect(palier({ fiches: quatre, lune: true, horloge: true })).toBe(4);
    const forts = Object.fromEntries(Object.keys(quatre).map((k) => [k, { boite: 3, prochaine: 0 }]));
    expect(palier({ fiches: forts, lune: true, horloge: true })).toBe(5);
    expect(fonctionsEveillees(0)).toEqual([]);
    expect(fonctionsEveillees(2)).toEqual(['etoiles', 'lune']);
  });

  it('la course de la lune : un lever ou un coucher dans les 24 heures', () => {
    const d = new Date('2026-12-26T12:00:00Z');
    const c = courseDeLaLune(d);
    expect(Boolean(c.lever || c.coucher)).toBe(true);
    expect(calculerCiel(d).eclairee).toBeGreaterThan(0.8);
  });
});
