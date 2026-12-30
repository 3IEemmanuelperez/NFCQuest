// 6.87 : l'hyperespace. Les étoiles s'étirent en traits de lumière qui filent vers nous, puis le tunnel bleu ; au
// bout du compte à rebours, la sortie (un éclair blanc). Dessiné en 2D, par-dessus la vue.
import { useEffect, useRef } from 'preact/hooks';

interface Trait {
  a: number;
  r: number;
  v: number;
  teinte: number;
}

export function Hyperespace({ debut }: { debut: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = toile.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const traits: Trait[] = Array.from({ length: 340 }, () => ({ a: Math.random() * Math.PI * 2, r: Math.random(), v: 0.4 + Math.random() * 0.9, teinte: Math.random() }));
    let id = 0;
    let avant = performance.now();
    // Depuis combien de temps on est dans l'hyperespace (une page rouverte en plein saut est déjà dans le tunnel).
    const ecoule0 = Math.max(0, (Date.now() - debut) / 1000);
    const t0 = performance.now() - ecoule0 * 1000;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      const dt = Math.min(0.05, (ms - avant) / 1000);
      avant = ms;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const L = Math.round(c.clientWidth * dpr);
      const H = Math.round(c.clientHeight * dpr);
      if (c.width !== L || c.height !== H) (c.width = L), (c.height = H);
      const t = (ms - t0) / 1000;
      // L'élan : les traits s'allongent pendant les deux premières secondes, puis la pleine vitesse.
      const elan = Math.min(1, t / 2.2);
      const cx = L / 2;
      const cy = H / 2;
      const R = Math.hypot(cx, cy);
      // 6.120 : les traînées s'effacent peu à peu, mais le fond reste transparent : on voit son vaisseau filer
      // au milieu du tunnel (et, de la passerelle, le tunnel par les vitres).
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = `rgba(0, 0, 0, ${0.5 - elan * 0.22})`;
      g.fillRect(0, 0, L, H);
      g.globalCompositeOperation = 'source-over';
      // Le tunnel : une lueur bleue qui tourne lentement.
      if (elan > 0.6) {
        const k = (elan - 0.6) / 0.4;
        const gr = g.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
        gr.addColorStop(0, `rgba(190, 220, 255, ${0.05 * k})`);
        gr.addColorStop(0.35, `rgba(40, 90, 200, ${0.035 * k})`);
        gr.addColorStop(1, `rgba(1, 3, 12, ${0.06 * k})`);
        g.fillStyle = gr;
        g.fillRect(0, 0, L, H);
      }
      g.lineCap = 'round';
      for (const s of traits) {
        s.r += s.v * dt * (0.15 + elan * 2.4) * (0.2 + s.r);
        if (s.r > 1.2) {
          s.r = 0.02 + Math.random() * 0.1;
          s.a = Math.random() * Math.PI * 2;
        }
        const tourne = s.a + t * 0.05;
        const r1 = s.r * R;
        const r0 = Math.max(0, r1 * (1 - 0.04 - elan * 0.5));
        const x0 = cx + Math.cos(tourne) * r0;
        const y0 = cy + Math.sin(tourne) * r0;
        const x1 = cx + Math.cos(tourne) * r1;
        const y1 = cy + Math.sin(tourne) * r1;
        const l = 70 + s.teinte * 30;
        // 6.120 : près du centre (là où file le vaisseau), les traits sont plus discrets.
        g.strokeStyle = `hsla(${205 + s.teinte * 25}, 90%, ${l}%, ${Math.min(1, 0.05 + Math.max(0, s.r - 0.12) * 1.6)})`;
        g.lineWidth = (0.6 + s.r * 2.2) * dpr;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [debut]);
  return <canvas ref={toile} class="hyperespace" aria-hidden="true" />;
}
