// 6.28 : la chronique d'un combat. Pendant la mêlée, chaque d20, chaque coup, chaque soin, chaque chute
// est noté (qui, sur qui, combien, avec quel bonus, à quel round). À la fin, on en tire un bilan, rangé
// avec le combat : c'est la matière des Statistiques.

export type CampChronique = 'nous' | 'eux';

/** Un combattant tel que la chronique le connaît : son nom, son camp, s'il est de la Compagnie. */
export interface EnLice {
  nom: string;
  camp: CampChronique;
  heros: boolean;
}

export type Fait =
  | { s: 'round'; le: number; round: number }
  | { s: 'd20'; le: number; round: number; auteur?: string; nat: number; total: number; touche?: boolean }
  | {
      s: 'coup';
      le: number;
      round: number;
      auteur?: string;
      cible: string;
      campCible: CampChronique;
      herosCible: boolean;
      /** Les dégâts portés (ce que le jet a fait, borné aux PV de la cible). */
      degats: number;
      /** Le bonus fixe des dégâts (le « + 4 » de « 1d8 + 4 »). */
      bonus?: number;
      critique?: boolean;
      pvApres: number;
      /** Ajusté à la main (les boutons − / +), sans jet. */
      manuel?: boolean;
    }
  | { s: 'soin'; le: number; round: number; auteur?: string; cible: string; campCible: CampChronique; herosCible: boolean; montant: number; manuel?: boolean };

export interface Chronique {
  debut: number;
  round: number;
  lice: EnLice[];
  faits: Fait[];
}

// ---------------------------------------------------------------- la chronique en cours

const CLE = 'nfcquest.chronique';
let courante: Chronique | undefined = (() => {
  try {
    const t = localStorage.getItem(CLE);
    return t ? (JSON.parse(t) as Chronique) : undefined;
  } catch {
    return undefined;
  }
})();

function garder() {
  try {
    if (courante) localStorage.setItem(CLE, JSON.stringify(courante));
    else localStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible : la chronique vit le temps de la page */
  }
}

/** Le combat commence (ou continue) : les combattants en lice. */
export function ouvrirChronique(lice: EnLice[], maintenant = Date.now()) {
  if (!courante) courante = { debut: maintenant, round: 0, lice: [], faits: [] };
  // On garde les anciens noms : un combattant retiré reste l'auteur de ses coups.
  const noms = new Set(lice.map((x) => x.nom));
  courante.lice = [...lice, ...courante.lice.filter((x) => !noms.has(x.nom))];
  garder();
}

export const chroniqueOuverte = () => courante !== undefined;

/** Le round avance (ou recule) : les faits suivants y sont rangés. */
export function roundChronique(round: number, maintenant = Date.now()) {
  if (!courante || round === courante.round) return;
  courante.round = round;
  courante.faits.push({ s: 'round', le: maintenant, round });
  garder();
}

/** Noter un fait (sans effet hors combat). */
export function noter(f: DistributiveOmit<Fait, 'le' | 'round'>, maintenant = Date.now()) {
  if (!courante) return;
  courante.faits.push({ ...f, le: maintenant, round: courante.round } as Fait);
  garder();
}
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

/** Fermer la chronique : elle est rendue (pour le bilan) et oubliée. */
export function fermerChronique(): Chronique | undefined {
  const c = courante;
  courante = undefined;
  garder();
  return c;
}

