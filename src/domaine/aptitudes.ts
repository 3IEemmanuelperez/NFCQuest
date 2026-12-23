// Les aptitudes de classe et de sous-classe du SRD 5.2.1, et les ressources qu'elles donnent
// (Rage, Conduit divin, Second souffle…), avec leurs usages qui suivent le niveau.
import { calculer, CLASSES, estSousClasseSrd, type Heros } from './heros';
import { langueSrd, t, table, type Langue } from '../i18n';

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

/** Ce que chaque langue traduit d'une classe : ses aptitudes et sa sous-classe, aux mêmes niveaux, dans le même ordre. */
type Traduction = { nom: string; aptitudes: Aptitude[]; sousClasse: { nom: string; aptitudes: Aptitude[] } };
type Surcouche = { _attribution: string; classes: Record<string, Traduction> };

/** Les aptitudes d'une langue posées sur celles du français ; les colonnes (Rages, Attaque sournoise…) restent. */
export function traduireClasse(d: DonneesClasse, x: Traduction | undefined): DonneesClasse {
  if (!x) return d;
  const memes = (a: Aptitude[], b: Aptitude[]) => a.length === b.length && a.every((y, i) => y.niveau === b[i]!.niveau);
  return {
    ...d,
    aptitudes: memes(d.aptitudes, x.aptitudes) ? x.aptitudes : d.aptitudes,
    sousClasse: memes(d.sousClasse.aptitudes, x.sousClasse.aptitudes) ? x.sousClasse : d.sousClasse,
  };
}

const caches: Partial<Record<Langue, Promise<Aptitudes>>> = {};

/** Les aptitudes du SRD, chargées à la demande, dans la langue de l'app (5.31). */
export function chargerAptitudes(): Promise<Aptitudes> {
  const l = langueSrd();
  caches[l] ??= (async () => {
    const d = (await import('../../data/aptitudes.json')).default as unknown as { classes: Record<string, DonneesClasse>; _attribution: string };
    const sur: Surcouche | undefined =
      l === 'en'
        ? ((await import('../../data/en/aptitudes.json')).default as unknown as Surcouche)
        : l === 'es'
          ? ((await import('../../data/es/aptitudes.json')).default as unknown as Surcouche)
          : undefined;
    const classes = Object.fromEntries(Object.entries(d.classes).map(([k, c]) => [k, traduireClasse(c, sur?.classes[k])]));
    return { classes, attribution: sur?._attribution ?? d._attribution };
  })();
  return caches[l]!;
}

export interface AptitudeDuHeros extends Aptitude {
  source: 'classe' | 'sous-classe';
}

const cle = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** La sous-classe du héros est-elle celle du SRD (donc décrite dans l'app), écrite dans n'importe quelle langue ? */
export function sousClasseConnue(h: Heros, a: Aptitudes): boolean {
  const d = a.classes[h.classe];
  return Boolean(d && h.sousClasse && (cle(h.sousClasse) === cle(d.sousClasse.nom) || estSousClasseSrd(h.classe, h.sousClasse)));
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

export const LIBELLES_RECUP = table<Recuperation>({
  long: 'recup.long',
  court: 'recup.court',
  'un-court': 'recup.un-court',
});

const nombre = (t: string | undefined) => Number((t ?? '').replace(/\D/g, '')) || 0;

export function ressourcesDuHeros(h: Heros, a: Aptitudes): Ressource[] {
  const d = a.classes[h.classe];
  const n = Math.max(1, Math.min(20, h.niveau));
  const col = (nom: string) => nombre(d?.colonnes?.[nom]?.[n - 1]);
  const v = calculer(h);
  const r: Ressource[] = [];
  switch (h.classe) {
    case 'barbare':
      r.push({ cle: 'rage', nom: t('ressource.rage'), max: col('rages'), recup: 'un-court' });
      break;
    case 'barde':
      r.push({ cle: 'inspiration', nom: t('ressource.inspiration'), max: Math.max(1, v.mod.cha), recup: n >= 5 ? 'court' : 'long' });
      break;
    case 'clerc':
      if (n >= 2) r.push({ cle: 'conduit', nom: t('ressource.conduit'), max: col('conduitDivin'), recup: 'un-court' });
      break;
    case 'druide':
      if (n >= 2) r.push({ cle: 'forme', nom: t('ressource.forme'), max: col('formeSauvage'), recup: 'un-court' });
      break;
    case 'ensorceleur':
      r.push({ cle: 'innee', nom: t('ressource.innee'), max: 2, recup: 'long' });
      if (n >= 2) r.push({ cle: 'sorcellerie', nom: t('ressource.sorcellerie'), max: col('pointsSorcellerie'), recup: 'long' });
      break;
    case 'guerrier':
      r.push({ cle: 'souffle', nom: t('ressource.souffle'), max: col('secondSouffle'), recup: 'un-court' });
      if (n >= 2) r.push({ cle: 'fougue', nom: t('ressource.fougue'), max: n >= 17 ? 2 : 1, recup: 'court' });
      if (n >= 9) r.push({ cle: 'indomptable', nom: t('ressource.indomptable'), max: n >= 17 ? 3 : n >= 13 ? 2 : 1, recup: 'long' });
      break;
    case 'magicien':
      r.push({ cle: 'restauration', nom: t('ressource.restauration'), max: 1, recup: 'long' });
      break;
    case 'moine':
      if (n >= 2) r.push({ cle: 'credo', nom: t('ressource.credo'), max: col('pointsCredo'), recup: 'court' });
      break;
    case 'occultiste':
      if (n >= 2) r.push({ cle: 'astuce', nom: t('ressource.astuce'), max: 1, recup: 'long' });
      break;
    case 'paladin':
      r.push({ cle: 'imposition', nom: t('ressource.imposition'), max: 5 * n, recup: 'long', unite: t('ressource.pv') });
      if (n >= 3) r.push({ cle: 'conduit', nom: t('ressource.conduit'), max: col('conduitDivin'), recup: 'un-court' });
      break;
    case 'rodeur':
      r.push({ cle: 'ennemi', nom: t('ressource.ennemi'), max: col('ennemiJure'), recup: 'long' });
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
      return [{ nom: t('deClasse.rage'), valeur: c('degatsRage')! }];
    case 'barde':
      return [{ nom: t('deClasse.inspiration'), formule: `1${c('deBardique')}` }];
    case 'moine':
      return [{ nom: t('deClasse.arts'), formule: c('artsMartiaux')! }];
    case 'roublard':
      return [{ nom: t('deClasse.sournoise'), formule: c('attaqueSournoise')! }];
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
