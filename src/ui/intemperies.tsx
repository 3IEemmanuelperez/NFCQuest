// 6.5 : le temps qu'il fait au-dessus d'un donjon à ciel ouvert, peint par-dessus le fil de fer.
// Pluie, orage (éclairs et grondement), vent, neige, brouillard, canicule : une toile animée,
// immobile si le téléphone demande moins de mouvement.
import { useEffect, useRef } from 'preact/hooks';
import type { MeteoDonjon } from '../domaine/intemperies';
import { reglages } from '../domaine/reglages';

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

let audio: AudioContext | undefined;
/** Un grondement de tonnerre, sans fichier : un bruit sourd qui roule et s'éteint. */
function tonnerre() {
  if (!reglages().son) return;
  try {
    audio ??= new AudioContext();
    const duree = 2.2;
    const tampon = audio.createBuffer(1, Math.floor(audio.sampleRate * duree), audio.sampleRate);
    const data = tampon.getChannelData(0);
    let dernier = 0;
    for (let k = 0; k < data.length; k++) {
      // Un bruit brun : chaque échantillon dérive du précédent.
      dernier = (dernier + 0.04 * (Math.random() * 2 - 1)) / 1.02;
      const f = k / data.length;
      data[k] = dernier * 6 * Math.min(1, f * 12) * (1 - f) ** 1.6 * (0.7 + 0.3 * Math.sin(f * 40));
    }
    const src = audio.createBufferSource();
    src.buffer = tampon;
    const filtre = audio.createBiquadFilter();
    filtre.type = 'lowpass';
    filtre.frequency.value = 260;
    const gain = audio.createGain();
    gain.gain.value = 0.9;
    src.connect(filtre).connect(gain).connect(audio.destination);
    src.start();
  } catch {
    /* pas de son : tant pis */
  }
}

export function Intemperies({ meteo }: { meteo: MeteoDonjon }) {
  const toile = useRef<HTMLCanvasElement>(null);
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
    const nb = { pluie: 90, orage: 150, vent: 45, neige: 110, brouillard: 7, canicule: 6 }[m];
    const neuf = (partout: boolean): Grain => {
      if (m === 'pluie' || m === 'orage')
        return { x: r() * W * 1.3 - W * 0.15, y: partout ? r() * H : -20 - r() * H * 0.3, vx: m === 'orage' ? -3.2 : -1.6, vy: 10 + r() * 7, r: 8 + r() * 14, phase: r() };
      if (m === 'neige') return { x: r() * W, y: partout ? r() * H : -6, vx: -0.25 + r() * 0.2, vy: 0.5 + r() * 0.9, r: 0.8 + r() * 1.8, phase: r() * 6.28 };
      if (m === 'vent') return { x: partout ? r() * W : -40 - r() * W * 0.5, y: r() * H, vx: 6 + r() * 6, vy: (r() - 0.5) * 0.8, r: 10 + r() * 30, phase: r() * 6.28 };
      if (m === 'brouillard') return { x: r() * W, y: H * (0.35 + r() * 0.35), vx: 0.12 + r() * 0.15, vy: 0, r: W * (0.25 + r() * 0.2), phase: r() * 6.28 };
      return { x: 0, y: H * (0.42 + r() * 0.2), vx: 0, vy: -0.08 - r() * 0.08, r: 2 + r() * 2, phase: r() * 6.28 };
    };
    const grains = Array.from({ length: nb }, () => neuf(true));
    let image = 0;
    let t = 0;
    let eclair = 0;
    let prochain = 3 + r() * 5;
    const dessine = () => {
      ctx.clearRect(0, 0, W, H);
      for (const g of grains) {
        if (!calme) {
          g.x += g.vx + (m === 'neige' ? Math.sin(t * 1.5 + g.phase) * 0.35 : 0);
          g.y += g.vy;
        }
        if (m === 'pluie' || m === 'orage') {
          if (g.y > H + 20) Object.assign(g, neuf(false));
          ctx.strokeStyle = `rgba(190, 210, 235, ${0.25 + g.phase * 0.3})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(g.x + (g.vx * g.r) / g.vy, g.y + g.r);
          ctx.stroke();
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
      // Le brouillard noie aussi tout le lointain, d'un voile égal.
      if (m === 'brouillard') {
        const voile = ctx.createLinearGradient(0, 0, 0, H);
        voile.addColorStop(0, 'rgba(170, 185, 180, 0.18)');
        voile.addColorStop(0.5, 'rgba(170, 185, 180, 0.3)');
        voile.addColorStop(1, 'rgba(170, 185, 180, 0.05)');
        ctx.fillStyle = voile;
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
          setTimeout(tonnerre, 500 + r() * 1200);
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
  }, [meteo]);
  return <canvas ref={toile} class={`intemperies meteo-${meteo}`} aria-hidden="true" />;
}
