import { describe, expect, it } from 'vitest';
import {
  avecCaveau,
  bouger,
  caseBrute,
  caseEn,
  changerNiveau,
  evenementSur,
  genererDonjon,
  lireCsv,
  nbNiveaux,
  nouveauDonjon,
  ouvrirPassage,
  passageLePlusProche,
  passages,
  position,
  relative,
  versCsv,
  type Donjon,
} from '../src/domaine/donjon';
import { complementsIci, declencheurPour, modJet, nomJet, phrase, possede, resoudre, type Declencheur } from '../src/domaine/actions';
import { hasardAGraine } from '../src/domaine/hasard';

// Deux niveaux : en haut, un couloir qui bute sur un passage secret (7), une échelle (6) derrière ;
// dessous, la même échelle et une petite salle avec un coffre.
const DEUX = `1,1,1,1,1,1
1,5,0,7,6,1
1,1,1,1,1,1
---
1,1,1,1,1,1
1,0,2,0,6,1
1,1,1,1,1,1`;

const zero = () => 0;
const un = () => 0.999;

describe('les niveaux en CSV', () => {
  it('se lisent avec « --- » entre deux niveaux, et se réécrivent pareil', () => {
    const g = lireCsv(DEUX);
    expect(nbNiveaux(g)).toBe(2);
    expect([g.largeur, g.hauteur]).toEqual([6, 3]);
    expect(caseBrute(g, 3, 1, 0)).toBe('P');
    expect(caseBrute(g, 4, 1, 1)).toBe('E');
    expect(versCsv(g).trim()).toBe(DEUX);
  });
});

describe('le passage secret et l’échelle', () => {
  const partir = () => nouveauDonjon(lireCsv(DEUX), 'Essai', 'dessin');

  it('un passage secret fermé est un mur ; ouvert, un couloir', () => {
    let d = partir();
    expect([d.x, d.y, d.z ?? 0, d.cap]).toEqual([1, 1, 0, 1]);
    expect(position(d)).toBe('Pos 01/01 · Niv 1 · Dir Est');
    d = bouger(d, 'avancer').d;
    expect(relative(d, 1, 0)).toBe('#');
    expect(bouger(d, 'avancer').deplace).toBe(false);
    const i = passageLePlusProche(d, d.x, d.y)!;
    d = ouvrirPassage(d, i);
    expect(caseEn(d, 3, 1)).toBe('.');
    expect(bouger(d, 'avancer').deplace).toBe(true);
  });

  it('l’échelle relie les deux niveaux, à la même place', () => {
    let d: Donjon = { ...partir(), x: 4, y: 1 };
    expect(passages(d)).toEqual({ monter: false, descendre: 'niveau' });
    d = changerNiveau(d, 1);
    expect([d.x, d.y, d.z]).toEqual([4, 1, 1]);
    expect(passages(d)).toEqual({ monter: true, descendre: false });
    expect(caseEn(d, 2, 1)).toBe('C');
    d = changerNiveau(d, -1);
    expect(d.z).toBe(0);
  });

  it('un coffre du niveau 2 a son propre indice (pas celui du niveau 1)', () => {
    let d = changerNiveau({ ...partir(), x: 4, y: 1 }, 1);
    d = bouger(bouger({ ...d, cap: 3 }, 'avancer').d, 'avancer').d;
    expect([d.x, d.z]).toEqual([2, 1]);
    const e = evenementSur(d, zero, 0);
    expect(e).toEqual({ type: 'coffre', i: 18 + 6 + 2 });
  });
});

describe('le caveau secret des donjons au hasard', () => {
  it('ajoute un passage secret, une échelle et une salle dessous', () => {
    let trouves = 0;
    for (let g = 1; g <= 12; g++) {
      const c = avecCaveau(genererDonjon(1, hasardAGraine(g)), hasardAGraine(100 + g));
      if (nbNiveaux(c) === 1) continue;
      trouves++;
      const plan = c.largeur * c.hauteur;
      const haut = c.cases.slice(0, plan);
      const bas = c.cases.slice(plan);
      expect(haut).toContain('P');
      const e = haut.indexOf('E');
      expect(e).toBeGreaterThan(0);
      expect(bas[e]).toBe('E');
      expect(bas).toContain('C');
    }
    expect(trouves).toBeGreaterThan(8);
  });
});

