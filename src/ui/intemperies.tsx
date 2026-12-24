// 6.5 : le temps qu'il fait au-dessus d'un donjon à ciel ouvert, peint par-dessus le fil de fer.
// Pluie, orage (éclairs et grondement), vent, neige, brouillard, canicule : une toile animée,
// immobile si le téléphone demande moins de mouvement.
import { useEffect, useRef } from 'preact/hooks';
import type { MeteoDonjon } from '../domaine/intemperies';
import { reglages } from '../domaine/reglages';
import type { SonPaysage } from '../domaine/paysage';

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

let audio: AudioContext | undefined;
/** Le contexte sonore, réveillé au besoin (les téléphones l'endorment tant qu'on n'a pas touché l'écran). */
export function contexte(): AudioContext | undefined {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    return audio;
  } catch {
    return undefined;
  }
}

/** Un bruit en boucle : blanc (le chuintement) ou brun (le grondement sourd). */
const tampons = new Map<string, AudioBuffer>();
export function bruit(a: AudioContext, sorte: 'blanc' | 'brun'): AudioBuffer {
  const deja = tampons.get(sorte);
  if (deja) return deja;
  const n = Math.floor(a.sampleRate * 4);
  const b = a.createBuffer(1, n, a.sampleRate);
  const d = b.getChannelData(0);
  let dernier = 0;
  for (let k = 0; k < n; k++) {
    const w = Math.random() * 2 - 1;
    if (sorte === 'blanc') d[k] = w * 0.5;
    else {
      dernier = (dernier + 0.02 * w) / 1.02;
      d[k] = dernier * 3.5;
    }
  }
  tampons.set(sorte, b);
  return b;
}

/** Un grondement de tonnerre, sans fichier : un bruit sourd qui roule et s'éteint. */
function tonnerre() {
  if (!reglages().donjonMeteoSon) return;
  const a = contexte();
  if (!a) return;
  try {
    const duree = 2.4;
    const tampon = a.createBuffer(1, Math.floor(a.sampleRate * duree), a.sampleRate);
    const data = tampon.getChannelData(0);
    let dernier = 0;
    for (let k = 0; k < data.length; k++) {
      dernier = (dernier + 0.04 * (Math.random() * 2 - 1)) / 1.02;
      const f = k / data.length;
      data[k] = dernier * 6 * Math.min(1, f * 12) * (1 - f) ** 1.6 * (0.7 + 0.3 * Math.sin(f * 40));
    }
    const src = a.createBufferSource();
    src.buffer = tampon;
    const filtre = a.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 260;
    const gain = a.createGain();
    gain.gain.value = 0.6;
    src.connect(filtre).connect(gain).connect(a.destination);
    src.start();
  } catch {
    /* pas de son : tant pis */
  }
}

/**
 * 6.6 : le fond sonore d'une météo, fabriqué en direct (aucun fichier) : la pluie qui chuinte et crépite,
 * l'orage qui roule, le vent qui souffle par rafales, la neige qui étouffe tout, le brouillard qui goutte,
 * la canicule et ses cigales. Rend la fonction qui l'éteint en douceur.
 */
/** 6.7.1 : les sons du beau temps, pour le paysage de l'accueil : oiseaux, grillons, feu du camp. */
export type Ambiance = SonPaysage;

