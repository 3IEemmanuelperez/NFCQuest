// 6.35 : le Démo Quest effect, en hommage aux démos des ordinateurs 8 bits des années 80. Deux bordures,
// en haut et en bas, où ondulent des barres de raster (une couleur par ligne, comme quand on changeait la
// couleur du bord à chaque ligne de balayage), et, dans celle du bas, un texte qui défile en gros pixels.
// La même peinture sert à la projection et au film.
import { useEffect, useRef } from 'preact/hooks';
import { BARRES_RASTER, bandeDemo, positionScroll } from '../domaine/demoQuest';

/** La toile minuscule où naît le texte, en pixels francs (redessinée seulement si le texte change). */
const textes = new Map<string, { toile: HTMLCanvasElement; largeur: number }>();
const HAUT_TEXTE = 10;
function texteEnPixels(texte: string) {
  const deja = textes.get(texte);
  if (deja) return deja;
  const toile = document.createElement('canvas');
  const x = toile.getContext('2d')!;
  const police = `bold ${HAUT_TEXTE - 1}px "Courier New", Courier, monospace`;
  x.font = police;
  const largeur = Math.max(1, Math.ceil(x.measureText(texte).width));
  toile.width = largeur;
  toile.height = HAUT_TEXTE;
  x.font = police;
  x.textBaseline = 'top';
  x.fillStyle = '#fff';
  x.fillText(texte, 0, 1);
  // Le texte prend les couleurs d'un raster, une par ligne, de haut en bas (posées d'un seul geste :
  // « source-in » efface tout ce qui n'est pas sous le dessin en cours).
  const deg = ['#ffffff', '#b8c76f', '#9ad284', '#70a4b2', '#6c5eb5', '#9a6759', '#b8c76f', '#ffffff', '#959595', '#ffffff'];
  const couleurs = document.createElement('canvas');
  couleurs.width = largeur;
  couleurs.height = HAUT_TEXTE;
  const cx = couleurs.getContext('2d')!;
  deg.forEach((c, i) => {
    cx.fillStyle = c;
    cx.fillRect(0, i, largeur, 1);
  });
  x.globalCompositeOperation = 'source-in';
  x.drawImage(couleurs, 0, 0);
  // Une ombre portée, d'un pixel, pour détacher le texte des barres.
  const ombre = document.createElement('canvas');
  ombre.width = largeur + 1;
  ombre.height = HAUT_TEXTE + 1;
  const o = ombre.getContext('2d')!;
  o.drawImage(toile, 1, 1);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#000';
  o.fillRect(0, 0, ombre.width, ombre.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(toile, 0, 0);
  const r = { toile: ombre, largeur: largeur + 1 };
  if (textes.size > 20) textes.clear();
  textes.set(texte, r);
  return r;
}

/** Une bordure de rasters, de `y0` sur `h` pixels, au temps `t`. `px` : la taille d'une ligne de balayage. */
function bordure(x: CanvasRenderingContext2D, w: number, y0: number, h: number, t: number, px: number, graine: number) {
  x.fillStyle = '#000';
  x.fillRect(0, y0, w, h);
  const lignes = Math.max(4, Math.floor(h / px));
  BARRES_RASTER.forEach((barre, i) => {
    const haut = barre.length * 2;
    const milieu = (lignes - haut) / 2;
    const y = Math.round(milieu + milieu * Math.sin(t * 1.7 + i * 0.9 + graine));
    barre.forEach((c, k) => {
      x.fillStyle = c;
      x.fillRect(0, y0 + (y + k * 2) * px, w, px * 2);
    });
  });
  // Le liseré de la bordure, côté image.
  x.fillStyle = 'rgba(255,255,255,0.65)';
  x.fillRect(0, graine ? y0 : y0 + h - Math.max(1, px / 2), w, Math.max(1, px / 2));
}

/** Peindre le Démo Quest effect sur toute la toile (le milieu reste intact). */
export function peindreDemo(x: CanvasRenderingContext2D, w: number, h: number, t: number, texte: string) {
  const { haut, px } = bandeDemo(w, h);
  x.save();
  x.imageSmoothingEnabled = false;
  bordure(x, w, 0, haut, t, px, 0);
  bordure(x, w, h - haut, haut, t, px, 1.3);
  const mot = texte.trim();
  if (mot) {
    const { toile, largeur } = texteEnPixels(`${mot}     `);
    const echelle = Math.max(1, Math.floor((haut * 0.62) / HAUT_TEXTE));
    const hauteur = HAUT_TEXTE * echelle;
    const base = h - haut + (haut - hauteur) / 2;
    const larg = largeur * echelle;
    const dx = positionScroll(t, larg, echelle);
    // Une bande sombre derrière le texte, pour qu'il se lise par-dessus les barres.
    x.fillStyle = 'rgba(0,0,0,0.6)';
    x.fillRect(0, base - echelle * 2, w, hauteur + echelle * 5);
    // Le texte ondule doucement : on le pose par tranches de deux pixels.
    const tranche = 2;
    for (let sx = 0; sx < largeur; sx += tranche) {
      for (let rep = 0; rep * larg < w + larg; rep++) {
        const xx = Math.round(-dx + rep * larg + sx * echelle);
        if (xx > w || xx + tranche * echelle < 0) continue;
        const dy = Math.round(Math.sin(t * 3 + xx / (w / 6)) * echelle);
        x.drawImage(toile, sx, 0, tranche, HAUT_TEXTE + 1, xx, base + dy, tranche * echelle, (HAUT_TEXTE + 1) * echelle);
      }
    }
  }
  x.restore();
}

/** La couche du Démo Quest effect, par-dessus un plan projeté. */
export function CoucheDemo({ texte, pause }: { texte: string; pause: boolean }) {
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
      const r = window.devicePixelRatio || 1;
      const w = Math.round(c.clientWidth * r);
      const h = Math.round(c.clientHeight * r);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const x = c.getContext('2d');
      if (x) {
        x.clearRect(0, 0, w, h);
        peindreDemo(x, w, h, t, texte);
      }
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, [texte]);
  return <canvas ref={ref} class="mt-demo" aria-hidden="true" />;
}
