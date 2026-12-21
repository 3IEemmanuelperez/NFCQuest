// 6.9 : le Questamatique, le combat qui se joue tout seul. Chaque combattant joue son tour comme à la
// table : il choisit sa cible (finir le plus blessé s'il le peut, sinon au hasard), lance son d20 contre
// la CA, puis ses dés de dégâts ; un soigneur relève un allié à terre ; un héros à terre lance ses jets
// contre la mort. Tout passe par les règles déjà écrites (dégâts, soins, agonie). Pur et reproductible :
// le hasard est donné, l'interface raconte les événements un à un.
import type { Camp } from './arene';
import type { Creature } from './bestiaire';
import { lancerD20, lancerFormule, type Lancer } from './des';
import type { Hasard } from './hasard';
import { calculer, CLASSES, estMort, jetContreLaMort, modificateur, soigner, subirDegats, type Heros } from './heros';
import { segmenter, degatsDuTexte } from './des';
import { lancerSort, type Sort } from './sorts';

export interface Attaque {
  nom: string;
  toucher: number;
  degats: { formule: string; type: string }[];
}

export interface Soin {
  sortId: string;
  nom: string;
  formule: string;
  niveau: number;
}

export interface Acteur {
  cle: string;
  nom: string;
  camp: Camp;
  ca: number;
  initiative: number;
  /** Un héros ou un antagoniste : sa fiche, qui porte ses PV et son agonie. */
  fiche?: Heros;
  /** Une créature : ses PV dans le combat. */
  pv: number;
  pvMax: number;
  attaques: Attaque[];
  /** Combien d'attaques par tour (attaques multiples, Attaque supplémentaire). */
  parTour: number;
  soins: Soin[];
  /** L'app joue ce combattant (sinon, on s'arrête à son tour : tu joues). */
  auto: boolean;
  /** Un héros de la Compagnie (sa chute met le combat en pause). */
  compagnie: boolean;
}

export interface EtatAuto {
  acteurs: Acteur[];
  /** L'index de celui dont c'est le tour. */
  i: number;
  round: number;
  /** La règle d'or : un bonus ou un malus aux jets d'attaque, par camp. */
  bonus: Record<Camp, number>;
  fin?: Camp | 'personne';
}

export type Evenement =
  | { type: 'round'; round: number }
  | { type: 'main'; acteur: string }
  | { type: 'attaque'; acteur: string; cible: string; arme: string; d20: Lancer; bonus: number; ca: number; touche: boolean; critique: boolean; degats?: Lancer[]; total: number; pvAvant: number; pvApres: number; pvMax: number }
  | { type: 'tombe'; acteur: string; compagnie: boolean; mort: boolean }
  | { type: 'mort'; acteur: string; d20: Lancer; succes: number; echecs: number; issue: 'releve' | 'stabilise' | 'mort' | 'en-peril' }
  | { type: 'soin'; acteur: string; cible: string; sort: string; lancer: Lancer; pvAvant: number; pvApres: number; pvMax: number }
  | { type: 'rien'; acteur: string }
  | { type: 'fin'; vainqueur: Camp | 'personne' };

// ---------------------------------------------------------------- les combattants

const moyenne = (formule: string): number => {
  const m = /^\s*(\d*)d(\d+)\s*(?:([+−–-])\s*(\d+))?\s*$/.exec(formule.replace(/ /g, ' '));
  if (!m) return Number(formule.replace(/[^\d-]/g, '')) || 0;
  const n = Number(m[1]) || 1;
  const bonus = m[4] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0;
  return (n * (Number(m[2]) + 1)) / 2 + bonus;
};
export const degatsMoyens = (a: Attaque) => a.degats.reduce((s, l) => s + moyenne(l.formule), 0);

const NOMBRES: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, two: 2, three: 3, four: 4, five: 5, dos: 2, tres: 3, cuatro: 4, cinco: 5 };

