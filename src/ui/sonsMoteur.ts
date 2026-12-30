// 6.107 : les bruits des moteurs d'avion, sans fichier, et ceux des armes. Trois sortes de moteur :
// - l'hélice : un moteur à pistons qui ronronne par coups (ses explosions), et le souffle de l'hélice qui bat ;
// - la réaction : le grand souffle d'un réacteur et le sifflement de sa turbine, qui monte avec la poussée ;
// - le supersonique : un grondement plus grave et plus large, et le crépitement de la postcombustion.
// Le régime (0 : ralenti, 1 : plein gaz) règle la hauteur et la force du bruit.
import { bruit, contexte } from './intemperies';

export type SorteMoteur = 'helice' | 'reaction' | 'supersonique' | 'pistons';

export interface SonMoteur {
  /** Le régime (0 à 1) et le volume (0 à 1), atteints en `duree` secondes. */
  regler(regime: number, volume: number, duree?: number): void;
  /** L'app passe en arrière-plan, ou revient. */
  attendre(oui: boolean): void;
  finir(): void;
}

const VOLUME = 0.38;

/** Un bruit fait de craquements épars (la postcombustion), en boucle. */
let crepitement: AudioBuffer | undefined;
function craquements(a: AudioContext): AudioBuffer {
  if (crepitement) return crepitement;
  const n = Math.floor(a.sampleRate * 2);
  const b = a.createBuffer(1, n, a.sampleRate);
  const d = b.getChannelData(0);
  for (let k = 0; k < n; k++) {
    if (Math.random() < 0.0018) {
      const amp = 0.4 + Math.random() * 0.6;
      const long = 40 + Math.floor(Math.random() * 160);
      for (let j = 0; j < long && k + j < n; j++) d[k + j] = (d[k + j] ?? 0) + (Math.random() * 2 - 1) * amp * Math.exp(-j / (long / 4));
    }
  }
  crepitement = b;
  return b;
}

