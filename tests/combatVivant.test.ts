import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  ajouterTexte,
  changerFois,
  completerTemps,
  ecrireTexte,
  retirerTexte,
  sousTitrerTemps,
  demanderVivant,
  dureeCarton,
  effacerCombatVivant,
  enregistrerCombatVivant,
  illustrer,
  listerCombatsVivants,
  montageDuCombat,
  nombreActions,
  nombreMedias,
  noterTemps,
  nouveauCombatVivant,
  retirerPlan,
  vivantDemande,
} from '../src/domaine/combatVivant';
import { nouveauPlan, type PlanMontage } from '../src/domaine/montage';
import { enTexte, exporterSauvegarde, importerSauvegarde, lireSauvegarde } from '../src/donnees/sauvegarde';

const plan = (nom: string, video = false): PlanMontage => ({ ...nouveauPlan({ famille: 'creature', cibleId: nom, nom }, video), sousTitres: [{ id: 's', debut: 0, texte: 'Hé' }], entree: 'iris' });
let n = 0;
const id = () => `id${++n}`;

function combat() {
  let cv = nouveauCombatVivant('Le pont', new Date('2026-12-23T20:00:00Z'), 'cv1');
  cv = noterTemps(cv, 'round', 'Round 1', 't0');
  cv = noterTemps(cv, 'action', 'Aldric touche le loup : 8 dégâts', 't1');
  cv = completerTemps(cv, 'Le loup est hors de combat');
  cv = illustrer(cv, [plan('epee', true), plan('loup')], id);
  cv = noterTemps(cv, 'action', 'Le loup rate Mira', 't2');
  cv = noterTemps(cv, 'fin', 'Victoire !', 't3');
  return cv;
}

describe('6.53 · les combats vivants', () => {
  it('chaque action garde son texte, la chute s’ajoute à l’action, les médias s’y posent à la suite', () => {
    const cv = combat();
    expect(cv.temps.map((x) => x.sorte)).toEqual(['round', 'action', 'action', 'fin']);
    expect(cv.temps[1]!.lignes).toHaveLength(2);
    expect(cv.temps[1]!.plans.map((p) => p.nom)).toEqual(['epee', 'loup']);
    expect(nombreActions(cv)).toBe(2);
    expect(nombreMedias(cv)).toBe(2);
  });

  it('un média posé est une copie : nouvel identifiant, réglages du montage gardés', () => {
    const source = plan('epee', true);
    const cv = illustrer(noterTemps(nouveauCombatVivant('x'), 'action', 'a'), [source], () => 'copie');
    const p = cv.temps[0]!.plans[0]!;
    expect(p.id).toBe('copie');
    expect(p.sousTitres).toEqual(source.sousTitres);
    expect(p.entree).toBe('iris');
    expect(p.sousTitres).not.toBe(source.sousTitres);
  });

  it('retirer un média ; illustrer sans temps ne fait rien', () => {
    const cv = combat();
    const p = cv.temps[1]!.plans[0]!;
    expect(nombreMedias(retirerPlan(cv, 't1', p.id))).toBe(1);
    const vide = nouveauCombatVivant('x');
    expect(illustrer(vide, [plan('a')])).toBe(vide);
    expect(completerTemps(vide, 'z')).toBe(vide);
  });

  it('le film : l’action en surimpression sur son premier média, un carton pour les temps sans média', () => {
    const m = montageDuCombat(combat());
    expect(m.plans).toHaveLength(5);
    const [round, epee, loup, rate, fin] = m.plans;
    expect(round!.carton).toBe(true);
    expect(round!.duree).toBe(2);
    expect(epee!.action).toHaveLength(2);
    expect(epee!.carton).toBeUndefined();
    expect(loup!.action).toBeUndefined();
    expect(rate!.carton && fin!.carton).toBe(true);
    expect(rate!.duree).toBeGreaterThanOrEqual(3);
    expect(m.boucle).toBe(false);
  });

  it('le temps de lire un carton : de 3 à 8 secondes selon le texte', () => {
    expect(dureeCarton({ sorte: 'action', lignes: ['x'] })).toBe(3);
    expect(dureeCarton({ sorte: 'action', lignes: ['x'.repeat(500)] })).toBe(8);
  });

  it('gardé dans la base, relu, effacé', async () => {
    const db = new BaseQuete(`vivants-${Math.random()}`);
    await enregistrerCombatVivant(db, combat());
    const l = await listerCombatsVivants(db);
    expect(l).toHaveLength(1);
    expect(l[0]!.temps[1]!.plans).toHaveLength(2);
    await effacerCombatVivant(db, 'cv1');
    expect(await listerCombatsVivants(db)).toHaveLength(0);
  });

  it('la sauvegarde garde les combats vivants', async () => {
    const db = new BaseQuete(`vivants-s-${Math.random()}`);
    await enregistrerCombatVivant(db, combat());
    const s = await exporterSauvegarde(db, 'x');
    expect(s.combatsVivants).toHaveLength(1);
    await effacerCombatVivant(db, 'cv1');
    await importerSauvegarde(db, s);
    expect((await listerCombatsVivants(db))[0]!.nom).toBe('Le pont');
    expect(lireSauvegarde(enTexte(s), s.schema).combatsVivants).toHaveLength(1);
  });

  it('le banc demande un combat vivant, le Questamatique l’entend', () => {
    demanderVivant(true);
    expect(vivantDemande()).toBe(true);
    demanderVivant(false);
    expect(vivantDemande()).toBe(false);
  });
});

