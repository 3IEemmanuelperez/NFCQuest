// 6.34 : exporter un montage en film. On rejoue le montage sur une toile carrée, à vitesse réelle, et le
// téléphone l'enregistre (image et musique) en MP4 quand il sait le faire. Puis on l'enregistre ou on le partage.
// Rien ne part ailleurs : le fichier naît sur le téléphone.
import { useEffect, useRef, useState } from 'preact/hooks';
import { alphaCarton, alphaLigne, choisirFormat, chronologie, FONDUS, nomDuFichier } from '../domaine/exportFilm';
import { PALETTE_NEON } from '../domaine/filtres';
import { couleurDuPlan, dureeDansMontage, lignesDuGenerique, masques, type Montage, type PlanMontage } from '../domaine/montage';
import { imageAuTemps, type VideoFiche } from '../domaine/videos';
import { t } from '../i18n';
import { Bouton } from './commun';
import { contexte } from './intemperies';
import { peindreDemo } from './demoQuest';
import { peindreMasquesHub } from './hub';
import { glissement } from '../domaine/hub';
import { LAMES, rayonIris, transitionAuTemps, zoomA } from '../domaine/transitions';
import { sousTitreAffiche } from '../domaine/sousTitres';
import { aDesBandes, bandesDe, effetsDe } from '../domaine/effets';
import { appliquerEffets } from './effets';

/** 6.37 : la toile où l'on peint le plan noir du HUB avant de le poser sur l'image. */
let toileMasque: HTMLCanvasElement | undefined;
let toilePlanAvant: HTMLCanvasElement | undefined;
function toileAvant(): HTMLCanvasElement {
  if (!toilePlanAvant) {
    toilePlanAvant = document.createElement('canvas');
    toilePlanAvant.width = COTE;
    toilePlanAvant.height = COTE;
  }
  return toilePlanAvant;
}
function masqueHub(): HTMLCanvasElement {
  if (!toileMasque) {
    toileMasque = document.createElement('canvas');
    toileMasque.width = COTE;
    toileMasque.height = COTE;
  }
  return toileMasque;
}
import { cle, preparer, type Pret } from './montagePrets';

const COTE = 720;
const FPS = 30;
const SERIF = '"Cinzel", "Palatino Linotype", Palatino, Georgia, serif';

/** Un média prêt à peindre : une image, ou les images d'une vidéo. */
interface Peint {
  image?: ImageBitmap;
  video?: { images: ImageBitmap[]; fiche: VideoFiche };
}
interface PlanPeint {
  plan: PlanMontage;
  a: Peint;
  b?: Peint;
  /** La lente dérive d'une photo seule (comme dans le Songe). */
  derive: { x0: number; y0: number; s0: number; x1: number; y1: number; s1: number };
}

async function peindre(p: Pret): Promise<Peint> {
  const decoder = (d: ArrayBuffer) => createImageBitmap(new Blob([d], { type: 'image/jpeg' }));
  if (p.video) {
    const images: ImageBitmap[] = [];
    for (const im of p.video.images) images.push(await decoder(im));
    return { video: { images, fiche: p.video } };
  }
  if (p.url) return { image: await createImageBitmap(await (await fetch(p.url)).blob()) };
  return {};
}

const fermer = (p?: Peint) => {
  p?.image?.close();
  p?.video?.images.forEach((i) => i.close());
};

/** Poser une image en la faisant remplir le carré (comme object-fit: cover), avec un zoom et un décalage. */
function couvrir(x: CanvasRenderingContext2D, im: CanvasImageSource & { width: number; height: number }, s = 1, dx = 0, dy = 0) {
  const r = Math.max(COTE / im.width, COTE / im.height) * s;
  const w = im.width * r;
  const h = im.height * r;
  x.drawImage(im, (COTE - w) / 2 + (dx / 100) * COTE, (COTE - h) / 2 + (dy / 100) * COTE, w, h);
}

