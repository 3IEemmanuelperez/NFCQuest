// 6.94 : la musique de l'amarrage. Dès que l'amarrage automatique commence, une musique classique : Le Printemps
// de Vivaldi (6.95 : ou la saison qui va au monde que garde la station), joué par un petit orchestre calculé (domaine/melodie.ts, composerPrintemps), ou la musique que l'on
// a choisie soi-même dans les Réglages (un fichier audio gardé sur l'appareil, jamais ailleurs).
import type { BaseQuete } from '../donnees/base';
import { reglages } from '../domaine/reglages';
import { CADENCE, composerSaison, type Saison, type Son } from '../domaine/melodie';
import { contexte } from './intemperies';

/** La clé (table meta) de la musique choisie. */
export const CLE_MUSIQUE_AMARRAGE = 'musiqueAmarrage';
export interface MusiquePerso {
  nom: string;
  type: string;
  donnees: ArrayBuffer;
}

const VOLUME = 0.7;
/** Une musique à soi : elle se tait en fondu quelques secondes après l'arrivée à quai. */
export const APRES_QUAI = 6;
const FONDU = 4;

/** 6.95 : les quatre saisons, composées une fois chacune pour la séance. */
const saisons = new Map<Saison, Promise<AudioBuffer>>();
function saison(a: AudioContext, s: Saison) {
  let p = saisons.get(s);
  if (!p) {
    p = composerSaison(s, souffler).then((x) => tampon(a, x));
    saisons.set(s, p);
  }
  return p;
}
let perso: { nom: string; tampon: Promise<AudioBuffer | undefined> } | undefined;
let voix: { source: AudioBufferSourceNode; gain: GainNode } | undefined;

const souffler = () => new Promise<void>((r) => setTimeout(r, 0));

function tampon(a: AudioContext, s: Son): AudioBuffer {
  const b = a.createBuffer(2, s.gauche.length, CADENCE);
  b.getChannelData(0).set(s.gauche);
  b.getChannelData(1).set(s.droite);
  return b;
}

/** Lit la musique choisie (ou rien). */
export async function lireMusiquePerso(db: BaseQuete): Promise<MusiquePerso | undefined> {
  return (await db.meta.get(CLE_MUSIQUE_AMARRAGE))?.valeur as MusiquePerso | undefined;
}
export async function ecrireMusiquePerso(db: BaseQuete, m: MusiquePerso | undefined) {
  perso = undefined;
  if (m) await db.meta.put({ cle: CLE_MUSIQUE_AMARRAGE, valeur: m });
  else await db.meta.delete(CLE_MUSIQUE_AMARRAGE);
}

/** Prépare la musique à l'avance (quand la station propose l'amarrage) : la composer prend une seconde ou deux. */
export function preparerAmarrage(db: BaseQuete, quelle: Saison = 'printemps') {
  const a = contexte();
  if (!a || !reglages().musiqueAmarrage) return;
  void lireMusiquePerso(db).then((m) => {
    if (m) {
      if (perso?.nom !== m.nom) perso = { nom: m.nom, tampon: a.decodeAudioData(m.donnees.slice(0)).catch(() => undefined) };
    } else void saison(a, quelle);
  });
}

/** L'amarrage commence : la musique aussi. `duree` : le temps jusqu'au quai (en secondes). */
export async function jouerAmarrage(db: BaseQuete, duree: number, quelle: Saison = 'printemps') {
  if (!reglages().musiqueAmarrage) return;
  const a = contexte();
  if (!a) return;
  taireAmarrage(0.3);
  const m = await lireMusiquePerso(db).catch(() => undefined);
  let b: AudioBuffer | undefined;
  let propre = false;
  if (m) {
    if (perso?.nom !== m.nom) perso = { nom: m.nom, tampon: a.decodeAudioData(m.donnees.slice(0)).catch(() => undefined) };
    b = await perso.tampon;
    propre = Boolean(b);
  }
  if (!b) {
    b = await saison(a, quelle).catch(() => undefined);
  }
  if (!b) return;
  const source = a.createBufferSource();
  source.buffer = b;
  const gain = a.createGain();
  const t0 = a.currentTime;
  if (propre) {
    // Une musique à soi : elle entre en fondu, et s'en va en fondu après l'arrivée.
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(VOLUME, t0 + 1.5);
    const fin = Math.min(b.duration, duree + APRES_QUAI);
    gain.gain.setValueAtTime(VOLUME, t0 + Math.max(1.6, fin - FONDU));
    gain.gain.linearRampToValueAtTime(0, t0 + fin);
    source.stop(t0 + fin + 0.05);
  } else gain.gain.setValueAtTime(VOLUME, t0);
  source.connect(gain).connect(a.destination);
  source.start();
  voix = { source, gain };
  source.onended = () => {
    if (voix?.source === source) voix = undefined;
  };
}

/** On largue les amarres, on quitte l'espace : la musique se tait en fondu. */
export function taireAmarrage(fondu = 2) {
  const a = contexte();
  if (!voix || !a) return;
  const { source, gain } = voix;
  voix = undefined;
  const t = a.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + fondu);
  try {
    source.stop(t + fondu + 0.05);
  } catch {
    // Déjà arrêtée.
  }
}