/** `sortie` : où brancher le son (6.7.2 : un volume commun que l'accueil règle selon le défilement). */
export function ambiance(m: Ambiance, fondu = 0.8, monte = 2, sortie?: AudioNode): () => void {
  const a = contexte();
  if (!a) return () => {};
  const maitre = a.createGain();
  maitre.gain.value = 0;
  maitre.connect(sortie ?? a.destination);
  maitre.gain.linearRampToValueAtTime(1, a.currentTime + monte);
  const sources: AudioScheduledSourceNode[] = [];
  const minuteries: ReturnType<typeof setInterval>[] = [];
  const boucle = (sorte: 'blanc' | 'brun', ...noeuds: AudioNode[]) => {
    const src = a.createBufferSource();
    src.buffer = bruit(a, sorte);
    src.loop = true;
    src.loopStart = Math.random();
    let n: AudioNode = src;
    for (const x of noeuds) n = n.connect(x);
    n.connect(maitre);
    src.start(0, Math.random() * 3);
    sources.push(src);
  };
  const filtre = (type: BiquadFilterType, f: number, q = 0.7) => {
    const x = a.createBiquadFilter();
    x.type = type;
    x.frequency.value = f;
    x.Q.value = q;
    return x;
  };
  const gain = (v: number) => {
    const g = a.createGain();
    g.gain.value = v;
    return g;
  };
  /** Une oscillation lente branchée sur un paramètre : rafales, souffle. */
  const onde = (freq: number, profondeur: number, cible: AudioParam) => {
    const o = a.createOscillator();
    o.frequency.value = freq;
    const g = gain(profondeur);
    o.connect(g).connect(cible);
    o.start();
    sources.push(o);
  };
  /** Une goutte, un petit coup de bruit filtré. */
  const goutte = (vol: number, grave = false) => {
    const t = a.currentTime;
    const src = a.createBufferSource();
    src.buffer = bruit(a, 'blanc');
    const f = filtre('bandpass', grave ? 900 + Math.random() * 600 : 2200 + Math.random() * 3500, 4);
    const g = gain(0);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f).connect(g).connect(maitre);
    src.start(t, Math.random() * 3, 0.06);
  };
  if (m === 'pluie' || m === 'orage') {
    const fort = m === 'orage';
    boucle('blanc', filtre('highpass', 700), filtre('lowpass', fort ? 5200 : 6500), gain(fort ? 0.2 : 0.11));
    if (fort) boucle('brun', filtre('lowpass', 160), gain(0.12));
    minuteries.push(setInterval(() => {
      for (let k = 0; k < (fort ? 3 : 2); k++) if (Math.random() < 0.7) goutte(fort ? 0.07 : 0.05);
    }, 90));
  } else if (m === 'vent') {
    const passe = filtre('bandpass', 420, 0.9);
    const g = gain(0.1);
    boucle('brun', passe, g);
    boucle('blanc', filtre('bandpass', 1400, 1.4), gain(0.025));
    onde(0.07, 260, passe.frequency);
    onde(0.11, 0.08, g.gain);
  } else if (m === 'neige') {
    const g = gain(0.09);
    boucle('blanc', filtre('lowpass', 520), g);
    onde(0.05, 0.04, g.gain);
  } else if (m === 'brouillard') {
    boucle('brun', filtre('lowpass', 220), gain(0.07));
    // Une goutte qui tombe, quelque part dans la brume.
    minuteries.push(setInterval(() => {
      if (Math.random() < 0.35) {
        const t = a.currentTime;
        const o = a.createOscillator();
        o.frequency.setValueAtTime(1300, t);
        o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
        const g = gain(0);
        g.gain.setValueAtTime(0.05, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(maitre);
        o.start(t);
        o.stop(t + 0.3);
      }
    }, 1500));
  } else if (m === 'oiseaux') {
    // Le jour : une brise à peine là, et des chants d'oiseaux, quelques notes qui glissent.
    boucle('blanc', filtre('lowpass', 700), gain(0.012));
    const chant = () => {
      let t = a.currentTime + 0.05;
      const base = 2200 + Math.random() * 2200;
      const notes = 2 + Math.floor(Math.random() * 5);
      for (let k = 0; k < notes; k++) {
        const d = 0.06 + Math.random() * 0.12;
        const o = a.createOscillator();
        o.type = 'sine';
        const f0 = base * (0.85 + Math.random() * 0.4);
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f0 * (Math.random() < 0.5 ? 1.35 : 0.75), t + d);
        const g = gain(0);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(maitre);
        o.start(t);
        o.stop(t + d + 0.02);
        t += d + 0.03 + Math.random() * 0.08;
      }
    };
    minuteries.push(setInterval(() => Math.random() < 0.5 && chant(), 800));
  } else if (m === 'grillons') {
    // La nuit : les grillons chantent par trilles de trois, chacun à son rythme.
    boucle('brun', filtre('lowpass', 200), gain(0.02));
    const trille = (f: number, vol: number) => {
      const t0 = a.currentTime + 0.02;
      for (let k = 0; k < 3; k++) {
        const t = t0 + k * 0.055;
        const o = a.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const g = gain(0);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.008);
        g.gain.linearRampToValueAtTime(0, t + 0.035);
        o.connect(g).connect(maitre);
        o.start(t);
        o.stop(t + 0.04);
      }
    };
    const grillons = [0, 1, 2].map(() => ({ f: 4100 + Math.random() * 700, vol: 0.035 + Math.random() * 0.025 }));
    for (const g of grillons) minuteries.push(setInterval(() => Math.random() < 0.85 && trille(g.f, g.vol), 650 + Math.random() * 500));
  } else if (m === 'feu') {
    // Le feu du camp : un ronflement sourd, et le bois qui craque.
    boucle('brun', filtre('lowpass', 380), gain(0.1));
    minuteries.push(setInterval(() => {
      if (Math.random() < 0.3) goutte(0.05 + Math.random() * 0.05, Math.random() < 0.5);
    }, 70));
    // 6.76 : et par vagues, au loin dans le noir, un hibou (pour l'hibours) : « hou… hou-houuu ».
    const echo = a.createDelay(1);
    echo.delayTime.value = 0.31;
    const retour = gain(0.32);
    const loin = filtre('lowpass', 900);
    echo.connect(retour).connect(echo);
    retour.connect(loin);
    loin.connect(maitre);
    const hou = (t: number, f: number, d: number, vol: number) => {
      const o = a.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * 0.97, t);
      o.frequency.linearRampToValueAtTime(f * 1.03, t + d * 0.35);
      o.frequency.exponentialRampToValueAtTime(f * 0.9, t + d);
      const g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.07);
      g.gain.setValueAtTime(vol * 0.85, t + d * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(loin);
      g.connect(echo);
      o.start(t);
      o.stop(t + d + 0.05);
    };
    const hululer = () => {
      const f = 360 + Math.random() * 70;
      const vol = 0.022 + Math.random() * 0.012;
      // Une vague : deux ou trois appels, à quelques secondes l'un de l'autre.
      let t = a.currentTime + 0.1;
      for (let k = 0, n = 2 + Math.floor(Math.random() * 2); k < n; k++) {
        hou(t, f, 0.55, vol);
        hou(t + 1.35, f * 1.04, 0.22, vol * 0.8);
        hou(t + 1.62, f * 1.02, 1.1, vol);
        t += 5 + Math.random() * 3;
      }
    };
    const premier = setTimeout(hululer, 9000 + Math.random() * 8000);
    minuteries.push(premier as unknown as ReturnType<typeof setInterval>);
    minuteries.push(setInterval(() => Math.random() < 0.45 && hululer(), 32000));
  } else {
    // La canicule : un souffle chaud à peine audible, et les cigales qui chantent par phrases.
    boucle('blanc', filtre('lowpass', 900), gain(0.015));
    const cigale = () => {
      const t = a.currentTime;
      const duree = 1.5 + Math.random() * 2.5;
      const o = a.createOscillator();
      o.type = 'square';
      o.frequency.value = 4200 + Math.random() * 900;
      const pulse = a.createOscillator();
      pulse.frequency.value = 38 + Math.random() * 12;
      const g = gain(0);
      const enveloppe = gain(0);
      pulse.connect(g.gain);
      o.connect(filtre('bandpass', 4500, 3)).connect(g).connect(enveloppe).connect(maitre);
      enveloppe.gain.setValueAtTime(0, t);
      enveloppe.gain.linearRampToValueAtTime(0.03, t + 0.4);
      enveloppe.gain.setValueAtTime(0.03, t + duree - 0.5);
      enveloppe.gain.linearRampToValueAtTime(0, t + duree);
      o.start(t);
      pulse.start(t);
      o.stop(t + duree);
      pulse.stop(t + duree);
    };
    cigale();
    minuteries.push(setInterval(() => Math.random() < 0.6 && cigale(), 2600));
  }
  // L'onglet caché : le son se tait, il reprend au retour.
  const vis = () => (document.hidden ? void a.suspend() : void a.resume());
  document.addEventListener('visibilitychange', vis);
  return () => {
    document.removeEventListener('visibilitychange', vis);
    for (const x of minuteries) clearInterval(x);
    const t = a.currentTime;
    maitre.gain.cancelScheduledValues(t);
    maitre.gain.setValueAtTime(maitre.gain.value, t);
    maitre.gain.linearRampToValueAtTime(0, t + fondu);
    setTimeout(() => {
      for (const x of sources)
        try {
          x.stop();
        } catch {
          /* déjà arrêtée */
        }
      maitre.disconnect();
    }, fondu * 1000 + 100);
  };
}