/** Peindre un média au temps `tl` de son plan ; `u` (0→1) fait avancer la dérive d'une photo. */
function peindreMedia(x: CanvasRenderingContext2D, m: Peint, tl: number, u: number, d?: PlanPeint['derive']) {
  if (m.video) {
    const f = m.video.fiche;
    const { a, b, w } = imageAuTemps(tl, m.video.images.length, f.fps, f.boucle === 'non' ? 'simple' : f.boucle, f.fondu);
    couvrir(x, m.video.images[a]!);
    if (b !== undefined && w > 0) {
      x.save();
      x.globalAlpha *= w;
      couvrir(x, m.video.images[b]!);
      x.restore();
    }
  } else if (m.image) {
    if (d) couvrir(x, m.image, d.s0 + (d.s1 - d.s0) * u, d.x0 + (d.x1 - d.x0) * u, d.y0 + (d.y1 - d.y0) * u);
    else couvrir(x, m.image);
  }
}

function polygone(x: CanvasRenderingContext2D, pts: [number, number][]) {
  x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.closePath();
}

/** Les points (en pixels) d'un masque de découpe, depuis ses pourcentages « polygon(…) ». */
function points(clip: string): [number, number][] {
  return clip
    .replace(/^polygon\(|\)$/g, '')
    .split(',')
    .map((c) => c.trim().split(/\s+/).map((v) => (parseFloat(v) / 100) * COTE) as [number, number]);
}

