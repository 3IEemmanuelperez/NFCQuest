// 6.64 : les effets du banc de montage, à l'écran et dans le film exporté. Une entrée « Effets » sur chaque plan
// ouvre la liste (on en allume autant qu'on veut) ; le cinéma muet se peint image par image, à 18 images par seconde.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  aDesBandes,
  AUCUNE_BANDE,
  BANDE_MAX,
  bandesDe,
  basculerEffet,
  bordLePlusProche,
  BORDS,
  effetsDe,
  filtreCss,
  hachage,
  IMAGES_MUET,
  matriceCss,
  rayures,
  scintillement,
  teindrePixels,
  tirerBande,
  tremblement,
  type Bandes,
  type Bord,
  type Effet,
} from '../domaine/effets';
import type { PlanMontage } from '../domaine/montage';
import { t } from '../i18n';

// ---------------------------------------------------------------- les peintures (écran et film)

let grain: HTMLCanvasElement[] | undefined;
/** Quatre carreaux de grain (des points clairs et sombres, un peu transparents), tirés une fois. */
function carreauxDeGrain(): HTMLCanvasElement[] {
  if (grain) return grain;
  grain = [0, 1, 2, 3].map((k) => {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d')!;
    const img = x.createImageData(160, 160);
    for (let i = 0; i < 160 * 160; i++) {
      const h = hachage(i, k + 1);
      if (h > 0.3) continue;
      const clair = hachage(i, k + 9) < 0.5;
      img.data.set(clair ? [255, 250, 235, 10 + h * 55] : [10, 8, 6, 12 + h * 60], i * 4);
    }
    x.putImageData(img, 0, 0);
    return c;
  });
  return grain;
}

/**
 * Le cinéma muet, par-dessus l'image (déjà en noir et blanc) : le scintillement, le grain, les rayures verticales,
 * les poussières et les cheveux, et la lourde vignette brûlée des vieux projecteurs.
 */
export function peindreMuet(c: CanvasRenderingContext2D, W: number, H: number, temps: number) {
  const f = Math.floor(temps * IMAGES_MUET);
  c.save();
  // Le scintillement.
  const s = scintillement(f);
  c.fillStyle = s > 0 ? `rgba(255,248,230,${(s * 0.55).toFixed(3)})` : `rgba(0,0,0,${(-s).toFixed(3)})`;
  c.fillRect(0, 0, W, H);
  // Le grain : un carreau, posé avec un décalage au hasard à chaque image.
  const carreaux = carreauxDeGrain();
  const pat = c.createPattern(carreaux[f % 4]!, 'repeat');
  if (pat) {
    c.save();
    c.translate(-hachage(f, 1) * 160, -hachage(f, 2) * 160);
    c.fillStyle = pat;
    c.fillRect(0, 0, W + 160, H + 160);
    c.restore();
  }
  // Les rayures verticales.
  for (const r of rayures(f)) {
    const x = r.x * W;
    const e = Math.max(1, r.epaisseur * W);
    const g = c.createLinearGradient(0, r.y0 * H, 0, r.y1 * H);
    const col = r.claire ? '245,240,225' : '20,16,12';
    g.addColorStop(0, `rgba(${col},0)`);
    g.addColorStop(0.15, `rgba(${col},${r.alpha.toFixed(3)})`);
    g.addColorStop(0.85, `rgba(${col},${(r.alpha * 0.8).toFixed(3)})`);
    g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g;
    c.fillRect(x - e / 2, r.y0 * H, e, (r.y1 - r.y0) * H);
  }
  // Les poussières (des points, des taches) et, de temps en temps, un cheveu.
  const n = 3 + Math.floor(hachage(f, 3) * 7);
  for (let i = 0; i < n; i++) {
    const x = hachage(f, 10 + i) * W;
    const y = hachage(f, 30 + i) * H;
    const r = (0.6 + hachage(f, 50 + i) * 2.4) * (W / 600);
    c.fillStyle = hachage(f, 70 + i) < 0.7 ? 'rgba(12,10,8,0.75)' : 'rgba(250,246,235,0.7)';
    c.beginPath();
    c.ellipse(x, y, r, r * (0.6 + hachage(f, 90 + i) * 0.8), hachage(f, 110 + i) * 3, 0, Math.PI * 2);
    c.fill();
  }
  if (hachage(f, 4) < 0.12) {
    const x = hachage(f, 5) * W;
    const y = hachage(f, 6) * H;
    const l = (20 + hachage(f, 8) * 50) * (W / 600);
    c.strokeStyle = 'rgba(14,12,10,0.7)';
    c.lineWidth = Math.max(1, W / 700);
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + l * 0.4, y - l * 0.5, x + l * 0.2, y + l * 0.6, x + l, y + l * 0.2);
    c.stroke();
  }
  // La vignette brûlée : lourde, un peu irrégulière, qui respire avec le scintillement.
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.26, W / 2, H / 2, Math.hypot(W, H) * 0.52);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.7, `rgba(0,0,0,${(0.35 + s * 0.3).toFixed(3)})`);
  v.addColorStop(1, 'rgba(0,0,0,0.92)');
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  c.restore();
}

