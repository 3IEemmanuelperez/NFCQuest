// 6.59 : à la barre (en Bêta) : le galion sur la mer infinie, vu de derrière. ↶ ↷ la barre (le doigt gardé),
// ▲ on hisse plus de toile, ▼ on cargue, et à zéro on jette l'ancre. Glisser sur la vue fait tourner la caméra
// autour du navire ; elle revient d'elle-même dans son sillage. La boussole, en 3D, penchée vers l'avant.
import { useEffect, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import {
  ALLURES,
  capDegres,
  COTE_MER,
  distanceMer,
  ecart,
  ECHELLES,
  ETAGES_MER,
  etageDe,
  heler,
  ilePlusProche,
  ileVisible,
  naviguer,
  naviresEnVue,
  NOEUD,
  nouvelleNavigation,
  PAVILLONS,
  PORTEE_ACCOSTAGE,
  PORTEE_VOIX,
  rattraper,
  relevement,
  type Allure,
  type Echelle,
  type Evenement,
  type Navigation,
  type Pavillon,
} from '../domaine/navigation';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { couleurPavillon, type V3 } from './galion';
import { armerMoteur, hauteurMer, type Moteur, type Scene } from './marine';
import { cielA } from './nature';

/** La navigation du donjon (créée à la première mise à l'eau). */
export const navigationDe = (d: Donjon): Navigation => d.mer?.nav ?? nouvelleNavigation(Math.random);

/** Le soleil (ou la lune) à cette heure : direction monde (x est, y haut, z sud), couleur, part de nuit. */
function astres(heure: number) {
  const c = cielA(heure);
  const e = Math.sin(((heure - 6) / 12) * Math.PI) * 1.05;
  const az = Math.PI / 2 + ((heure - 6) / 12) * Math.PI;
  const jour = e > -0.05;
  const el = jour ? Math.max(0.04, e) : Math.max(0.25, -e);
  const a = jour ? az : az + Math.PI;
  const dir: V3 = [Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)];
  const bas = Math.max(0, 1 - el * 2.5);
  const coul: V3 = jour ? [1.25, 1.12 - bas * 0.35, 0.95 - bas * 0.55] : [0.35, 0.4, 0.55];
  return { dir, coul, zenith: c.haut.map((v) => v / 255) as V3, horizon: c.bas.map((v) => v / 255) as V3, nuit: c.nuit };
}