/** Le bruit d'un moteur, qui tourne en boucle jusqu'à `finir()`. Rien si le son est coupé. */
export function creerSonMoteur(sorte: SorteMoteur): SonMoteur | undefined {
  const a = contexte();
  if (!a) return undefined;
  try {
    const sortie = a.createGain();
    sortie.gain.value = 0;
    sortie.connect(a.destination);
    const sources: AudioScheduledSourceNode[] = [];
    const boucle = (buf: AudioBuffer) => {
      const s = a.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      sources.push(s);
      return s;
    };
    const osc = (type: OscillatorType, f: number) => {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.value = f;
      sources.push(o);
      return o;
    };
    const filtre = (type: BiquadFilterType, f: number, q = 0.7) => {
      const x = a.createBiquadFilter();
      x.type = type;
      x.frequency.value = f;
      x.Q.value = q;
      return x;
    };
    const gain = (g: number) => {
      const x = a.createGain();
      x.gain.value = g;
      return x;
    };
    /** Ce que le régime fait varier : [paramètre, valeur au ralenti, valeur à plein gaz]. */
    const regimes: [AudioParam, number, number][] = [];

    if (sorte === 'helice' || sorte === 'pistons') {
      // Les cylindres : une dent de scie grave, sa double, passées dans un filtre bas, que des coups font battre.
      const cyl = gain(0.75);
      const bas = filtre('lowpass', 320, 1.4);
      cyl.connect(bas).connect(sortie);
      const o1 = osc('sawtooth', 22);
      const o2 = osc('square', 44);
      const g2 = gain(0.25);
      o1.connect(cyl);
      o2.connect(g2).connect(cyl);
      const coups = osc('square', 11);
      const coupsG = gain(0.35);
      coups.connect(coupsG).connect(cyl.gain);
      regimes.push([o1.frequency, 18, 38], [o2.frequency, 36, 76], [coups.frequency, 9, 19], [bas.frequency, 220, 520]);
      // Le souffle de l'hélice, qui bat au passage des pales (6.110 : pas pour un moteur de véhicule terrestre).
      if (sorte === 'pistons') {
        regimes.push([o1.frequency, 14, 40]);
      } else {
      const souffle = boucle(bruit(a, 'blanc'));
      const bande = filtre('bandpass', 300, 0.8);
      const pales = gain(0.13);
      souffle.connect(bande).connect(pales).connect(sortie);
      const batt = osc('sine', 30);
      const battG = gain(0.08);
      batt.connect(battG).connect(pales.gain);
      regimes.push([batt.frequency, 24, 60], [bande.frequency, 220, 520]);
      }
    } else {
      const SS = sorte === 'supersonique';
      // Le grand souffle (bruit brun, grave), et un souffle plus clair au-dessus.
      const grave = boucle(bruit(a, 'brun'));
      const bas = filtre('lowpass', SS ? 220 : 320, 0.6);
      grave.connect(bas).connect(gain(SS ? 1.1 : 0.85)).connect(sortie);
      regimes.push([bas.frequency, SS ? 160 : 220, SS ? 340 : 520]);
      const clair = boucle(bruit(a, 'blanc'));
      const bande = filtre('bandpass', 900, 0.6);
      const clairG = gain(SS ? 0.12 : 0.14);
      clair.connect(bande).connect(clairG).connect(sortie);
      regimes.push([bande.frequency, SS ? 450 : 700, SS ? 1000 : 1900], [clairG.gain, SS ? 0.06 : 0.08, SS ? 0.16 : 0.2]);
      // Le sifflement de la turbine.
      const turbine = osc('sine', 2600);
      const turbineG = gain(SS ? 0.012 : 0.025);
      turbine.connect(turbineG).connect(sortie);
      const t2 = osc('triangle', 3900);
      t2.connect(gain(SS ? 0.006 : 0.012)).connect(sortie);
      regimes.push([turbine.frequency, 2100, 3600], [t2.frequency, 3150, 5400]);
      if (SS) {
        // La postcombustion : un grondement de basse et des craquements.
        const basse = osc('sine', 38);
        basse.connect(gain(0.35)).connect(sortie);
        const crac = boucle(craquements(a));
        const hautes = filtre('bandpass', 1400, 0.5);
        const cracG = gain(0.05);
        crac.connect(hautes).connect(cracG).connect(sortie);
        regimes.push([cracG.gain, 0.01, 0.14], [basse.frequency, 32, 46]);
      }
    }
    const t0 = a.currentTime;
    for (const s of sources) s.start(t0);
    let regime = 0;
    let volume = 0;
    const appliquer = (duree: number) => {
      const t = a.currentTime;
      for (const [p, v0, v1] of regimes) {
        p.cancelScheduledValues(t);
        p.setValueAtTime(p.value, t);
        p.linearRampToValueAtTime(v0 + (v1 - v0) * regime, t + duree);
      }
      sortie.gain.cancelScheduledValues(t);
      sortie.gain.setValueAtTime(sortie.gain.value, t);
      sortie.gain.linearRampToValueAtTime(VOLUME * volume * (0.65 + 0.35 * regime), t + duree);
    };
    let fini = false;
    return {
      regler(r, v, duree = 0.6) {
        if (fini) return;
        regime = Math.max(0, Math.min(1, r));
        volume = Math.max(0, Math.min(1, v));
        appliquer(Math.max(0.02, duree));
      },
      attendre(oui) {
        if (fini) return;
        const t = a.currentTime;
        sortie.gain.cancelScheduledValues(t);
        sortie.gain.setTargetAtTime(oui ? 0 : VOLUME * volume * (0.65 + 0.35 * regime), t, 0.1);
      },
      finir() {
        if (fini) return;
        fini = true;
        const t = a.currentTime;
        sortie.gain.cancelScheduledValues(t);
        sortie.gain.setValueAtTime(sortie.gain.value, t);
        sortie.gain.linearRampToValueAtTime(0, t + 0.4);
        for (const s of sources) {
          try {
            s.stop(t + 0.45);
          } catch {
            /* déjà arrêté */
          }
        }
        setTimeout(() => sortie.disconnect(), 600);
      },
    };
  } catch {
    return undefined;
  }
}

