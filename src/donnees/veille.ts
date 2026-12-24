// 6.65 : le chien de garde de la base. Sur iPhone, Safari (et surtout l'app posée sur l'écran d'accueil) peut
// laisser la base « muette » : pas d'erreur, juste des lectures et des écritures qui n'aboutissent jamais.
// L'écran reste noir, les boutons ne font rien. On sonde la base par une petite lecture ; si elle ne répond pas,
// on la rouvre, et si cela ne suffit pas, on recharge la page (deux fois au plus, pour ne jamais boucler).
// Les données ne sont jamais touchées.
import { base, reouvrirBase, type BaseQuete } from './base';

export type Sonde = 'ok' | 'muette' | 'erreur';

/** Une course contre la montre : la promesse, ou « trop tard » au bout du délai. */
export async function avant<T>(p: Promise<T>, delai: number): Promise<T | 'trop-tard'> {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const attente = new Promise<'trop-tard'>((r) => {
    minuterie = setTimeout(() => r('trop-tard'), delai);
  });
  try {
    return await Promise.race([p, attente]);
  } finally {
    clearTimeout(minuterie);
  }
}

/** Une toute petite lecture : la base répond-elle ? */
export async function sonder(db: BaseQuete = base, delai = 2500): Promise<Sonde> {
  const r = await avant(
    db.meta.get('sonde').then(
      () => 'ok' as const,
      () => 'erreur' as const,
    ),
    delai,
  );
  return r === 'trop-tard' ? 'muette' : r;
}

/** Sonde, puis répare si besoin : vrai quand la base répond (au besoin après réouverture). */
export async function reparer(db: BaseQuete = base, delai = 2500): Promise<boolean> {
  if ((await sonder(db, delai)) === 'ok') return true;
  await avant(reouvrirBase(db).catch(() => undefined), delai + 1000);
  return (await sonder(db, delai)) === 'ok';
}

const CLE_RELANCES = 'nfcquest.relancesBase';
const FENETRE = 3 * 60_000;
const MAX_RELANCES = 2;

/** Les rechargements récents (dans la fenêtre), pour ne jamais recharger en boucle. */
export function relancesRecentes(brut: string | null, maintenant: number): number[] {
  let liste: unknown;
  try {
    liste = JSON.parse(brut ?? '[]');
  } catch {
    liste = [];
  }
  return Array.isArray(liste) ? liste.filter((x): x is number => typeof x === 'number' && maintenant - x < FENETRE) : [];
}

/** Peut-on encore recharger ? Si oui, le rechargement est noté. */
export function noterRelance(stockage: Pick<Storage, 'getItem' | 'setItem'>, maintenant = Date.now()): boolean {
  const recentes = relancesRecentes(stockage.getItem(CLE_RELANCES), maintenant);
  if (recentes.length >= MAX_RELANCES) return false;
  stockage.setItem(CLE_RELANCES, JSON.stringify([...recentes, maintenant]));
  return true;
}

type Ecouteur = (bloquee: 'muette' | 'bloquee') => void;
const ecouteurs = new Set<Ecouteur>();
/** L'écran « la base ne répond pas » s'abonne ici (quand ni la réouverture ni les rechargements n'ont suffi). */
export function surBaseMuette(f: Ecouteur): () => void {
  ecouteurs.add(f);
  return () => ecouteurs.delete(f);
}

let enCours = false;
let derniereSonde = 0;

/** Vérifie la base et la répare ; en dernier recours, recharge (ou prévient). */
export async function veiller(): Promise<void> {
  if (enCours) return;
  enCours = true;
  derniereSonde = Date.now();
  try {
    if (await reparer()) return;
    let relancer = false;
    try {
      relancer = noterRelance(sessionStorage);
    } catch {
      relancer = false;
    }
    if (relancer) location.reload();
    else for (const f of ecouteurs) f('muette');
  } finally {
    enCours = false;
  }
}

/** À lancer une fois : au démarrage, au retour au premier plan, et au premier toucher après un moment. */
export function installerVeille(): () => void {
  const auDemarrage = setTimeout(() => void veiller(), 1500);
  const visible = () => {
    if (document.visibilityState === 'visible') void veiller();
  };
  const toucher = () => {
    if (Date.now() - derniereSonde > 15_000) void veiller();
  };
  // Une autre fenêtre de Questaria, restée ouverte avec une version plus ancienne, retient la base.
  const bloquee = () => {
    for (const f of ecouteurs) f('bloquee');
  };
  base.on('blocked', bloquee);
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pointerdown', toucher, { capture: true, passive: true });
  return () => {
    clearTimeout(auDemarrage);
    base.on('blocked').unsubscribe(bloquee);
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('pointerdown', toucher, { capture: true });
  };
}
