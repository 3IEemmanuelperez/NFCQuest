// 6.68 : le grondement des réacteurs de la Questaberge, sans fichier : un bruit brun filtré (le souffle),
// deux basses désaccordées (la machine), et un sifflement clair qui monte avec la poussée.
import { reglages } from '../domaine/reglages';
import { bruit, contexte } from './intemperies';

export interface Grondement {
  /** La poussée (0 : au repos, 1 : pleine, plus : rentrée dans l'atmosphère), atteinte en `duree` secondes. */
  regler(pousse: number, duree?: number): void;
  /** S'éteint en `duree` secondes (les moteurs qui retombent). */
  eteindre(duree: number): void;
  /** L'app passe en arrière-plan, ou revient. */
  attendre(oui: boolean): void;
  finir(): void;
}

const VOLUME = 0.32;

/** À appeler pendant un toucher (les téléphones n'accordent le son qu'à ce moment-là). */
export function preparerGrondement(): Grondement | undefined {
  if (!reglages().voyageSpatialSon) return undefined;
  const a = contexte();
  if (!a) return undefined;
  try {
    const sortie = a.createGain();
    sortie.gain.value = 0;
    sortie.connect(a.destination);

    const souffle = a.createBufferSource();
    souffle.buffer = bruit(a, 'brun');
    souffle.loop = true;
    const filtre = a.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 180;
    filtre.Q.value = 0.7;
    souffle.connect(filtre).connect(sortie);

    const machine = a.createGain();
    machine.gain.value = 0.22;
    const basse = a.createBiquadFilter();
    basse.type = 'lowpass';
    basse.frequency.value = 120;
    machine.connect(basse).connect(sortie);
    const oscs = [41, 61.7, 82.6].map((f, k) => {
      const o = a.createOscillator();
      o.type = k === 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (k - 1) * 7;
      o.connect(machine);
      return o;
    });
    // Un battement lent, comme une turbine qui respire.
    const lfo = a.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoGain = a.createGain();
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain).connect(machine.gain);

    const sifflet = a.createBufferSource();
    sifflet.buffer = bruit(a, 'blanc');
    sifflet.loop = true;
    const bande = a.createBiquadFilter();
    bande.type = 'bandpass';
    bande.frequency.value = 1400;
    bande.Q.value = 3;
    const siffletGain = a.createGain();
    siffletGain.gain.value = 0;
    sifflet.connect(bande).connect(siffletGain).connect(sortie);

    const t0 = a.currentTime;
    for (const s of [souffle, sifflet, lfo, ...oscs]) s.start(t0);
    let fini = false;
    let endormi = false;
    const vers = (p: AudioParam, v: number, d: number) => {
      const t = a.currentTime;
      p.cancelScheduledValues(t);
      p.setValueAtTime(p.value, t);
      p.linearRampToValueAtTime(v, t + Math.max(0.05, d));
    };
    return {
      regler(pousse, duree = 1.2) {
        if (fini) return;
        const p = Math.max(0, pousse);
        vers(sortie.gain, VOLUME * Math.min(1.3, 0.25 + p * 0.75), duree);
        vers(filtre.frequency, 140 + p * 520, duree);
        vers(siffletGain.gain, Math.max(0, p - 0.35) * 0.05, duree);
        vers(bande.frequency, 900 + p * 1300, duree);
        for (const [k, o] of oscs.entries()) vers(o.frequency, [41, 61.7, 82.6][k]! * (0.85 + p * 0.3), duree);
      },
      eteindre(duree) {
        if (fini) return;
        vers(sortie.gain, 0, duree);
        for (const [k, o] of oscs.entries()) vers(o.frequency, [41, 61.7, 82.6][k]! * 0.45, duree);
        vers(filtre.frequency, 70, duree);
      },
      attendre(oui) {
        if (oui === endormi) return;
        endormi = oui;
        void (oui ? a.suspend() : a.resume()).catch(() => undefined);
      },
      finir() {
        if (fini) return;
        fini = true;
        vers(sortie.gain, 0, 0.4);
        const t = a.currentTime + 0.5;
        for (const s of [souffle, sifflet, lfo, ...oscs]) s.stop(t);
        if (endormi) void a.resume().catch(() => undefined);
      },
    };
  } catch {
    return undefined;
  }
}
