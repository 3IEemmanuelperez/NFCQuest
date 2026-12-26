// 6.81 : dans les intérieurs. La toile transparente posée sur la vue du dehors, et les commandes : ‹ › de point
// de vue en point de vue (un fondu, comme une téléportation), ◀ ▲ ▼ ▶ pour tourner la tête, la longue-vue
// (×2, ×4, ×6). Le véhicule continue sa route pendant qu'on visite.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { borneSite, champ, directionRegard, POINTS_DE_VUE, ZOOMS, type PointDeVue, type TypeInterieur } from '../domaine/interieurs';
import { armerInterieur, type LumiereInterieure, type MoteurInterieur, type RegardInterieur, type V3 } from './interieur';
import { Bouton } from './commun';

/** Le rayon de l'enveloppe du zeppelin (aerien.ts). */
const RAYON_ENVELOPPE = 11.5;

/** L'état de la visite : il vit dans une ref (le moteur du dehors le lit à chaque image). */
export interface Visite {
  actif: boolean;
  type: TypeInterieur;
  pdv: number;
  yaw: number;
  site: number;
  /** 1 : nos yeux ; 2, 4, 6 : la longue-vue. */
  zoom: number;
  /** La tête qui tourne (les flèches tenues) : -1, 0 ou 1. */
  tourne: { yaw: number; site: number };
  moteur?: MoteurInterieur;
  /** 6.98 : un intérieur importé : sa géométrie, ses points de vue et leurs noms. */
  perso?: { geo: { opaque: Float32Array; verre: Float32Array }; pdvs: PointDeVue[]; noms: string[] };
}

/** Les points de vue de la visite (ceux de l'intérieur importé, s'il y en a un). */
const pdvsDe = (v: Visite): PointDeVue[] => v.perso?.pdvs ?? POINTS_DE_VUE[v.type];
/** Le nom d'un point de vue. */
function nomPdv(v: Visite, i: number): string {
  if (v.perso) return v.perso.noms[i] || t('interieur.vueN', { n: i + 1 });
  return t(`interieur.pdv.${v.type}.${POINTS_DE_VUE[v.type][i]!.id}` as 'interieur.pdv.dirigeable.pilotage');
}

export const nouvelleVisite = (type: TypeInterieur): Visite => ({ actif: false, type, pdv: 0, yaw: 0, site: 0, zoom: 1, tourne: { yaw: 0, site: 0 } });

/** Où se trouve l'intérieur dans le véhicule (repère du véhicule, en mètres) : la gondole sous l'avant de
 * l'enveloppe, la nacelle sous la montgolfière, le pont au-dessus de l'eau. */
export const ORIGINE_INTERIEUR: Record<TypeInterieur, V3> = {
  dirigeable: [20, -RAYON_ENVELOPPE - 3.2, 0],
  questafiere: [20, -RAYON_ENVELOPPE - 3.2, 0],
  montgolfiere: [0, -16, 0],
  avion: [0, -1, 0],
  navire: [0, 3, 0],
  spatial: [0, 1, 0],
};

/** Où l'on se tient et ce que l'on regarde (repère du véhicule). */
export function regardDe(v: Visite): RegardInterieur {
  const p = pdvsDe(v)[v.pdv]!;
  return { oeil: p.pos, dir: directionRegard(v.yaw, v.site), champ: champ(v.zoom) };
}

/** Fait tourner la tête (les flèches tenues) ; plus lentement dans la longue-vue. */
export function tournerTete(v: Visite, dt: number) {
  const k = (1.3 * dt) / v.zoom;
  v.yaw += v.tourne.yaw * k;
  v.site = borneSite(v.site + v.tourne.site * k);
}

/** Du monde au véhicule : un vecteur (le soleil), avec l'avant `f` et tribord `r` (au sol). */
export const versVehicule = (s: V3, f: [number, number], r: [number, number]): V3 => [s[0] * f[0] + s[2] * f[1], s[1], s[0] * r[0] + s[2] * r[1]];

/** Dessine l'intérieur, par-dessus la vue du dehors qu'on vient de dessiner avec le même regard. */
export function dessinerVisite(v: Visite, l: LumiereInterieure, L: number, H: number) {
  if (!v.actif || !v.moteur) return;
  v.moteur.dessiner(regardDe(v), l, L, H);
}

/** Aller à un point de vue : on y arrive en regardant là où il regarde. */
export function allerA(v: Visite, i: number) {
  const p = pdvsDe(v)[i]!;
  v.pdv = i;
  v.yaw = p.regard;
  v.site = p.site ?? 0;
}

