// Les univers et les créatures que le joueur ajoute lui-même au Bestiaire.
// Elles restent sur son téléphone (et dans ses sauvegardes) : jamais dans le dépôt public.
import { competenceDe, nettoyerIntitules, type Intitules } from './intitules';
import type { ObjetMagique } from './regles';
import { objetValide } from './objetsPerso';
import type { BaseQuete } from '../donnees/base';
import { CARACS, chargerBestiaire, codeAlignement, type Bestiaire, type Carac, type Creature } from './bestiaire';
import { xpDuFp, type Fp } from './combat';
import { calculer, codeCompetence, normaliserHeros, type Heros } from './heros';
import type { TypeLieu } from './lieux';
import type { Sort } from './sorts';
import type { Terrain } from './voyage';
import { langue, t, type Langue, type LangueDonnees } from '../i18n';
import { codeDuLibelle, distanceAffichee, distanceCode, grammaire, GRAMMAIRES, libelleCode, typeDuMot, type Grammaire } from './vocabulaire';

// ---------------------------------------------------------------- univers

export interface Univers {
  id: string;
  nom: string;
  couleur: string;
  creeLe: string;
}

export const SRD: Univers = { id: 'srd', nom: 'SRD 5.2.1', couleur: '#5f8f8a', creeLe: '2025-12-08' };

/** La palette des pastilles : assez de couleurs pour se repérer d'un coup d'œil. */
export const COULEURS = ['#c0563f', '#d9a441', '#7a9e4a', '#4f8fc0', '#8a6bbf', '#c06b9e', '#b8863b', '#5fb0a8', '#9b9b9b', '#e07b39'];

// ---------------------------------------------------------------- la saisie d'une créature

export interface LigneDegatsCreature {
  nombre: number;
  faces: number;
  bonus: number; // bonus ou malus fixe de la ligne
  type: string;
  plusMod: boolean; // la première ligne ajoute le modificateur ; les dégâts en plus, rarement
}

/** Une compétence et son bonus total (« Discrétion +5 »). */
export interface CompetenceCreature {
  nom: string;
  bonus: number;
}

/** Un sens et sa portée (« Vision dans le noir 18 m »). */
export interface SensCreature {
  nom: string;
  distance: string;
}

export interface AttaqueSaisie {
  id: string;
  nom: string;
  sorte: 'cac' | 'dist' | 'cac-dist' | 'autre';
  carac: Carac;
  allonge: string; // « 1,50 m »
  portee: string; // « 24/96 m »
  degats: LigneDegatsCreature[];
  /** Le reste du texte (empoignade, jet de sauvegarde…) ; pour « autre », tout le texte. */
  texte: string;
  toucherForce?: number;
}

export interface Ou {
  terrains: Terrain[];
  lieux: TypeLieu[];
  nuit: boolean;
}

export interface SaisieCreature {
  universId: string;
  nom: string;
  taille: string;
  type: string;
  alignement: string;
  ca: number;
  caDetail: string; // « armure naturelle »
  pv: { nombre: number; faces: number; bonus?: number }; // bonus absent : nombre × mod. de Con
  vitesse: string;
  carac: Record<Carac, number>;
  jsMaitrise: Carac[];
  fp: Fp;
  competences: CompetenceCreature[];
  resistances: string[];
  vulnerabilites: string[];
  immunites: string[]; // types de dégâts et états
  sens: SensCreature[];
  langues: string[];
  traits: { nom: string; texte: string }[];
  actions: AttaqueSaisie[];
  actionsBonus: { nom: string; texte: string }[];
  reactions: { nom: string; texte: string }[];
  legendaires: { nom: string; texte: string }[];
  ou: Ou;
  /** Depuis la 2.4 : une créature unique, qui garde ses PV d'un combat à l'autre. */
  antagoniste?: boolean;
  /** 6.4 : qui elle est, d'où elle vient, comment la jouer ; des paragraphes séparés par une ligne vide. */
  description?: string;
  /** 6.39 : les noms de ses caractéristiques et compétences, si on les a renommés. */
  intitules?: Intitules;
}

/** Une créature du joueur : la fiche (même forme que le SRD) et ce qui a servi à la saisir. */
export interface CreaturePerso extends Creature {
  universId: string;
  saisie: SaisieCreature;
  ou: Ou;
}