/** Une rafale : les mitrailleuses (hélice), le canon (réaction), ou les lasers (dans l'espace). Volume de 0 à 1. */
export function rafale(arme: SorteMoteur | 'laser', volume: number, quand = 0) {
  const a = contexte();
  if (!a || volume <= 0.01) return;
  try {
    const t0 = a.currentTime + quand;
    const sortie = a.createGain();
    sortie.gain.value = VOLUME * 1.4 * Math.min(1, volume);
    sortie.connect(a.destination);
    if (arme === 'laser') {
      for (let k = 0; k < 3; k++) {
        const o = a.createOscillator();
        o.type = 'square';
        const g = a.createGain();
        const t = t0 + k * 0.22;
        o.frequency.setValueAtTime(1700, t);
        o.frequency.exponentialRampToValueAtTime(260, t + 0.16);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.25, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        const f = a.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 3000;
        o.connect(f).connect(g).connect(sortie);
        o.start(t);
        o.stop(t + 0.2);
      }
    } else {
      // Des coups secs : un claquement de bruit et un bref coup sourd, à la cadence de l'arme.
      const canon = arme !== 'helice' && arme !== 'pistons';
      const n = canon ? 26 : 10;
      const pas = canon ? 0.028 : 0.075;
      const b = bruit(a, 'blanc');
      for (let k = 0; k < n; k++) {
        const t = t0 + k * pas + (Math.random() - 0.5) * pas * 0.2;
        const s = a.createBufferSource();
        s.buffer = b;
        const f = a.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = canon ? 700 : 1300 + Math.random() * 300;
        f.Q.value = 0.8;
        const g = a.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(canon ? 0.7 : 0.9, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + (canon ? 0.05 : 0.06));
        s.connect(f).connect(g).connect(sortie);
        s.start(t, Math.random() * 3, 0.08);
        const o = a.createOscillator();
        o.frequency.setValueAtTime(canon ? 90 : 140, t);
        o.frequency.exponentialRampToValueAtTime(40, t + 0.05);
        const og = a.createGain();
        og.gain.setValueAtTime(0.5, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(og).connect(sortie);
        o.start(t);
        o.stop(t + 0.07);
      }
    }
    setTimeout(() => sortie.disconnect(), (quand + 1.5) * 1000);
  } catch {
    /* pas de son */
  }
}

/** Un coup au but : un choc sourd, plus ou moins fort. */
export function impact(volume: number, quand = 0) {
  const a = contexte();
  if (!a || volume <= 0.01) return;
  try {
    const t = a.currentTime + quand;
    const s = a.createBufferSource();
    s.buffer = bruit(a, 'brun');
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(VOLUME * 2.2 * Math.min(1, volume), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    s.connect(f).connect(g).connect(a.destination);
    s.start(t, Math.random() * 3, 0.5);
  } catch {
    /* pas de son */
  }
}

/** 6.123 : une bordée : les canons d'un flanc, l'un après l'autre (des coups sourds qui roulent sur l'eau). */
export function bordee(volume: number, quand = 0, coups = 7) {
  const a = contexte();
  if (!a || volume <= 0.01) return;
  try {
    const b = bruit(a, 'brun');
    for (let k = 0; k < coups; k++) {
      const t = a.currentTime + quand + k * 0.13 + Math.random() * 0.06;
      const s = a.createBufferSource();
      s.buffer = b;
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 380 + Math.random() * 120;
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(VOLUME * 2.6 * Math.min(1, volume), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      s.connect(f).connect(g).connect(a.destination);
      s.start(t, Math.random() * 3, 1);
      const o = a.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(32, t + 0.5);
      const go = a.createGain();
      go.gain.setValueAtTime(0.0001, t);
      go.gain.linearRampToValueAtTime(VOLUME * 1.6 * Math.min(1, volume), t + 0.01);
      go.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(go).connect(a.destination);
      o.start(t);
      o.stop(t + 0.6);
    }
  } catch {
    /* pas de son */
  }
}

/** Le volume d'un bruit selon la distance (m) : plein de près, puis il s'éteint au loin. */
export const volumeDistance = (d: number, pres = 30) => Math.max(0, Math.min(1, pres / Math.max(pres, d)) ** 0.8);