/** Les attaques d'une créature, lues dans ses Actions ; et combien elle en porte par tour. */
export function attaquesDeCreature(c: Creature): { attaques: Attaque[]; parTour: number } {
  const actions = c.sections.filter((s) => /^(actions?|acciones)$/i.test(s.titre.trim()));
  const attaques: Attaque[] = [];
  let parTour = 1;
  for (const s of actions)
    for (const e of s.entrees) {
      if (/attaques? multiples?|multiattack|ataque m[uú]ltiple/i.test(e.nom)) {
        const m = /\b(\d|deux|trois|quatre|cinq|two|three|four|five|dos|tres|cuatro|cinco)\b/i.exec(e.texte);
        parTour = m ? (Number(m[1]) || NOMBRES[m[1]!.toLowerCase()] || 2) : 2;
        continue;
      }
      const segs = segmenter(e.texte);
      const toucher = segs.find((x) => x.type === 'toucher');
      const degats = degatsDuTexte(segs);
      if (toucher && toucher.type === 'toucher' && degats.length) attaques.push({ nom: e.nom, toucher: toucher.mod, degats });
    }
  return { attaques, parTour: Math.max(1, Math.min(5, parTour)) };
}

/** La CA d'une créature (« 15 (armure naturelle) » → 15). */
export const caDeCreature = (c: Creature) => Number(/\d+/.exec(c.ca)?.[0] ?? 10);

/** Les attaques d'un héros : ses armes ; sans arme, un coup à mains nues. Et ses attaques par tour. */
export function attaquesDeHeros(h: Heros): { attaques: Attaque[]; parTour: number } {
  const v = calculer(h);
  const attaques: Attaque[] = h.armes.flatMap((a) => {
    const x = v.armes[a.id];
    return x && x.lignes.length ? [{ nom: a.nom, toucher: x.toucher, degats: x.lignes }] : [];
  });
  if (!attaques.length) {
    const f = v.mod.for;
    attaques.push({ nom: 'mainsNues', toucher: f + v.maitrise, degats: [{ formule: String(Math.max(1, 1 + f)), type: 'contondant' }] });
  }
  // Attaque supplémentaire (D&D 2024) : guerrier 5, 11, 20 ; barbare, moine, paladin, rôdeur au niveau 5.
  const n = h.niveau;
  const parTour = h.classe === 'guerrier' ? (n >= 20 ? 4 : n >= 11 ? 3 : n >= 5 ? 2 : 1) : ['barbare', 'moine', 'paladin', 'rodeur'].includes(h.classe) && n >= 5 ? 2 : 1;
  return { attaques, parTour };
}

/** Les soins simples qu'un héros a préparés : Soins (2d8 + mod), Mot de guérison (2d4 + mod). */
export function soinsDeHeros(h: Heros): Soin[] {
  const info = CLASSES[h.classe];
  if (!info?.caracSorts) return [];
  const m = modificateur(h.carac[info.caracSorts]);
  const prets = new Set([...(h.grimoire?.prepares ?? []), ...(h.grimoire?.livre ?? [])]);
  const out: Soin[] = [];
  const avec = (base: string) => (m ? `${base} ${m > 0 ? '+' : '−'} ${Math.abs(m)}` : base);
  if (prets.has('mot-de-guerison')) out.push({ sortId: 'mot-de-guerison', nom: 'mot-de-guerison', formule: avec('2d4'), niveau: 1 });
  if (prets.has('soins')) out.push({ sortId: 'soins', nom: 'soins', formule: avec('2d8'), niveau: 1 });
  return out;
}

// ---------------------------------------------------------------- l'état

export const pvDe = (a: Acteur) => (a.fiche ? a.fiche.pv.actuels : a.pv);
export const pvMaxDe = (a: Acteur) => (a.fiche ? calculer(a.fiche).pvMax : a.pvMax);
/** Debout : il peut agir et être visé. */
export const debout = (a: Acteur) => pvDe(a) > 0;
/** Hors combat : une créature ou un antagoniste à 0 PV, un héros mort. Un héros à terre lance encore ses jets. */
export const horsCombat = (a: Acteur) => (a.fiche && !a.fiche.antagoniste ? estMort(a.fiche) : pvDe(a) <= 0);
const aTerre = (a: Acteur) => !!a.fiche && !a.fiche.antagoniste && pvDe(a) <= 0 && !estMort(a.fiche) && a.fiche.agonie?.etat !== 'stabilise';