describe('le bouton Action', () => {
  const partir = (decls: Declencheur[] = []) => ({ ...nouveauDonjon(lireCsv(DEUX), 'Essai', 'dessin', { declencheurs: decls }), x: 2 });
  const mur = { cle: 'mur' as const, nom: 'le mur d’en face' };

  it('propose ce qui a du sens ici, et les objets du sac', () => {
    const d = partir();
    const c = complementsIci(d, ['Clé de fer']).map((x) => x.objet ?? x.cle);
    expect(c).toEqual(['mur', 'mur-gauche', 'mur-droite', 'sol', 'plafond', 'Clé de fer']);
    expect(phrase('pousser', mur)).toBe('Pousser le mur d’en face');
  });

  it('sans déclencheur : fouiller devant un passage secret demande un jet de Perception', () => {
    const r = resoudre(partir(), 'fouiller', mur, zero);
    expect(r.type).toBe('test');
    if (r.type !== 'test') return;
    expect(r.test).toEqual({ type: 'jet', quoi: 'Perception', dd: 12 });
    expect(r.reussite.effet).toEqual({ type: 'ouvrir', cible: 9 });
    expect(nomJet('Perception')).toBe('Sagesse (Perception)');
  });

  it('un déclencheur : la bonne place, la bonne direction, la bonne phrase', () => {
    const t: Declencheur = {
      id: 't1',
      x: 2,
      y: 1,
      z: 0,
      cap: 1,
      verbe: 'tirer',
      complement: 'plafond',
      test: { type: 'jet', quoi: 'for', dd: 15 },
      reussite: { texte: 'Une chaîne descend : le mur glisse.', effet: { type: 'ouvrir' } },
      unique: true,
    };
    const d = partir([t]);
    const plafond = { cle: 'plafond' as const, nom: 'le plafond' };
    expect(declencheurPour(d, 'tirer', plafond)?.id).toBe('t1');
    expect(declencheurPour({ ...d, cap: 3 }, 'tirer', plafond)).toBeUndefined();
    expect(declencheurPour({ ...d, x: 1 }, 'tirer', plafond)).toBeUndefined();
    expect(declencheurPour(d, 'pousser', plafond)).toBeUndefined();
    expect(declencheurPour({ ...d, joues: ['t1'] }, 'tirer', plafond)).toBeUndefined();
    const r = resoudre(d, 'tirer', plafond, zero);
    expect(r.type === 'test' && r.echec.texte).toBe('Rien ne se passe.');
  });

  it('un objet possédé : recherche tolérante', () => {
    expect(possede(['Clé de fer rouillée'], 'cle de fer')).toBe(true);
    expect(possede(['Corde'], 'clé')).toBe(false);
  });

  it('le modificateur du héros : caractéristique ou compétence', () => {
    const v = { mod: { for: 3, dex: 1, con: 0, int: -1, sag: 2, cha: 0 }, comp: { Perception: 5 } };
    expect(modJet('for', v)).toBe(3);
    expect(modJet('Perception', v)).toBe(5);
    expect(modJet('Athlétisme', v)).toBe(3);
  });

  it('monter et descendre l’échelle, ouvrir un coffre déjà vidé', () => {
    const d = { ...partir(), x: 4 };
    expect(resoudre(d, 'descendre', { cle: 'echelle', nom: '' }, zero).type).toBe('descendre');
    const r = resoudre(d, 'monter', { cle: 'echelle', nom: '' }, un);
    expect(r.type === 'issue' && r.issue.texte).toMatch(/nulle part/);
  });
});

import { perceptionPassive, repererPieges, directionDe } from '../src/domaine/donjon';
import { COMPETENCE_VERBE, equipement, modeDuJet, porteeVue } from '../src/domaine/actions';