export const ALIGNEMENTS = [
  'Loyal Bon', 'Neutre Bon', 'Chaotique Bon', 'Loyal Neutre', 'Neutre', 'Chaotique Neutre',
  'Loyal Mauvais', 'Neutre Mauvais', 'Chaotique Mauvais', 'non alignée',
];
export const TYPES_CREATURES = [
  'Aberration', 'Artificiel', 'Bête', 'Céleste', 'Dragon', 'Élémentaire', 'Fée', 'Fiélon',
  'Géant', 'Humanoïde', 'Monstruosité', 'Mort-vivant', 'Plante', 'Vase',
];
export const TAILLES_SAISIE = ['TP', 'P', 'M', 'G', 'TG', 'Gig'];
/** Dé de vie selon la taille (règle des monstres). */
export const DE_PAR_TAILLE: Record<string, number> = { TP: 4, P: 6, M: 8, G: 10, TG: 12, Gig: 20 };


export const mod = (v: number) => Math.floor((v - 10) / 2);

/** 5.30 : la Perception passive et « aucune langue », tels que les fiches du SRD les écrivent en français, en anglais ou en espagnol. */
const PERCEPTION_PASSIVE = /^(?:Perception\s+passive|Passive\s+Perception|Percepción\s+pasiva)\b/i;
const AUCUNE_LANGUE = /^(?:aucune|none|ninguno|ninguna)$/i;

export const SENS = ['Vision aveugle', 'Vision dans le noir', 'Perception des vibrations', 'Vision véritable'];
export const DISTANCES = ['3 m', '6 m', '9 m', '12 m', '18 m', '24 m', '27 m', '36 m', '45 m', '90 m'];
export const LANGUES = [
  'commun', 'draconique', 'elfique', 'gigant', 'gnome', 'gobelin', 'halfelin', 'nain', 'orc',
  'langue multiverselle des signes', 'abyssal', 'céleste', 'commun des profondeurs', 'druidique', 'infernal',
  'primordial', 'profond', 'sylvestre', 'argot des voleurs', 'télépathie 18 m', 'télépathie 36 m', 'toutes',
];
export const ETATS_IMMUNITE = [
  'À terre', 'Agrippé', 'Assourdi', 'Aveuglé', 'Charmé', 'Effrayé', 'Empoisonné', 'Entravé', 'Épuisement',
  'Étourdi', 'Inconscient', 'Neutralisé', 'Paralysé', 'Pétrifié',
];
/** Les types de dégâts au pluriel, comme dans les profils : « contondants, feu ». */
export const DEGATS_PROFIL = [
  'acide', 'contondants', 'feu', 'force', 'foudre', 'froid', 'nécrotiques', 'perforants', 'poison', 'psychiques',
  'radiants', 'tonnerre', 'tranchants',
];
const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

/** Bonus de maîtrise d'après le FP (SRD 5.2.1). */
export function bmDuFp(fp: Fp): number {
  const [a, b] = fp.split('/');
  const v = b ? Number(a) / Number(b) : Number(a);
  if (v < 5) return 2;
  return Math.min(9, 3 + Math.floor((v - 5) / 4));
}

export const bonusPvAuto = (s: SaisieCreature) => s.pv.nombre * mod(s.carac.con);

/** « 9d8 + 9 » et sa moyenne. */
export function pvDeSaisie(s: SaisieCreature): { moyenne: number; formule: string } {
  const bonus = s.pv.bonus ?? bonusPvAuto(s);
  const moyenne = Math.max(1, Math.floor(s.pv.nombre * ((s.pv.faces + 1) / 2) + bonus));
  // 5.5.1 : sans dé de vie, des PV fixes (les esprits convoqués de Tasha : « 40 »).
  if (!s.pv.nombre) return { moyenne, formule: String(moyenne) };
  return { moyenne, formule: `${s.pv.nombre}d${s.pv.faces}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}` };
}

export function toucherDe(a: AttaqueSaisie, s: SaisieCreature): number {
  return a.toucherForce ?? mod(s.carac[a.carac]) + bmDuFp(s.fp);
}

/**
 * Le texte d'une attaque, à la façon du SRD de la langue de l'app (5.33) :
 * « Corps à corps : +6, allonge 1,50 m. Touché : 13 (2d8 + 4) dégâts contondants. »
 * « Melee Attack Roll: +6, reach 5 ft. Hit: 13 (2d8 + 4) Bludgeoning damage. »
 */