/** La boussole en 3D : une rose des vents sur un disque de laiton, vue de derrière, penchée vers l'avant. */
function peindreBoussole(ctx: CanvasRenderingContext2D, cap: number) {
  const W = 168;
  const H = 96;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const cy = 46;
  const R = 66;
  const incl = Math.cos((64 * Math.PI) / 180);
  const P = (a: number, r: number) => {
    const rel = a - cap;
    return [cx + Math.sin(rel) * r, cy - Math.cos(rel) * r * incl] as const;
  };
  // Le flanc du boîtier (un cylindre de laiton), puis le disque.
  const g = ctx.createLinearGradient(0, cy, 0, cy + R * incl + 10);
  g.addColorStop(0, '#8a5a1c');
  g.addColorStop(1, '#3a2408');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8, R + 4, (R + 4) * incl, 0, 0, Math.PI * 2);
  ctx.fill();
  const laiton = ctx.createRadialGradient(cx - 20, cy - 12, 4, cx, cy, R + 6);
  laiton.addColorStop(0, '#f4d47e');
  laiton.addColorStop(1, '#a8701e');
  ctx.fillStyle = laiton;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R + 4, (R + 4) * incl, 0, 0, Math.PI * 2);
  ctx.fill();
  const carte = ctx.createRadialGradient(cx, cy, 2, cx, cy, R);
  carte.addColorStop(0, '#fbf3dc');
  carte.addColorStop(1, '#e6d3a4');
  ctx.fillStyle = carte;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R - 2, (R - 2) * incl, 0, 0, Math.PI * 2);
  ctx.fill();
  // Les graduations.
  ctx.strokeStyle = 'rgba(70,45,15,0.6)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    const [x1, y1] = P(a, R - 3);
    const [x2, y2] = P(a, R - (k % 4 ? 7 : 11));
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  // La rose : seize pointes, du fond vers l'avant (les plus proches par-dessus).
  const pointes: [number, number, number, string, string][] = [];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const long = k % 4 === 0 ? 0.78 : k % 2 === 0 ? 0.55 : 0.36;
    const larg = k % 4 === 0 ? 0.13 : 0.1;
    const nord = k === 0;
    pointes.push([a, long, larg, nord ? '#b3261e' : k % 4 === 0 ? '#2b2b33' : '#6b5a3a', nord ? '#e0574a' : k % 4 === 0 ? '#5a5a66' : '#a8936a']);
  }
  pointes.sort((p, q) => -Math.cos(p[0] - cap) + Math.cos(q[0] - cap));
  for (const [a, long, larg, sombre, clair] of pointes) {
    const pt = P(a, R * long);
    const g1 = P(a - Math.PI / 2, R * larg);
    const g2 = P(a + Math.PI / 2, R * larg);
    const c0 = P(0, 0);
    ctx.fillStyle = sombre;
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.lineTo(g1[0], g1[1]);
    ctx.fill();
    ctx.fillStyle = clair;
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.lineTo(pt[0], pt[1]);
    ctx.lineTo(g2[0], g2[1]);
    ctx.fill();
  }
  // Les lettres, plus petites au loin.
  const lettres: [number, string][] = [
    [0, t('nature.cap.n').charAt(0).toUpperCase()],
    [Math.PI / 2, t('nature.cap.e').charAt(0).toUpperCase()],
    [Math.PI, t('nature.cap.s').charAt(0).toUpperCase()],
    [(3 * Math.PI) / 2, t('nature.cap.o').charAt(0).toUpperCase()],
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [a, l] of lettres) {
    const [x, y] = P(a, R * 0.92);
    const pres = (1 - Math.cos(a - cap)) / 2;
    ctx.font = `700 ${Math.round(9 + pres * 6)}px Georgia, serif`;
    ctx.fillStyle = a === 0 ? '#b3261e' : '#2b2215';
    ctx.fillText(l, x, y);
  }
  // Le pivot, le reflet du verre, la ligne de foi (l'avant du navire).
  ctx.fillStyle = '#c9952e';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 3.2, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  const verre = ctx.createLinearGradient(cx - R, cy - R * incl, cx + R * 0.3, cy + R * incl);
  verre.addColorStop(0, 'rgba(255,255,255,0.45)');
  verre.addColorStop(0.45, 'rgba(255,255,255,0.05)');
  verre.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = verre;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R - 2, (R - 2) * incl, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c24a';
  ctx.strokeStyle = '#6a4210';
  ctx.beginPath();
  ctx.moveTo(cx, cy - (R + 2) * incl - 9);
  ctx.lineTo(cx - 6, cy - (R + 2) * incl - 1);
  ctx.lineTo(cx + 6, cy - (R + 2) * incl - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Un petit pavillon dessiné (pour les listes et la carte). */
function PetitPavillon({ p }: { p: Pavillon }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(36, 24);
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 36; x++) {
        const col = couleurPavillon(p, x / 36, y / 24);
        img.data.set([col[0] * 255, col[1] * 255, col[2] * 255, 255], (y * 36 + x) * 4);
      }
    c.putImageData(img, 0, 0);
  }, [p]);
  return <canvas ref={ref} class="petit-pavillon" width={36} height={24} aria-label={t(`pavillon.${p}`)} />;
}

