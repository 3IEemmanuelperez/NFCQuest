// 6.53 : les combats vivants. Un combat du Questamatique joué pas à pas : après chaque action (une attaque,
// un sort, un jet contre la mort…), on pose une ou plusieurs séquences ou photos, puis on passe au suivant.
// Le combat est gardé tel qu'il s'est joué (le texte de chaque action et ses médias), et se rejoue comme un
// film du banc de montage : l'action en surimpression sur ses médias, un carton quand elle n'en a pas.
import type { BaseQuete } from '../donnees/base';
import type { Montage, PlanMontage } from './montage';

/** Un temps du combat : une action (ou un round, ou la fin), son texte, et les médias qui l'illustrent. */
export interface TempsCombat {
  id: string;
  sorte: 'action' | 'round' | 'fin';
  lignes: string[];
  plans: PlanMontage[];
}

export interface CombatVivant {
  id: string;
  nom: string;
  creeLe: string;
  temps: TempsCombat[];
}

export function nouveauCombatVivant(nom: string, maintenant = new Date(), id: string = crypto.randomUUID()): CombatVivant {
  return { id, nom, creeLe: maintenant.toISOString(), temps: [] };
}

/** Un nouveau temps, au bout du combat. */
export function noterTemps(cv: CombatVivant, sorte: TempsCombat['sorte'], ligne: string, id: string = crypto.randomUUID()): CombatVivant {
  return { ...cv, temps: [...cv.temps, { id, sorte, lignes: [ligne], plans: [] }] };
}

/** Une ligne de plus pour le dernier temps (un combattant tombe sous le coup qu'on vient de raconter). */
export function completerTemps(cv: CombatVivant, ligne: string): CombatVivant {
  const dernier = cv.temps.at(-1);
  if (!dernier) return cv;
  return { ...cv, temps: [...cv.temps.slice(0, -1), { ...dernier, lignes: [...dernier.lignes, ligne] }] };
}

/** Illustrer le dernier temps : une copie de chaque plan (nouvel identifiant, tous ses réglages gardés), à la suite. */
export function illustrer(cv: CombatVivant, plans: PlanMontage[], nouvelId: () => string = () => crypto.randomUUID()): CombatVivant {
  const dernier = cv.temps.at(-1);
  if (!dernier || !plans.length) return cv;
  const copies = plans.map((p) => ({ ...structuredClone(p), id: nouvelId() }));
  return { ...cv, temps: [...cv.temps.slice(0, -1), { ...dernier, plans: [...dernier.plans, ...copies] }] };
}

/** Retirer un média d'un temps. */
export function retirerPlan(cv: CombatVivant, tempsId: string, planId: string): CombatVivant {
  return { ...cv, temps: cv.temps.map((x) => (x.id === tempsId ? { ...x, plans: x.plans.filter((p) => p.id !== planId) } : x)) };
}

export const nombreActions = (cv: CombatVivant) => cv.temps.filter((x) => x.sorte === 'action').length;
export const nombreMedias = (cv: CombatVivant) => cv.temps.reduce((s, x) => s + x.plans.length, 0);

/** Le temps de lire un carton : un round passe vite ; une action, selon sa longueur (3 à 8 secondes). */
export function dureeCarton(x: Pick<TempsCombat, 'sorte' | 'lignes'>): number {
  if (x.sorte === 'round') return 2;
  const n = x.lignes.join(' ').length;
  return Math.round(Math.max(3, Math.min(8, 2.5 + n / 22)) * 10) / 10;
}

/**
 * Le film du combat : chaque temps devient ses médias, le premier portant l'action en surimpression ; un temps
 * sans média devient un carton (l'action, seule, sur le noir).
 */
export function montageDuCombat(cv: CombatVivant): Montage {
  const plans = cv.temps.flatMap((x): PlanMontage[] => {
    if (!x.plans.length)
      return [{ id: `${x.id}#carton`, famille: 'moment', cibleId: '', nom: '', sorte: 'photo', tableau: 'derive', duree: dureeCarton(x), fois: 1, action: x.lignes, carton: true }];
    return x.plans.map((p, i) => (i === 0 ? { ...p, action: x.lignes } : p));
  });
  return { id: cv.id, nom: cv.nom, plans, legendes: false, boucle: false, creeLe: cv.creeLe };
}

export async function listerCombatsVivants(db: BaseQuete): Promise<CombatVivant[]> {
  return (await db.combatsVivants.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
}
export const enregistrerCombatVivant = (db: BaseQuete, cv: CombatVivant) => db.combatsVivants.put(cv);
export const effacerCombatVivant = (db: BaseQuete, id: string) => db.combatsVivants.delete(id);

// Le banc de montage demande un combat vivant : le Questamatique s'ouvrira la case cochée.
let demande = false;
export const demanderVivant = (oui: boolean) => {
  demande = oui;
};
export const vivantDemande = () => demande;