// Un couloir droit : départ, deux cases, un piège, puis un passage secret au bout ; l'escalier derrière.
const COULOIR = `1,1,1,1,1,1,1,1
1,4,5,0,0,3,0,1
1,1,1,1,1,1,7,1
1,1,1,1,1,1,1,1`;

describe('le Donjon selon les règles 5E', () => {
  const partir = () => nouveauDonjon(lireCsv(COULOIR), 'Couloir', 'csv');

  it('chaque verbe a sa compétence : examiner le mur, c’est de l’Investigation', () => {
    expect(COMPETENCE_VERBE.examiner).toBe('Investigation');
    expect(COMPETENCE_VERBE.pousser).toBe('Athlétisme');
    const d = { ...lireCsvDonjon(), x: 2 };
    const r = resoudre(d, 'examiner', { cle: 'mur', nom: '' }, zero);
    expect(r.type === 'test' && r.test).toEqual({ type: 'jet', quoi: 'Investigation', dd: 12 });
  });

  it('la Perception passive repère un piège devant, une seule fois, contre le DD', () => {
    const d = partir();
    expect([d.x, d.cap]).toEqual([2, 1]);
    const d3 = bouger(d, 'avancer').d; // en 3 : le piège est à deux cases
    const faible = perceptionPassive(d3, 10);
    expect(faible.pieges).toEqual([]);
    expect(faible.d.sentis).toContain(13);
    // Jaugé une fois : même une meilleure Perception ne le revoit pas au pas suivant.
    expect(perceptionPassive(faible.d, 20).pieges).toEqual([]);
    const fort = perceptionPassive(d3, 14);
    expect(fort.pieges).toEqual([13]);
    expect(evenementSur({ ...fort.d, x: 5 }, zero, 0)).toEqual({ type: 'piege-repere', i: 13 });
  });

  it('fouiller le sol repère les pièges proches', () => {
    const d = bouger(partir(), 'avancer').d;
    const r = resoudre(d, 'fouiller', { cle: 'sol', nom: '' }, zero);
    expect(r.type === 'test' && r.reussite.effet).toEqual({ type: 'reperer' });
    expect(repererPieges(d).n).toBe(1);
  });

  it('écouter est un jet de Perception ; réussi, il dit d’où vient l’air de l’escalier', () => {
    const d = { ...partir(), x: 4 };
    const r = resoudre(d, 'ecouter', { cle: 'sol', nom: '' }, zero);
    expect(r.type === 'test' && r.test.type === 'jet' && r.test.quoi).toBe('Perception');
    expect(r.type === 'test' && r.reussite.texte).toMatch(/derrière toi/);
    expect(directionDe({ x: 4, y: 1, cap: 1 }, 6, 2)).toBe('devant toi');
  });

  it('l’équipement : lumière, vision dans le noir, outils, corde, pied-de-biche', () => {
    const h = (nom: string, espece: string, possessions: string[] = [], pv = 10) => ({ nom, espece, possessions: possessions.map((n) => ({ nom: n })), pv: { actuels: pv } });
    const noir = equipement([], [h('Aldric', 'Humain')]);
    expect(porteeVue(noir)).toBe(1);
    expect(porteeVue(equipement(['Torche'], [h('Aldric', 'Humain')]))).toBe(5);
    const e = equipement(['Corde de chanvre (15 m)', 'Pied-de-biche'], [h('Aldric', 'Humain'), h('Thorin', 'Nain', ['Outils de voleur'])]);
    expect(e.visionNoir).toEqual(['Thorin']);
    expect([e.outils, e.corde, e.levier]).toEqual([true, true, true]);
    expect(modeDuJet('Athlétisme', 'pousser', e)).toEqual({ mode: 'avantage', raison: 'le pied-de-biche' });
    expect(modeDuJet('dex', 'desamorcer', noir).mode).toBe('desavantage');
    expect(equipement([], [h('Lia', 'Elfe', [], 0)]).visionNoir).toEqual([]);
  });
});

function lireCsvDonjon() {
  return nouveauDonjon(lireCsv(DEUX), 'Essai', 'dessin');
}
