// 6.28 : les Statistiques des combats, tirées du journal des combats et de leurs chroniques.
import { moyenne, type BilanCombat, type BilanCombattant } from './chronique';
import type { Combat } from './combat';

export interface LigneHeros {
  nom: string;
  infliges: number;
  subis: number;
  soinsDonnes: number;
  coups: number;
  critiques: number;
  plusGrosCoup: number;
  combats: number;
  tombe: number;
}

export interface Statistiques {
  combats: Combat[];
  /** Les combats qui ont une chronique (depuis la 6.28). */
  chroniques: (Combat & { bilan: BilanCombat })[];
  dernier?: Combat;
  victoires: number;
  xp: number;
  rounds: number[];
  pvPerdus: number[];
  d20: number[];
  critiques: number;
  echecs: number;
  touches: number;
  rates: number;
  bonusDegats: number;
  coups: number;
  soins: number;
  degatsNous: number;
  degatsEux: number;
  plusGrosCoup?: { degats: number; auteur?: string; cible: string };
  /** La durée réelle moyenne d'un combat, en minutes. */
  dureeMoyenne?: number;
  heros: LigneHeros[];
  adversaires: { nom: string; nombre: number }[];
}

/** Additionner une fiche de bilan à la ligne d'un héros. */
function ajouter(l: LigneHeros, b: BilanCombattant) {
  l.infliges += b.infliges;
  l.subis += b.subis;
  l.soinsDonnes += b.soinsDonnes;
  l.coups += b.coups;
  l.critiques += b.critiques;
  l.plusGrosCoup = Math.max(l.plusGrosCoup, b.plusGrosCoup);
  l.combats++;
  if (b.tombe) l.tombe++;
}

/** Les lignes de la Compagnie (et de ses alliés) d'une liste de bilans, les plus redoutables d'abord. */
export function lignesHeros(bilans: BilanCombat[]): LigneHeros[] {
  const parNom = new Map<string, LigneHeros>();
  for (const b of bilans)
    for (const c of b.combattants) {
      if (c.camp !== 'nous') continue;
      let l = parNom.get(c.nom);
      if (!l) parNom.set(c.nom, (l = { nom: c.nom, infliges: 0, subis: 0, soinsDonnes: 0, coups: 0, critiques: 0, plusGrosCoup: 0, combats: 0, tombe: 0 }));
      ajouter(l, c);
    }
  return [...parNom.values()].sort((a, b) => b.infliges - a.infliges || b.subis - a.subis);
}

/** Tout ce que les combats racontent en chiffres, du plus ancien au plus récent. */
export function statistiques(liste: Combat[]): Statistiques {
  const combats = [...liste].sort((a, b) => a.le.localeCompare(b.le));
  const chroniques = combats.filter((c): c is Combat & { bilan: BilanCombat } => !!c.bilan);
  const bilans = chroniques.map((c) => c.bilan);
  const somme = (f: (b: BilanCombat) => number) => bilans.reduce((s, b) => s + f(b), 0);
  const adv = new Map<string, number>();
  for (const c of combats) for (const g of c.adversaires) adv.set(g.nom, (adv.get(g.nom) ?? 0) + g.nombre);
  let plusGrosCoup: Statistiques['plusGrosCoup'];
  for (const b of bilans) if (b.plusGrosCoup && (!plusGrosCoup || b.plusGrosCoup.degats > plusGrosCoup.degats)) plusGrosCoup = b.plusGrosCoup;
  const durees = bilans.map((b) => (b.fin - b.debut) / 60000).filter((d) => d > 0 && d < 24 * 60);
  const dernier = combats.at(-1);
  return {
    combats,
    chroniques,
    ...(dernier ? { dernier } : {}),
    victoires: combats.filter((c) => c.issue === 'victoire' || c.issue === 'fuite-ennemis').length,
    xp: combats.reduce((s, c) => s + c.xp, 0),
    rounds: combats.flatMap((c) => (c.rounds ? [c.rounds] : [])),
    pvPerdus: combats.map((c) => c.pvPerdus ?? 0),
    d20: bilans.flatMap((b) => b.d20),
    critiques: somme((b) => b.critiques),
    echecs: somme((b) => b.echecs),
    touches: somme((b) => b.touches),
    rates: somme((b) => b.rates),
    bonusDegats: somme((b) => b.bonusDegats),
    coups: somme((b) => b.combattants.reduce((s, c) => s + c.coups, 0)),
    soins: somme((b) => b.soins),
    degatsNous: somme((b) => b.degatsNous),
    degatsEux: somme((b) => b.degatsEux),
    ...(plusGrosCoup ? { plusGrosCoup } : {}),
    ...(durees.length ? { dureeMoyenne: moyenne(durees) } : {}),
    heros: lignesHeros(bilans),
    adversaires: [...adv].map(([nom, nombre]) => ({ nom, nombre })).sort((a, b) => b.nombre - a.nombre),
  };
}
