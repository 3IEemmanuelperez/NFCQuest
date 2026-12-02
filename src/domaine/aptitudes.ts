// Les aptitudes de classe et de sous-classe du SRD 5.2.1, et les ressources qu'elles donnent
// (Rage, Conduit divin, Second souffle…), avec leurs usages qui suivent le niveau.
import { calculer, CLASSES, type Heros } from './heros';

export interface Aptitude {
  niveau: number;
  nom: string;
  texte: string[];
}

interface DonneesClasse {
  aptitudes: Aptitude[];
  sousClasse: { nom: string; aptitudes: Aptitude[] };
  colonnes?: Record<string, string[]>;
}

export interface Aptitudes {
  classes: Record<string, DonneesClasse>;
  attribution: string;
}

let cache: Promise<Aptitudes> | undefined;

export function chargerAptitudes(): Promise<Aptitudes> {
  cache ??= import('../../data/aptitudes.json').then((m) => {
    const d = m.default as unknown as { classes: Record<string, DonneesClasse>; _attribution: string };
    return { classes: d.classes, attribution: d._attribution };
  });
  return cache;
}

export interface AptitudeDuHeros extends Aptitude {
  source: 'classe' | 'sous-classe';
}

const cle = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** La sous-classe du héros est-elle celle du SRD (donc décrite dans l'app) ? */
export function sousClasseConnue(h: Heros, a: Aptitudes): boolean {
  const d = a.classes[h.classe];
  return Boolean(d && h.sousClasse && cle(h.sousClasse) === cle(d.sousClasse.nom));
}

/** Les aptitudes acquises à ce niveau, celles de la sous-classe du SRD comprises. */
export function aptitudesDuHeros(h: Heros, a: Aptitudes): AptitudeDuHeros[] {
  const d = a.classes[h.classe];
  if (!d) return [];
  const classe = d.aptitudes.filter((x) => x.niveau <= h.niveau).map((x) => ({ ...x, source: 'classe' as const }));
  const sous = sousClasseConnue(h, a)
    ? d.sousClasse.aptitudes.filter((x) => x.niveau <= h.niveau).map((x) => ({ ...x, source: 'sous-classe' as const }))
    : [];
  return [...classe, ...sous].sort((x, y) => x.niveau - y.niveau);
}

/** Les aptitudes gagnées en arrivant à ce niveau-ci (pour la montée de niveau). */
export function nouvellesAptitudes(h: Heros, a: Aptitudes): AptitudeDuHeros[] {
  return aptitudesDuHeros(h, a).filter((x) => x.niveau === h.niveau);
}

// ---------------------------------------------------------------- ressources de classe

/**
 * « long » : tout revient au repos long ; « court » : tout revient au repos court (et long) ;
 * « un-court » : une utilisation revient au repos court, tout au repos long (règles 2024).
 */
export type Recuperation = 'long' | 'court' | 'un-court';

export interface Ressource {
  cle: string;
  nom: string;
  max: number;
  recup: Recuperation;
  unite?: string; // « PV » pour la réserve d'Imposition des mains
}

export const LIBELLES_RECUP: Record<Recuperation, string> = {
  long: 'repos long',
  court: 'repos court ou long',
  'un-court': '1 au repos court, toutes au repos long',
};

const nombre = (t: string | undefined) => Number((t ?? '').replace(/\D/g, '')) || 0;

export function ressourcesDuHeros(h: Heros, a: Aptitudes): Ressource[] {
  const d = a.classes[h.classe];
  const n = Math.max(1, Math.min(20, h.niveau));
  const col = (nom: string) => nombre(d?.colonnes?.[nom]?.[n - 1]);
  const v = calculer(h);
  const r: Ressource[] = [];
  switch (h.classe) {
    case 'barbare':
      r.push({ cle: 'rage', nom: 'Rage', max: col('rages'), recup: 'un-court' });
      break;
    case 'barde':
      r.push({ cle: 'inspiration', nom: 'Inspiration bardique', max: Math.max(1, v.mod.cha), recup: n >= 5 ? 'court' : 'long' });
      break;
    case 'clerc':
      if (n >= 2) r.push({ cle: 'conduit', nom: 'Conduit divin', max: col('conduitDivin'), recup: 'un-court' });
      break;
    case 'druide':
      if (n >= 2) r.push({ cle: 'forme', nom: 'Forme sauvage', max: col('formeSauvage'), recup: 'un-court' });
      break;
    case 'ensorceleur':
      r.push({ cle: 'innee', nom: 'Sorcellerie innée', max: 2, recup: 'long' });
      if (n >= 2) r.push({ cle: 'sorcellerie', nom: 'Points de sorcellerie', max: col('pointsSorcellerie'), recup: 'long' });
      break;
    case 'guerrier':
      r.push({ cle: 'souffle', nom: 'Second souffle', max: col('secondSouffle'), recup: 'un-court' });
      if (n >= 2) r.push({ cle: 'fougue', nom: 'Fougue', max: n >= 17 ? 2 : 1, recup: 'court' });
      if (n >= 9) r.push({ cle: 'indomptable', nom: 'Indomptable', max: n >= 17 ? 3 : n >= 13 ? 2 : 1, recup: 'long' });
      break;
    case 'magicien':
      r.push({ cle: 'restauration', nom: 'Restauration arcanique', max: 1, recup: 'long' });
      break;
    case 'moine':
      if (n >= 2) r.push({ cle: 'credo', nom: 'Points de crédo', max: col('pointsCredo'), recup: 'court' });
      break;
    case 'occultiste':
      if (n >= 2) r.push({ cle: 'astuce', nom: 'Astuce magique', max: 1, recup: 'long' });
      break;
    case 'paladin':
      r.push({ cle: 'imposition', nom: 'Imposition des mains', max: 5 * n, recup: 'long', unite: 'PV' });
      if (n >= 3) r.push({ cle: 'conduit', nom: 'Conduit divin', max: col('conduitDivin'), recup: 'un-court' });
      break;
    case 'rodeur':
      r.push({ cle: 'ennemi', nom: 'Ennemi juré (Marque du chasseur sans emplacement)', max: col('ennemiJure'), recup: 'long' });
      break;
  }
  return r.filter((x) => x.max > 0);
}

/** Les dés et bonus propres à la classe, à lancer d'un toucher. */
export interface DeClasse {
  nom: string;
  formule?: string; // « 3d6 », « 1d8 »
  valeur?: string; // « +2 » (dégâts de Rage)
}

export function desDeClasse(h: Heros, a: Aptitudes): DeClasse[] {
  const d = a.classes[h.classe];
  const n = Math.max(1, Math.min(20, h.niveau));
  const c = (nom: string) => d?.colonnes?.[nom]?.[n - 1];
  switch (h.classe) {
    case 'barbare':
      return [{ nom: 'Dégâts de Rage', valeur: c('degatsRage')! }];
    case 'barde':
      return [{ nom: 'Dé d’Inspiration bardique', formule: `1${c('deBardique')}` }];
    case 'moine':
      return [{ nom: 'Arts martiaux', formule: c('artsMartiaux')! }];
    case 'roublard':
      return [{ nom: 'Attaque sournoise', formule: c('attaqueSournoise')! }];
    default:
      return [];
  }
}

// ---------------------------------------------------------------- repos

/** Les usages dépensés, par ressource. Un repos les rend selon la règle de chacune. */
export function recupererRessources(h: Heros, ressources: Ressource[], repos: 'long' | 'court'): Record<string, number> {
  const u: Record<string, number> = { ...h.ressourcesUtilisees };
  for (const r of ressources) {
    if (repos === 'long' || r.recup === 'court') delete u[r.cle];
    else if (r.recup === 'un-court' && u[r.cle]) u[r.cle] = u[r.cle]! - 1;
  }
  return u;
}

export const nomClasseSrd = (h: Heros) => CLASSES[h.classe]?.nom ?? '';
