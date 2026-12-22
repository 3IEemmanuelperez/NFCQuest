// 6.26 : joue la mélodie du générique (domaine/melodie.ts). Elle se tait pendant le silence, revient
// avec la Nef, et finit sur un accord avec « Fin ».
import { CADENCE, composer, composerAdieu, type Son } from "../domaine/melodie";
import { reglages } from "../domaine/reglages";
import { contexte } from "./intemperies";

const VOLUME = 0.55;

export interface Musique {
  /** Reprend la mélodie au début, en douceur. */
  jouer(): void;
  /** S'éloigne, en `duree` secondes. */
  taire(duree: number): void;
  /** Le dernier accord. */
  adieu(): void;
  /** L'app passe en arrière-plan, ou revient. */
  attendre(oui: boolean): void;
  /** Coupe tout. */
  finir(): void;
}

// Composées une fois, gardées tant que l'app est ouverte.
let boucle: Promise<AudioBuffer> | undefined;
let accord: Promise<AudioBuffer> | undefined;

const souffler = () => new Promise<void>((r) => setTimeout(r, 0));

function tampon(a: AudioContext, s: Son): AudioBuffer {
  const b = a.createBuffer(2, s.gauche.length, CADENCE);
  b.getChannelData(0).set(s.gauche);
  b.getChannelData(1).set(s.droite);
  return b;
}

/** À appeler pendant le toucher : les téléphones n'accordent le son qu'à ce moment-là. */
export function preparerMusique(): Musique | undefined {
  if (!reglages().generiqueSon) return undefined;
  const a = contexte();
  if (!a) return undefined;
  boucle ??= composer(souffler).then((s) => tampon(a, s));
  accord ??= boucle.then(() => composerAdieu(9, souffler)).then((s) => tampon(a, s));

  let voix: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let demande = 0;
  let fini = false;
  let endormie = false;

  const lancer = async (quoi: Promise<AudioBuffer>, tourne: boolean, montee: number) => {
    const moi = ++demande;
    const b = await quoi.catch(() => undefined);
    // Entre-temps, on est peut-être sorti, ou passé à autre chose.
    if (!b || fini || moi !== demande) return;
    const source = a.createBufferSource();
    source.buffer = b;
    source.loop = tourne;
    const gain = a.createGain();
    gain.gain.setValueAtTime(montee ? 0 : VOLUME, a.currentTime);
    if (montee) gain.gain.linearRampToValueAtTime(VOLUME, a.currentTime + montee);
    source.connect(gain).connect(a.destination);
    source.start();
    voix = { source, gain };
  };
  const taire = (duree: number) => {
    demande++;
    if (!voix) return;
    const { source, gain } = voix;
    voix = undefined;
    const t = a.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + duree);
    source.stop(t + duree + 0.05);
  };

  return {
    jouer() {
      taire(0.5);
      void lancer(boucle!, true, 1.5);
    },
    taire,
    adieu() {
      taire(1.2);
      void lancer(accord!, false, 0);
    },
    attendre(oui) {
      if (oui === endormie) return;
      endormie = oui;
      void (oui ? a.suspend() : a.resume()).catch(() => undefined);
    },
    finir() {
      if (fini) return;
      taire(0.25);
      fini = true;
      if (endormie) void a.resume().catch(() => undefined);
    },
  };
}
