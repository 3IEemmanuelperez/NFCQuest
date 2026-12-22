// 6.30 : le chant du voyage. Quand on contemple le paysage du voyage sans rien toucher, 45 secondes,
// une musique (domaine/melodie.ts, composerVoyage) monte tout doucement jusqu'au volume d'écoute.
// Dès qu'on fait défiler, elle s'éteint en fondu ; les sons du paysage, eux, restent.
import { useEffect } from 'preact/hooks';
import type { RefObject } from 'preact';
import { CADENCE, composerVoyage, type Son } from '../domaine/melodie';
import { contexte } from './intemperies';

/** Le temps de contemplation avant que la musique ne vienne. */
export const ATTENTE_MUSIQUE = 45_000;
const VOLUME = 0.42;
const MONTEE = 10;
const FONDU = 2.5;

let piece: Promise<AudioBuffer> | undefined;
let voix: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
let demande = 0;

const souffler = () => new Promise<void>((r) => setTimeout(r, 0));

function tampon(a: AudioContext, s: Son): AudioBuffer {
  const b = a.createBuffer(2, s.gauche.length, CADENCE);
  b.getChannelData(0).set(s.gauche);
  b.getChannelData(1).set(s.droite);
  return b;
}

/** Composer à l'avance (pendant la contemplation), une fois pour toute la séance. */
function preparer(a: AudioContext) {
  piece ??= composerVoyage(souffler).then((s) => tampon(a, s));
  return piece;
}

const joue = () => voix !== undefined;

async function jouer() {
  const a = contexte();
  if (!a || joue()) return;
  const moi = ++demande;
  const b = await preparer(a).catch(() => undefined);
  if (!b || moi !== demande || joue()) return;
  const source = a.createBufferSource();
  source.buffer = b;
  source.loop = true;
  const gain = a.createGain();
  // Une montée lente, en courbe : on s'aperçoit qu'elle est là plutôt qu'on ne l'entend commencer.
  gain.gain.setValueAtTime(0.0001, a.currentTime);
  gain.gain.setTargetAtTime(VOLUME, a.currentTime, MONTEE / 3);
  source.connect(gain).connect(a.destination);
  source.start();
  voix = { source, gain };
}

function taire(duree = FONDU) {
  demande++;
  const a = contexte();
  if (!voix || !a) return;
  const { source, gain } = voix;
  voix = undefined;
  const t = a.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + duree);
  source.stop(t + duree + 0.05);
}

/**
 * Veille sur le paysage : 45 secondes sans toucher ni faire défiler, le paysage à l'écran et l'app au
 * premier plan, et la musique vient. Faire défiler (ou une touche du clavier) l'éteint ; un simple toucher
 * relance l'attente sans couper la musique (toucher le paysage pour le voir en grand la laisse jouer).
 */
export function useChantDuVoyage(cible: RefObject<HTMLElement | null>, actif: boolean) {
  useEffect(() => {
    if (!actif) return;
    let minuterie = 0;
    let visible = true;
    const attendre = () => {
      clearTimeout(minuterie);
      minuterie = window.setTimeout(() => {
        if (visible && !document.hidden) void jouer();
      }, ATTENTE_MUSIQUE);
      // On compose pendant qu'on contemple, pour être prêt à l'heure (sans peser sur l'image : par mesures).
      window.setTimeout(() => {
        const a = contexte();
        if (a && visible) void preparer(a);
      }, ATTENTE_MUSIQUE / 3);
    };
    const bouger = () => {
      taire();
      attendre();
    };
    const toucher = () => {
      // Les téléphones n'accordent le son qu'après un toucher : on en profite pour ouvrir l'oreille.
      contexte();
      if (!joue()) attendre();
    };
    const cachee = () => {
      if (document.hidden) taire(0.4);
      else attendre();
    };
    const vue = new IntersectionObserver(([e]) => {
      visible = !!e && e.intersectionRatio > 0.4;
      if (!visible) taire();
      else attendre();
    }, { threshold: [0, 0.4, 1] });
    if (cible.current) vue.observe(cible.current);
    const opts = { capture: true, passive: true } as const;
    document.addEventListener('scroll', bouger, opts);
    window.addEventListener('wheel', bouger, opts);
    window.addEventListener('touchmove', bouger, opts);
    window.addEventListener('keydown', bouger, opts);
    window.addEventListener('pointerdown', toucher, opts);
    document.addEventListener('visibilitychange', cachee);
    attendre();
    return () => {
      clearTimeout(minuterie);
      vue.disconnect();
      document.removeEventListener('scroll', bouger, opts);
      window.removeEventListener('wheel', bouger, opts);
      window.removeEventListener('touchmove', bouger, opts);
      window.removeEventListener('keydown', bouger, opts);
      window.removeEventListener('pointerdown', toucher, opts);
      document.removeEventListener('visibilitychange', cachee);
      taire(1.2);
    };
  }, [actif]);
}

/** Pour les tests : la musique joue-t-elle ? */
export const chantEnCours = joue;