/** La vignette : un assombrissement doux des bords et des coins. */
export function peindreVignette(c: CanvasRenderingContext2D, W: number, H: number, force = 0.78) {
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.55, `rgba(0,0,0,${(force * 0.2).toFixed(3)})`);
  v.addColorStop(1, `rgba(0,0,0,${force})`);
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
}

/** Les teintes du Polaroïd sur la toile du film : hautes lumières chaudes, ombres levées vers le bleu-vert, petit vignetage. */
function peindrePolaroid(c: CanvasRenderingContext2D, W: number, H: number) {
  c.save();
  c.globalCompositeOperation = 'soft-light';
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,190,120,0.42)');
  g.addColorStop(1, 'rgba(255,150,110,0.3)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighten';
  c.fillStyle = 'rgb(38,58,62)';
  c.fillRect(0, 0, W, H);
  c.restore();
  peindreVignette(c, W, H, 0.42);
}

let copie: HTMLCanvasElement | undefined;
/**
 * Dans le film exporté : les teintes (le filtre de la toile, ou au pixel si elle ne sait pas), puis ce qui se
 * pose par-dessus (Polaroïd, vignette, cinéma muet). `temps` : les secondes depuis le début du plan.
 */
/** 6.72 : les bandes noires, posées par-dessus tout le reste du plan. */
export function peindreBandes(x: CanvasRenderingContext2D, W: number, H: number, b: Bandes) {
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#000';
  if (b.haut) x.fillRect(0, 0, W, Math.round(b.haut * H));
  if (b.bas) x.fillRect(0, H - Math.round(b.bas * H), W, Math.round(b.bas * H));
  if (b.gauche) x.fillRect(0, 0, Math.round(b.gauche * W), H);
  if (b.droite) x.fillRect(W - Math.round(b.droite * W), 0, Math.round(b.droite * W), H);
  x.restore();
}

export function appliquerEffets(x: CanvasRenderingContext2D, W: number, H: number, effets: Effet[], temps: number, bandes?: Bandes) {
  if (!effets.length) {
    if (bandes) peindreBandes(x, W, H, bandes);
    return;
  }
  const filtre = filtreCss(effets);
  if (filtre) {
    copie ??= document.createElement('canvas');
    if (copie.width !== W || copie.height !== H) {
      copie.width = W;
      copie.height = H;
    }
    const cc = copie.getContext('2d')!;
    cc.clearRect(0, 0, W, H);
    // Le cinéma muet danse un peu dans le couloir du projecteur.
    const tr = effets.includes('muet') ? tremblement(Math.floor(temps * IMAGES_MUET)) : { dx: 0, dy: 0 };
    // Les toiles qui savent filtrer (presque toutes) ; sinon, au pixel.
    if (typeof (cc as { filter?: unknown }).filter === 'string') {
      cc.filter = filtre;
      cc.drawImage(x.canvas, tr.dx * W, tr.dy * H, W, H);
      cc.filter = 'none';
    } else {
      cc.drawImage(x.canvas, tr.dx * W, tr.dy * H, W, H);
      const img = cc.getImageData(0, 0, W, H);
      teindrePixels(img.data, matriceCss(filtre));
      cc.putImageData(img, 0, 0);
    }
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.drawImage(copie, 0, 0);
    x.restore();
  }
  if (effets.includes('polaroid')) peindrePolaroid(x, W, H);
  if (effets.includes('vignette')) peindreVignette(x, W, H);
  if (effets.includes('muet')) peindreMuet(x, W, H, temps);
  if (bandes) peindreBandes(x, W, H, bandes);
}

// ---------------------------------------------------------------- à l'écran

