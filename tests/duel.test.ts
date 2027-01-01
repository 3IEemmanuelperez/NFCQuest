import { describe, expect, it } from 'vitest';
import {
  angleVers,
  annoncer,
  apresPerdus,
  appliquer,
  aspectDe,
  choixOrdinateur,
  dansLaQueue,
  AEROFREINS,
  KEROSENE_PC,
  hasardDuel,
  interdit,
  jouerTour,
  manoeuvre,
  MANOEUVRES,
  nouveauDuel,
  permises,
  portee,
  poursuivi,
  tirPossible,
  vueVers,
  type Duel,
  type Repere,
} from '../src/domaine/duel';

const ICI: Repere = { pos: [0, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] };
const proche = (a: number[], b: number[], e = 1) => a.every((x, i) => Math.abs(x - b[i]!) <= e);

describe('le duel spatial : les manœuvres', () => {
  it('vingt-six manœuvres, de A à Z, chacune la sienne ; puis les cinq de la postcombustion (6.129)', () => {
    expect(MANOEUVRES.map((m) => m.lettre).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456');
    expect(new Set(MANOEUVRES.map((m) => m.cle)).size).toBe(32);
  });
  it('6.129 : la postcombustion : aux avions à réaction seulement, deux de suite, le kérosène compté, pas de ralenti juste après', () => {
    const hel = nouveauDuel('intercepteur', 'intercepteur', [false, true]);
    expect(interdit(hel.pilotes[0], manoeuvre('1')!)).toBe('reacteur');
    expect(permises(hel.pilotes[0]).some((m) => m.vitesse === 3)).toBe(false);
    expect(permises(hel.pilotes[1]).filter((m) => m.vitesse === 3)).toHaveLength(5);
    expect(interdit(hel.pilotes[0], manoeuvre('6')!)).toBe('reacteur');
    let d = jouerTour(hel, 'M', '1');
    expect(d.pilotes[1].pc).toBe(KEROSENE_PC - 1);
    expect(interdit(d.pilotes[1], manoeuvre('D')!)).toBe('inertiePc');
    d = jouerTour(d, 'M', '2');
    expect(interdit(d.pilotes[1], manoeuvre('1')!)).toBe('pcSuite');
    d = jouerTour(d, 'M', 'M');
    expect(interdit(d.pilotes[1], manoeuvre('1')!)).toBeUndefined();
    expect(interdit({ ...d.pilotes[1], pc: 0 }, manoeuvre('1')!)).toBe('kerosene');
    // La postcombustion va plus loin que le plein gaz.
    expect(appliquer(ICI, manoeuvre('1')!).pos[0]).toBeGreaterThan(appliquer(ICI, manoeuvre('W')!).pos[0]);
  });
  it('tout droit avance d’un pas de croisière, sans tourner', () => {
    const r = appliquer(ICI, manoeuvre('M')!);
    expect(proche(r.pos, [95, 0, 0])).toBe(true);
    expect(proche(r.av, [1, 0, 0], 1e-6)).toBe(true);
  });
  it('un virage à droite tourne de 60° vers la droite (+z), à gauche vers -z', () => {
    const d = appliquer(ICI, manoeuvre('S')!);
    const g = appliquer(ICI, manoeuvre('J')!);
    expect(d.pos[2]).toBeGreaterThan(20);
    expect(g.pos[2]).toBeLessThan(-20);
    expect(proche(d.av, [0.5, 0, Math.sqrt(3) / 2], 1e-3)).toBe(true);
  });
  it('l’Immelmann fait demi-tour en montant, à l’endroit ; la plongée retournée en descendant', () => {
    const i = appliquer(ICI, manoeuvre('N')!);
    expect(i.pos[1]).toBeGreaterThan(40);
    expect(proche(i.av, [-1, 0, 0], 1e-3)).toBe(true);
    expect(proche(i.haut, [0, 1, 0], 1e-3)).toBe(true);
    const o = appliquer(ICI, manoeuvre('O')!);
    expect(o.pos[1]).toBeLessThan(-40);
    expect(proche(o.av, [-1, 0, 0], 1e-3)).toBe(true);
  });
  it('le looping revient à son point de départ, dans le même sens', () => {
    const r = appliquer(ICI, manoeuvre('X')!);
    expect(proche(r.pos, [0, 0, 0], 2)).toBe(true);
    expect(proche(r.av, [1, 0, 0], 1e-3)).toBe(true);
  });
  it('les tonneaux glissent sur le côté et gardent leur cap', () => {
    const r = appliquer(ICI, manoeuvre('Y')!);
    expect(r.pos[2]).toBeGreaterThan(40);
    expect(proche(r.av, [1, 0, 0], 1e-3)).toBe(true);
    expect(proche(r.haut, [0, 1, 0], 1e-3)).toBe(true);
  });
});

describe('le duel spatial : les règles', () => {
  it('le chasseur à boucliers ne passe pas de rapide à lente ; l’intercepteur si (sauf la volte)', () => {
    const d = jouerTour(nouveauDuel('boucliers', 'intercepteur'), 'W', 'W');
    expect(interdit(d.pilotes[0], manoeuvre('D')!)).toBe('inertieLent');
    expect(interdit(d.pilotes[1], manoeuvre('D')!)).toBeUndefined();
    expect(interdit(d.pilotes[1], manoeuvre('C')!)).toBe('inertieLent');
  });
  it('pas deux tonneaux de suite, et pas plus de rapides que permis', () => {
    let d = nouveauDuel('boucliers', 'intercepteur');
    d = jouerTour(d, 'V', 'V');
    expect(interdit(d.pilotes[0], manoeuvre('Y')!)).toBe('tonneau');
    d = jouerTour(d, 'W', 'W');
    expect(interdit(d.pilotes[0], manoeuvre('U')!)).toBe('rapides');
    expect(interdit(d.pilotes[1], manoeuvre('U')!)).toBeUndefined();
  });
  it('le poursuivi annonce une direction : seules ses manœuvres dans ce sens restent permises', () => {
    const d = annoncer(nouveauDuel('boucliers', 'boucliers'), 0, 'gauche');
    expect(permises(d.pilotes[0]).every((m) => m.direction === 'gauche')).toBe(true);
    expect(permises(d.pilotes[1]).length).toBe(26);
  });
  it('les portées, la vue depuis le cockpit, ce qu’on voit de l’autre', () => {
    expect([portee(80), portee(200), portee(400), portee(600), portee(900)]).toEqual(['courte', 'moyenne', 'longue', 'hors', 'perdu']);
    const lui: Repere = { pos: [100, 0, 0], av: [-1, 0, 0], haut: [0, 1, 0] };
    expect(vueVers(ICI, lui)).toBe('avant');
    expect(aspectDe(ICI, lui)).toBe('face');
    expect(vueVers(ICI, { ...lui, pos: [-100, 0, 0] })).toBe('arriere');
    expect(vueVers(ICI, { ...lui, pos: [0, 100, 0] })).toBe('haut');
    expect(vueVers(ICI, { ...lui, pos: [30, 0, 100] })).toBe('droite');
  });
  it('on tire sur ce qu’on a dans le nez, à portée ; pas sur ce qui est derrière', () => {
    expect(tirPossible(ICI, { pos: [100, 5, 0], av: [1, 0, 0], haut: [0, 1, 0] })).toBe('courte');
    expect(tirPossible(ICI, { pos: [-100, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] })).toBeUndefined();
    expect(tirPossible(ICI, { pos: [600, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] })).toBeUndefined();
    expect(angleVers(ICI, { pos: [0, 0, 100], av: [1, 0, 0], haut: [0, 1, 0] })).toBeCloseTo(90);
  });
  it('dans la queue : derrière lui, le nez sur lui', () => {
    const lui: Repere = { pos: [100, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] };
    expect(dansLaQueue(ICI, lui)).toBe(true);
    expect(dansLaQueue(lui, ICI)).toBe(false);
    const d: Duel = { ...nouveauDuel('boucliers', 'boucliers') };
    d.pilotes = [
      { ...d.pilotes[0], repere: ICI },
      { ...d.pilotes[1], repere: lui },
    ];
    expect(poursuivi(d)).toBe(1);
  });
  it('face à face : les deux tirent ; les boucliers prennent les coups d’abord', () => {
    let d = nouveauDuel('boucliers', 'intercepteur');
    d = jouerTour(d, 'M', 'M');
    const tirs = d.historique[0]!.tirs;
    expect(tirs.length).toBe(2);
    const surMoi = tirs.find((t) => t.de === 1)!;
    expect(surMoi.surBoucliers).toBe(Math.min(2, surMoi.degats));
    expect(d.pilotes[0].boucliers).toBe(2 - surMoi.surBoucliers);
    expect(d.pilotes[1].coque).toBe(10 - tirs.find((t) => t.de === 0)!.degats);
  });
  it('les mêmes lettres donnent exactement le même combat (deux téléphones tombent juste)', () => {
    const lettres = ['M', 'S', 'N', 'U', 'W', 'J', 'P', 'Q', 'X', 'L'];
    const jouer = () => lettres.reduce((d, l, i) => (d.fin ? d : jouerTour(d, l, lettres[(i + 3) % lettres.length]!)), nouveauDuel('boucliers', 'intercepteur'));
    expect(JSON.stringify(jouer())).toBe(JSON.stringify(jouer()));
  });
  it('perdus de vue : deux chercheurs repartent face à face, un fuyard laisse la victoire', () => {
    const d = nouveauDuel('boucliers', 'intercepteur');
    expect(apresPerdus({ ...d, perdus: true }, ['cherche', 'fuit']).fin).toBe('fuite1');
    expect(apresPerdus({ ...d, perdus: true }, ['fuit', 'fuit']).fin).toBe('separes');
    const r = apresPerdus({ ...d, perdus: true }, ['cherche', 'cherche']);
    expect(r.fin).toBeUndefined();
    expect(r.pilotes[0].repere.pos[0]).toBeLessThan(0);
  });
  it('l’ordinateur choisit toujours une manœuvre permise, et un duel finit', () => {
    const al = hasardDuel(42);
    let d = nouveauDuel('boucliers', 'intercepteur');
    while (!d.fin && d.tour < 120) {
      const a = choixOrdinateur(d, 0, 'cadet', al);
      const b = choixOrdinateur(d, 1, 'as', al);
      expect(interdit(d.pilotes[0], manoeuvre(a)!)).toBeUndefined();
      expect(interdit(d.pilotes[1], manoeuvre(b)!)).toBeUndefined();
      d = jouerTour(d, a, b);
      if (d.perdus) d = apresPerdus(d, ['cherche', 'cherche']);
    }
    expect(d.fin).toBeDefined();
  });

  it("6.129.1 : les aérofreins : celui qui nous collait passe devant, et l'on se retrouve dans sa queue", () => {
    let d = nouveauDuel('intercepteur', 'intercepteur', [true, false]);
    // Le poursuivant (1) à 60 m derrière le jet (0), dans le même axe, un peu plus bas.
    d = { ...d, pilotes: [{ ...d.pilotes[0], repere: { pos: [0, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] } }, { ...d.pilotes[1], repere: { pos: [-60, -4, 0], av: [1, 0, 0], haut: [0, 1, 0] } }] };
    const apres = jouerTour(d, '6', 'M');
    expect(dansLaQueue(apres.pilotes[0].repere, apres.pilotes[1].repere)).toBe(true);
    expect(apres.pilotes[0].af).toBe(AEROFREINS - 1);
    // Plus de vitesse au tour suivant ; pas deux fois de suite ; deux fois par duel.
    expect(interdit(apres.pilotes[0], manoeuvre('W')!)).toBe('elan');
    expect(interdit(apres.pilotes[0], manoeuvre('1')!)).toBe('elan');
    expect(interdit(apres.pilotes[0], manoeuvre('6')!)).toBe('aerofreins');
    expect(interdit({ ...apres.pilotes[0], derniere: 'M', af: 0 }, manoeuvre('6')!)).toBe('aerofreins');
    // Juste après une postcombustion, les aérofreins restent possibles (c'est tout leur intérêt).
    expect(interdit({ ...apres.pilotes[0], derniere: '1' }, manoeuvre('6')!)).toBeUndefined();
  });
});