export function texteAttaque(a: AttaqueSaisie, s: SaisieCreature, g: Grammaire = grammaire(), l: Langue = langue()): string {
  if (a.sorte === 'autre') return a.texte.trim();
  const m = mod(s.carac[a.carac]);
  const tete = g.attaque[a.sorte];
  const ou = [
    a.sorte !== 'dist' ? g.allonge(distanceAffichee(a.allonge || '1,50 m', l)) : '',
    a.sorte === 'dist' ? g.portee(distanceAffichee(a.portee || '24/96 m', l)) : '',
    a.sorte === 'cac-dist' ? g.porteeApresAllonge(distanceAffichee(a.portee || '24/96 m', l)) : '',
  ].filter(Boolean).join(g.ou);
  const lignes = a.degats.map((x) => {
    const bonus = (x.plusMod ? m : 0) + (x.bonus ?? 0);
    const moyenne = Math.max(1, Math.floor((x.nombre * (x.faces + 1)) / 2 + bonus));
    const formule = `${x.nombre}d${x.faces}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`;
    // 5.5.1 : des dégâts fixes, sans dé (« 1 dégâts perforants »).
    return g.degats(moyenne, x.nombre ? formule : undefined, x.type);
  });
  const touche = lignes.length ? ` ${g.touche}${lignes.join(g.plus)}.` : '';
  const suite = a.texte.trim() ? ` ${a.texte.trim()}` : '';
  // « reach 5 ft. Hit: » : le point de « ft. » sert de point final.
  return `${tete}${g.deuxPoints}${signe(toucherDe(a, s))}, ${ou}${ou.endsWith('.') ? '' : '.'}${touche}${suite}`;
}

/** De la saisie à la fiche : exactement la forme des créatures du SRD, pour les mêmes écrans et les mêmes dés. */
export function fabriquerCreature(id: string, s: SaisieCreature): CreaturePerso {
  const carac = Object.fromEntries(
    CARACS.map((k) => {
      const m = mod(s.carac[k]);
      return [k, { valeur: s.carac[k], mod: m, js: m + (s.jsMaitrise.includes(k) ? bmDuFp(s.fp) : 0) }];
    }),
  ) as Creature['carac'];
  const xp = xpDuFp(s.fp);
  const bm = bmDuFp(s.fp);
  const entrees = (l: { nom: string; texte: string }[]) => l.filter((e) => e.nom.trim() || e.texte.trim());
  const sections = [
    { titre: 'Traits', entrees: entrees(s.traits) },
    { titre: 'Actions', entrees: s.actions.map((a) => ({ nom: a.nom || t('crea.attaque'), texte: texteAttaque(a, s) })) },
    { titre: 'Actions Bonus', entrees: entrees(s.actionsBonus) },
    { titre: 'Réactions', entrees: entrees(s.reactions) },
    { titre: 'Actions Légendaires', entrees: entrees(s.legendaires) },
  ].filter((x) => x.entrees.length);
  const opt = (cle: keyof Creature, t: string) => (t.trim() ? { [cle]: t.trim() } : {});
  const sansVide = (l: string[]) => l.map((x) => x.trim()).filter(Boolean);
  // 5.33 : la saisie garde des codes ; la fiche les écrit dans la langue de l'app.
  const g = grammaire();
  const intitules = nettoyerIntitules(s.intitules);
  const competences = s.competences.filter((c) => c.nom.trim()).map((c) => `${competenceDe(c.nom.trim(), intitules)} ${signe(c.bonus)}`).join(', ');
  // Perception passive : 10 + Perception si elle est maîtrisée, sinon 10 + Sagesse.
  const perception = s.competences.find((c) => c.nom === 'Perception')?.bonus ?? mod(s.carac.sag);
  const sens = [
    ...s.sens.filter((x) => x.nom.trim()).map((x) => `${libelleCode(x.nom.trim())}${x.distance ? ` ${distanceAffichee(x.distance)}` : ''}`),
    g.perception(10 + perception),
  ].join(g.separateurSens);
  const immu = sansVide(s.immunites);
  const immuDegats = immu.filter((x) => !ETATS_IMMUNITE.includes(x)).map(libelleCode);
  const immuEtats = immu.filter((x) => ETATS_IMMUNITE.includes(x)).map(libelleCode);
  const immunites = [immuDegats.join(', '), immuEtats.join(', ')].filter(Boolean).join(g.separateurSens);
  const langues = sansVide(s.langues).map(libelleCode).join(', ') || g.aucuneLangue;
  return {
    id,
    nom: s.nom.trim() || t('crea.sansNom'),
    partie: s.type === 'Bête' ? 'animal' : 'monstre',
    type: s.type,
    taille: s.taille,
    alignement: s.alignement,
    ca: s.caDetail.trim() ? `${s.ca} (${s.caDetail.trim()})` : String(s.ca),
    initiative: { mod: carac.dex.mod, score: 10 + carac.dex.mod },
    pv: pvDeSaisie(s),
    vitesse: s.vitesse || t('crea.vitesseDefaut'),
    carac,
    ...opt('competences', competences),
    ...opt('resistances', sansVide(s.resistances).map(libelleCode).join(', ')),
    ...opt('vulnerabilites', sansVide(s.vulnerabilites).map(libelleCode).join(', ')),
    ...opt('immunites', immunites),
    ...opt('description', s.description ?? ''),
    sens,
    langues,
    fp: s.fp,
    xp,
    bm,
    fpTexte: g.fp(s.fp, xp, bm),
    sections,
    page: 0,
    universId: s.universId,
    saisie: s,
    ou: s.ou,
    ...(intitules ? { intitules } : {}),
  } as CreaturePerso;
}