/** Le cinéma muet à l'écran : une toile transparente, repeinte à 18 images par seconde (figée en pause). */
function CoucheMuet({ pause }: { pause: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    let id = 0;
    let t = 0;
    let avant = performance.now();
    let derniere = -1;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      const dt = (ms - avant) / 1000;
      avant = ms;
      if (!pauseRef.current) t += dt;
      const f = Math.floor(t * IMAGES_MUET);
      if (f === derniere) return;
      derniere = f;
      const W = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      x.clearRect(0, 0, W, H);
      peindreMuet(x, W, H, t);
      // Le cadre qui danse : l'image entière tremble avec la pellicule.
      const tr = tremblement(f);
      const parent = c.parentElement?.querySelector<HTMLElement>('.mt-effets-image');
      if (parent) parent.style.transform = `translate(${(tr.dx * 100).toFixed(3)}%, ${(tr.dy * 100).toFixed(3)}%)`;
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} class="eff-muet" aria-hidden="true" />;
}

/** Un plan avec ses effets : l'image teintée (et tremblante au cinéma muet), puis ce qui se pose dessus. */
/** 6.72 : les quatre bandes noires, à l'écran. */
function CoucheBandes({ b }: { b: Bandes }) {
  return (
    <>
      {b.haut > 0 && <div class="eff-bande" style={{ top: 0, left: 0, right: 0, height: `${b.haut * 100}%` }} />}
      {b.bas > 0 && <div class="eff-bande" style={{ bottom: 0, left: 0, right: 0, height: `${b.bas * 100}%` }} />}
      {b.gauche > 0 && <div class="eff-bande" style={{ top: 0, bottom: 0, left: 0, width: `${b.gauche * 100}%` }} />}
      {b.droite > 0 && <div class="eff-bande" style={{ top: 0, bottom: 0, right: 0, width: `${b.droite * 100}%` }} />}
    </>
  );
}

export function AvecEffets({ plan, pause, children }: { plan: Pick<PlanMontage, 'effets' | 'bandes'>; pause: boolean; children: preact.ComponentChildren }) {
  const effets = effetsDe(plan);
  const bandes = aDesBandes(plan) ? bandesDe(plan) : undefined;
  if (!effets.length && !bandes) return <>{children}</>;
  const filtre = filtreCss(effets);
  return (
    <div class="mt-effets">
      <div class="mt-effets-image" style={filtre ? { filter: filtre } : undefined}>
        {children}
      </div>
      {effets.includes('polaroid') && (
        <>
          <div class="eff-polaroid-chaud" />
          <div class="eff-polaroid-ombres" />
          <div class="eff-vignette douce" />
        </>
      )}
      {effets.includes('vignette') && <div class="eff-vignette" />}
      {effets.includes('muet') && <CoucheMuet pause={pause} />}
      {bandes && <CoucheBandes b={bandes} />}
    </div>
  );
}

// ---------------------------------------------------------------- dans l'établi

/** Le résumé des effets allumés d'un plan (pour l'entrée fermée). */
export function resumeEffets(p: Pick<PlanMontage, 'effets' | 'filtre' | 'bandes'>): string[] {
  const l: string[] = [];
  if (p.filtre === 'neon') l.push(t('montage.neon'));
  if (p.filtre === 'demo') l.push(t('montage.demo'));
  for (const e of effetsDe(p)) l.push(t(`effet.${e}`));
  if (aDesBandes(p)) l.push(t('effet.bandes'));
  return l;
}

/**
 * 6.72 : régler les bandes noires en voyant le plan : on tire le bord voulu du doigt sur l'aperçu (le plus
 * proche de là où l'on touche), ou on affine au curseur ; chaque bande est indépendante.
 */
