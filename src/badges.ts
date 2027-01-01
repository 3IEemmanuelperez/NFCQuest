// Les badges du kit (onze depuis la 2.1 : Événement). Chaque badge NTAG215 contient une URL fixe :
//   https://3ieemmanuelperez.github.io/NFCQuest/?b=<badge>&v=1
// (voir « Spécification technique → Badges NFC » dans le document de game design).
import { table } from './i18n';

export const BADGES = [
  'aube',
  'crepuscule',
  'memoire',
  'route',
  'lieu',
  'rencontre',
  'combat',
  'trouvaille',
  'fil',
  'bestiaire',
  'evenement',
] as const;

export type BadgeId = (typeof BADGES)[number];

export const NOMS_BADGES = table<BadgeId>({
  aube: 'badge.aube',
  crepuscule: 'badge.crepuscule',
  memoire: 'badge.memoire',
  route: 'badge.route',
  lieu: 'badge.lieu',
  rencontre: 'badge.rencontre',
  combat: 'badge.combat',
  trouvaille: 'badge.trouvaille',
  fil: 'badge.fil',
  bestiaire: 'badge.bestiaire',
  evenement: 'badge.evenement',
});

/** Versions du format de badge que cette app sait lire. */
export const VERSIONS_BADGE = [1] as const;

export type LectureBadge =
  | { kind: 'aucun' }
  | { kind: 'badge'; badge: BadgeId; version: number }
  | { kind: 'inconnu'; brut: string }
  | { kind: 'version'; badge: BadgeId; version: number };

/** Lit le paramètre ?b=…&v=… d'une adresse. */
export function lireBadge(search: string): LectureBadge {
  const params = new URLSearchParams(search);
  const brut = params.get('b');
  if (brut === null || brut.trim() === '') return { kind: 'aucun' };

  const id = brut.trim().toLowerCase();
  if (!(BADGES as readonly string[]).includes(id)) return { kind: 'inconnu', brut };

  const badge = id as BadgeId;
  const vBrut = params.get('v');
  const version = vBrut === null ? 1 : Number(vBrut);
  if (!(VERSIONS_BADGE as readonly number[]).includes(version)) {
    return { kind: 'version', badge, version };
  }
  return { kind: 'badge', badge, version };
}

/** Retire b et v de l'adresse affichée : recharger la page ne rejoue pas le tap. */
export function adresseSansBadge(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('b');
  url.searchParams.delete('v');
  return url.pathname + (url.search === '?' ? '' : url.search) + url.hash;
}

/**
 * 6.126.1 : toucher un badge sans NFC, depuis n'importe quel écran, sans recharger l'app (un rechargement, dans
 * l'app installée sur iPhone, finissait en écran noir). L'app l'écoute et le traite comme un vrai tap.
 */
export const EVENEMENT_BADGE = 'questaria-badge';
export function toucherSansNfc(badge: BadgeId) {
  window.dispatchEvent(new CustomEvent<BadgeId>(EVENEMENT_BADGE, { detail: badge }));
}