export function nouvelleSaisie(universId: string): SaisieCreature {
  return {
    universId,
    nom: '',
    taille: 'M',
    type: 'Monstruosité',
    alignement: 'non alignée',
    ca: 12,
    caDetail: '',
    pv: { nombre: 2, faces: 8 },
    vitesse: t('crea.vitesseDefaut'),
    carac: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 },
    jsMaitrise: [],
    fp: '1',
    competences: [],
    resistances: [],
    vulnerabilites: [],
    immunites: [],
    sens: [],
    langues: [],
    traits: [],
    actions: [],
    actionsBonus: [],
    reactions: [],
    legendaires: [],
    ou: { terrains: [], lieux: [], nuit: false },
  };
}

// ---------------------------------------------------------------- en base

/** Une saisie venue de la 0.16 (détails en texte libre) ou d'un fichier : complétée et mise au format. */
export function normaliserSaisie(universId: string, brute: Partial<SaisieCreature> | Record<string, unknown>): SaisieCreature {
  const s = { ...nouvelleSaisie(universId), ...(brute as Partial<SaisieCreature>) } as SaisieCreature;
  const liste = (v: unknown): string[] =>
    Array.isArray(v) ? (v as string[]) : typeof v === 'string' && v.trim() ? v.split(/\s*[;,]\s*/).filter(Boolean) : [];
  const competences = (s.competences as unknown) as unknown;
  return {
    ...s,
    competences: Array.isArray(competences)
      ? (competences as CompetenceCreature[])
      : liste(competences).map((t) => {
          const m = /^(.*?)\s*([+−-]\s?\d+)$/.exec(t);
          return m ? { nom: m[1]!, bonus: Number(m[2]!.replace(/[−\s]/g, (x) => (x === '−' ? '-' : ''))) } : { nom: t, bonus: 0 };
        }),
    resistances: liste(s.resistances),
    vulnerabilites: liste(s.vulnerabilites),
    immunites: liste(s.immunites),
    sens: Array.isArray(s.sens)
      ? s.sens
      : liste(s.sens)
          .filter((t) => !PERCEPTION_PASSIVE.test(t))
          .map((t) => {
            const m = /^(.*?)\s+(\d+(?:,\d+)?\s?m)$/.exec(t);
            return m ? { nom: m[1]!, distance: m[2]! } : { nom: t, distance: '' };
          }),
    langues: liste(s.langues),
    actions: s.actions.map((a) => ({ ...a, degats: a.degats.map((l) => ({ ...l, bonus: l.bonus ?? 0 })) })),
  };
}