function ReglageBandes({ b, apercu, onChange, onTous }: { b: Bandes; apercu?: ComponentChildren; onChange: (b: Bandes) => void; onTous?: (b: Bandes) => void }) {
  const cadre = useRef<HTMLDivElement>(null);
  const tire = useRef<Bord | undefined>(undefined);
  const point = (e: PointerEvent) => {
    const r = cadre.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  return (
    <div class="mt-bandes">
      <div
        ref={cadre}
        class="mt-bandes-apercu"
        onPointerDown={(e) => {
          const p = point(e);
          tire.current = bordLePlusProche(p.x, p.y);
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          onChange(tirerBande(b, tire.current, p.x, p.y));
        }}
        onPointerMove={(e) => {
          if (!tire.current) return;
          const p = point(e);
          onChange(tirerBande(b, tire.current, p.x, p.y));
        }}
        onPointerUp={() => (tire.current = undefined)}
        onPointerCancel={() => (tire.current = undefined)}
      >
        {apercu}
        <CoucheBandes b={b} />
      </div>
      <p class="contexte">{t('effet.bandesAide')}</p>
      {BORDS.map((k) => (
        <label key={k} class="mt-bandes-curseur">
          <span>{t(`effet.bord.${k}`)}</span>
          <input type="range" min={0} max={BANDE_MAX} step={0.002} value={b[k]} onInput={(e) => onChange({ ...b, [k]: Number((e.target as HTMLInputElement).value) })} />
          <span class="mt-bandes-valeur">{Math.round(b[k] * 1000) / 10}{'\u00a0'}%</span>
        </label>
      ))}
      <div class="rangee">
        {onTous && (
          <button class="choix mini" onClick={() => onTous(b)}>
            {t('effet.bandesTous')}
          </button>
        )}
        <button class="choix mini" onClick={() => onChange(AUCUNE_BANDE)}>
          {t('effet.bandesRetirer')}
        </button>
      </div>
    </div>
  );
}

/**
 * L'entrée « Effets » d'un plan : fermée, le nombre d'effets allumés ; ouverte, tous les effets à allumer ou
 * éteindre (on les combine ; le HUB et le Démo Quest restent l'un ou l'autre).
 */
export function EntreeEffets({
  p,
  ouvert,
  onOuvrir,
  onPlan,
  apercu,
  onTous,
}: {
  p: PlanMontage;
  ouvert: boolean;
  onOuvrir: () => void;
  onPlan: (x: Partial<PlanMontage>) => void;
  /** 6.72 : le plan lui-même (sa photo, ou sa vidéo qui joue), pour régler les bandes en le voyant. */
  apercu?: ComponentChildren;
  /** 6.72 : poser ces bandes sur tous les plans du montage. */
  onTous?: (b: Bandes) => void;
}) {
  const actifs = resumeEffets(p);
  const [bandes, setBandes] = useState(aDesBandes(p));
  const puce = (actif: boolean, libelle: string, onClick: () => void, classe = '') => (
    <button class={`choix mini mt-effet ${classe}${actif ? ' actif' : ''}`} aria-pressed={actif} onClick={onClick}>
      {actif ? '✓ ' : ''}
      {libelle}
    </button>
  );
  return (
    <div class={ouvert ? 'mt-effets-entree ouverte' : 'mt-effets-entree'}>
      <button class="mt-effets-titre" aria-expanded={ouvert} onClick={onOuvrir}>
        <span>✨ {t('effet.titre')}</span>
        <span class="mt-effets-resume">{actifs.length ? actifs.join(' · ') : t('effet.aucun')}</span>
        <span class="mt-effets-chevron" aria-hidden="true">
          {ouvert ? '▴' : '▾'}
        </span>
      </button>
      {ouvert && (
        <div class="mt-effets-liste">
          <p class="contexte">{t('effet.aide')}</p>
          <div class="mt-effets-puces">
            {puce(effetsDe(p).includes('muet'), t('effet.muet'), () => onPlan({ effets: basculerEffet(p.effets, 'muet') }), 'eff-p-muet')}
            {puce(effetsDe(p).includes('nb'), t('effet.nb'), () => onPlan({ effets: basculerEffet(p.effets, 'nb') }), 'eff-p-nb')}
            {puce(effetsDe(p).includes('polaroid'), t('effet.polaroid'), () => onPlan({ effets: basculerEffet(p.effets, 'polaroid') }), 'eff-p-polaroid')}
            {puce(effetsDe(p).includes('vignette'), t('effet.vignette'), () => onPlan({ effets: basculerEffet(p.effets, 'vignette') }), 'eff-p-vignette')}
            {puce(bandes || aDesBandes(p), t('effet.bandes'), () => setBandes(!bandes), 'eff-p-bandes')}
            {puce(p.filtre === 'neon', t('montage.neon'), () => onPlan({ filtre: p.filtre === 'neon' ? 'aucun' : 'neon' }), 'mt-neon-bouton')}
            {puce(
              p.filtre === 'demo',
              t('montage.demo'),
              () => onPlan({ filtre: p.filtre === 'demo' ? 'aucun' : 'demo', ...(p.scroll === undefined ? { scroll: t('montage.demo.defaut') } : {}) }),
              'mt-demo-bouton',
            )}
          </div>
          {bandes && <ReglageBandes b={bandesDe(p)} apercu={apercu} onChange={(b) => onPlan({ bandes: b })} {...(onTous ? { onTous } : {})} />}
          {p.filtre === 'demo' && (
            <textarea
              class="saisie mt-scroll"
              rows={2}
              aria-label={t('montage.demo.texte')}
              placeholder={t('montage.demo.texte')}
              value={p.scroll ?? ''}
              onInput={(e) => onPlan({ scroll: (e.target as HTMLTextAreaElement).value })}
            />
          )}
          <p class="contexte mt-effets-note">{t('effet.exclusifs')}</p>
        </div>
      )}
    </div>
  );
}