export function Intemperies({
  meteo,
  son,
  densite = 1,
  tempete = false,
  brumeBasse = false,
}: {
  meteo: MeteoDonjon;
  son: boolean;
  /** 6.7 : moins de grains dans un petit cadre. */ densite?: number;
  /** 6.40 : la neige devient tempête : le vent la pousse à l'horizontale, par rafales. */
  tempete?: boolean;
  /** 6.40 : un brouillard qui reste dans les fonds (le paysage peint déjà ses bancs) : les cimes en sortent. */
  brumeBasse?: boolean;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  // 6.7 : le tonnerre ne gronde que là où le son est permis (pas dans le bandeau muet de l'accueil).
  const sonne = useRef(son);
  sonne.current = son;
  // 6.6 : le fond sonore, s'il est permis ; un premier toucher le réveille sur téléphone.
  useEffect(() => {
    if (!son) return;
    // 6.40 : la tempête de neige se fait entendre comme le vent qui souffle par rafales.
    const eteindre = ambiance(tempete && meteo === 'neige' ? 'vent' : meteo);
    const reveil = () => contexte();
    window.addEventListener('pointerdown', reveil, { once: true });
    window.addEventListener('keydown', reveil, { once: true });
    return () => {
      window.removeEventListener('pointerdown', reveil);
      window.removeEventListener('keydown', reveil);
      eteindre();
    };
  }, [meteo, son, tempete]);
  useEffect(() => {
    const cv = toile.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    const taille = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    taille();
    window.addEventListener('resize', taille);
    const r = Math.random;
    const m = meteo;
    const fort = tempete && m === 'neige';
    const nb = Math.max(3, Math.round({ pluie: 90, orage: 150, vent: 45, neige: fort ? 260 : 110, brouillard: 7, canicule: 6 }[m] * densite));
    const neuf = (partout: boolean): Grain => {
      if (m === 'pluie' || m === 'orage')
        return { x: r() * W * 1.3 - W * 0.15, y: partout ? r() * H : -20 - r() * H * 0.3, vx: m === 'orage' ? -3.2 : -1.6, vy: 10 + r() * 7, r: 8 + r() * 14, phase: r() };
      // 6.40 : en tempête, les flocons arrivent du côté du vent, vite, presque à l'horizontale.
      if (fort) return { x: partout ? r() * W : W + 10 + r() * W * 0.3, y: partout ? r() * H : r() * H * 1.1 - H * 0.1, vx: -(4 + r() * 4), vy: 0.8 + r() * 1.6, r: 0.6 + r() * 1.9, phase: r() * 6.28 };
      if (m === 'neige') return { x: r() * W, y: partout ? r() * H : -6, vx: -0.25 + r() * 0.2, vy: 0.5 + r() * 0.9, r: 0.8 + r() * 1.8, phase: r() * 6.28 };
      if (m === 'vent') return { x: partout ? r() * W : -40 - r() * W * 0.5, y: r() * H, vx: 6 + r() * 6, vy: (r() - 0.5) * 0.8, r: 10 + r() * 30, phase: r() * 6.28 };
      if (m === 'brouillard') return { x: r() * W, y: H * (brumeBasse ? 0.55 + r() * 0.35 : 0.35 + r() * 0.35), vx: 0.12 + r() * 0.15, vy: 0, r: W * (0.25 + r() * 0.2), phase: r() * 6.28 };
      return { x: 0, y: H * (0.42 + r() * 0.2), vx: 0, vy: -0.08 - r() * 0.08, r: 2 + r() * 2, phase: r() * 6.28 };
    };
    const grains = Array.from({ length: nb }, () => neuf(true));
    let image = 0;
    let t = 0;
    let eclair = 0;
    let prochain = 3 + r() * 5;
    const dessine = () => {
      ctx.clearRect(0, 0, W, H);
      // 6.40 : les rafales : le vent forcit et faiblit, par vagues irrégulières.
      const rafale = fort ? 0.75 + 0.45 * Math.sin(t * 0.9) + 0.25 * Math.sin(t * 2.3 + 1.7) : 1;
      for (const g of grains) {
        if (!calme) {
          if (fort) {
            g.x += g.vx * rafale;
            g.y += g.vy + Math.sin(t * 3 + g.phase) * 0.6;
          } else {
            g.x += g.vx + (m === 'neige' ? Math.sin(t * 1.5 + g.phase) * 0.35 : 0);
            g.y += g.vy;
          }
        }
        if (m === 'pluie' || m === 'orage') {
          if (g.y > H + 20) Object.assign(g, neuf(false));
          ctx.strokeStyle = `rgba(190, 210, 235, ${0.25 + g.phase * 0.3})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(g.x + (g.vx * g.r) / g.vy, g.y + g.r);
          ctx.stroke();
        } else if (fort) {
          if (g.x < -20 || g.y > H + 10) Object.assign(g, neuf(false));
          // Un flocon emporté : une tête ronde et une traîne pâle, qui s'étire quand le vent forcit.
          const k = 0.9 + 1.2 * rafale;
          ctx.strokeStyle = 'rgba(240, 246, 255, 0.22)';
          ctx.lineWidth = g.r * 0.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(g.x - g.vx * rafale * k, g.y - g.vy * k);
          ctx.stroke();
          ctx.fillStyle = `rgba(248, 252, 255, ${0.55 + 0.35 * (g.r / 2.5)})`;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r * 0.85, 0, 6.283);
          ctx.fill();
        } else if (m === 'neige') {
          if (g.y > H + 6) Object.assign(g, neuf(false));
          ctx.fillStyle = 'rgba(245, 252, 255, 0.85)';
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, 6.283);
          ctx.fill();
        } else if (m === 'vent') {
          if (g.x > W + 40) Object.assign(g, neuf(false));
          // Des filets d'air et, parfois, une feuille arrachée qui tournoie.
          ctx.strokeStyle = 'rgba(220, 235, 225, 0.28)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.quadraticCurveTo(g.x + g.r / 2, g.y - 3 * Math.sin(t * 3 + g.phase), g.x + g.r, g.y);
          ctx.stroke();
          if (g.phase < 0.9) {
            const a = t * 6 + g.phase * 3;
            ctx.fillStyle = 'rgba(170, 200, 110, 0.75)';
            ctx.beginPath();
            ctx.ellipse(g.x + g.r, g.y, 3, 1.4, a, 0, 6.283);
            ctx.fill();
          }
        } else if (m === 'brouillard') {
          if (g.x - g.r > W) Object.assign(g, neuf(false), { x: -g.r });
          const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
          grad.addColorStop(0, 'rgba(190, 205, 200, 0.32)');
          grad.addColorStop(1, 'rgba(190, 205, 200, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, 6.283);
          ctx.fill();
        } else {
          // La canicule : l'air qui tremble au-dessus du sol, en lignes ondulantes.
          if (g.y < H * 0.3) Object.assign(g, neuf(false), { y: H * 0.62 });
          ctx.strokeStyle = 'rgba(255, 196, 120, 0.16)';
          ctx.lineWidth = g.r;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 8) {
            const y = g.y + Math.sin(x / 22 + t * 2.4 + g.phase) * 3;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      // Le brouillard noie aussi tout le lointain, d'un voile égal (6.40 : dans les fonds seulement, si le paysage
      // peint déjà ses bancs : les cimes restent nettes).
      if (m === 'brouillard') {
        const voile = ctx.createLinearGradient(0, 0, 0, H);
        if (brumeBasse) {
          voile.addColorStop(0, 'rgba(170, 185, 180, 0)');
          voile.addColorStop(0.45, 'rgba(170, 185, 180, 0)');
          voile.addColorStop(0.8, 'rgba(170, 185, 180, 0.2)');
          voile.addColorStop(1, 'rgba(170, 185, 180, 0.08)');
        } else {
          voile.addColorStop(0, 'rgba(170, 185, 180, 0.18)');
          voile.addColorStop(0.5, 'rgba(170, 185, 180, 0.3)');
          voile.addColorStop(1, 'rgba(170, 185, 180, 0.05)');
        }
        ctx.fillStyle = voile;
        ctx.fillRect(0, 0, W, H);
      }
      // 6.40 : dans la tempête, un voile blanc qui va et vient avec les rafales : on n'y voit plus.
      if (fort) {
        ctx.fillStyle = `rgba(232, 238, 246, ${Math.max(0.04, 0.1 + 0.14 * (rafale - 0.6))})`;
        ctx.fillRect(0, 0, W, H);
      }
      // L'éclair : deux flashs rapprochés, puis le grondement.
      if (m === 'orage' && eclair > 0) {
        const a = eclair > 0.6 ? 0.75 : eclair > 0.45 ? 0.1 : eclair > 0.3 ? 0.55 : 0;
        ctx.fillStyle = `rgba(215, 228, 255, ${a})`;
        ctx.fillRect(0, 0, W, H);
      }
    };
    const tour = () => {
      image = requestAnimationFrame(tour);
      if (document.hidden) return;
      t += 1 / 60;
      if (m === 'orage') {
        if (eclair > 0) eclair = Math.max(0, eclair - 1 / 30);
        else if (t > prochain) {
          eclair = 1;
          prochain = t + 6 + r() * 9;
          setTimeout(() => sonne.current && tonnerre(), 500 + r() * 1200);
        }
      }
      dessine();
    };
    if (calme) dessine();
    else tour();
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', taille);
    };
  }, [meteo, densite, tempete, brumeBasse]);
  return <canvas ref={toile} class={`intemperies meteo-${meteo}`} aria-hidden="true" />;
}