export function nouvelEtat(acteurs: Acteur[], bonus: Record<Camp, number> = { nous: 0, eux: 0 }): EtatAuto {
  const tries = [...acteurs].sort((x, y) => y.initiative - x.initiative);
  return { acteurs: tries, i: 0, round: 1, bonus };
}

/** Le combat est-il fini ? Un camp n'a plus personne debout. */
export function vainqueur(e: EtatAuto): Camp | 'personne' | undefined {
  const nous = e.acteurs.some((a) => a.camp === 'nous' && debout(a));
  const eux = e.acteurs.some((a) => a.camp === 'eux' && debout(a));
  if (nous && eux) return undefined;
  return nous ? 'nous' : eux ? 'eux' : 'personne';
}

/**
 * La cible, façon tactique : parmi ceux d'en face qui tiennent debout, achever celui qu'un coup moyen
 * peut abattre (le plus blessé d'abord), sinon un au hasard. On ne s'acharne pas sur un héros à terre.
 */
export function choisirCible(e: EtatAuto, a: Acteur, coup: number, h: Hasard): Acteur | undefined {
  const en_face = e.acteurs.filter((x) => x.camp !== a.camp && debout(x));
  if (!en_face.length) return undefined;
  const achevables = en_face.filter((x) => pvDe(x) <= coup).sort((x, y) => pvDe(x) - pvDe(y));
  return achevables[0] ?? en_face[Math.floor(h() * en_face.length)]!;
}

const remplacer = (e: EtatAuto, a: Acteur): EtatAuto => ({ ...e, acteurs: e.acteurs.map((x) => (x.cle === a.cle ? a : x)) });

function lancerLignes(lignes: { formule: string; type: string }[], h: Hasard, critique: boolean): Lancer[] {
  return lignes.map((l) => {
    if (/d\d/.test(l.formule)) return lancerFormule(l.type, l.formule, h, critique);
    const n = Math.max(0, Number(l.formule.replace(/[^\d-]/g, '')) || 0);
    return { libelle: l.type, formule: String(n), des: [], mod: n, total: n, le: 0 };
  });
}

/** Infliger des dégâts : sur la fiche (héros, antagoniste) ou dans le combat (créature). */
function blesser(a: Acteur, n: number, critique: boolean): Acteur {
  if (a.fiche) return { ...a, fiche: subirDegats(a.fiche, n, calculer(a.fiche).pvMax, critique) };
  return { ...a, pv: Math.max(0, a.pv - n) };
}

/**
 * Jouer le tour de celui dont c'est le tour, puis passer au suivant. Les événements racontent ce qui
 * s'est passé, dans l'ordre. Un combattant que tu joues toi-même rend un événement « main » : son tour
 * attend, et `passerLaMain` le fait suivre.
 */
