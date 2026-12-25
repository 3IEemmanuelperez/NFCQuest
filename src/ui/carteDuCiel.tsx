// 6.88 : la carte du ciel de maintenant, telle qu'on la verrait couché sur le dos, la tête au nord : le zénith au
// centre, l'horizon au bord (le nord en haut, l'est à gauche). Les étoiles et les planètes, la lune avec sa phase,
// la Voie lactée ; les constellations de Questaria tracées en or (toucher l'une d'elles raconte sa légende), et, sur
// demande, les tracés et noms réels des 88 constellations.
import { useEffect, useRef, useState } from 'preact/hooks';
import { azimutDe, hauteurDe, type V3 } from '../domaine/astronomie';
import { calculerCiel, CONSTELLATIONS, directionDans, GUET, lieuDe, type CielReel, type IdConstellation } from '../domaine/cielReel';
import { changerReglage } from '../domaine/reglages';
import { CENTRES, NOMS_CONSTELLATIONS, TRACES } from '../donnees/ciel';
import { langue as langueCourante, t } from '../i18n';
import { useReglages } from './reglages';

const TAILLE = 680;

/** Le nom de la phase de la lune (huit moments). */
export function nomPhase(phase: number): string {
  const i = Math.round(phase * 8) % 8;
  return t(`ciel.phase.${i}` as 'ciel.phase.0');
}

export function CarteDuCiel({ onFermer, onCarte }: { onFermer: () => void; onCarte?: () => void }) {
  const r = useReglages();
  const toile = useRef<HTMLCanvasElement>(null);
  const [c, setC] = useState<CielReel>(() => calculerCiel(new Date(), lieuDe(r.cielLieu)));
  const [legende, setLegende] = useState<IdConstellation>();
  const reperes = useRef<{ id: IdConstellation; x: number; y: number }[]>([]);

  // Le ciel tourne : on le recalcule toutes les trente secondes.
  useEffect(() => {
    const id = setInterval(() => setC(calculerCiel(new Date(), lieuDe(r.cielLieu))), 30000);
    setC(calculerCiel(new Date(), lieuDe(r.cielLieu)));
    return () => clearInterval(id);
  }, [r.cielLieu]);

  useEffect(() => {
    const g = toile.current?.getContext('2d');
    if (!g) return;
    reperes.current = dessinerCarte(g, c, r.cielNomsReels, legende);
  }, [c, r.cielNomsReels, legende]);

  const toucher = (e: MouseEvent) => {
    const el = toile.current!;
    const b = el.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * TAILLE;
    const y = ((e.clientY - b.top) / b.height) * TAILLE;
    let best: IdConstellation | undefined;
    let bd = 70;
    for (const p of reperes.current) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) (bd = d), (best = p.id);
    }
    setLegende(best === legende ? undefined : best);
  };

  const jour = c.hauteurSoleil > -6;
  const l = c.lieu;
  return (
    <div class="carte-mer-plein carte-ciel" role="dialog" aria-label={t('ciel.titre')}>
      <div class="carte-mer-haut">
        <strong>✶ {t('ciel.titre')}</strong>
        <span class="rangee">
          {onCarte && (
            <button class="choix mini" onClick={onCarte}>
              🗺️ {t('nature.carte')}
            </button>
          )}
          <button class="choix mini" onClick={onFermer} aria-label={t('commun.fermer')}>
            ✕
          </button>
        </span>
      </div>
      <p class="contexte carte-ciel-info">
        {c.date.toLocaleString(langueCourante(), { weekday: 'long', hour: '2-digit', minute: '2-digit' })} · {Math.abs(l.lat).toFixed(1)}° {l.lat >= 0 ? 'N' : 'S'} · 🌙 {nomPhase(c.phase)} ({Math.round(c.eclairee * 100)} %)
      </p>
      {jour && <p class="contexte carte-ciel-info">{t(c.hauteurSoleil > 0 ? 'ciel.jour' : 'ciel.crepuscule')}</p>}
      <canvas ref={toile} class="carte-ciel-toile" width={TAILLE} height={TAILLE} onClick={toucher} role="img" aria-label={t('ciel.titre')} />
      {legende ? (
        <div class="carte carte-ciel-legende">
          <p class="meteo-titre">✶ {t(`ciel.constellation.${legende}` as 'ciel.constellation.chariot')}</p>
          <p>{t(`ciel.legende.${legende}` as 'ciel.legende.chariot')}</p>
          <p class="contexte">
            <em>{t(`ciel.repere.${legende}` as 'ciel.repere.chariot')}</em>
          </p>
        </div>
      ) : (
        <p class="contexte carte-ciel-info">{t('ciel.aide')}</p>
      )}
      <label class="case">
        <input type="checkbox" checked={r.cielNomsReels} onChange={(e) => changerReglage('cielNomsReels', (e.target as HTMLInputElement).checked)} />
        {t('reglages.cielNomsReels')}
      </label>
    </div>
  );
}

