// 6.53 : les combats vivants. Un combat du Questamatique joué pas à pas : après chaque action (une attaque,
// un sort, un jet contre la mort…), on pose une ou plusieurs séquences ou photos, puis on passe au suivant.
// Le combat est gardé tel qu'il s'est joué (le texte de chaque action et ses médias), et se rejoue comme un
// film du banc de montage : l'action en surimpression sur ses médias, un carton quand elle n'en a pas.
import type { BaseQuete } from '../donnees/base';
import { dureePlan, FOIS, type Montage, type PlanMontage } from './montage';
import { MAX_SOUS_TITRE, PAS_SOUS_TITRE, type SousTitre } from './sousTitres';
import type { VideoFiche } from './videos';

/** Un temps du combat : une action (ou un round, ou la fin), son texte, et les médias qui l'illustrent. */
export interface TempsCombat {
  id: string;
  sorte: 'action' | 'round' | 'fin';
  lignes: string[];
  plans: PlanMontage[];
  /** 6.54 : les sous-titres de l'ensemble de ses plans (toutes leurs boucles), dans l'ordre, à parts égales. */
  textes?: string[];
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

/**
 * Illustrer le dernier temps : une copie de chaque plan (nouvel identifiant, ses réglages gardés), à la suite.
 * 6.54 : une séquence posée passe une fois ; les boutons − et + du panneau la font boucler davantage.
 */
export function illustrer(cv: CombatVivant, plans: PlanMontage[], nouvelId: () => string = () => crypto.randomUUID()): CombatVivant {
  const dernier = cv.temps.at(-1);
  if (!dernier || !plans.length) return cv;
  const copies = plans.map((p) => ({ ...structuredClone(p), id: nouvelId(), ...(p.sorte === 'video' ? { fois: 1 } : {}) }));
  return { ...cv, temps: [...cv.temps.slice(0, -1), { ...dernier, plans: [...dernier.plans, ...copies] }] };
}

/** Retirer un média d'un temps. */
export function retirerPlan(cv: CombatVivant, tempsId: string, planId: string): CombatVivant {
  return { ...cv, temps: cv.temps.map((x) => (x.id === tempsId ? { ...x, plans: x.plans.filter((p) => p.id !== planId) } : x)) };
}

const majTemps = (cv: CombatVivant, tempsId: string, f: (x: TempsCombat) => TempsCombat): CombatVivant => ({
  ...cv,
  temps: cv.temps.map((x) => (x.id === tempsId ? f(x) : x)),
});

/** 6.54 : combien de fois une séquence boucle (de 1 à 20). */
export function changerFois(cv: CombatVivant, tempsId: string, planId: string, delta: number): CombatVivant {
  return majTemps(cv, tempsId, (x) => ({
    ...x,
    plans: x.plans.map((p) => (p.id === planId ? { ...p, fois: Math.max(FOIS.min, Math.min(FOIS.max, (p.fois || 1) + delta)) } : p)),
  }));
}

/** 6.54 : les sous-titres d'un temps. Un « + » en ajoute un vide au bout ; on écrit ; ✕ en retire un. */
export const ajouterTexte = (cv: CombatVivant, tempsId: string) => majTemps(cv, tempsId, (x) => ({ ...x, textes: [...(x.textes ?? []), ''] }));
export const ecrireTexte = (cv: CombatVivant, tempsId: string, i: number, texte: string) =>
  majTemps(cv, tempsId, (x) => ({ ...x, textes: (x.textes ?? []).map((s, k) => (k === i ? texte.slice(0, MAX_SOUS_TITRE) : s)) }));
export const retirerTexte = (cv: CombatVivant, tempsId: string, i: number) =>
  majTemps(cv, tempsId, (x) => ({ ...x, textes: (x.textes ?? []).filter((_, k) => k !== i) }));

const arrondi = (s: number) => Math.round(s * 10) / 10;

/**
 * 6.54 : poser les textes d'un temps en sous-titres sur ses plans. La durée de tous les plans (boucles comprises)
 * est partagée à parts égales entre les textes non vides, dans l'ordre ; un texte qui chevauche deux plans
 * reprend au début du suivant. Ces sous-titres remplacent ceux que les plans avaient dans leur film.
 */
export function sousTitrerTemps(plans: PlanMontage[], textes: string[] | undefined, duree: (p: PlanMontage) => number): PlanMontage[] {
  const l = (textes ?? []).map((s) => s.trim()).filter(Boolean);
  if (!l.length || !plans.length) return plans;
  const ds = plans.map(duree);
  const part = ds.reduce((a, b) => a + b, 0) / l.length;
  let debut = 0;
  return plans.map((p, i) => {
    const d = ds[i]!;
    const fin = debut + d;
    const st: SousTitre[] = [];
    l.forEach((texte, k) => {
      const a = k * part;
      const b = (k + 1) * part;
      if (b <= debut + 1e-6 || a >= fin - 1e-6) return;
      const t = arrondi(Math.max(0, Math.min(a - debut, d - PAS_SOUS_TITRE)));
      // Deux textes au même dixième : le plus tardif l'emporte.
      if (st.at(-1)?.debut === t) st.pop();
      st.push({ id: `${p.id}#st${k}`, debut: t, texte });
    });
    debut = fin;
    return { ...p, sousTitres: st };
  });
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
export function montageDuCombat(cv: CombatVivant, videos?: ReadonlyMap<string, VideoFiche>): Montage {
  const duree = (p: PlanMontage) => dureePlan(p, videos?.get(`${p.famille}:${p.cibleId}`));
  const plans = cv.temps.flatMap((x): PlanMontage[] => {
    const n = (x.textes ?? []).filter((s) => s.trim()).length;
    if (!x.plans.length) {
      // Le carton tient aussi le temps de lire ses sous-titres (3 secondes chacun, au moins).
      const carton: PlanMontage = { id: `${x.id}#carton`, famille: 'moment', cibleId: '', nom: '', sorte: 'photo', tableau: 'derive', duree: Math.max(dureeCarton(x), 3 * n), fois: 1, action: x.lignes, carton: true };
      return sousTitrerTemps([carton], x.textes, duree);
    }
    return sousTitrerTemps(x.plans, x.textes, duree).map((p, i) => (i === 0 ? { ...p, action: x.lignes } : p));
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