export function jouerTour(e0: EtatAuto, h: Hasard): { etat: EtatAuto; evts: Evenement[] } {
  if (e0.fin) return { etat: e0, evts: [] };
  const evts: Evenement[] = [];
  let e = e0;
  const a = e.acteurs[e.i]!;
  if (horsCombat(a)) {
    // rien : il ne joue plus
  } else if (!debout(a)) {
    if (aTerre(a)) {
      const d = lancerD20('mort', 0, 'normal', h);
      const r = jetContreLaMort(a.fiche!, d.des[0]!.valeur);
      const ag = r.h.agonie;
      const issue = r.h.pv.actuels > 0 ? 'releve' : (ag?.etat ?? 'en-peril');
      e = remplacer(e, { ...a, fiche: r.h });
      evts.push({ type: 'mort', acteur: a.cle, d20: d, succes: ag?.succes ?? 0, echecs: ag?.echecs ?? 0, issue });
    }
  } else if (!a.auto) {
    evts.push({ type: 'main', acteur: a.cle });
    return { etat: e, evts };
  } else {
    // Un soigneur relève d'abord un allié de la Compagnie à terre.
    const blesse = e.acteurs.find((x) => x.camp === a.camp && x.cle !== a.cle && aTerre(x));
    const fiche = a.fiche;
    const soin = fiche ? a.soins.find((s) => calculer(fiche).emplacements.some((n, i) => i + 1 >= s.niveau && n - (fiche.emplacementsUtilises[i] ?? 0) > 0)) : undefined;
    if (blesse && soin && fiche) {
      const v = calculer(fiche);
      const niv = v.emplacements.findIndex((n, i) => i + 1 >= soin.niveau && n - (fiche.emplacementsUtilises[i] ?? 0) > 0) + 1;
      const lanceur = lancerSort(fiche, { id: soin.sortId, niveau: soin.niveau } as Sort, niv);
      const l = lancerFormule(soin.nom, soin.formule, h);
      const avant = pvDe(blesse);
      const releve = { ...blesse, fiche: soigner(blesse.fiche!, l.total, calculer(blesse.fiche!).pvMax) };
      e = remplacer(remplacer(e, { ...a, fiche: lanceur }), releve);
      evts.push({ type: 'soin', acteur: a.cle, cible: blesse.cle, sort: soin.nom, lancer: l, pvAvant: avant, pvApres: pvDe(releve), pvMax: pvMaxDe(releve) });
    } else {
      const arme = [...a.attaques].sort((x, y) => degatsMoyens(y) - degatsMoyens(x))[0];
      if (!arme) evts.push({ type: 'rien', acteur: a.cle });
      for (let k = 0; arme && k < a.parTour; k++) {
        const moi = e.acteurs.find((x) => x.cle === a.cle)!;
        const cible = choisirCible(e, moi, degatsMoyens(arme), h);
        if (!cible) break;
        const bonus = e.bonus[a.camp] ?? 0;
        const d20 = lancerD20(arme.nom, arme.toucher + bonus, 'normal', h);
        const nat = d20.des[0]!.valeur;
        const critique = nat === 20;
        const touche = nat !== 1 && (critique || d20.total >= cible.ca);
        const avant = pvDe(cible);
        let degats: Lancer[] | undefined;
        let total = 0;
        let apres = cible;
        if (touche) {
          degats = lancerLignes(arme.degats, h, critique);
          total = degats.reduce((s, l) => s + l.total, 0);
          apres = blesser(cible, total, critique);
          e = remplacer(e, apres);
        }
        evts.push({ type: 'attaque', acteur: a.cle, cible: cible.cle, arme: arme.nom, d20, bonus, ca: cible.ca, touche, critique, ...(degats ? { degats } : {}), total, pvAvant: avant, pvApres: pvDe(apres), pvMax: pvMaxDe(apres) });
        if (avant > 0 && pvDe(apres) <= 0) evts.push({ type: 'tombe', acteur: cible.cle, compagnie: cible.compagnie, mort: horsCombat(apres) && !!apres.fiche && !apres.fiche.antagoniste });
      }
    }
  }
  return avancer(e, evts);
}

/** Tu as joué ton tour toi-même : on passe au suivant. */
export function passerLaMain(e: EtatAuto): { etat: EtatAuto; evts: Evenement[] } {
  return avancer(e, []);
}

function avancer(e: EtatAuto, evts: Evenement[]): { etat: EtatAuto; evts: Evenement[] } {
  const v = vainqueur(e);
  if (v) {
    evts.push({ type: 'fin', vainqueur: v });
    return { etat: { ...e, fin: v }, evts };
  }
  let i = e.i + 1;
  let round = e.round;
  if (i >= e.acteurs.length) {
    i = 0;
    round++;
    evts.push({ type: 'round', round });
  }
  return { etat: { ...e, i, round }, evts };
}
