// 6.61 : la carte d'une Nature, dessinée comme une carte d'atlas ancien : les teintes d'altitude (du bleu des
// eaux aux neiges éternelles), le relief ombré à la lumière du nord-ouest, les courbes de niveau, les rivages
// cernés d'eau, les forêts semées à la plume, un cadre et un nom par étage, la rose des vents, le cartouche.
// Par-dessus, à la barre comme dans l'Atlas : le héros, le zeppelin, la tour du feu.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Carte, ImagePrete } from '../domaine/cartes';
import { assurerCarteNature, dimensionsCarteNature, largeurKmNature, versCarteNature } from '../domaine/carteNature';
import { carteDuDonjon, lireImage } from '../domaine/cartes';
import type { Donjon } from '../domaine/donjon';
import { hasardAGraine } from '../domaine/hasard';
import { BAS, dispositionNature, EAU, lignesDe, MOYEN, ROC, type Nature } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { ouvrirCarte } from './carte';
import { cartouche, rose } from './carteMer';
import { Bouton } from './commun';

type Rgb = [number, number, number];
const SEPIA = '#5a3d1c';
const ROMAINS = ['I', 'II', 'III', 'IV'];

/** Les teintes d'altitude, à la manière des atlas d'autrefois (paliers fondus). */
const PALIERS: [number, Rgb][] = [
  [0, [92, 136, 160]],
  [EAU - 22, [124, 168, 184]],
  [EAU - 0.01, [172, 208, 210]],
  [EAU, [232, 218, 170]],
  [EAU + 5, [196, 208, 146]],
  [BAS, [168, 190, 118]],
  [(BAS + MOYEN) / 2, [206, 196, 128]],
  [MOYEN, [196, 158, 104]],
  [ROC, [160, 140, 124]],
  [226, [196, 190, 186]],
  [232, [250, 250, 252]],
  [256, [255, 255, 255]],
];
function teinte(h: number): Rgb {
  for (let i = 1; i < PALIERS.length; i++) {
    const [h1, c1] = PALIERS[i]!;
    if (h <= h1) {
      const [h0, c0] = PALIERS[i - 1]!;
      const f = Math.max(0, Math.min(1, (h - h0) / (h1 - h0 || 1)));
      return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f];
    }
  }
  return [255, 255, 255];
}

/** 6.96 : le désert sur la carte : le sable, plus doré sur les crêtes ; la roche des inselbergs. */
function teinteDesert(h: number): Rgb {
  if (h >= ROC) return [168, 120, 92];
  const f = Math.max(0, Math.min(1, (h - 70) / 110));
  return [210 + 28 * f, 168 + 34 * f, 112 + 30 * f];
}