export async function listerUnivers(db: BaseQuete): Promise<Univers[]> {
  const perso = (await db.univers.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  return [SRD, ...perso];
}

export async function enregistrerUnivers(db: BaseQuete, u: Univers): Promise<void> {
  if (u.id !== SRD.id) await db.univers.put(u);
}

/** Effacer un univers efface ses créatures, ses sorts et ses antagonistes avec lui. */
export async function effacerUnivers(db: BaseQuete, id: string): Promise<void> {
  if (id === SRD.id) return;
  await db.transaction('rw', [db.univers, db.creatures, db.heros, db.sorts, db.objetsMagiques], async () => {
    await db.creatures.where('universId').equals(id).delete();
    await db.objetsMagiques.where('universId').equals(id).delete();
    // Ses sorts partent aussi des grimoires des héros qui les connaissaient.
    const sorts = new Set((await db.sorts.where('universId').equals(id).toArray()).map((x) => x.id));
    await db.sorts.where('universId').equals(id).delete();
    if (sorts.size) {
      for (const h of await db.heros.toArray()) {
        const g = h.grimoire;
        const tous = [...g.mineurs, ...g.prepares, ...g.livre, g.concentration ?? ''];
        if (!tous.some((x) => sorts.has(x))) continue;
        const { concentration, ...reste } = g;
        await db.heros.put({
          ...h,
          grimoire: {
            ...reste,
            mineurs: g.mineurs.filter((x) => !sorts.has(x)),
            prepares: g.prepares.filter((x) => !sorts.has(x)),
            livre: g.livre.filter((x) => !sorts.has(x)),
            ...(concentration && !sorts.has(concentration) ? { concentration } : {}),
          },
        });
      }
    }
    await db.heros.filter((h) => h.antagoniste?.universId === id).delete();
    await db.univers.delete(id);
  });
}

export async function enregistrerCreature(db: BaseQuete, id: string, s: SaisieCreature): Promise<CreaturePerso> {
  const c = fabriquerCreature(id, s);
  await db.creatures.put(c);
  return c;
}

export async function effacerCreature(db: BaseQuete, id: string): Promise<void> {
  await db.creatures.delete(id);
}

/** Tout le Bestiaire : le SRD, puis les créatures du joueur (refabriquées, pour suivre les règles à jour). */
export async function chargerBestiaireComplet(db: BaseQuete): Promise<Bestiaire & { univers: Univers[] }> {
  const srd = await chargerBestiaire();
  const perso = (await db.creatures.toArray()).map((c) => fabriquerCreature(c.id, normaliserSaisie(c.universId, c.saisie)));
  const creatures = [...srd.creatures, ...perso];
  return {
    attribution: srd.attribution,
    creatures,
    parId: new Map(creatures.map((c) => [c.id, c])),
    univers: await listerUnivers(db),
  };
}

export const universDe = (c: Creature) => (c as Partial<CreaturePerso>).universId ?? SRD.id;
export const estPerso = (c: Creature): c is CreaturePerso => Boolean((c as Partial<CreaturePerso>).saisie);

// ---------------------------------------------------------------- partage d'un univers

export const FORMAT_UNIVERS = 'nfcquest-univers';

export interface FichierUnivers {
  format: typeof FORMAT_UNIVERS;
  version: 1;
  univers: Univers;
  creatures: { id: string; saisie: SaisieCreature }[];
  /** Depuis la 1.1 : les antagonistes de l'univers, fiches complètes (PV remis au maximum à l'import). */
  antagonistes?: Heros[];
  /** Depuis la 2.5 : les sorts de l'univers. */
  sorts?: Sort[];
  /** Depuis la 5.5 : les objets magiques de l'univers. */
  objets?: ObjetMagique[];
}

export async function exporterUnivers(db: BaseQuete, id: string): Promise<FichierUnivers> {
  const univers = await db.univers.get(id);
  if (!univers) throw new Error(t('univers.introuvable'));
  const creatures = (await db.creatures.where('universId').equals(id).toArray()).map((c) => ({ id: c.id, saisie: c.saisie }));
  const antagonistes = await db.heros.filter((h) => h.antagoniste?.universId === id).toArray();
  const sorts = (await db.sorts.where('universId').equals(id).toArray()).map((p) => p.sort);
  const objets = (await db.objetsMagiques.where('universId').equals(id).toArray()).map((p) => p.objet);
  return {
    format: FORMAT_UNIVERS,
    version: 1,
    univers,
    creatures,
    ...(antagonistes.length ? { antagonistes } : {}),
    ...(sorts.length ? { sorts } : {}),
    ...(objets.length ? { objets } : {}),
  };
}

export class UniversInvalide extends Error {}

export function lireFichierUnivers(texte: string): FichierUnivers {
  let d: unknown;
  try {
    d = JSON.parse(texte);
  } catch {
    throw new UniversInvalide(t('univers.pasUnivers'));
  }
  const f = d as Partial<FichierUnivers>;
  // Un « livre » peut n'apporter que des sorts, que des créatures, ou que des objets magiques (5.5).
  if (f.format !== FORMAT_UNIVERS || !f.univers?.id || !f.univers.nom || (!Array.isArray(f.creatures) && !Array.isArray(f.sorts) && !Array.isArray(f.objets))) {
    throw new UniversInvalide(t('univers.pasUnivers'));
  }
  if (f.univers.id === SRD.id) throw new UniversInvalide(t('univers.srdDeja'));
  return { ...f, creatures: Array.isArray(f.creatures) ? f.creatures : [] } as FichierUnivers;
}

/**
 * Importer : l'univers est créé s'il manque. Ce que le fichier apporte (créatures, sorts, antagonistes)
 * remplace la même partie de l'univers déjà présent ; ce qu'il n'apporte pas reste tel quel.
 * Un fichier de sorts ne touche donc pas aux créatures, et inversement : on ajoute des livres.
 */
export async function importerUnivers(db: BaseQuete, f: FichierUnivers): Promise<number> {
  const antagonistes = (f.antagonistes ?? []).filter((h) => h?.id && h.antagoniste);
  const sorts = (f.sorts ?? []).filter((x) => x?.id && x.nom);
  const objets = (f.objets ?? []).filter(objetValide);
  await db.transaction('rw', [db.univers, db.creatures, db.heros, db.sorts, db.objetsMagiques], async () => {
    if (f.creatures.length) await db.creatures.where('universId').equals(f.univers.id).delete();
    if (sorts.length) await db.sorts.where('universId').equals(f.univers.id).delete();
    if (objets.length) await db.objetsMagiques.where('universId').equals(f.univers.id).delete();
    if (antagonistes.length) await db.heros.filter((h) => h.antagoniste?.universId === f.univers.id).delete();
    const avant = await db.univers.get(f.univers.id);
    if (avant) f = { ...f, univers: { ...f.univers, creeLe: avant.creeLe } };
    await db.univers.put(f.univers);
    // Un id d'objet est unique dans tout le téléphone : on le préfixe par l'univers s'il ne l'est pas déjà.
    await db.objetsMagiques.bulkPut(
      objets.map((x) => {
        const id = x.id.startsWith(`${f.univers.id}:`) ? x.id : `${f.univers.id}:${x.id}`;
        return { id, universId: f.univers.id, creeLe: new Date().toISOString(), objet: { ...x, id, universId: f.univers.id } };
      }),
    );
    await db.sorts.bulkPut(
      sorts.map((x) => ({ id: x.id, universId: f.univers.id, creeLe: new Date().toISOString(), sort: { ...x, universId: f.univers.id } })),
    );
    await db.creatures.bulkPut(
      f.creatures.map((c) => fabriquerCreature(c.id, { ...normaliserSaisie(f.univers.id, c.saisie), universId: f.univers.id })),
    );
    await db.heros.bulkPut(
      antagonistes.map((brut) => {
        const h = normaliserHeros(brut);
        const { concentration: _, ...grimoire } = h.grimoire;
        const { agonie: __, ...reste } = h;
        const pret: Heros = {
          ...reste,
          actif: false,
          antagoniste: { ...brut.antagoniste!, universId: f.univers.id },
          pv: { actuels: calculer(h).pvMax, temporaires: 0 },
          emplacementsUtilises: [],
          ressourcesUtilisees: {},
          desDeVieUtilises: 0,
          grimoire,
        };
        return pret;
      }),
    );
  });
  return f.creatures.length + antagonistes.length;
}

// ---------------------------------------------------------------- « À partir de… » (2.4)

const TAILLES_CONNUES = new Set(TAILLES_SAISIE);
const sansInsecables = (t: string) => t.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const decouper = (t?: string) => (t ? t.split(/\s*[;,]\s*/).map((x) => x.trim()).filter(Boolean) : []);

/** Les allonges et portées proposées par l'éditeur : des codes en mètres, affichés dans la langue de l'app. */
export const ALLONGES = ['1,50 m', '3 m', '4,50 m', '6 m', '9 m'];
export const PORTEES = ['6/18 m', '9/36 m', '18/72 m', '24/96 m', '30/120 m', '45/180 m', '9 m', '18 m', '36 m'];

const echapper = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Une attaque du SRD, découpée en champs… seulement si le formulaire la réécrit à l'identique.
 * Sinon elle reste en texte libre : rien n'est jamais déformé. 5.33 : en français, en anglais ou en espagnol.
 */
function attaqueDepuisTexte(nom: string, texte: string, s: SaisieCreature): AttaqueSaisie {
  const id = crypto.randomUUID();
  const brut = sansInsecables(texte);
  const libre: AttaqueSaisie = { id, nom, sorte: 'autre', carac: 'for', allonge: '', portee: '', degats: [], texte: texte.trim() };
  for (const l of ['fr', 'en', 'es'] as LangueDonnees[]) {
    const g = GRAMMAIRES[l];
    // La tête la plus longue d'abord : « Corps à corps ou à distance » avant « Corps à corps ».
    // Le SRD anglais et espagnol colle parfois le bonus aux deux-points (« Roll:+6 ») : on l'accepte.
    const sorte = (['cac-dist', 'cac', 'dist'] as const).find((k) => new RegExp(`^${echapper(g.attaque[k])}\\s*:`).test(brut));
    if (!sorte) continue;
    const touche = echapper(g.touche.replace(/\s*:\s*$/, '')).replace(/ /g, '\\s');
    const m = new RegExp(`^${echapper(g.attaque[sorte])}\\s*:\\s*([+−-]\\d+), (.+?)\\. ${touche}\\s*:\\s*(.+)$`).exec(brut);
    if (!m) continue;
    const morceaux = m[2]!.split(g.ou);
    // Ce qui entoure la distance dans une formule (« reach … », « … a distancia ») : on l'enlève.
    const sans = (x: string | undefined, f: (d: string) => string) => {
      const [avant, apres] = f('\u0000').split('\u0000') as [string, string];
      return x && x.startsWith(avant) && x.endsWith(apres) ? x.slice(avant.length, x.length - apres.length) : '';
    };
    const allonge = sorte === 'dist' ? '' : distanceCode(sans(morceaux[0], g.allonge), ALLONGES);
    const portee =
      sorte === 'cac' ? '' : distanceCode(sans(morceaux[sorte === 'dist' ? 0 : 1], sorte === 'dist' ? g.portee : g.porteeApresAllonge), [...PORTEES, ...DISTANCES]);
    const re = {
      fr: /^(\d+) \((\d+)d(\d+)(?: ([+−-]) (\d+))?\) dégâts (.+?)(?=( plus \d)|\.)/,
      en: /^(\d+) \((\d+)d(\d+)(?: ([+−-]) (\d+))?\) (\S+) damage(?=( plus \d)|\.)/,
      es: /^(\d+) \((\d+)d(\d+)(?: ([+−-]) (\d+))?\) de daño (.+?)(?=( más \d)|\.)/,
    }[l];
    const degats: LigneDegatsCreature[] = [];
    let reste = m[3]!;
    for (;;) {
      const d = re.exec(reste);
      if (!d) break;
      const bonus = d[4] ? (d[4] === '+' ? 1 : -1) * Number(d[5]) : 0;
      degats.push({ nombre: Number(d[2]), faces: Number(d[3]), bonus, type: typeDuMot(d[6]!), plusMod: false });
      reste = reste.slice(d[0].length);
      if (reste.startsWith(g.plus)) reste = reste.slice(g.plus.length);
      else break;
    }
    if (!degats.length || !reste.startsWith('.')) return libre;
    const a: AttaqueSaisie = {
      id,
      nom,
      sorte,
      carac: sorte === 'dist' ? 'dex' : 'for',
      allonge,
      portee,
      degats,
      texte: reste.slice(1).trim(),
      toucherForce: Number(m[1]!.replace('−', '-')),
    };
    // Réécrite à l'identique (aux espaces autour des deux-points près), ou laissée en texte libre.
    const memes = (x: string) => sansInsecables(x).replace(/\s*:\s*/g, ': ');
    return memes(texteAttaque(a, s, g, l)) === memes(brut) ? a : libre;
  }
  return libre;
}

/** Le formulaire d'une créature existante (SRD ou maison), à reprendre : « Smaug, à partir du dragon rouge vénérable ». */
export function saisieDepuisCreature(c: Creature, universId: string): SaisieCreature {
  const perso = (c as Partial<CreaturePerso>).saisie;
  if (perso) {
    const { antagoniste: _, ...sans } = structuredClone(perso);
    return { ...normaliserSaisie(universId, sans), universId, actions: sans.actions.map((a) => ({ ...a, id: crypto.randomUUID() })) };
  }
  const s = nouvelleSaisie(universId);
  const taille = c.taille.split(' ')[0]!;
  const type = TYPES_CREATURES.find((t) => c.type.startsWith(t)) ?? c.type;
  const ca = /^(\d+)(?:\s*\((.*)\))?/.exec(sansInsecables(c.ca));
  const pv = /^(\d+)d(\d+)(?:\s*([+−-])\s*(\d+))?/.exec(sansInsecables(c.pv.formule ?? ''));
  const carac = Object.fromEntries(CARACS.map((k) => [k, c.carac[k].valeur])) as SaisieCreature['carac'];
  const section = (titre: string) => c.sections.find((x) => x.titre === titre);
  const entrees = (titre: string) => (section(titre)?.entrees ?? []).map((e) => ({ nom: e.nom, texte: e.texte }));
  const base: SaisieCreature = {
    ...s,
    nom: c.nom,
    taille: TAILLES_CONNUES.has(taille) ? taille : 'M',
    type,
    alignement: codeAlignement(c.alignement),
    // 6.14 : la description suit, celle du SRD comprise.
    ...(c.description ? { description: c.description } : {}),
    ca: ca ? Number(ca[1]) : 10,
    caDetail: ca?.[2] ?? '',
    pv: pv
      ? { nombre: Number(pv[1]), faces: Number(pv[2]), bonus: pv[3] ? (pv[3] === '+' ? 1 : -1) * Number(pv[4]) : 0 }
      : { nombre: 1, faces: DE_PAR_TAILLE[taille] ?? 8, bonus: Math.max(0, c.pv.moyenne - Math.floor(((DE_PAR_TAILLE[taille] ?? 8) + 1) / 2)) },
    vitesse: c.vitesse,
    carac,
    jsMaitrise: CARACS.filter((k) => c.carac[k].js !== c.carac[k].mod),
    fp: c.fp as Fp,
    // 5.33 : une fiche du SRD de n'importe quelle langue redevient des codes (« Stealth » → « Discrétion »).
    competences: decouper(c.competences).map((t) => {
      const m = /^(.*?)\s*([+−-]\s?\d+)$/.exec(t);
      return m ? { nom: codeCompetence(m[1]!), bonus: Number(m[2]!.replace(/[−\s]/g, (x) => (x === '−' ? '-' : ''))) } : { nom: codeCompetence(t), bonus: 0 };
    }),
    resistances: decouper(c.resistances).map(codeDuLibelle),
    vulnerabilites: decouper(c.vulnerabilites).map(codeDuLibelle),
    immunites: decouper(c.immunites).map(codeDuLibelle),
    sens: decouper(c.sens)
      .filter((t) => !PERCEPTION_PASSIVE.test(t))
      .map((t) => {
        const m = /^(.*?)\s+(\d+(?:,\d+)?\s?(?:m|ft\.?))$/.exec(sansInsecables(t));
        return m ? { nom: codeDuLibelle(m[1]!), distance: distanceCode(m[2]!, DISTANCES) } : { nom: codeDuLibelle(t), distance: '' };
      }),
    langues: decouper(c.langues).filter((l) => !AUCUNE_LANGUE.test(l)).map(codeDuLibelle),
    traits: entrees('Traits'),
    actionsBonus: entrees('Actions Bonus'),
    reactions: entrees('Réactions'),
    legendaires: [
      ...(section('Actions Légendaires')?.intro ? [{ nom: '', texte: section('Actions Légendaires')!.intro! }] : []),
      ...entrees('Actions Légendaires'),
    ],
  };
  return { ...base, actions: entrees('Actions').map((e) => attaqueDepuisTexte(e.nom, e.texte, base)) };
}

// ---------------------------------------------------------------- les antagonistes-créatures (2.4)

export const estAntagonisteCreature = (c: Creature) => !!(c as Partial<CreaturePerso>).saisie?.antagoniste;

/** Les PV d'un antagoniste-créature, gardés d'un combat à l'autre (absent : intact). */
export async function lirePvAntagonistes(db: BaseQuete): Promise<Record<string, number>> {
  return ((await db.meta.get('pvAntagonistes'))?.valeur as Record<string, number> | undefined) ?? {};
}

export async function ecrirePvAntagoniste(db: BaseQuete, id: string, pv: number | undefined): Promise<void> {
  const tous = { ...(await lirePvAntagonistes(db)) };
  if (pv === undefined) delete tous[id];
  else tous[id] = pv;
  await db.meta.put({ cle: 'pvAntagonistes', valeur: tous });
}