describe('6.54 · les boucles et les sous-titres d’un combat vivant', () => {
  it('une séquence posée passe une fois ; − et + la font boucler, de 1 à 20', () => {
    let cv = illustrer(noterTemps(nouveauCombatVivant('x'), 'action', 'a', 't'), [{ ...plan('epee', true), fois: 4 }, plan('loup')], id);
    const [v, ph] = cv.temps[0]!.plans;
    expect(v!.fois).toBe(1);
    expect(ph!.sorte).toBe('photo');
    cv = changerFois(cv, 't', v!.id, -1);
    expect(cv.temps[0]!.plans[0]!.fois).toBe(1);
    for (let i = 0; i < 25; i++) cv = changerFois(cv, 't', v!.id, 1);
    expect(cv.temps[0]!.plans[0]!.fois).toBe(20);
  });

  it('des textes : + en ajoute, on les écrit, ✕ en retire', () => {
    let cv = noterTemps(nouveauCombatVivant('x'), 'action', 'a', 't');
    cv = ajouterTexte(ajouterTexte(cv, 't'), 't');
    cv = ecrireTexte(cv, 't', 0, 'Le loup bondit');
    cv = ecrireTexte(cv, 't', 1, 'x'.repeat(700));
    expect(cv.temps[0]!.textes![1]).toHaveLength(600);
    cv = retirerTexte(cv, 't', 1);
    expect(cv.temps[0]!.textes).toEqual(['Le loup bondit']);
  });

  it('les textes se partagent à parts égales la durée de tous les plans, boucles comprises', () => {
    const a = { ...plan('a'), duree: 4 };
    const b = { ...plan('b'), duree: 2 };
    const l = sousTitrerTemps([a, b], ['Un', ' ', 'Deux', 'Trois'], (p) => p.duree);
    // 6 s pour 3 textes : 0-2, 2-4, 4-6 ; « Trois » occupe tout le second plan.
    expect(l[0]!.sousTitres!.map((x) => [x.debut, x.texte])).toEqual([
      [0, 'Un'],
      [2, 'Deux'],
    ]);
    expect(l[1]!.sousTitres!.map((x) => [x.debut, x.texte])).toEqual([[0, 'Trois']]);
    // Un texte qui chevauche deux plans reprend au début du suivant.
    const m = sousTitrerTemps([a, b], ['Seul'], (p) => p.duree);
    expect(m.map((p) => p.sousTitres!.map((x) => x.texte))).toEqual([['Seul'], ['Seul']]);
    // Sans texte, les plans gardent leurs sous-titres de film.
    expect(sousTitrerTemps([a], [], (p) => p.duree)[0]).toBe(a);
  });

  it('le film porte les sous-titres ; un carton tient le temps de les lire', () => {
    let cv = noterTemps(nouveauCombatVivant('x'), 'action', 'Court', 't');
    cv = ajouterTexte(ajouterTexte(cv, 't'), 't');
    cv = ecrireTexte(ecrireTexte(cv, 't', 0, 'Un'), 't', 1, 'Deux');
    const [carton] = montageDuCombat(cv).plans;
    expect(carton!.duree).toBe(6);
    expect(carton!.sousTitres!.map((x) => [x.debut, x.texte])).toEqual([
      [0, 'Un'],
      [3, 'Deux'],
    ]);
    cv = illustrer(cv, [plan('epee', true)], id);
    const tour = 2;
    const videos = new Map([['creature:epee', { id: 'creature:epee', famille: 'creature' as const, cibleId: 'epee', images: new Array(40).fill(new ArrayBuffer(1)), fps: 20, cote: 1, boucle: 'simple' as const, fondu: 0.5, priseLe: '' }]]);
    cv = changerFois(cv, 't', cv.temps[0]!.plans[0]!.id, 2);
    const [v] = montageDuCombat(cv, videos).plans;
    expect(v!.action).toEqual(['Court']);
    expect(v!.sousTitres!.map((x) => [x.debut, x.texte])).toEqual([
      [0, 'Un'],
      [(3 * tour) / 2, 'Deux'],
    ]);
  });
});
