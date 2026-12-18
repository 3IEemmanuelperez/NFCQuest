// L'Oracle : la question posée au destin quand on joue seul. Une probabilité, le chaos de la quête,
// une réponse nuancée ; parfois un coup du destin, puisé d'abord dans les carnets (fils, PNJ, lieux,
// héros) ; et des tables d'inspiration. Mécanique et tables propres à NFCQuest (data/oracle.json).
import donneesFr from '../../data/oracle.json';
import donneesEn from '../../data/en/oracle.json';
import donneesEs from '../../data/es/oracle.json';
import type { BaseQuete } from '../donnees/base';
import { herosPresents } from './compagnie';
import { choisir, choisirPondere, type Hasard } from './hasard';
import { filsOuverts, lireEtat, listerLieux } from './jeu';
import { selonLangue, vivant } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type Probabilite = (typeof donnees.probabilites)[number]['id'];
export type Reponse = keyof typeof donnees.reponses;
export type Inspiration = keyof typeof donnees.inspirations;
type Theme = keyof typeof donnees.evenements;
type Table = keyof typeof donnees.tables;

export const PROBABILITES = vivant(() => donnees.probabilites as { id: Probabilite; nom: string; chance: number }[]);
export const REPONSES = vivant(() => donnees.reponses);
export const INSPIRATIONS = vivant(() => donnees.inspirations as Record<Inspiration, { nom: string; question: string; tables: Table[] }>);

export const CHAOS_MIN = 1;
export const CHAOS_MAX = 9;
export const CHAOS_DEPART = 5;

/** La chance de « oui », en % : celle de la probabilité, +5 par cran de chaos au-dessus de 5 (−5 en dessous). */
export function chanceOracle(p: Probabilite, chaos: number): number {
  const base = PROBABILITES.find((x) => x.id === p)?.chance ?? 50;
  return Math.min(99, Math.max(1, base + (chaos - CHAOS_DEPART) * 5));
}

/** La réponse d'un d100 : le premier cinquième de chaque côté est exceptionnel (« et »), le dernier nuancé (« mais »). */
export function lireReponse(d100: number, chance: number): Reponse {
  if (d100 <= chance) {
    const part = Math.ceil(chance / 5);
    if (d100 <= part) return 'oui-et';
    if (d100 > chance - part) return 'oui-mais';
    return 'oui';
  }
  const part = Math.ceil((100 - chance) / 5);
  if (d100 > 100 - part) return 'non-et';
  if (d100 <= chance + part) return 'non-mais';
  return 'non';
}

/** Un coup du destin : un double (11, 22… 99) dont le chiffre ne dépasse pas le chaos. */
export const coupDuDestin = (d100: number, chaos: number) => d100 < 100 && d100 % 11 === 0 && d100 / 11 <= chaos;

/** Ce que le destin peut toucher : les noms tirés des carnets. */
export interface Carnets {
  fils: string[];
  pnjs: string[];
  lieux: string[];
  heros: string[];
}

export interface Evenement {
  theme: string;
  cible?: string;
  mots: string[];
}

/** Le coup du destin : un thème (ceux qui touchent les carnets seulement s'ils ne sont pas vides), une cible, deux mots. */
export function evenement(c: Carnets, h: Hasard): Evenement {
  const poids: Partial<Record<Theme, number>> = {};
  for (const [id, e] of Object.entries(donnees.evenements) as [Theme, { poids: number; cible?: keyof Carnets }][]) {
    poids[id] = e.cible && !c[e.cible].length ? 0 : e.poids;
  }
  const theme = choisirPondere(poids, h);
  const def = donnees.evenements[theme] as { nom: string; cible?: keyof Carnets };
  return {
    theme: def.nom,
    ...(def.cible ? { cible: choisir(c[def.cible], h) } : {}),
    mots: inspirer('action-sujet', h),
  };
}

export interface Consultation {
  question: string;
  probabilite: Probabilite;
  chaos: number;
  chance: number;
  d100: number;
  reponse: Reponse;
  evenement?: Evenement;
}

export function consulter(question: string, p: Probabilite, chaos: number, c: Carnets, h: Hasard): Consultation {
  const chance = chanceOracle(p, chaos);
  const d100 = Math.floor(h() * 100) + 1;
  return {
    question,
    probabilite: p,
    chaos,
    chance,
    d100,
    reponse: lireReponse(d100, chance),
    ...(coupDuDestin(d100, chaos) ? { evenement: evenement(c, h) } : {}),
  };
}

/** Des mots d'inspiration : un par table (deux descripteurs différents). */
export function inspirer(i: Inspiration, h: Hasard): string[] {
  const out: string[] = [];
  for (const t of INSPIRATIONS[i].tables) {
    const liste = donnees.tables[t].filter((m) => !out.includes(m));
    out.push(choisir(liste, h));
  }
  return out;
}

// ---------------------------------------------------------------- le chaos, par quête

/** Le chaos de la quête suivie ; hors quête, celui de l'app. */
export async function lireChaos(db: BaseQuete): Promise<number> {
  const { quete } = await lireEtat(db);
  if (quete) return quete.chaos ?? CHAOS_DEPART;
  const v = (await db.meta.get('chaos'))?.valeur;
  return typeof v === 'number' ? v : CHAOS_DEPART;
}

export async function ecrireChaos(db: BaseQuete, chaos: number): Promise<number> {
  const v = Math.min(CHAOS_MAX, Math.max(CHAOS_MIN, Math.round(chaos)));
  const { quete } = await lireEtat(db);
  if (quete) await db.quetes.update(quete.id, { chaos: v });
  else await db.meta.put({ cle: 'chaos', valeur: v });
  return v;
}

/** Les noms que le destin peut toucher : fils ouverts, PNJ et lieux connus, héros présents. */
export async function lireCarnets(db: BaseQuete): Promise<Carnets> {
  const [fils, pnjs, lieux, heros] = await Promise.all([
    filsOuverts(db),
    db.pnjs.toArray(),
    listerLieux(db),
    herosPresents(db),
  ]);
  return {
    fils: fils.map((f) => f.titre),
    pnjs: pnjs.map((p) => p.nom),
    lieux: lieux.map((l) => l.nom),
    heros: heros.map((x) => x.nom),
  };
}
