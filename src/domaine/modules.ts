// 6.67 : l'interface épurée ou complète. Des modules se cachent de l'accueil, du Grimoire et des Dés ;
// rien n'est effacé, et un badge ou un lien vers un module caché fonctionne toujours.

/** Les modules qu'on peut cacher, dans l'ordre de la liste des Réglages. */
export const MODULES = [
  'aventures',
  'atlas',
  'donjons',
  'voyages',
  'inventaire',
  'fils',
  'lieux',
  'pnj',
  'garage',
  'questadex',
  'sorts',
  'songe',
] as const;
export type ModuleCachable = (typeof MODULES)[number];

/** L'interface épurée : le journal, les dés, la Compagnie, le Bestiaire, les Règles, le Carnet de lieux et l'Atlas. */
export const CACHES_EPUREE: ModuleCachable[] = ['aventures', 'donjons', 'voyages', 'inventaire', 'fils', 'pnj', 'garage', 'questadex', 'sorts', 'songe'];

export type ModeInterface = 'epuree' | 'complete' | 'carte';

/** Les modules cachés, sans doublon, dans l'ordre de la liste. */
export function normaliserCaches(liste: readonly string[]): ModuleCachable[] {
  return MODULES.filter((m) => liste.includes(m));
}

export function modeInterface(caches: readonly ModuleCachable[]): ModeInterface {
  const c = normaliserCaches(caches);
  if (c.length === 0) return 'complete';
  if (c.length === CACHES_EPUREE.length && CACHES_EPUREE.every((m) => c.includes(m))) return 'epuree';
  return 'carte';
}

export function basculerModule(caches: readonly ModuleCachable[], m: ModuleCachable): ModuleCachable[] {
  return caches.includes(m) ? normaliserCaches(caches.filter((x) => x !== m)) : normaliserCaches([...caches, m]);
}

/** Premier lancement : l'interface épurée pour un nouveau venu ; complète si l'app a déjà des quêtes. */
export const cachesAuPremierLancement = (nombreDeQuetes: number): ModuleCachable[] => (nombreDeQuetes > 0 ? [] : [...CACHES_EPUREE]);
