import { describe, expect, it } from 'vitest';
import {
  bordeePossible,
  choixOrdinateurNaval,
  effetDuVent,
  enEnfilade,
  hasardDuel,
  interditNaval,
  jouerTourNaval,
  manoeuvreNavale,
  MANOEUVRES_NAVALES,
  nouveauDuelNaval,
  permisesNavales,
  type DuelNaval,
} from '../src/domaine/duelNaval';
import type { Repere } from '../src/domaine/duel';

const r = (x: number, z: number, ax: number, az: number): Repere => ({ pos: [x, 0, z], av: [ax, 0, az], haut: [0, 1, 0] });

describe('6.123 : le duel naval', () => {
  it('vingt-six manœuvres, de A à Z, toutes à plat, vers trois directions', () => {
    expect(MANOEUVRES_NAVALES.map((m) => m.lettre).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    for (const m of MANOEUVRES_NAVALES) {
      expect(['gauche', 'droit', 'droite']).toContain(m.direction);
      for (const s of m.segments) expect(s.tangage ?? s.roulis ?? s.monte).toBeUndefined();
    }
  });

  it('on tire par le flanc : par le travers oui, droit devant non ; trop près, personne', () => {
    const a = r(0, 0, 1, 0);
    expect(bordeePossible(a, r(0, 150, 1, 0))).toEqual({ portee: 'moyenne', bord: 'tribord' });
    expect(bordeePossible(a, r(0, -80, 1, 0))).toEqual({ portee: 'courte', bord: 'babord' });
    expect(bordeePossible(a, r(150, 0, 1, 0))).toBeUndefined();
    expect(bordeePossible(a, r(0, 20, 1, 0))).toBeUndefined();
    expect(bordeePossible(a, r(0, 900, 1, 0))).toBeUndefined();
  });

  it("l'enfilade : prendre l'autre par l'avant ou l'arrière", () => {
    const a = r(0, 0, 1, 0);
    expect(enEnfilade(a, r(0, 150, 0, 1))).toBe(true); // il nous montre sa poupe
    expect(enEnfilade(a, r(0, 150, 1, 0))).toBe(false); // il nous montre son flanc
  });

  it('une batterie qui a tiré recharge un tour ; les renforts prennent les coups, et se refont', () => {
    let d: DuelNaval = nouveauDuelNaval('vaisseau', 'fregate');
    // Les deux bord à bord, en route parallèle, à portée moyenne.
    d = { ...d, capitaines: [{ ...d.capitaines[0], repere: r(0, 0, 1, 0) }, { ...d.capitaines[1], repere: r(0, 150, 1, 0) }] };
    const d1 = jouerTourNaval(d, 'D', 'D');
    expect(d1.historique[0]!.bordees.map((b) => b.bord).sort()).toEqual(['babord', 'tribord']);
    expect(d1.capitaines[0].charges).toEqual([true, false]);
    expect(d1.capitaines[1].charges).toEqual([false, true]);
    // Les renforts du vaisseau ont pris le coup de la frégate.
    expect(d1.capitaines[0].renforts).toBeLessThan(3);
    // Au tour suivant, les batteries rechargent : personne ne tire.
    const d2 = jouerTourNaval(d1, 'D', 'D');
    expect(d2.historique[1]!.bordees).toHaveLength(0);
    expect(d2.capitaines[0].charges).toEqual([true, true]);
    // Ni tiré ni touché : les charpentiers refont un renfort.
    expect(d2.capitaines[0].renforts).toBe(d1.capitaines[0].renforts + 1);
    // Tout est déterministe.
    expect(jouerTourNaval(d, 'D', 'D')).toEqual(d1);
  });

  it('le vent : largue, on file ; vent debout, on se traîne', () => {
    expect(effetDuVent(80)).toBeGreaterThan(effetDuVent(0));
    expect(effetDuVent(0)).toBeGreaterThan(effetDuVent(125));
    expect(effetDuVent(125)).toBeGreaterThan(effetDuVent(180));
  });

  it("l'inertie du vaisseau de ligne, et l'ordinateur qui joue toujours une manœuvre permise", () => {
    const d = nouveauDuelNaval('vaisseau', 'fregate');
    const lent = { ...d.capitaines[0], derniere: 'D' };
    expect(interditNaval(lent, manoeuvreNavale('W')!)).toBe('inertieRapide');
    expect(interditNaval({ ...d.capitaines[1], derniere: 'D' }, manoeuvreNavale('W')!)).toBeUndefined();
    const alea = hasardDuel(3);
    for (const niveau of ['cadet', 'as'] as const) {
      const l = choixOrdinateurNaval(d, 1, niveau, alea);
      expect(permisesNavales(d.capitaines[1]).map((m) => m.lettre)).toContain(l);
    }
  });
});