/** La carte marine de l'étage : les îles aperçues, les maelströms proches, les navires en vue, notre navire. */
function CarteMarine({ nav }: { nav: Navigation }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const S = 300;
    const k = S / COTE_MER;
    const fond = c.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S * 0.75);
    fond.addColorStop(0, '#efe0b8');
    fond.addColorStop(1, '#cdb37a');
    c.fillStyle = fond;
    c.fillRect(0, 0, S, S);
    c.strokeStyle = 'rgba(90,60,20,0.25)';
    c.lineWidth = 0.5;
    for (let i = 1; i < 8; i++) {
      c.beginPath();
      c.moveTo((i * S) / 8, 0);
      c.lineTo((i * S) / 8, S);
      c.moveTo(0, (i * S) / 8);
      c.lineTo(S, (i * S) / 8);
      c.stroke();
    }
    // La carte est centrée sur notre navire (la mer se replie sur elle-même).
    const X = (x: number) => S / 2 + ecart(nav.x, x) * k;
    const Y = (y: number) => S / 2 + ecart(nav.y, y) * k;
    const e = etageDe(nav.graine, nav.etage);
    for (const ile of e.iles) {
      if (!nav.vues.includes(ile.id)) continue;
      c.fillStyle = '#7a8f4a';
      c.strokeStyle = '#4a3a1a';
      c.beginPath();
      c.arc(X(ile.x), Y(ile.y), Math.max(2.5, ile.r * k * 2), 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#3a2a10';
      c.font = 'italic 8px Georgia, serif';
      const px = X(ile.x);
      c.textAlign = px < 60 ? 'left' : px > S - 60 ? 'right' : 'center';
      c.fillText(ile.nom, X(ile.x), Y(ile.y) - 6);
    }
    for (const m of e.maelstroms) {
      if (distanceMer(nav.x, nav.y, m.x, m.y) > 20000) continue;
      c.strokeStyle = '#1f4f7a';
      c.beginPath();
      for (let a = 0; a < 12; a += 0.3) c.lineTo(X(m.x) + Math.cos(a) * a * 0.5, Y(m.y) + Math.sin(a) * a * 0.5);
      c.stroke();
    }
    for (const n of naviresEnVue(nav, new Date())) {
      if (distanceMer(nav.x, nav.y, n.x, n.y) > 12000) continue;
      c.fillStyle = n.suit ? '#2a7a3a' : '#5a3a1a';
      c.beginPath();
      c.arc(X(n.x), Y(n.y), 2, 0, Math.PI * 2);
      c.fill();
    }
    c.save();
    c.translate(S / 2, S / 2);
    c.rotate(nav.cap);
    c.fillStyle = '#b3261e';
    c.beginPath();
    c.moveTo(0, -7);
    c.lineTo(4, 5);
    c.lineTo(-4, 5);
    c.closePath();
    c.fill();
    c.restore();
  }, [nav]);
  return <canvas ref={ref} class="carte-marine" width={300} height={300} aria-label={t('marine.carte')} />;
}

