// 6.37 : le HUB effect, le plan noir et ses cases. Peint sur une toile posée devant l'image filtrée qui glisse :
// tout est noir, sauf les cases, découpées comme des masques, qui s'ouvrent une à une puis se referment.
// La même peinture sert à la projection et au film.
import { useEffect, useRef } from 'preact/hooks';
import { contourOuvert, miseEnPage, ouvertureCase } from '../domaine/hub';

/** Peindre le plan noir percé de cases sur une toile vide de `w` × `h`, au temps `t` d'un plan de `d` secondes. */
export function peindreMasquesHub(x: CanvasRenderingContext2D, w: number, h: number, t: number, d: number, k: number, couleur: [number, number, number]) {
  const cases = miseEnPage(k);
  x.save();
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  const ouvertes = cases
    .map((c, i) => ({ c, e: ouvertureCase(i, cases.length, t, d) }))
    .filter(({ e }) => e > 0.001)
    .map(({ c, e }) => contourOuvert(c, e).map(([a, b]) => [a * w, b * h] as const));
  // Les masques : on perce le noir, et l'image de derrière apparaît.
  x.globalCompositeOperation = 'destination-out';
  for (const p of ouvertes) {
    x.beginPath();
    p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
    x.fill();
  }
  // Un fin liseré de la couleur du plan, au bord de chaque case.
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = `rgb(${couleur.join(',')})`;
  x.lineWidth = Math.max(2, Math.round(Math.min(w, h) / 220));
  x.lineJoin = 'miter';
  for (const p of ouvertes) {
    x.beginPath();
    p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.closePath();
    x.stroke();
  }
  x.restore();
}

/** La toile du plan noir, devant l'image, pendant la projection. */
export function CoucheHub({ k, duree, couleur, pause }: { k: number; duree: number; couleur: [number, number, number]; pause: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let id = 0;
    let t = 0;
    let avant = performance.now();
    const image = (maintenant: number) => {
      const dt = Math.min(0.1, (maintenant - avant) / 1000);
      avant = maintenant;
      if (!pauseRef.current) t += dt;
      const r = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(c.clientWidth * r);
      const h = Math.round(c.clientHeight * r);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const x = c.getContext('2d');
      if (x) {
        x.clearRect(0, 0, w, h);
        peindreMasquesHub(x, w, h, t, duree, k, couleur);
      }
      // Une fois tout refermé, plus rien ne bouge : on s'arrête.
      if (t < duree + 0.2) id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [k, duree]);
  return <canvas ref={ref} class="mt-hub-masques" aria-hidden="true" />;
}
