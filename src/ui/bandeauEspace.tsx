// 6.101 : le bandeau d'un voyage dans l'espace : la nuit étoilée qui défile, une planète au loin, et le vaisseau
// de profil qui file ; arrivé, il se tient près de la planète et attend.
import { useEffect, useRef } from 'preact/hooks';
import { hasardAGraine } from '../domaine/hasard';
import type { Silhouette } from './silhouetteVehicule';

export function BandeauEspace({ vehicule, arrive, graine, plein = false }: { vehicule: Silhouette | undefined; arrive: boolean; graine: number; plein?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const h = hasardAGraine(graine ^ 0x5ace);
    // Trois nappes d'étoiles : les lointaines glissent à peine, les proches davantage.
    const etoiles = Array.from({ length: 220 }, () => ({ x: h(), y: h(), p: 1 + Math.floor(h() * 3), a: 0.35 + h() * 0.65 }));
    const teinte = [
      [90, 140, 220],
      [200, 120, 80],
      [120, 190, 130],
      [210, 190, 150],
      [170, 120, 200],
    ][Math.floor(h() * 5)]!;
    const planete = { x: 0.78 + h() * 0.1, y: 0.35 + h() * 0.25, r: 0.32 + h() * 0.2 };
    let W = 0;
    let H = 0;
    const preparer = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    preparer();
    const depart = performance.now();
    let id = 0;
    const dessine = () => {
      if (!W || !H) preparer();
      const t = calme ? 0 : (performance.now() - depart) / 1000;
      const fond = ctx.createLinearGradient(0, 0, 0, H);
      fond.addColorStop(0, '#02030a');
      fond.addColorStop(1, '#0a0b1c');
      ctx.fillStyle = fond;
      ctx.fillRect(0, 0, W, H);
      // Les étoiles : en route, elles défilent vers la gauche ; arrivé, elles se figent.
      for (const e of etoiles) {
        const v = arrive ? 0 : e.p * 0.006;
        const x = ((((e.x - t * v) % 1) + 1) % 1) * W;
        ctx.fillStyle = `rgba(235, 240, 255, ${e.a * (0.75 + 0.25 * Math.sin(t * 2 + e.x * 40))})`;
        const s = e.p === 3 ? 1.6 : e.p === 2 ? 1.1 : 0.8;
        ctx.fillRect(x, e.y * H, s, s);
      }
      // La planète : un disque éclairé de côté, son atmosphère ; elle grossit un peu à l'arrivée.
      const R = Math.min(W, H) * planete.r * (arrive ? 1.5 : 1);
      const px = W * planete.x;
      const py = H * planete.y;
      const g = ctx.createRadialGradient(px - R * 0.4, py - R * 0.4, R * 0.1, px, py, R);
      g.addColorStop(0, `rgb(${teinte.map((c) => Math.min(255, c + 60)).join(',')})`);
      g.addColorStop(0.7, `rgb(${teinte.join(',')})`);
      g.addColorStop(1, `rgb(${teinte.map((c) => Math.round(c * 0.2)).join(',')})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${teinte.join(',')}, 0.35)`;
      ctx.lineWidth = R * 0.06;
      ctx.beginPath();
      ctx.arc(px, py, R * 1.03, Math.PI * 0.75, Math.PI * 1.6);
      ctx.stroke();
      // Le vaisseau : il file au milieu (il dérive doucement) ; arrivé, il se tient devant la planète.
      if (vehicule) {
        const hv = Math.min(H * 0.34, W * 0.16);
        const wv = hv * vehicule.ratio;
        const x = arrive ? px - R - wv * 0.9 : W * 0.32 - wv / 2 + Math.sin(t * 0.21) * W * 0.04;
        const y = H * 0.52 - hv / 2 + Math.sin(t * 0.6) * hv * 0.05;
        ctx.drawImage(vehicule.toile, x, y, wv, hv);
      }
      if (!calme) id = requestAnimationFrame(dessine);
    };
    dessine();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => preparer()) : undefined;
    ro?.observe(cv);
    return () => {
      cancelAnimationFrame(id);
      ro?.disconnect();
    };
  }, [vehicule, arrive, graine, plein]);
  return (
    <div class={plein ? 'paysage-toile plein' : 'paysage-toile'}>
      <canvas ref={ref} aria-hidden="true" />
    </div>
  );
}
