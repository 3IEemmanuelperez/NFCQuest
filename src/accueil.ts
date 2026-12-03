// Quand l'écran de démarrage se présente : à l'ouverture, et au retour dans l'app après une absence,
// pourvu qu'aucun badge n'ait été touché depuis deux minutes (un badge entre toujours directement).

/** Absence (et silence des badges) au-delà de laquelle l'écran de démarrage revient. */
export const ABSENCE_DEMARRAGE = 2 * 60_000;

const CLE_BADGE = 'nfcquest.dernierBadge';

/**
 * - ouverture de l'app (cacheeLe absent) : oui, sauf badge touché il y a moins de 2 minutes ;
 * - retour dans l'app : oui si elle est restée cachée 2 minutes ou plus, et sans badge depuis 2 minutes.
 */
export function doitAccueillir(maintenant: number, dernierBadge?: number, cacheeLe?: number): boolean {
  const badgeRecent = dernierBadge !== undefined && maintenant - dernierBadge < ABSENCE_DEMARRAGE;
  if (badgeRecent) return false;
  return cacheeLe === undefined || maintenant - cacheeLe >= ABSENCE_DEMARRAGE;
}

export function noterBadge(maintenant = Date.now()) {
  try {
    localStorage.setItem(CLE_BADGE, String(maintenant));
  } catch {
    /* rien */
  }
}

export function dernierBadge(): number | undefined {
  try {
    const v = Number(localStorage.getItem(CLE_BADGE));
    return v > 0 ? v : undefined;
  } catch {
    return undefined;
  }
}
