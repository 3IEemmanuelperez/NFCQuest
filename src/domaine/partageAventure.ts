// Partager une Aventure : un fichier .questaria qui voyage seul (AirDrop, Messages, mail…).
// Il emporte tout : chapitres, carnets, créatures maison, cartes (images comprises), prétirés.
import type { BaseQuete } from '../donnees/base';
import type { Aventure } from './aventure';
import { normaliserHeros } from './heros';
import { SRD } from './univers';
import { t, langueSrd } from '../i18n';

export const FORMAT_AVENTURE = 'questaria-aventure';
export const EXTENSION_AVENTURE = '.questaria';

export interface FichierAventure {
  format: typeof FORMAT_AVENTURE;
  version: 1;
  aventure: Aventure;
}

export class AventureInvalide extends Error {}

/** Les créatures maison des rencontres, et leurs univers, rangées dans l'aventure. */
export async function completerAventure(db: BaseQuete, a: Aventure): Promise<Aventure> {
  const ids = new Set(a.rencontres.flatMap((r) => r.adversaires.map((x) => x.creatureId)));
  const perso = (await db.creatures.bulkGet([...ids])).filter((c): c is NonNullable<typeof c> => !!c);
  const gardees = new Map(a.creatures.filter((c) => ids.has(c.id)).map((c) => [c.id, c]));
  for (const c of perso) gardees.set(c.id, { id: c.id, saisie: c.saisie });
  const creatures = [...gardees.values()];
  const universIds = new Set(creatures.map((c) => c.saisie.universId).filter((u) => u && u !== SRD.id));
  const univers = [
    ...(await db.univers.bulkGet([...universIds])).filter((u): u is NonNullable<typeof u> => !!u),
    ...a.univers.filter((u) => universIds.has(u.id)),
  ].filter((u, i, t) => t.findIndex((x) => x.id === u.id) === i);
  return { ...a, creatures, univers };
}

export async function exporterAventure(db: BaseQuete, id: string): Promise<FichierAventure> {
  const a = await db.aventures.get(id);
  if (!a) throw new Error(t('partage.introuvable'));
  const { importeeLe: _, ...propre } = await completerAventure(db, a);
  return { format: FORMAT_AVENTURE, version: 1, aventure: propre as Aventure };
}

/** « la-dette-du-passeur.questaria » */
export function nomFichierAventure(a: Aventure): string {
  const base = a.titre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base || 'aventure'}${EXTENSION_AVENTURE}`;
}

const liste = (x: unknown) => (Array.isArray(x) ? x : []);
const texte = (x: unknown) => (typeof x === 'string' ? x : '');

export function lireFichierAventure(brut: string): FichierAventure {
  let d: unknown;
  try {
    d = JSON.parse(brut);
  } catch {
    throw new AventureInvalide(t('partage.pasAventure'));
  }
  const f = d as Partial<FichierAventure>;
  const a = f.aventure as Partial<Aventure> | undefined;
  if (f.format !== FORMAT_AVENTURE || !a || typeof a.id !== 'string' || !Array.isArray(a.chapitres) || !a.chapitres.length) {
    throw new AventureInvalide(t('partage.pasAventure'));
  }
  if (f.version !== 1) throw new AventureInvalide(t('partage.tropRecente'));
  // Tout ce qui manque est remis à vide : un fichier écrit à la main reste lisible.
  const aventure: Aventure = {
    id: a.id,
    titre: texte(a.titre) || t('avs.sansTitre'),
    auteur: texte(a.auteur),
    accroche: texte(a.accroche),
    ...(a.niveau ? { niveau: texte(a.niveau) } : {}),
    ...(a.groupe ? { groupe: texte(a.groupe) } : {}),
    introduction: texte(a.introduction),
    objectif: texte(a.objectif),
    chapitres: a.chapitres.map((c) => ({ ...c, titre: texte(c.titre), texte: texte(c.texte), objectif: texte(c.objectif), suites: liste(c.suites) })),
    lieux: liste(a.lieux),
    pnjs: liste(a.pnjs),
    fils: liste(a.fils),
    indices: liste(a.indices),
    tresors: liste(a.tresors),
    rencontres: liste(a.rencontres).map((r) => ({ ...r, adversaires: liste(r.adversaires) })),
    creatures: liste(a.creatures),
    univers: liste(a.univers),
    cartes: liste(a.cartes).filter((c) => typeof c?.base64 === 'string'),
    pretires: liste(a.pretires).filter((h) => typeof h?.id === 'string'),
    creeLe: texte(a.creeLe) || new Date().toISOString(),
    modifieLe: texte(a.modifieLe) || new Date().toISOString(),
  };
  return { format: FORMAT_AVENTURE, version: 1, aventure };
}

/** Importer : l'aventure rejoint la bibliothèque (une version déjà là est remplacée). */
export async function importerAventure(db: BaseQuete, f: FichierAventure, maintenant = new Date()): Promise<Aventure> {
  const a: Aventure = {
    ...f.aventure,
    pretires: f.aventure.pretires.map((h) => normaliserHeros(h)),
    importeeLe: maintenant.toISOString(),
  };
  await db.aventures.put(a);
  return a;
}

/** L'aventure d'exemple, « La dette du passeur », dans la langue de l'app (5.28). */
export async function aventureExemple(): Promise<unknown> {
  const l = langueSrd();
  if (l === 'en') return (await import('../../data/en/aventure-exemple.json')).default;
  if (l === 'es') return (await import('../../data/es/aventure-exemple.json')).default;
  return (await import('../../data/aventure-exemple.json')).default;
}