/** Peindre un plan entier au temps `tl` (il dure `d`). */
function peindrePlan(x: CanvasRenderingContext2D, p: PlanPeint, k: number, tl: number, d: number, legendes: boolean) {
  const u = Math.max(0, Math.min(1, tl / Math.max(d, 0.1)));
  const hub = p.plan.filtre === 'neon';
  const couleur = PALETTE_NEON[couleurDuPlan(k) % PALETTE_NEON.length]!;
  if (hub) {
    // 6.37 : le HUB effect. Derrière, l'image filtrée en plein cadre qui glisse lentement ; devant, le plan noir
    // et ses cases, des masques qui s'ouvrent puis se referment.
    x.save();
    x.fillStyle = '#000';
    x.fillRect(0, 0, COTE, COTE);
    const g = glissement(u, k);
    x.save();
    x.translate(COTE / 2 + g.dx * COTE, COTE / 2 + g.dy * COTE);
    x.scale(g.s, g.s);
    x.translate(-COTE / 2, -COTE / 2);
    if (p.b && p.plan.second) {
      const { a: ma, b: mb } = masques(p.plan.decoupe ?? 'diagonale');
      for (const [clip, media] of [[ma, p.a], [mb, p.b]] as const) {
        x.save();
        polygone(x, points(clip));
        x.clip();
        peindreMedia(x, media, tl, u);
        x.restore();
      }
    } else peindreMedia(x, p.a, tl, u);
    x.restore();
    const m = masqueHub();
    const mx = m.getContext('2d')!;
    mx.clearRect(0, 0, COTE, COTE);
    peindreMasquesHub(mx, COTE, COTE, tl, d, k, couleur);
    x.drawImage(m, 0, 0);
    x.restore();
  } else {
    x.save();
    x.fillStyle = '#0b0a10';
    x.fillRect(0, 0, COTE, COTE);
    x.save();
    polygone(x, [[0, 0], [COTE, 0], [COTE, COTE], [0, COTE]]);
    x.clip();
    if (p.b && p.plan.second) {
      const { a: ma, b: mb, ligne } = masques(p.plan.decoupe ?? 'diagonale');
      for (const [clip, media] of [[ma, p.a], [mb, p.b]] as const) {
        x.save();
        polygone(x, points(clip));
        x.clip();
        peindreMedia(x, media, tl, u);
        x.restore();
      }
      x.strokeStyle = 'rgba(242, 230, 200, 0.9)';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo((ligne[0] / 100) * COTE, (ligne[1] / 100) * COTE);
      x.lineTo((ligne[2] / 100) * COTE, (ligne[3] / 100) * COTE);
      x.stroke();
    } else peindreMedia(x, p.a, tl, u, p.a.image ? p.derive : undefined);
    // La vignette, comme au Songe.
    const g = x.createRadialGradient(COTE / 2, COTE / 2, COTE * 0.35, COTE / 2, COTE / 2, COTE * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    x.fillStyle = g;
    x.fillRect(0, 0, COTE, COTE);
    x.restore();
    x.restore();
  }
  // 6.64 : les effets du plan (teintes, Polaroïd, vignette, cinéma muet).
  appliquerEffets(x, COTE, COTE, effetsDe(p.plan), tl, aDesBandes(p.plan) ? bandesDe(p.plan) : undefined);
  // 6.35 : le Démo Quest effect, ses bordures de rasters et son texte qui défile.
  if (p.plan.filtre === 'demo') peindreDemo(x, COTE, COTE, tl, (p.plan.scroll ?? '').replace(/\s+/g, ' '));
  if (legendes) {
    x.save();
    x.font = `italic 28px ${SERIF}`;
    x.textAlign = 'center';
    x.fillStyle = '#f2e6c8';
    x.shadowColor = 'rgba(0,0,0,0.8)';
    x.shadowBlur = 8;
    x.fillText(p.b && p.plan.second ? `${p.plan.nom} · ${p.plan.second.nom}` : p.plan.nom, COTE / 2, COTE - 40);
    x.restore();
  }
}

/** 6.46 : la toile où l'on peint un plan en transition, avant de le poser avec son effet. */
let toileEnTransition: HTMLCanvasElement | undefined;
function toileTransition(): HTMLCanvasElement {
  if (!toileEnTransition) {
    toileEnTransition = document.createElement('canvas');
    toileEnTransition.width = COTE;
    toileEnTransition.height = COTE;
  }
  return toileEnTransition;
}

/** 6.46 : un plan, avec sa transition d'entrée ou de sortie quand elle est à l'œuvre. */
function peindrePlanEnTransition(x: CanvasRenderingContext2D, p: PlanPeint, k: number, tl: number, d: number, legendes: boolean) {
  const tr = transitionAuTemps(p.plan, tl, d);
  if (!tr) return peindrePlan(x, p, k, tl, d, legendes);
  const { sorte, v } = tr;
  const c = toileTransition();
  const cx = c.getContext('2d')!;
  cx.clearRect(0, 0, COTE, COTE);
  peindrePlan(cx, p, k, Math.min(tl, d), d, legendes);
  x.save();
  if (sorte === 'noir' || sorte === 'blanc') {
    x.drawImage(c, 0, 0);
    x.fillStyle = sorte === 'noir' ? `rgba(0,0,0,${1 - v})` : `rgba(255,255,255,${1 - v})`;
    x.fillRect(0, 0, COTE, COTE);
  } else if (sorte === 'zoom') {
    const z = zoomA(v);
    x.globalAlpha *= z.a;
    x.translate(COTE / 2, COTE / 2);
    x.scale(z.s, z.s);
    x.translate(-COTE / 2, -COTE / 2);
    x.drawImage(c, 0, 0);
  } else {
    x.beginPath();
    if (sorte === 'volet') x.rect(0, 0, v * COTE, COTE);
    else if (sorte === 'iris') x.arc(COTE / 2, COTE / 2, rayonIris(v) * COTE, 0, Math.PI * 2);
    else for (let i = 0; i < LAMES; i++) x.rect(0, (i * COTE) / LAMES, COTE, (v * COTE) / LAMES);
    x.clip();
    x.drawImage(c, 0, 0);
  }
  x.restore();
}

/** 6.51 : couper un texte en lignes qui tiennent dans une largeur (en respectant les retours à la ligne). */
function lignesDe(x: CanvasRenderingContext2D, texte: string, largeur: number): string[] {
  const out: string[] = [];
  for (const para of texte.split('\n')) {
    let ligne = '';
    for (const mot of para.split(/\s+/).filter(Boolean)) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (x.measureText(essai).width <= largeur || !ligne) ligne = essai;
      else {
        out.push(ligne);
        ligne = mot;
      }
    }
    out.push(ligne);
  }
  return out;
}

/** 6.51 : un sous-titre en bas de l'image, dans la police de Questaria, sur un voile sombre, en fondu. */
function peindreSousTitre(x: CanvasRenderingContext2D, texte: string, alpha: number) {
  if (alpha <= 0) return;
  x.save();
  x.globalAlpha = alpha;
  // Plus il y a de lignes, plus la lettre se fait petite (600 caractères tiennent dans le bas de l'image).
  let taille = 34;
  let lignes: string[] = [];
  for (; taille >= 18; taille -= 2) {
    x.font = `${taille}px ${SERIF}`;
    lignes = lignesDe(x, texte, COTE * 0.86);
    if (lignes.length * taille * 1.3 <= COTE * 0.42) break;
  }
  const h = taille * 1.3;
  const bas = COTE * 0.94;
  const haut = bas - lignes.length * h;
  const g = x.createLinearGradient(0, haut - 40, 0, COTE);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0.7)');
  x.fillStyle = g;
  x.fillRect(0, haut - 40, COTE, COTE - haut + 40);
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.shadowColor = 'rgba(0,0,0,0.9)';
  x.shadowBlur = 6;
  x.fillStyle = '#f3e6c8';
  lignes.forEach((l, i) => x.fillText(l, COTE / 2, haut + (i + 0.8) * h));
  x.restore();
}

