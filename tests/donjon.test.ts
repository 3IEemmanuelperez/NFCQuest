import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  bouger,
  caseEn,
  distances,
  enregistrerDonjon,
  evenementSur,
  genererDonjon,
  grilleVide,
  indice,
  lireCsv,
  listerDonjons,
  nouveauDonjon,
  poserCase,
  relative,
  tirerPiege,
  versCsv,
} from '../src/domaine/donjon';

// Le labyrinthe intégré du DC06c (PicoCalc).
const PICOCALC = `1,1,1,1,1,1,1,1,1,1
1,0,0,0,0,0,0,0,0,1
1,1,0,1,1,1,1,1,0,1
1,0,0,0,0,0,0,1,0,1
1,1,0,1,0,1,0,1,0,1
1,1,0,1,0,1,0,1,0,1
1,0,0,0,1,0,0,0,0,1
1,0,1,1,1,0,1,1,0,1
1,0,0,0,0,0,0,0,0,1
1,1,1,1,1,1,1,1,1,1`;

describe('le donjon au hasard', () => {
  it('est entouré de murs, a un départ et un escalier atteignable, des coffres et des pièges', () => {
    for (let g = 1; g <= 8; g++) {
      const d = genererDonjon(1 + (g % 4), hasardAGraine(g));
      for (let x = 0; x < d.largeur; x++) expect(caseEn(d, x, 0) + caseEn(d, x, d.hauteur - 1)).toBe('##');
      const dep = d.cases.indexOf('D');
      const esc = d.cases.indexOf('S');
      expect(dep).toBeGreaterThan(0);
      expect(esc).toBeGreaterThan(0);
      expect(distances(d, dep % d.largeur, Math.floor(dep / d.largeur))[esc]).toBeGreaterThan(0);
      expect(d.cases).toContain('C');
      expect(d.cases).toContain('T');
    }
  });
  it('grandit avec les étages', () => {
    expect(genererDonjon(1, hasardAGraine(1)).largeur).toBe(15);
    expect(genererDonjon(4, hasardAGraine(1)).largeur).toBe(27);
    expect(genererDonjon(30, hasardAGraine(1)).largeur).toBe(41);
  });
});

describe('le CSV du PicoCalc', () => {
  it('se lit tel quel (0 couloir, 1 mur) et se réécrit pareil', () => {
    const d = lireCsv(PICOCALC);
    expect([d.largeur, d.hauteur]).toEqual([10, 10]);
    expect(caseEn(d, 1, 1)).toBe('.');
    expect(caseEn(d, 0, 1)).toBe('#');
    expect(versCsv(d).trim()).toBe(PICOCALC);
  });
  it('les bords sont remis en mur ; 2 à 5 pour coffre, piège, escalier et départ', () => {
    const d = lireCsv('0,0,0,0\n0,2,3,0\n0,4,5,0\n0,0,0,0');
    expect(d.cases).toBe('#####CT##SD#####');
  });
  it('refuse un fichier sans couloir', () => {
    expect(() => lireCsv('1,1,1\n1,1,1\n1,1,1')).toThrow(/couloir/);
  });
});

describe('se promener', () => {
  it('on part du premier couloir, face à un couloir ouvert ; les murs arrêtent', () => {
    let d = nouveauDonjon(lireCsv(PICOCALC), 'PicoCalc', 'csv');
    expect([d.x, d.y]).toEqual([1, 1]);
    expect(d.cap).toBe(1); // vers l'est : le nord est un mur
    expect(relative(d, 1, 0)).toBe('.');
    expect(relative(d, 0, -1)).toBe('#'); // à gauche, le nord
    d = bouger(d, 'avancer').d;
    expect([d.x, d.y]).toEqual([2, 1]);
    d = bouger(d, 'droite').d; // face au sud
    d = bouger(d, 'avancer').d;
    expect([d.x, d.y]).toEqual([2, 2]);
    const r = bouger(bouger(d, 'gauche').d, 'avancer'); // face à l'est : un mur
    expect(r.deplace).toBe(false);
    expect(d.vues[indice(d, 2, 1)]).toBe('1');
  });
  it('un coffre, un piège ou un escalier se déclenchent ; un coffre ouvert ne revient pas', () => {
    const g = grilleVide(7, 3);
    let cases = poserCase(g, 1, 1, 'D');
    cases = poserCase({ ...g, cases }, 2, 1, 'C');
    cases = poserCase({ ...g, cases }, 3, 1, 'T');
    cases = poserCase({ ...g, cases }, 4, 1, 'S');
    let d = nouveauDonjon({ ...g, cases }, 'test', 'dessin');
    const h = () => 0.99;
    d = bouger(d, 'avancer').d;
    const e = evenementSur(d, h);
    expect(e?.type).toBe('coffre');
    d = { ...d, faits: [indice(d, 2, 1)] };
    expect(evenementSur(d, h)).toBeUndefined();
    d = bouger(d, 'avancer').d;
    expect(evenementSur(d, h)?.type).toBe('piege');
    d = bouger(d, 'avancer').d;
    expect(evenementSur(d, h)?.type).toBe('escalier');
  });
  it('plus on marche, plus une rencontre se rapproche', () => {
    const d = nouveauDonjon(grilleVide(9, 3), 't', 'dessin');
    expect(evenementSur({ ...d, pas: 2 }, () => 0)).toBeUndefined();
    expect(evenementSur({ ...d, pas: 10 }, () => 0.2)?.type).toBe('rencontre');
    expect(evenementSur({ ...d, pas: 10 }, () => 0.5)).toBeUndefined();
  });
  it('un piège à la mesure du héros', () => {
    const p1 = tirerPiege(2, 1, hasardAGraine(3));
    const p4 = tirerPiege(18, 1, hasardAGraine(3));
    expect(p1.dd).toBe(12);
    expect(p1.degats).toBe('2d10');
    expect(p4.dd).toBe(18);
  });
});

describe('le donjon se garde', () => {
  it('dans la base, et dans la sauvegarde', async () => {
    const db = new BaseQuete('donjon-1');
    const d = nouveauDonjon(genererDonjon(1, hasardAGraine(9)), 'La crypte', 'hasard');
    await enregistrerDonjon(db, bouger(d, 'gauche').d);
    expect((await listerDonjons(db))[0]?.nom).toBe('La crypte');
    const s = lireSauvegarde(JSON.stringify(await exporterSauvegarde(db, 'test')), db.verno);
    const autre = new BaseQuete('donjon-2');
    await importerSauvegarde(autre, s);
    const [x] = await listerDonjons(autre);
    expect(x?.cases).toBe(d.cases);
  });
});