/** Un relief agrandi en douceur (Catmull-Rom, d'abord les lignes, puis les colonnes) : des pentes sans facettes. */
function agrandir(nat: Pick<Nature, 'hm' | 'n' | 'nh'>, W: number, H: number): Float32Array {
  const n = nat.n;
  const nh = lignesDe(nat);
  const src = (x: number, y: number) => nat.hm[Math.min(nh - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]!;
  const cr = (p0: number, p1: number, p2: number, p3: number, f: number) =>
    p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  const lignes = new Float32Array(W * nh);
  for (let x = 0; x < W; x++) {
    const gx = ((x + 0.5) / W) * n - 0.5;
    const i = Math.floor(gx);
    const f = gx - i;
    for (let y = 0; y < nh; y++) lignes[y * W + x] = cr(src(i - 1, y), src(i, y), src(i + 1, y), src(i + 2, y), f);
  }
  const out = new Float32Array(W * H);
  const L = (x: number, y: number) => lignes[Math.min(nh - 1, Math.max(0, y)) * W + x]!;
  for (let y = 0; y < H; y++) {
    const gy = ((y + 0.5) / H) * nh - 0.5;
    const j = Math.floor(gy);
    const f = gy - j;
    for (let x = 0; x < W; x++) out[y * W + x] = cr(L(x, j - 1), L(x, j), L(x, j + 1), L(x, j + 2), f);
  }
  return out;
}

/** L'image de la carte d'une Nature (pour l'Atlas) : JPEG, avec sa vignette. */
export async function dessinerFondNature(nat: Nature, nom: string): Promise<ImagePrete & { vignette?: string }> {
  const { largeur: W, hauteur: H } = dimensionsCarteNature(nat);
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const c = toile.getContext('2d')!;
  const hz = agrandir(nat, W, H);
  const img = c.createImageData(W, H);
  const p = img.data;
  const parCase = W / nat.n;
  // La lumière vient du nord-ouest, rasante : le relief se lit comme sur une carte gravée.
  const lx = -0.6;
  const ly = -0.6;
  const lz = 0.53;
  const ex = 3.2 / parCase; // l'exagération du relief
  const grain = hasardAGraine(11);
  const iso = 12;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const h = hz[i]!;
      const hx = (hz[y * W + Math.min(W - 1, x + 1)]! - hz[y * W + Math.max(0, x - 1)]!) * ex;
      const hy = (hz[Math.min(H - 1, y + 1) * W + x]! - hz[Math.max(0, y - 1) * W + x]!) * ex;
      let c0 = nat.desert ? teinteDesert(h) : teinte(h);
      if (h > EAU) {
        const l = (-hx * lx - hy * ly + lz) / Math.sqrt(hx * hx + hy * hy + 1);
        const k = 0.62 + 0.58 * Math.max(0, l);
        c0 = [c0[0] * k + (k > 1 ? 14 : 0), c0[1] * k + (k > 1 ? 10 : 0), c0[2] * k];
      }
      // Les courbes de niveau, et les lignes d'eau qui suivent les rivages.
      const hd = hz[y * W + Math.min(W - 1, x + 1)]!;
      const hb = hz[Math.min(H - 1, y + 1) * W + x]!;
      const franchi = (s: number) => (h - s) * (hd - s) < 0 || (h - s) * (hb - s) < 0;
      if (franchi(EAU)) c0 = [74, 52, 28];
      else if (h > EAU) {
        const a = Math.floor(h / iso);
        if (a !== Math.floor(hd / iso) || a !== Math.floor(hb / iso)) {
          const maitre = a % 5 === 0;
          c0 = [c0[0] * (maitre ? 0.66 : 0.82), c0[1] * (maitre ? 0.62 : 0.8), c0[2] * (maitre ? 0.58 : 0.78)];
        }
      } else if (franchi(EAU - 4) || franchi(EAU - 9) || franchi(EAU - 16)) c0 = [c0[0] * 0.72, c0[1] * 0.8, c0[2] * 0.86];
      // Le papier : un grain très doux.
      const g = (grain() - 0.5) * 10;
      p[i * 4] = Math.max(0, Math.min(255, c0[0] * 0.92 + 236 * 0.08 + g));
      p[i * 4 + 1] = Math.max(0, Math.min(255, c0[1] * 0.92 + 220 * 0.08 + g));
      p[i * 4 + 2] = Math.max(0, Math.min(255, c0[2] * 0.92 + 180 * 0.08 + g));
      p[i * 4 + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const h = hasardAGraine(5);
  const H_ = (cx: number, cy: number) => hz[Math.min(H - 1, Math.max(0, Math.round(cy))) * W + Math.min(W - 1, Math.max(0, Math.round(cx)))]!;
  // Les forêts, semées à la plume : de petits arbres ronds, en bosquets.
  c.lineWidth = Math.max(1, parCase * 0.12);
  for (let k = 0; k < (W * H) / 650; k++) {
    const x = h() * W;
    const y = h() * H;
    const v = H_(x, y);
    if (v < BAS - 14 || v > MOYEN + 8) continue;
    const bosquet = 0.5 + 0.5 * Math.sin(x * 0.011 + Math.sin(y * 0.009) * 2) * Math.cos(y * 0.01 - x * 0.004);
    if (h() > bosquet * bosquet * 0.9) continue;
    const r = parCase * (0.32 + h() * 0.18);
    c.fillStyle = 'rgba(70,96,46,0.55)';
    c.strokeStyle = 'rgba(50,60,30,0.7)';
    c.beginPath();
    c.arc(x, y - r * 0.6, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(x, y + r * 0.2);
    c.lineTo(x, y - r * 0.1);
    c.stroke();
  }
  // Sur les eaux : de petites vagues à la plume.
  c.strokeStyle = 'rgba(50,80,100,0.35)';
  c.lineWidth = 1;
  for (let k = 0; k < (W * H) / 9000; k++) {
    const x = h() * W;
    const y = h() * H;
    if (H_(x, y) > EAU - 10) continue;
    const l = parCase * 0.8;
    c.beginPath();
    for (let j = 0; j < 3; j++) {
      c.moveTo(x + j * l, y);
      c.quadraticCurveTo(x + j * l + l / 2, y - l * 0.35, x + (j + 1) * l, y);
    }
    c.stroke();
  }
  // Les étages : un filet, et leur nom dans un petit cartouche.
  const etages = nat.etages ?? 1;
  const { cols } = dispositionNature(etages);
  const cote = (nat.cote ?? nat.n) - 1;
  for (let e = 0; e < etages; e++) {
    const x0 = ((e % cols) * cote + 0.5) * parCase;
    const y0 = (Math.floor(e / cols) * cote + 0.5) * parCase;
    const w = cote * parCase;
    if (etages > 1) {
      c.setLineDash([parCase * 1.6, parCase * 0.8]);
      c.strokeStyle = 'rgba(90,61,28,0.55)';
      c.lineWidth = 2;
      c.strokeRect(x0, y0, w, w);
      c.setLineDash([]);
    }
    c.fillStyle = 'rgba(245,233,200,0.85)';
    c.strokeStyle = SEPIA;
    const lw = Math.min(W, H) * 0.13;
    const lh = lw * 0.24;
    c.beginPath();
    c.rect(x0 + w / 2 - lw / 2, y0 + parCase * 2, lw, lh);
    c.fill();
    c.stroke();
    c.fillStyle = '#3a2410';
    c.font = `italic ${Math.round(lh * 0.62)}px Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(etages > 1 ? t('carteMer.etage', { n: ROMAINS[e] ?? `${e + 1}` }) : nom, x0 + w / 2, y0 + parCase * 2 + lh / 2);
  }
  // Le cadre gradué, la rose des vents, le cartouche, l'échelle.
  const m = Math.min(W, H) * 0.012;
  c.strokeStyle = SEPIA;
  c.lineWidth = 4;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m);
  c.lineWidth = 1.2;
  c.strokeRect(m * 2, m * 2, W - 4 * m, H - 4 * m);
  // La rose des vents : dans le coin le plus loin du départ, du feu et du zeppelin (le cartouche a pris celui d'en haut à gauche).
  const R = Math.min(W, H) * 0.075;
  const coins: [number, number][] = [
    [W - R * 1.7, R * 2.1],
    [W - R * 1.7, H - R * 1.9],
    [R * 1.9, H - R * 2.6],
  ];
  const reperes = [nat.a, nat.b, ...(nat.zep ? [nat.zep] : [])].map((q) => [(q.x + 0.5) * parCase, (q.y + 0.5) * parCase]);
  const [rx, ry] = coins.reduce((best, cc) => (Math.min(...reperes.map(([x, y]) => Math.hypot(x - cc[0], y - cc[1]))) > Math.min(...reperes.map(([x, y]) => Math.hypot(x - best[0], y - best[1]))) ? cc : best));
  rose(c, rx, ry, R);
  cartouche(c, m * 4, m * 4, Math.min(W, H) * (etages > 1 ? 0.3 : 0.42), nom, t('carteNature.sous', { km: largeurKmNature(nat).toLocaleString() }));
  const km = largeurKmNature(nat) > 4 ? 1 : 0.5;
  const pk = (km * 1000) / 20 * parCase;
  const ex0 = m * 5;
  const ey0 = H - m * 6;
  for (let k = 0; k < 4; k++) {
    c.fillStyle = k % 2 ? '#efe1bd' : '#2b1f12';
    c.fillRect(ex0 + (k * pk) / 4, ey0, pk / 4, m * 0.8);
  }
  c.strokeRect(ex0, ey0, pk, m * 0.8);
  c.fillStyle = SEPIA;
  c.font = `italic ${Math.round(m * 1.4)}px Georgia, serif`;
  c.textAlign = 'left';
  c.fillText(`${km.toLocaleString()} km`, ex0 + pk + m, ey0 + m * 0.5);
  // Le bord usé du papier.
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
  v.addColorStop(0, 'rgba(90,60,20,0)');
  v.addColorStop(1, 'rgba(90,60,20,0.28)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  const blob: Blob = await new Promise((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', 0.88));
  const vt = document.createElement('canvas');
  const k = 360 / Math.max(W, H);
  vt.width = Math.round(W * k);
  vt.height = Math.round(H * k);
  vt.getContext('2d')!.drawImage(toile, 0, 0, vt.width, vt.height);
  return { type: 'image/jpeg', donnees: await blob.arrayBuffer(), largeur: W, hauteur: H, vignette: vt.toDataURL('image/jpeg', 0.72) };
}

/** La Nature, relue toutes les deux secondes (le zeppelin et le héros bougent), ou celle qu'on nous donne. */
function useNatureVivante(donjonId: string, fournie?: Nature): Nature | undefined {
  const [nat, setNat] = useState<Nature | undefined>(fournie);
  useEffect(() => {
    if (fournie) return setNat(fournie);
    const relire = async () => setNat((await base.donjons.get(donjonId))?.nature);
    void relire();
    const id = setInterval(() => void relire(), 2000);
    return () => clearInterval(id);
  }, [donjonId, fournie]);
  return nat;
}

/** Le zeppelin vu de haut, la proue vers la droite (vers l'est quand le cap vaut 0). */
/** 6.70 : l'avion vu d'en haut : le fuselage, les ailes basses, l'empennage. */
const AVION = 'M10,0 L7,-1.4 L2,-1.5 L1,-12 L-1.5,-12 L-2.5,-1.5 L-8,-1.1 L-9.5,-4.5 L-11,-4.5 L-10.5,0 L-11,4.5 L-9.5,4.5 L-8,1.1 L-2.5,1.5 L-1.5,12 L1,12 L2,1.5 L7,1.4 Z';
const ZEP = 'M14,0 C12,-5 4,-6.5 -6,-6 C-11,-5.5 -14,-3 -15,0 C-14,3 -11,5.5 -6,6 C4,6.5 12,5 14,0 Z';

/** La surcouche, en pixels de la carte : la tour du feu, le zeppelin, le héros (s'il n'est pas à bord). */
export function SurcoucheNature({ carte, donjonId, s, natFournie }: { carte: Pick<Carte, 'largeur' | 'hauteur'>; donjonId: string; s: number; natFournie?: Nature }) {
  const nat = useNatureVivante(donjonId, natFournie);
  if (!nat) return null;
  const L = carte.largeur;
  const H = carte.hauteur;
  const P = (x: number, y: number) => {
    const p = versCarteNature(nat, x, y);
    return [p.x * L, p.y * H] as const;
  };
  const z = 1 / s;
  const [fx, fy] = P(nat.b.x + 0.5, nat.b.y + 0.5);
  const zep = nat.zep;
  const deg = (r: number) => (r * 180) / Math.PI;
  return (
    <svg class="surcouche-mer surcouche-nature" width={L} height={H} viewBox={`0 0 ${L} ${H}`} aria-hidden="true">
      <g transform={`translate(${fx},${fy}) scale(${z})`}>
        <path d="M-4,8 L-3,-6 L3,-6 L4,8 Z" class="cn-tour" />
        <path d="M0,-17 C4,-12 4,-8 0,-6 C-4,-8 -4,-12 0,-17 Z" class="cn-feu" />
        <text y={22} class="cm-nom">
          {t('carteNature.feu')}
        </text>
      </g>
      {zep && (
        <g transform={`translate(${P(zep.x, zep.y).join(',')}) scale(${z})`}>
          {!zep.pose && <ellipse rx={13} ry={4.5} cy={7} class="cn-ombre" />}
          <g transform={`rotate(${deg(zep.cap)})`}>
            <path d={ZEP} class="cn-zep" />
            <path d="M-12,-3 L-17,-8 L-14,-1 Z M-12,3 L-17,8 L-14,1 Z" class="cn-empennage" />
            <rect x={2} y={-1.5} width={7} height={3} rx={1} class="cn-nacelle" />
          </g>
          <text y={-12} class="cm-nom">
            {zep.pose ? t('carteNature.zepPose') : t('carteNature.zepVol')}
          </text>
        </g>
      )}
      {nat.av && (
        <g transform={`translate(${P(nat.av.x, nat.av.y).join(',')}) scale(${z})`}>
          {!nat.av.pose && <ellipse rx={10} ry={4} cy={7} class="cn-ombre" />}
          <g transform={`rotate(${deg(nat.av.cap)})`}>
            <path d={AVION} class="cn-zep" />
          </g>
          <text y={-12} class="cm-nom">
            {nat.av.pose ? t('carteNature.avionPose') : t('carteNature.avionVol')}
          </text>
        </g>
      )}
      {!nat.aBord && !nat.aBordAvion && (
        <g transform={`translate(${P(nat.px, nat.py).join(',')}) scale(${z})`}>
          <circle r={13} class="cm-onde" />
          <circle r={5} class="cn-heros" />
          <path d={`M0,0 L${Math.cos(nat.dir) * 12},${Math.sin(nat.dir) * 12}`} class="cn-regard" />
        </g>
      )}
    </svg>
  );
}

/** La carte de la Nature en plein écran (à pied comme à bord) : tout le pays, zoomable sur nous. */
export function CarteNaturePlein({ d, onFermer, onCiel }: { d: Donjon; onFermer: () => void; onCiel?: () => void }) {
  const nat = d.nature!;
  const [url, setUrl] = useState<string>();
  const [carteId, setCarteId] = useState<string>();
  const [zoom, setZoom] = useState(1);
  const boite = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(340);
  const dims = dimensionsCarteNature(nat);
  useEffect(() => {
    let lien: string | undefined;
    void (async () => {
      // 6.126.1 : la carte n'entre plus seule dans l'Atlas : on la montre ; on la garde si on le décide (📷).
      const fiche = (d.nature?.carteId && (await base.cartes.get(d.nature.carteId))) || (await carteDuDonjon(base, 'nature', d.id));
      if (fiche) {
        const { carteId: id } = await assurerCarteNature(base, d, dessinerFondNature);
        setCarteId(id);
        const img = await lireImage(base, id);
        if (img) setUrl((lien = URL.createObjectURL(new Blob([img.donnees], { type: img.type }))));
      } else {
        const img = await dessinerFondNature(nat, d.nom);
        setUrl((lien = URL.createObjectURL(new Blob([img.donnees], { type: img.type }))));
      }
    })();
    const mesurer = () => setW(boite.current?.clientWidth ?? 340);
    mesurer();
    addEventListener('resize', mesurer);
    return () => {
      removeEventListener('resize', mesurer);
      if (lien) URL.revokeObjectURL(lien);
    };
  }, []);
  const s = (W / dims.largeur) * zoom;
  const Hc = (dims.hauteur / dims.largeur) * W;
  // Zoomé : centré sur nous (à bord : sur le zeppelin).
  const ici = nat.aBord && nat.zep ? nat.zep : nat.aBordAvion && nat.av ? nat.av : { x: nat.px, y: nat.py };
  const p = versCarteNature(nat, ici.x, ici.y);
  const borneX = (v: number) => Math.max(0, Math.min(dims.largeur - W / s, v));
  const borneY = (v: number) => Math.max(0, Math.min(dims.hauteur - Hc / s, v));
  const ox = borneX(p.x * dims.largeur - W / s / 2);
  const oy = borneY(p.y * dims.hauteur - Hc / s / 2);
  return (
    <div class="carte-mer-plein" role="dialog" aria-label={t('nature.carte')}>
      <div class="carte-mer-haut">
        <strong>{d.nom}</strong>
        <span class="rangee">
          {/* 6.88 : la carte du ciel de maintenant. */}
          {onCiel && (
            <button class="choix mini" onClick={onCiel}>
              ✶ {t('ciel.titre')}
            </button>
          )}
          <button class="choix mini" onClick={onFermer} aria-label={t('commun.fermer')}>
            ✕
          </button>
        </span>
      </div>
      <div ref={boite} class="carte-mer-cadre" style={{ height: `${Hc}px` }}>
        {url ? (
          <div class="carte-mer-plan" style={{ width: `${dims.largeur}px`, height: `${dims.hauteur}px`, transform: `scale(${s}) translate(${-ox}px, ${-oy}px)` }}>
            <img src={url} alt="" width={dims.largeur} height={dims.hauteur} draggable={false} />
            <SurcoucheNature carte={dims} donjonId={d.id} s={s} natFournie={nat} />
          </div>
        ) : (
          <p class="contexte carte-attente">{t('marine.carteDessin')}</p>
        )}
      </div>
      <div class="rangee carte-mer-boutons">
        {[1, 2, 4].map((zz) => (
          <button key={zz} class={zoom === zz ? 'choix mini actif' : 'choix mini'} onClick={() => setZoom(zz)}>
            ×{zz}
          </button>
        ))}
      </div>
      {carteId ? (
        <Bouton discret onClick={() => ouvrirCarte({ carteId })}>
          {t('marine.ouvrirAtlas')}
        </Bouton>
      ) : (
        <Bouton discret onClick={async () => setCarteId((await assurerCarteNature(base, d, dessinerFondNature)).carteId)}>
          📷 {t('carte.garderAtlas')}
        </Bouton>
      )}
    </div>
  );
}