/** Qui fait ce jet ? Le combattant dont le nom ouvre son libellé (« Ogre · Massue », « Safa : attaque »). */
export function auteurDuJet(libelle: string, lice: EnLice[] = courante?.lice ?? []): EnLice | undefined {
  const l = libelle.toLocaleLowerCase();
  let meilleur: EnLice | undefined;
  let long = 0;
  for (const x of lice) {
    // « Kobold 2 » lance depuis la fiche « Kobold » : on essaie le nom, puis le nom sans son numéro.
    for (const n of [x.nom, x.nom.replace(/\s+\d+$/, '')]) {
      const m = n.toLocaleLowerCase();
      if (m.length > long && l.startsWith(m) && /^$|^[\s·:,(-]/.test(l.slice(m.length, m.length + 1))) {
        meilleur = x;
        long = m.length;
      }
    }
  }
  return meilleur;
}

export const auteurCourant = (libelle: string) => auteurDuJet(libelle)?.nom;

// ---------------------------------------------------------------- le bilan

export interface BilanCombattant {
  nom: string;
  camp: CampChronique;
  heros: boolean;
  infliges: number;
  subis: number;
  soinsDonnes: number;
  soinsRecus: number;
  coups: number;
  plusGrosCoup: number;
  critiques: number;
  tombe: boolean;
  d20: number[];
}

export interface BilanCombat {
  debut: number;
  fin: number;
  rounds?: number;
  combattants: BilanCombattant[];
  /** Les dégâts portés par chaque camp, round après round. */
  parRound: { round: number; nous: number; eux: number }[];
  /** Les PV perdus par la Compagnie, cumulés à la fin de chaque round (la courbe). */
  pvCompagnie: number[];
  degatsNous: number;
  degatsEux: number;
  soins: number;
  bonusDegats: number;
  critiques: number;
  /** Les 1 naturels. */
  echecs: number;
  touches: number;
  rates: number;
  d20: number[];
  plusGrosCoup?: { degats: number; auteur?: string; cible: string };
}

/** Le bilan d'une chronique : tout ce qu'un amateur de chiffres peut vouloir. */
export function bilanCombat(c: Chronique, fin = Date.now(), rounds?: number): BilanCombat {
  const parNom = new Map<string, BilanCombattant>();
  const fiche = (nom: string, camp: CampChronique, heros: boolean) => {
    let b = parNom.get(nom);
    if (!b) {
      const connu = c.lice.find((x) => x.nom === nom);
      b = { nom, camp: connu?.camp ?? camp, heros: connu?.heros ?? heros, infliges: 0, subis: 0, soinsDonnes: 0, soinsRecus: 0, coups: 0, plusGrosCoup: 0, critiques: 0, tombe: false, d20: [] };
      parNom.set(nom, b);
    }
    return b;
  };
  for (const x of c.lice) fiche(x.nom, x.camp, x.heros);
  const parRound = new Map<number, { nous: number; eux: number }>();
  const pertes = new Map<number, number>();
  const r: BilanCombat = {
    debut: c.debut,
    fin,
    ...(rounds ? { rounds } : {}),
    combattants: [],
    parRound: [],
    pvCompagnie: [],
    degatsNous: 0,
    degatsEux: 0,
    soins: 0,
    bonusDegats: 0,
    critiques: 0,
    echecs: 0,
    touches: 0,
    rates: 0,
    d20: [],
  };
  for (const f of c.faits) {
    if (f.s === 'd20') {
      r.d20.push(f.nat);
      if (f.nat === 1) r.echecs++;
      if (f.touche === true) r.touches++;
      if (f.touche === false) r.rates++;
      if (f.auteur) fiche(f.auteur, 'nous', false).d20.push(f.nat);
    } else if (f.s === 'coup') {
      const cible = fiche(f.cible, f.campCible, f.herosCible);
      cible.subis += f.degats;
      if (f.pvApres <= 0) cible.tombe = true;
      // Le camp qui frappe : celui de l'auteur, sinon l'autre camp que la cible.
      const auteur = f.auteur ? fiche(f.auteur, f.campCible === 'nous' ? 'eux' : 'nous', false) : undefined;
      const camp: CampChronique = auteur?.camp ?? (f.campCible === 'nous' ? 'eux' : 'nous');
      if (auteur) {
        auteur.infliges += f.degats;
        auteur.coups++;
        auteur.plusGrosCoup = Math.max(auteur.plusGrosCoup, f.degats);
        if (f.critique) auteur.critiques++;
      }
      if (camp === 'nous') r.degatsNous += f.degats;
      else r.degatsEux += f.degats;
      const pr = parRound.get(f.round) ?? { nous: 0, eux: 0 };
      pr[camp] += f.degats;
      parRound.set(f.round, pr);
      if (f.herosCible && f.campCible === 'nous') pertes.set(f.round, (pertes.get(f.round) ?? 0) + f.degats);
      if (!f.manuel) r.bonusDegats += Math.max(0, f.bonus ?? 0);
      if (f.critique) r.critiques++;
      if (!r.plusGrosCoup || f.degats > r.plusGrosCoup.degats) r.plusGrosCoup = { degats: f.degats, ...(f.auteur ? { auteur: f.auteur } : {}), cible: f.cible };
    } else if (f.s === 'soin') {
      fiche(f.cible, f.campCible, f.herosCible).soinsRecus += f.montant;
      if (f.auteur) fiche(f.auteur, f.campCible, false).soinsDonnes += f.montant;
      r.soins += f.montant;
      if (f.herosCible && f.campCible === 'nous') pertes.set(f.round, (pertes.get(f.round) ?? 0) - f.montant);
    }
  }
  r.combattants = [...parNom.values()];
  const dernier = Math.max(rounds ?? 0, c.round, ...parRound.keys(), 0);
  for (let k = Math.min(0, ...parRound.keys()); k <= dernier; k++) {
    if (k === 0 && !parRound.has(0) && !pertes.has(0)) continue;
    const pr = parRound.get(k) ?? { nous: 0, eux: 0 };
    r.parRound.push({ round: k, ...pr });
  }
  let cumul = 0;
  r.pvCompagnie = [0, ...r.parRound.map((x) => (cumul = Math.max(0, cumul + (pertes.get(x.round) ?? 0))))];
  return r;
}

// ---------------------------------------------------------------- de combat en combat

/** Moyenne d'une liste (0 si vide). */
export const moyenne = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** La répartition des d20 naturels : 20 cases, de 1 à 20. */
export function repartitionD20(xs: number[]): number[] {
  const r = Array.from({ length: 20 }, () => 0);
  for (const x of xs) if (x >= 1 && x <= 20) r[x - 1]!++;
  return r;
}