/**
 * 6.53 : l'action d'un combat vivant, ligne après ligne : en haut de l'image sur un voile sombre, ou seule
 * au milieu d'un carton.
 */
function peindreAction(x: CanvasRenderingContext2D, lignes: string[], carton: boolean, tl: number) {
  x.save();
  const taille = carton ? 36 : 30;
  x.font = `${taille}px ${SERIF}`;
  const coupees = lignes.map((l) => lignesDe(x, l, COTE * 0.86));
  const h = taille * 1.3;
  const n = coupees.reduce((s, l) => s + l.length, 0) + (lignes.length - 1) * 0.4;
  const haut = carton ? COTE / 2 - (n * h) / 2 : COTE * 0.06;
  if (!carton) {
    const g = x.createLinearGradient(0, 0, 0, haut + n * h + 50);
    g.addColorStop(0, 'rgba(0,0,0,0.7)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalAlpha = Math.min(1, tl / 0.4);
    x.fillStyle = g;
    x.fillRect(0, 0, COTE, haut + n * h + 50);
  }
  x.textAlign = 'center';
  x.shadowColor = 'rgba(0,0,0,0.9)';
  x.shadowBlur = 6;
  let y = haut;
  coupees.forEach((morceaux, i) => {
    x.globalAlpha = Math.max(0, Math.min(1, (tl - 0.25 - i * 0.6) / 0.5));
    x.fillStyle = i === 0 ? '#f0cd5e' : '#f3e6c8';
    for (const m of morceaux) {
      y += h;
      x.fillText(m, COTE / 2, y - h * 0.25);
    }
    y += h * 0.4;
  });
  x.restore();
}

/** Le carton du début, posé sur le premier plan : chaque ligne apparaît lentement. */
function peindreCarton(x: CanvasRenderingContext2D, lignes: { role: string; nom: string }[], tl: number) {
  const a = alphaCarton(tl, lignes.length);
  if (a <= 0) return;
  x.save();
  x.globalAlpha = a;
  const g = x.createLinearGradient(0, COTE * 0.2, 0, COTE * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, COTE, COTE);
  x.textAlign = 'center';
  x.shadowColor = 'rgba(0,0,0,0.85)';
  x.shadowBlur = 10;
  const pas = 96;
  const y0 = COTE / 2 - ((lignes.length - 1) * pas) / 2;
  lignes.forEach((l, i) => {
    const al = alphaLigne(tl, i);
    if (al <= 0) return;
    const y = y0 + i * pas + (1 - al) * 12;
    x.globalAlpha = a * al;
    if (l.role) {
      x.font = `italic 26px ${SERIF}`;
      x.fillStyle = '#e9dcc0';
      x.fillText(l.role, COTE / 2, y - 18);
    }
    x.font = `40px ${SERIF}`;
    x.fillStyle = '#f0cd5e';
    x.fillText(l.nom, COTE / 2, y + 26, COTE - 60);
  });
  x.restore();
}

type Etat = { quoi: 'preparation'; p: number } | { quoi: 'film'; p: number } | { quoi: 'pret'; fichier: File; url: string } | { quoi: 'erreur'; texte: string };

export function ExportFilm({ m, videos, onFin }: { m: Montage; videos: Map<string, VideoFiche>; onFin: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [etat, setEtat] = useState<Etat>({ quoi: 'preparation', p: 0 });
  const arret = useRef(false);

  useEffect(() => {
    let urlFinale: string | undefined;
    const peints: PlanPeint[] = [];
    const urls: string[] = [];
    let veille: { release: () => Promise<void> } | undefined;
    let source: AudioBufferSourceNode | undefined;
    (async () => {
      const format = typeof MediaRecorder === 'undefined' ? undefined : choisirFormat((f) => MediaRecorder.isTypeSupported(f));
      const c = toile.current;
      if (!format || !c || !('captureStream' in c)) return setEtat({ quoi: 'erreur', texte: t('montage.export.impossible') });
      // Tout préparer d'abord (filtres et images décodées).
      for (const [i, plan] of m.plans.entries()) {
        const neon = plan.filtre === 'neon' ? couleurDuPlan(i) : undefined;
        const pa = plan.carton ? {} : await preparer(plan, videos, neon);
        const pb = plan.second ? await preparer(plan.second, videos, neon) : undefined;
        for (const x of [pa, pb]) if (x?.url) urls.push(x.url);
        const r = Math.random;
        peints.push({
          plan,
          a: await peindre(pa),
          ...(pb ? { b: await peindre(pb) } : {}),
          derive: { x0: (r() - 0.5) * 8, y0: (r() - 0.5) * 8, s0: 1.02 + r() * 0.06, x1: (r() - 0.5) * 8, y1: (r() - 0.5) * 8, s1: 1.14 + r() * 0.1 },
        });
        if (arret.current) return;
        setEtat({ quoi: 'preparation', p: (i + 1) / m.plans.length });
      }
      const durees = peints.map((p, i) => dureeDansMontage(m, i, p.plan.sorte === 'video' ? videos.get(cle(p.plan)) : undefined));
      const { plans, finImages, total } = chronologie(durees);
      const lignes = lignesDuGenerique(m);
      const x = c.getContext('2d')!;
      const flux = c.captureStream(FPS);
      // La musique : vers l'enregistrement seulement (le film reste muet à l'écran pendant l'export).
      if (m.musique) {
        const a = contexte();
        if (a) {
          try {
            const tampon = await a.decodeAudioData(m.musique.donnees.slice(0));
            const dest = a.createMediaStreamDestination();
            source = a.createBufferSource();
            source.buffer = tampon;
            source.loop = true;
            const gain = a.createGain();
            const t0 = a.currentTime + 0.05;
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(0.8, t0 + 1.5);
            gain.gain.setValueAtTime(0.8, t0 + Math.max(1.6, finImages - 0.6));
            gain.gain.linearRampToValueAtTime(0.0001, t0 + Math.max(2, finImages + 1.8));
            source.connect(gain).connect(dest);
            source.start(t0);
            dest.stream.getAudioTracks().forEach((p) => flux.addTrack(p));
          } catch {
            /* sans musique, tant pis */
          }
        }
      }
      try {
        veille = await (navigator as any).wakeLock?.request('screen');
      } catch {
        /* l'écran pourra s'éteindre : on l'a dit */
      }
      const morceaux: Blob[] = [];
      const enreg = new MediaRecorder(flux, { mimeType: format, videoBitsPerSecond: 6_000_000 });
      enreg.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
      const fini = new Promise<void>((ok) => (enreg.onstop = () => ok()));
      enreg.start(1000);
      const depart = performance.now();
      await new Promise<void>((ok) => {
        const image = () => {
          if (arret.current) return ok();
          const tt = (performance.now() - depart) / 1000;
          x.fillStyle = '#000';
          x.fillRect(0, 0, COTE, COTE);
          const k = plans.findIndex((p) => tt < p.fin);
          if (k >= 0) {
            const p = plans[k]!;
            peindrePlanEnTransition(x, peints[k]!, k, tt - p.debut, p.fin - p.debut, m.legendes);
            if (k === 0 && lignes.length) peindreCarton(x, lignes, tt);
            // L'enchaînement : le plan d'avant s'efface par-dessus.
            const dans = tt - p.debut;
            if (k > 0 && dans < FONDUS.enchaine) {
              const q = plans[k - 1]!;
              // 6.37 : peint à part, puis posé d'un seul geste (sinon ses couches transparentes se mélangent).
              const avant = toileAvant();
              const ax = avant.getContext('2d')!;
              ax.clearRect(0, 0, COTE, COTE);
              peindrePlanEnTransition(ax, peints[k - 1]!, k - 1, tt - q.debut, q.fin - q.debut, m.legendes);
              x.save();
              x.globalAlpha = 1 - dans / FONDUS.enchaine;
              x.drawImage(avant, 0, 0);
              x.restore();
            }
            // 6.51 : les sous-titres du plan, par-dessus l'enchaînement.
            const sts = peints[k]!.plan.sousTitres;
            const st = sts?.length ? sousTitreAffiche(sts, tt - p.debut, p.fin - p.debut) : undefined;
            if (st) peindreSousTitre(x, st.texte, st.alpha);
            // 6.53 : l'action d'un combat vivant.
            const act = peints[k]!.plan.action;
            if (act?.length) peindreAction(x, act, !!peints[k]!.plan.carton, tt - p.debut);
          }
          // L'ouverture au noir, la fermeture au noir, puis « Fin ».
          const noir = Math.max(tt < FONDUS.ouverture ? 1 - tt / FONDUS.ouverture : 0, tt > finImages - FONDUS.fermeture ? Math.min(1, (tt - (finImages - FONDUS.fermeture)) / FONDUS.fermeture) : 0);
          if (noir > 0) {
            x.fillStyle = `rgba(0,0,0,${noir})`;
            x.fillRect(0, 0, COTE, COTE);
          }
          if (tt > finImages) {
            const f = tt - finImages;
            x.save();
            x.globalAlpha = Math.min(1, f / 0.6, (FONDUS.fin - f) / 0.6);
            x.font = `44px ${SERIF}`;
            x.textAlign = 'center';
            x.fillStyle = '#f2e6c8';
            x.fillText(t('montage.fin'), COTE / 2, COTE / 2 + 14);
            x.restore();
          }
          setEtat((e) => (e.quoi === 'film' && Math.floor(e.p * 100) === Math.floor((tt / total) * 100) ? e : { quoi: 'film', p: Math.min(1, tt / total) }));
          if (tt >= total) return ok();
          requestAnimationFrame(image);
        };
        requestAnimationFrame(image);
      });
      enreg.stop();
      await fini;
      try {
        source?.stop();
      } catch {
        /* déjà arrêtée */
      }
      if (arret.current) return;
      const fichier = new File(morceaux, nomDuFichier(m.nom, format), { type: format.split(';')[0]! });
      urlFinale = URL.createObjectURL(fichier);
      setEtat({ quoi: 'pret', fichier, url: urlFinale });
    })().catch(() => setEtat({ quoi: 'erreur', texte: t('montage.export.rate') }));
    return () => {
      arret.current = true;
      try {
        source?.stop();
      } catch {
        /* déjà arrêtée */
      }
      void veille?.release().catch(() => undefined);
      peints.forEach((p) => (fermer(p.a), fermer(p.b)));
      urls.forEach((u) => URL.revokeObjectURL(u));
      if (urlFinale) URL.revokeObjectURL(urlFinale);
    };
  }, []);

  const partager = async (f: File) => {
    try {
      await navigator.share({ files: [f], title: m.nom });
    } catch {
      /* annulé */
    }
  };
  const peutPartager = (f: File) => {
    try {
      return Boolean(navigator.canShare?.({ files: [f] }));
    } catch {
      return false;
    }
  };

  return (
    <section class="editeur-songe export-film">
      <h1>{t('montage.export.titre')}</h1>
      <p class="contexte">{m.nom}</p>
      <canvas ref={toile} width={COTE} height={COTE} class="export-toile" hidden={etat.quoi === 'erreur'} />
      {etat.quoi === 'preparation' && <p class="contexte">{t('montage.preparation', { p: Math.round(etat.p * 100) })}</p>}
      {etat.quoi === 'film' && (
        <>
          <div class="export-barre" role="progressbar" aria-valuenow={Math.round(etat.p * 100)} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${etat.p * 100}%` }} />
          </div>
          <p class="contexte">{t('montage.export.enCours', { p: Math.round(etat.p * 100) })}</p>
        </>
      )}
      {etat.quoi === 'pret' && (
        <>
          <p class="contexte">{t('montage.export.pret', { fichier: etat.fichier.name })}</p>
          <div class="rangee">
            {peutPartager(etat.fichier) && (
              <Bouton icone="noter" onClick={() => void partager(etat.fichier)}>
                {t('montage.export.partager')}
              </Bouton>
            )}
            <a class="bouton discret" href={etat.url} download={etat.fichier.name}>
              {t('montage.export.telecharger')}
            </a>
          </div>
        </>
      )}
      {etat.quoi === 'erreur' && <p class="contexte">{etat.texte}</p>}
      <div class="rangee">
        <Bouton discret onClick={onFin}>
          {etat.quoi === 'pret' || etat.quoi === 'erreur' ? t('commun.fermer') : t('commun.annuler')}
        </Bouton>
      </div>
    </section>
  );
}