const km = (m: number) => (m >= 10000 ? `${Math.round(m / 1000)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

export function PartieMarine({ initial, onPlonger, onSortir }: { initial: Donjon; onPlonger: (d: Donjon) => void; onSortir: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const boussole = useRef<HTMLCanvasElement>(null);
  const [erreur, setErreur] = useState(false);
  const [carte, setCarte] = useState(false);
  const [message, setMessage] = useState<string>();
  // Ce qui change à chaque image vit dans des refs ; l'affichage se rafraîchit quatre fois par seconde.
  const navRef = useRef<Navigation>(navigationDe(initial));
  const [nav, setNav] = useState(navRef.current);
  const barre = useRef(0);
  const orbite = useRef({ yaw: 0, glisse: false, x: 0, retour: 0 });

  const noter = (evs: Evenement[]) => {
    for (const e of evs) {
      const texte =
        e.sorte === 'terre' ? t('marine.terreEnVue', { ile: e.nom ?? '' }) : e.sorte === 'ile' ? t('marine.mouille', { ile: e.nom ?? '' }) : t('marine.maelstrom', { n: (e.vers ?? 0) + 1 });
      setMessage(texte);
      void noterDonjon(base, `${initial.nom} : ${texte}`, e.sorte === 'terre' ? 'note' : 'lieu');
    }
  };
  const garder = (n: Navigation) => enregistrerDonjon(base, { ...initial, mer: { ...initial.mer!, nav: { ...n, maj: new Date().toISOString() } } });

  // Au retour : le temps a passé, le navire a fait route.
  useEffect(() => {
    const r = rattraper(navRef.current);
    navRef.current = r.nav;
    setNav(r.nav);
    if (r.secondes > 60 && r.nav.allure > 0) setMessage(t('marine.absence', { duree: km((r.secondes * ALLURES[r.nav.allure] * NOEUD) as number) }));
    noter(r.evenements);
    void garder(r.nav);
    const id = setInterval(() => void garder(navRef.current), 5000);
    return () => {
      clearInterval(id);
      void garder(navRef.current);
    };
  }, []);

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: Moteur | undefined;
    try {
      m = armerMoteur(c);
    } catch (e) {
      console.error(e);
    }
    if (!m) {
      setErreur(true);
      return;
    }
    const moteur = m;
    let id = 0;
    let avant = performance.now();
    let affiche = 0;
    // La voilure et l'ancre suivent les ordres, sans hâte ; le sillage se souvient.
    let allureVue = navRef.current.allure;
    let ancre = navRef.current.allure === 0 ? 1 : 0;
    const sillage: { x: number; y: number; t: number; v: number }[] = [];
    const t0 = performance.now();
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) {
        avant = ms;
        return;
      }
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const s = (ms - t0) / 1000;
      const n0 = navRef.current;
      const cible = n0.allure;
      allureVue += Math.sign(cible - allureVue) * Math.min(Math.abs(cible - allureVue), dt / 3.5);
      ancre += cible === 0 && allureVue < 0.15 ? dt / 5 : -dt / 2.5;
      ancre = Math.max(0, Math.min(1, ancre));
      // La vitesse suit la toile : interpolée entre les allures.
      const i0 = Math.floor(allureVue);
      const v = ((ALLURES[i0 as Allure] ?? 0) + ((ALLURES[Math.min(3, i0 + 1) as Allure] ?? 0) - (ALLURES[i0 as Allure] ?? 0)) * (allureVue - i0)) * NOEUD * (ancre > 0.02 ? 0 : 1);
      const r = naviguer(n0, dt * n0.echelle, barre.current, v);
      navRef.current = { ...r.nav, allure: r.evenements.some((e) => e.sorte === 'ile') ? 0 : r.nav.allure };
      if (r.evenements.length) noter(r.evenements);
      const n = navRef.current;
      if (!sillage.length || distanceMer(sillage[0]!.x, sillage[0]!.y, n.x, n.y) > 6 || r.evenements.some((e) => e.sorte === 'maelstrom')) {
        if (r.evenements.some((e) => e.sorte === 'maelstrom')) sillage.length = 0;
        sillage.unshift({ x: n.x, y: n.y, t: s, v: Math.min(1, v / (5 * NOEUD)) });
        if (sillage.length > 16) sillage.pop();
      }
      // La caméra : derrière le navire, ou là où le doigt l'a emmenée (elle revient doucement).
      const o = orbite.current;
      if (!o.glisse && s > o.retour) o.yaw *= Math.pow(0.4, dt);
      const regard = n.cap + o.yaw;
      const fx = Math.sin(regard);
      const fz = -Math.cos(regard);
      const dist = 52;
      const camX = n.x - fx * dist;
      const camZ = n.y - fz * dist;
      // La houle sous le navire : il pilonne, tangue, roule ; il gîte un peu sous la toile et dans les virages.
      const hm = (dx: number, dz: number) => hauteurMer(n.x + dx, n.y + dz, s);
      const sx = Math.sin(n.cap);
      const sz = -Math.cos(n.cap);
      const avantH = hm(sx * 13, sz * 13);
      const arriereH = hm(-sx * 13, -sz * 13);
      const tribH = hm(-sz * 4, sx * 4);
      const babH = hm(sz * 4, -sx * 4);
      const pil = (avantH + arriereH + tribH + babH) / 4;
      const tangage = Math.atan2(avantH - arriereH, 26) * 0.9;
      const roulis = Math.atan2(babH - tribH, 8) * 0.7 + allureVue * 0.025 + barre.current * Math.min(1, v / 2) * 0.05;
      const as = astres(new Date().getHours() + new Date().getMinutes() / 60);
      const e = etageDe(n.graine, n.etage);
      const relX = (x: number) => ecart(camX, x);
      const relZ = (z: number) => ecart(camZ, z);
      const scene: Scene = {
        t: s,
        camH: 15,
        off: [((camX % 2048) + 2048) % 2048, ((camZ % 2048) + 2048) % 2048],
        avant: [fx * dist + fx * 8, 5.5 - 15, fz * dist + fz * 8],
        soleil: as.dir,
        coulSoleil: as.coul,
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: 16000,
        couverture: 0.52,
        moi: { pos: [relX(n.x), pil, relZ(n.y)], cap: n.cap, roulis, tangage, pavillon: n.pavillon, allure: allureVue, ancre, profondeur: 18 },
        autres: naviresEnVue(n, new Date())
          .filter((a) => distanceMer(n.x, n.y, a.x, a.y) < 9000)
          .map((a) => ({ pos: [relX(a.x), hauteurMer(a.x, a.y, s) * 0.8, relZ(a.y)] as V3, cap: a.cap, roulis: Math.sin(s * 0.7 + a.phase) * 0.04, tangage: Math.sin(s * 0.5 + a.phase) * 0.03, pavillon: a.pavillon, allure: a.suit ? allureVue : 3 })),
        iles: e.iles.filter((i) => ileVisible(distanceMer(camX, camZ, i.x, i.y) - i.r, i.h)).map((i) => ({ ile: i, pos: [relX(i.x), 0, relZ(i.y)] as V3 })),
        sillage: sillage.map((p) => [relX(p.x), relZ(p.y), s - p.t, p.v]),
        maelstroms: e.maelstroms.filter((q) => distanceMer(camX, camZ, q.x, q.y) < 6000).map((q) => [relX(q.x), relZ(q.y), 1500, 1]),
      };
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, L, H);
      const b = boussole.current?.getContext('2d');
      if (b) peindreBoussole(b, n.cap);
      if (ms - affiche > 250) {
        affiche = ms;
        setNav(n);
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  // Les ordres : la barre (gardée), la toile, l'échelle du temps, le pavillon.
  const changer = (f: (n: Navigation) => Navigation) => {
    navRef.current = f(navRef.current);
    setNav(navRef.current);
  };
  const toile_ = (d: number) =>
    changer((n) => {
      const a = Math.max(0, Math.min(3, n.allure + d)) as Allure;
      if (a !== n.allure) {
        const texte = a === 0 ? t('marine.ancreJetee') : n.allure === 0 ? t('marine.ancreLevee') : t(`marine.allure.${a}`);
        setMessage(texte);
        if (a === 0 || n.allure === 0) void noterDonjon(base, `${initial.nom} : ${texte}`);
      }
      return { ...n, allure: a };
    });
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') barre.current = -1;
      else if (e.key === 'ArrowRight') barre.current = 1;
      else if (e.key === 'ArrowUp' && !e.repeat) toile_(1);
      else if (e.key === 'ArrowDown' && !e.repeat) toile_(-1);
      else return;
      e.preventDefault();
    };
    const haut = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') barre.current = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
    };
  }, []);
  const tenir = (b: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      barre.current = b;
    },
    onPointerUp: () => (barre.current = 0),
    onPointerLeave: () => (barre.current = 0),
    onPointerCancel: () => (barre.current = 0),
    onContextMenu: (e: Event) => e.preventDefault(),
  });
  const glisser = {
    onPointerDown: (e: PointerEvent) => {
      orbite.current.glisse = true;
      orbite.current.x = e.clientX;
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const o = orbite.current;
      if (!o.glisse) return;
      o.yaw += (e.clientX - o.x) * 0.012;
      o.x = e.clientX;
    },
    onPointerUp: () => {
      orbite.current.glisse = false;
      orbite.current.retour = performance.now() / 1000 + 4;
    },
  };

  const proche = ilePlusProche(nav);
  const voisins = naviresEnVue(nav, new Date())
    .map((n) => ({ ...n, d: distanceMer(nav.x, nav.y, n.x, n.y) }))
    .sort((a, b) => a.d - b.d);
  const aPortee = voisins.find((n) => n.d < PORTEE_VOIX);
  const maelstrom = etageDe(nav.graine, nav.etage).maelstroms.map((m) => ({ m, d: distanceMer(nav.x, nav.y, m.x, m.y) })).find((x) => x.d < 5000);
  const vueIle = proche && nav.vues.includes(proche.ile.id) && ileVisible(proche.plage, proche.ile.h);

  return (
    <section class="ecran donjon marine">
      <h1>{initial.nom}</h1>
      <div class="marine-tete">
        <canvas ref={boussole} class="boussole-3d" width={336} height={192} aria-label={t('marine.boussole', { cap: capDegres(nav.cap) })} />
        <div class="marine-infos">
          <p>
            <strong>{capDegres(nav.cap)}°</strong> · {t('marine.noeuds', { n: ALLURES[nav.allure] })}
          </p>
          <p class="contexte">{t('marine.etage', { n: nav.etage + 1, total: ETAGES_MER })}</p>
          <p class="contexte">{vueIle && proche ? t('marine.ile', { ile: proche.ile.nom, d: km(proche.plage), cap: capDegres(proche.cap) }) : t('marine.horizon')}</p>
        </div>
      </div>
      <div class="cadre-vue marine-cadre" {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={t('marine.vueAria')} />}
        {carte && <CarteMarine nav={nav} />}
        {message && <p class="message-donjon">{message}</p>}
      </div>
      {maelstrom && <p class="carte info">🌀 {t('marine.maelstromProche', { d: km(maelstrom.d), n: maelstrom.m.vers + 1, cap: capDegres(relevement(nav.x, nav.y, maelstrom.m.x, maelstrom.m.y)) })}</p>}
      <div class="marine-commandes">
        <button aria-label={t('marine.babord')} {...tenir(-1)}>
          ↶
        </button>
        <button aria-label={t('marine.hisser')} onClick={() => toile_(1)} disabled={nav.allure === 3}>
          ▲
        </button>
        <button aria-label={nav.allure === 1 ? t('marine.jeterAncre') : t('marine.carguer')} onClick={() => toile_(-1)} disabled={nav.allure === 0}>
          {nav.allure === 1 ? '⚓' : '▼'}
        </button>
        <button aria-label={t('marine.tribord')} {...tenir(1)}>
          ↷
        </button>
      </div>
      <p class="contexte marine-allure">{nav.allure === 0 ? t('marine.aLAncre') : t(`marine.allure.${nav.allure}`)}</p>
      {aPortee && (
        <div class="carte marine-voisin">
          <PetitPavillon p={aPortee.pavillon} />
          <span>
            <strong>{aPortee.nom}</strong> · {t(`pavillon.${aPortee.pavillon}`)} · {km(aPortee.d)}
          </span>
          <Bouton
            discret
            onClick={() => {
              const suit = nav.suiveurs.includes(aPortee.id);
              changer((n) => heler(n, aPortee.id));
              const texte = suit ? t('marine.reprendRoute', { nom: aPortee.nom }) : t('marine.nousSuit', { nom: aPortee.nom });
              setMessage(texte);
              void noterDonjon(base, `${initial.nom} : ${texte}`);
            }}
          >
            {nav.suiveurs.includes(aPortee.id) ? t('marine.laisser') : t('marine.heler')}
          </Bouton>
        </div>
      )}
      {nav.suiveurs.length > 0 && <p class="contexte">{t('marine.suiveurs', { n: nav.suiveurs.length })}</p>}
      <div class="rangee marine-options">
        <button class={carte ? 'choix mini actif' : 'choix mini'} aria-pressed={carte} onClick={() => setCarte(!carte)}>
          {t('marine.carte')}
        </button>
        {ECHELLES.map((e) => (
          <button key={e} class={nav.echelle === e ? 'choix mini actif' : 'choix mini'} onClick={() => changer((n) => ({ ...n, echelle: e as Echelle }))}>
            {e === 1 ? t('marine.tempsReel') : `×${e}`}
          </button>
        ))}
      </div>
      <label class="champ marine-pavillon">
        {t('marine.pavillon')}
        <span class="rangee">
          <PetitPavillon p={nav.pavillon} />
          <select class="saisie" value={nav.pavillon} onChange={(e) => changer((n) => ({ ...n, pavillon: (e.target as HTMLSelectElement).value as Pavillon }))}>
            {PAVILLONS.map((p) => (
              <option key={p} value={p}>
                {t(`pavillon.${p}`)}
              </option>
            ))}
          </select>
        </span>
      </label>
      <div class="rangee">
        {proche && proche.plage < PORTEE_ACCOSTAGE && (
          <Bouton
            onClick={() => {
              const texte = t('marine.accoste', { ile: proche.ile.nom });
              setMessage(texte);
              void noterDonjon(base, `${initial.nom} : ${texte}`, 'lieu');
            }}
          >
            ⛵ {t('marine.accoster')}
          </Bouton>
        )}
        {nav.allure === 0 && (
          <Bouton
            discret
            onClick={async () => {
              const n = { ...navRef.current, plongee: true, maj: new Date().toISOString() };
              const d = await enregistrerDonjon(base, { ...initial, mer: { ...initial.mer!, nav: n } });
              void noterDonjon(base, t('mer.journalPlonge', { nom: initial.nom }), 'lieu');
              onPlonger(d);
            }}
          >
            🤿 {t('marine.plonger')}
          </Bouton>
        )}
        <Bouton
          discret
          icone="retour"
          onClick={async () => {
            await garder(navRef.current);
            onSortir();
          }}
        >
          {t('marine.quitter')}
        </Bouton>
      </div>
    </section>
  );
}