/** La toile de l'intérieur, et la longue-vue (à poser dans le cadre de la vue). */
export function ToileInterieure({ visite, fondu }: { visite: Visite; fondu: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const m = armerInterieur(c, visite.type, visite.perso?.geo);
    if (!m) {
      setErreur(true);
      return;
    }
    visite.moteur = m;
    return () => {
      visite.moteur = undefined;
      m.detruire();
    };
  }, [visite.type, visite.perso]);
  const glisse = useRef<{ x: number; y: number } | undefined>(undefined);
  return (
    <>
      <canvas
        ref={toile}
        class="interieur-toile"
        role="img"
        aria-label={t('interieur.aria', { lieu: nomPdv(visite, visite.pdv) })}
        onPointerDown={(e) => {
          e.stopPropagation();
          glisse.current = { x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          const g = glisse.current;
          if (!g) return;
          const k = 0.006 / visite.zoom;
          visite.yaw += (e.clientX - g.x) * k;
          visite.site = borneSite(visite.site - (e.clientY - g.y) * k);
          glisse.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          glisse.current = undefined;
        }}
      />
      {visite.zoom > 1 && <div class="longue-vue" aria-hidden="true" />}
      <div key={fondu} class={fondu ? 'interieur-fondu' : 'interieur-fondu fini'} aria-hidden="true" />
      {erreur && <p class="carte info">{t('marine.pasDeWebgl')}</p>}
    </>
  );
}

/** Les commandes de la visite (sous la vue, à la place de celles du pilotage). */
export function CommandesInterieur({ visite, onChange, onSortir }: { visite: Visite; onChange: (fondu?: boolean) => void; onSortir: () => void }) {
  const n = pdvsDe(visite).length;
  const changer = (pas: number) => {
    allerA(visite, (((visite.pdv + pas) % n) + n) % n);
    onChange(true);
  };
  const zoomer = (pas: number) => {
    const i = ZOOMS.indexOf(visite.zoom as 2);
    visite.zoom = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + pas))]!;
    onChange();
  };
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowLeft') visite.tourne.yaw = -1;
      else if (k === 'ArrowRight') visite.tourne.yaw = 1;
      else if (k === 'ArrowUp') visite.tourne.site = 1;
      else if (k === 'ArrowDown') visite.tourne.site = -1;
      else if ((k === '+' || k === 'PageUp') && visite.zoom > 1) zoomer(1);
      else if ((k === '-' || k === 'PageDown') && visite.zoom > 1) zoomer(-1);
      else return;
      e.preventDefault();
    };
    const haut = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') visite.tourne.yaw = 0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') visite.tourne.site = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
      visite.tourne = { yaw: 0, site: 0 };
    };
  }, []);
  const tenir = (axe: 'yaw' | 'site', s: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      visite.tourne[axe] = s;
    },
    onPointerUp: () => (visite.tourne[axe] = 0),
    onPointerLeave: () => (visite.tourne[axe] = 0),
    onPointerCancel: () => (visite.tourne[axe] = 0),
    onContextMenu: (e: Event) => e.preventDefault(),
  });
  return (
    <div class="interieur-commandes">
      <div class="envol-ligne interieur-pdv">
        <button class="choix mini" aria-label={t('interieur.precedent')} onClick={() => changer(-1)}>
          ‹
        </button>
        <span class="envol-nom">
          {nomPdv(visite, visite.pdv)}
          <span class="contexte"> · {visite.pdv + 1}/{n}</span>
        </span>
        <button class="choix mini" aria-label={t('interieur.suivant')} onClick={() => changer(1)}>
          ›
        </button>
      </div>
      <div class="marine-commandes">
        <button aria-label={t('interieur.teteGauche')} {...tenir('yaw', -1)}>
          ◀
        </button>
        <button aria-label={t('interieur.teteHaut')} {...tenir('site', 1)}>
          ▲
        </button>
        <button aria-label={t('interieur.teteBas')} {...tenir('site', -1)}>
          ▼
        </button>
        <button aria-label={t('interieur.teteDroite')} {...tenir('yaw', 1)}>
          ▶
        </button>
      </div>
      <div class="marine-reglages">
        <button
          class={visite.zoom > 1 ? 'choix mini actif' : 'choix mini'}
          aria-pressed={visite.zoom > 1}
          onClick={() => {
            visite.zoom = visite.zoom > 1 ? 1 : ZOOMS[0];
            onChange();
          }}
        >
          🔭 {visite.zoom > 1 ? t('interieur.ranger') : t('interieur.longueVue')}
        </button>
        {visite.zoom > 1 && (
          <span class="double-reglage" role="group" aria-label={t('interieur.longueVue')}>
            <button class="choix mini" aria-label={t('interieur.zoomMoins')} onClick={() => zoomer(-1)} disabled={visite.zoom === ZOOMS[0]}>
              −
            </button>
            <span class="double-reglage-nom">×{visite.zoom}</span>
            <button class="choix mini" aria-label={t('interieur.zoomPlus')} onClick={() => zoomer(1)} disabled={visite.zoom === ZOOMS[ZOOMS.length - 1]}>
              +
            </button>
          </span>
        )}
      </div>
      <Bouton discret icone="retour" onClick={onSortir}>
        {t('interieur.sortir')}
      </Bouton>
    </div>
  );
}

/** Entrer : au premier point de vue, à l'œil nu. */
export function entrer(v: Visite) {
  v.actif = true;
  v.zoom = 1;
  allerA(v, 0);
}