/** Dessine la carte ; rend où écrire le nom de chaque constellation de Questaria (pour les toucher). */
function dessinerCarte(g: CanvasRenderingContext2D, c: CielReel, reels: boolean, choisie?: IdConstellation) {
  const T = TAILLE;
  const R = T / 2 - 34;
  const cx = T / 2;
  const cy = T / 2;
  // Projection azimutale équidistante, vue d'en dessous : le nord en haut, l'est à gauche.
  const proj = (v: V3): [number, number] | undefined => {
    const h = hauteurDe(v);
    if (h < -1) return undefined;
    const rr = ((90 - h) / 90) * R;
    const a = (azimutDe(v) * Math.PI) / 180;
    return [cx - Math.sin(a) * rr, cy - Math.cos(a) * rr];
  };
  const jour = Math.max(0, Math.min(1, (c.hauteurSoleil + 8) / 10));
  g.clearRect(0, 0, T, T);
  // Le fond : la nuit, ou le bleu du jour.
  const fond = g.createRadialGradient(cx, cy, 0, cx, cy, R);
  fond.addColorStop(0, `rgb(${8 + jour * 60}, ${12 + jour * 110}, ${30 + jour * 170})`);
  fond.addColorStop(1, `rgb(${20 + jour * 120}, ${28 + jour * 150}, ${60 + jour * 170})`);
  g.fillStyle = fond;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.clip();
  // Les cercles de hauteur (30°, 60°) et les grandes directions.
  g.strokeStyle = 'rgba(160, 190, 255, 0.16)';
  g.lineWidth = 1;
  for (const h of [30, 60]) {
    g.beginPath();
    g.arc(cx, cy, ((90 - h) / 90) * R, 0, Math.PI * 2);
    g.stroke();
  }
  // La Voie lactée : une large écharpe le long de l'équateur galactique.
  if (jour < 0.9) {
    const p = c.galaxie;
    const u = norm(cross(p, Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const w = cross(p, u);
    g.strokeStyle = `rgba(190, 200, 255, ${0.07 * (1 - jour)})`;
    g.lineCap = 'round';
    for (const larg of [46, 26, 12]) {
      g.lineWidth = larg;
      g.beginPath();
      let premier = true;
      for (let k = 0; k <= 180; k++) {
        const a = (k / 180) * Math.PI * 2;
        const v: V3 = [u[0] * Math.cos(a) + w[0] * Math.sin(a), u[1] * Math.cos(a) + w[1] * Math.sin(a), u[2] * Math.cos(a) + w[2] * Math.sin(a)];
        const q = proj(v);
        if (!q) {
          premier = true;
          continue;
        }
        if (premier) g.moveTo(q[0], q[1]);
        else g.lineTo(q[0], q[1]);
        premier = false;
      }
      g.stroke();
    }
  }
  // Les tracés : les 88 constellations (si demandé), puis celles de Questaria.
  const tracer = (traces: number[][][], style: string, largeur: number) => {
    g.strokeStyle = style;
    g.lineWidth = largeur;
    for (const ligne of traces) {
      g.beginPath();
      let premier = true;
      for (const [ra, dec] of ligne) {
        const q = proj(directionDans(c, ra! / 100, dec! / 100));
        if (!q) {
          premier = true;
          continue;
        }
        if (premier) g.moveTo(q[0], q[1]);
        else g.lineTo(q[0], q[1]);
        premier = false;
      }
      g.stroke();
    }
  };
  const lang = langueCourante() as 'fr' | 'en' | 'es' | 'ja';
  if (reels) {
    for (const tr of Object.values(TRACES)) tracer(tr, 'rgba(120, 170, 255, 0.35)', 1);
    g.fillStyle = 'rgba(150, 190, 255, 0.75)';
    g.font = '13px system-ui, sans-serif';
    g.textAlign = 'center';
    for (const [id, [ra, dec]] of Object.entries(CENTRES)) {
      const q = proj(directionDans(c, ra! / 100, dec! / 100));
      const n = NOMS_CONSTELLATIONS[id];
      if (q && n) g.fillText(n[lang] ?? n.la, q[0], q[1]);
    }
  }
  const reperes: { id: IdConstellation; x: number; y: number }[] = [];
  for (const k of CONSTELLATIONS) {
    tracer(k.traces, k.id === choisie ? 'rgba(255, 215, 120, 0.95)' : 'rgba(230, 185, 90, 0.6)', k.id === choisie ? 2.4 : 1.6);
  }
  // Les étoiles.
  const e = c.etoiles;
  for (let i = 0; i < e.length; i += 7) {
    const q = proj([e[i]!, e[i + 1]!, e[i + 2]!]);
    if (!q) continue;
    const mag = e[i + 3]!;
    const rr = Math.max(0.6, (5.3 - mag) * 0.85);
    g.fillStyle = `rgba(${Math.round(255 * e[i + 4]!)}, ${Math.round(255 * e[i + 5]!)}, ${Math.round(255 * e[i + 6]!)}, ${Math.max(0.25, 1 - jour * 0.6)})`;
    g.beginPath();
    g.arc(q[0], q[1], rr, 0, Math.PI * 2);
    g.fill();
  }
  // L'Étoile du Guet, entourée.
  const gq = proj(directionDans(c, GUET.ra, GUET.dec));
  if (gq) {
    g.strokeStyle = 'rgba(255, 215, 120, 0.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(gq[0], gq[1], 7, 0, Math.PI * 2);
    g.stroke();
  }
  // Les noms de Questaria (au centre de chaque tracé).
  g.font = 'bold 15px Georgia, serif';
  g.textAlign = 'center';
  for (const k of CONSTELLATIONS) {
    const pts = k.traces.flat().map(([ra, dec]) => proj(directionDans(c, ra! / 100, dec! / 100))).filter((q): q is [number, number] => !!q);
    if (pts.length < 2) continue;
    const x = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    const y = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    reperes.push({ id: k.id, x, y });
    g.fillStyle = 'rgba(255, 222, 150, 0.95)';
    g.fillText(t(`ciel.constellation.${k.id}` as 'ciel.constellation.chariot'), x, y + 22);
  }
  // Les planètes.
  g.font = '12px system-ui, sans-serif';
  for (const p of c.planetes) {
    const q = proj(p.dir);
    if (!q) continue;
    g.fillStyle = p.id === 'mars' ? '#ffb080' : '#fff4d8';
    g.beginPath();
    g.arc(q[0], q[1], Math.max(2.2, 3.4 - p.mag * 0.6), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 244, 216, 0.85)';
    g.fillText(t(`ciel.planete.${p.id}` as 'ciel.planete.venus'), q[0], q[1] - 9);
  }
  // Le soleil, s'il est levé.
  const sq = proj(c.soleil);
  if (sq) {
    g.fillStyle = '#ffe58a';
    g.beginPath();
    g.arc(sq[0], sq[1], 10, 0, Math.PI * 2);
    g.fill();
  }
  // La lune et sa phase (le côté éclairé tourné vers le soleil).
  const lq = proj(c.lune);
  if (lq) {
    const Rl = 11;
    const sp = proj(c.soleil) ?? (() => {
      const h = hauteurDe(c.soleil);
      const a = (azimutDe(c.soleil) * Math.PI) / 180;
      const rr = ((90 - h) / 90) * R;
      return [cx - Math.sin(a) * rr, cy - Math.cos(a) * rr] as [number, number];
    })();
    const ang = Math.atan2(sp[1] - lq[1], sp[0] - lq[0]);
    g.save();
    g.translate(lq[0], lq[1]);
    g.rotate(ang);
    g.fillStyle = 'rgba(40, 44, 60, 0.95)';
    g.beginPath();
    g.arc(0, 0, Rl, 0, Math.PI * 2);
    g.fill();
    // La partie éclairée : la moitié côté soleil, plus ou moins l'ellipse du terminateur.
    const k = 1 - 2 * c.eclairee;
    g.fillStyle = '#f3f0e2';
    g.beginPath();
    g.arc(0, 0, Rl, -Math.PI / 2, Math.PI / 2);
    g.ellipse(0, 0, Math.abs(k) * Rl, Rl, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    g.fill();
    g.restore();
  }
  g.restore();
  // L'horizon et les points cardinaux.
  g.strokeStyle = 'rgba(230, 200, 140, 0.8)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(240, 215, 160, 0.95)';
  g.font = 'bold 18px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t('ciel.nord'), cx, cy - R - 17);
  g.fillText(t('ciel.sud'), cx, cy + R + 17);
  g.fillText(t('ciel.est'), cx - R - 17, cy);
  g.fillText(t('ciel.ouest'), cx + R + 17, cy);
  g.textBaseline = 'alphabetic';
  return reperes;
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
