// 6.47 : le scroll de la page de garde, en hommage aux démos des années 80. Trois modèles qui s'enchaînent
// au hasard, sans fin : les barres de raster, la vague sinus (chaque lettre sur sa vague), le miroir (le
// texte et son reflet dans l'eau). Le texte naît une fois, en petits pixels, puis on l'agrandit sans lissage.
import { useEffect, useRef } from 'preact/hooks';
import { BARRES_RASTER } from '../domaine/demoQuest';
import { modeleSuivant, passagesAuHasard, positionGarde, TEXTE_GARDE, type ModeleScroll } from '../domaine/scrollGarde';

/** La hauteur d'une lettre, en petits pixels. */
const B = 16;
const POLICE = `bold ${B - 2}px "Courier New", Courier, "Hiragino Sans", "Noto Sans JP", monospace`;

interface Bande {
  toile: HTMLCanvasElement;
  /** La largeur du texte, et où commence chaque lettre (en petits pixels). */
  largeur: number;
  lettres: { x: number; l: number }[];
}

const bandes = new Map<ModeleScroll, Bande>();

/** Le texte en petits pixels, aux couleurs du modèle. */
function bande(modele: ModeleScroll): Bande {
  const deja = bandes.get(modele);
  if (deja) return deja;
  const mesure = document.createElement('canvas').getContext('2d')!;
  mesure.font = POLICE;
  const lettres: { x: number; l: number }[] = [];
  const signes = [...TEXTE_GARDE];
  let x0 = 0;
  for (const s of signes) {
    const l = Math.ceil(mesure.measureText(s).width);
    lettres.push({ x: x0, l });
    x0 += l;
  }
  const largeur = x0 + 1;
  const texte = document.createElement('canvas');
  texte.width = largeur;
  texte.height = B;
  const x = texte.getContext('2d')!;
  x.font = POLICE;
  x.textBaseline = 'top';
  signes.forEach((s, i) => {
    x.fillStyle = modele === 'sinus' ? `hsl(${(i * 23) % 360}, 85%, 64%)` : '#fff';
    x.fillText(s, lettres[i]!.x, 1);
  });
  if (modele !== 'sinus') {
    // Une couleur par ligne : les tons d'un raster, ou l'orange de Questaria qui descend vers le cuivre.
    const deg =
      modele === 'raster'
        ? ['#ffffff', '#ffffff', '#b8c76f', '#b8c76f', '#9ad284', '#9ad284', '#70a4b2', '#70a4b2', '#6c5eb5', '#6c5eb5', '#9a6759', '#b8c76f', '#ffffff', '#959595', '#ffffff', '#ffffff']
        : ['#fff6d8', '#fff3c4', '#ffe7a8', '#ffd98a', '#f8c46e', '#f3a865', '#f09a52', '#ec8f44', '#e8873a', '#dc7a32', '#cf6c2a', '#bd5d22', '#a84f1c', '#934417', '#8a3d12', '#6f3010'];
    const c = document.createElement('canvas');
    c.width = largeur;
    c.height = B;
    const cx = c.getContext('2d')!;
    deg.forEach((d, i) => {
      cx.fillStyle = d;
      cx.fillRect(0, i, largeur, 1);
    });
    x.globalCompositeOperation = 'source-in';
    x.drawImage(c, 0, 0);
  }
  // Une ombre d'un pixel, pour détacher les lettres.
  const toile = document.createElement('canvas');
  toile.width = largeur + 1;
  toile.height = B + 1;
  const o = toile.getContext('2d')!;
  o.drawImage(texte, 1, 1);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#000';
  o.fillRect(0, 0, toile.width, toile.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(texte, 0, 0);
  const r = { toile, largeur: largeur + 1, lettres };
  bandes.set(modele, r);
  return r;
}

/** L'échelle des pixels, selon la hauteur de la bande. */
const echelleDe = (modele: ModeleScroll, h: number) => Math.max(2, Math.floor((h * (modele === 'miroir' ? 0.34 : 0.4)) / B));

/** Les barres de raster qui ondulent dans toute la hauteur. */
function rasters(x: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const px = Math.max(2, Math.round(h / 48));
  const lignes = Math.floor(h / px);
  BARRES_RASTER.forEach((barre, i) => {
    const haut = barre.length * 2;
    const milieu = (lignes - haut) / 2;
    const y = Math.round(milieu + milieu * Math.sin(t * 1.5 + i * 0.95));
    barre.forEach((c, k) => {
      x.fillStyle = c;
      x.fillRect(0, (y + k * 2) * px, w, px * 2);
    });
  });
}

/** Des étoiles qui filent, sur trois plans. */
function etoiles(x: CanvasRenderingContext2D, w: number, h: number, t: number, e: number) {
  for (let i = 0; i < 46; i++) {
    const plan = 1 + (i % 3);
    const y = (((i * 73) % 100) / 100) * h;
    const xx = w - ((((i * 151) % 1000) / 1000) * w + t * 22 * plan * e) % w;
    x.fillStyle = plan === 3 ? '#ffffff' : plan === 2 ? '#9a9ab8' : '#55557a';
    x.fillRect(Math.round(xx), Math.round(y), e * (plan === 3 ? 1 : 0.5) + 1, e * (plan === 3 ? 1 : 0.5) + 1);
  }
}

/** Peindre la bande, au modèle donné, le texte à l'abscisse `x0` (en pixels de la toile). */
export function peindreGarde(x: CanvasRenderingContext2D, w: number, h: number, t: number, modele: ModeleScroll, x0: number) {
  const b = bande(modele);
  const e = echelleDe(modele, h);
  const hb = (B + 1) * e;
  x.save();
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  // Ne poser que les tranches visibles.
  const tranches = (pas: number, f: (sx: number, xx: number) => void) => {
    const debut = Math.max(0, Math.floor(-x0 / e / pas) * pas);
    const fin = Math.min(b.largeur, Math.ceil((w - x0) / e));
    for (let sx = debut; sx < fin; sx += pas) f(sx, Math.round(x0 + sx * e));
  };
  if (modele === 'raster') {
    rasters(x, w, h, t);
    const base = Math.round((h - hb) / 2);
    x.fillStyle = 'rgba(0,0,0,0.62)';
    x.fillRect(0, base - e * 2, w, hb + e * 4);
    tranches(2, (sx, xx) => {
      const dy = Math.round(Math.sin(t * 3 + xx / (w / 6)) * e);
      x.drawImage(b.toile, sx, 0, 2, B + 1, xx, base + dy, 2 * e, hb);
    });
  } else if (modele === 'sinus') {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#05030c');
    g.addColorStop(1, '#140b26');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    etoiles(x, w, h, t, Math.max(1, Math.round(e / 2)));
    const amp = (h - hb) * 0.42;
    for (const l of b.lettres) {
      const xx = Math.round(x0 + l.x * e);
      if (xx > w || xx + (l.l + 1) * e < 0) continue;
      const dy = Math.round(Math.sin(t * 2.6 + xx / (w / 3.2)) * amp);
      x.drawImage(b.toile, l.x, 0, l.l + 1, B + 1, xx, Math.round((h - hb) / 2) + dy, (l.l + 1) * e, hb);
    }
  } else {
    // Le miroir : un ciel de crépuscule, l'horizon, le texte qui flotte et son reflet qui ondule.
    const horizon = Math.round(h * 0.6);
    const g = x.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, '#0d0718');
    g.addColorStop(1, '#3b1a14');
    x.fillStyle = g;
    x.fillRect(0, 0, w, horizon);
    x.fillStyle = '#06050b';
    x.fillRect(0, horizon, w, h - horizon);
    x.fillStyle = 'rgba(243, 168, 101, 0.75)';
    x.fillRect(0, horizon, w, Math.max(1, Math.round(e / 2)));
    const base = horizon - hb - e * 2 + Math.round(Math.sin(t * 1.8) * e);
    tranches(4, (sx, xx) => x.drawImage(b.toile, sx, 0, 4, B + 1, xx, base, 4 * e, hb));
    // Le reflet : les lignes à l'envers, écrasées, décalées par l'eau.
    x.globalAlpha = 0.38;
    const haut = Math.max(1, Math.round(e * 0.7));
    for (let r = 0; r <= B; r++) {
      const y = horizon + Math.round(e / 2) + 1 + r * haut;
      if (y > h) break;
      const ondule = Math.round(Math.sin(t * 4 + r * 0.7) * e * 1.2);
      const debut = Math.max(0, Math.floor(-(x0 + ondule) / e));
      const fin = Math.min(b.largeur, Math.ceil((w - x0 - ondule) / e));
      if (fin > debut) x.drawImage(b.toile, debut, B - r, fin - debut, 1, Math.round(x0 + ondule + debut * e), y, (fin - debut) * e, haut);
    }
    x.globalAlpha = 1;
  }
  x.restore();
}

/** Largeur du texte à l'écran pour ce modèle (en pixels de la toile). */
const largeurAffichee = (modele: ModeleScroll, h: number) => bande(modele).largeur * echelleDe(modele, h);

export function ScrollGarde() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let id = 0;
    let t = 0;
    let avant = performance.now();
    let modele = modeleSuivant(undefined);
    let passages = passagesAuHasard();
    let debut = 0;
    const image = (maintenant: number) => {
      const dt = Math.min(0.1, (maintenant - avant) / 1000);
      avant = maintenant;
      t += dt;
      const r = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(c.clientWidth * r);
      const h = Math.round(c.clientHeight * r);
      if (!w || !h) {
        id = requestAnimationFrame(image);
        return;
      }
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      let p = positionGarde(t - debut, w, largeurAffichee(modele, h), passages);
      if (p.fini) {
        modele = modeleSuivant(modele);
        passages = passagesAuHasard();
        debut = t;
        p = positionGarde(0, w, largeurAffichee(modele, h), passages);
      }
      const x = c.getContext('2d');
      if (x) peindreGarde(x, w, h, t, modele, calme ? Math.round(w * 0.04) : p.x);
      if (!calme) id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} class="garde-scroll" aria-hidden="true" />;
}
