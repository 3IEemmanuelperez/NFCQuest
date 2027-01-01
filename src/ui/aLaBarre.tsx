// 6.59 : à la barre (en Bêta) : le galion sur la mer infinie, vu de derrière. ↶ ↷ la barre (le doigt gardé),
// ▲ on hisse plus de toile, ▼ on cargue, et à zéro on jette l'ancre. Glisser sur la vue fait tourner la caméra
// autour du navire ; elle revient d'elle-même dans son sillage. La boussole, en 3D, penchée vers l'avant.
import type { ComponentChildren } from 'preact';
import { envolDepuisIle } from '../domaine/volMer';
import type { Nature } from '../domaine/nature';
import { ChoixEnvol, journalEmbarque } from './zeppelin';
import { surRetour } from './voyageLibre';
import { CarteDuCiel } from './carteDuCiel';
import { heureEquivalente, type CielReel } from '../domaine/cielReel';
import { cielActuel } from './cielVivant';
import { useEffect, useRef, useState } from 'preact/hooks';
import { assurerCarteMer, dimensionsCarteMer, disposition, ilesMarquees, lieuDeLIle, lieuPourIle, marquerIle, prendreIle, proprietaireDe } from '../domaine/carteMer';
import { carteDuDonjon, lireImage } from '../domaine/cartes';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { meteoDuDonjon } from '../domaine/intemperies';
import { lireEtat } from '../domaine/jeu';
import type { Lieu, ProprietaireIle } from '../domaine/lieux';
import { hasardDeLaDemiJournee, nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import {
  ALLURES,
  capDegres,
  distanceMer,
  ecart,
  ECHELLES,
  etageDe,
  etagesDe,
  formeIle,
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
  tailleIle,
  type Allure,
  type Echelle,
  type Evenement,
  type Ile,
  type Navigation,
  type Pavillon,
  type NavireMer,
} from '../domaine/navigation';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { ouvrirCarte } from './carte';
import { dessinerFondMer, SurcoucheMer } from './carteMer';
import { Bouton } from './commun';
import { couleurPavillon, type V3 } from './galion';
import { Intemperies } from './intemperies';
import { CommandesInterieur, dessinerVisite, entrer, nouvelleVisite, ORIGINE_INTERIEUR, regardDe, ToileInterieure, tournerTete, versVehicule } from './vueInterieure';
import { versMonde } from '../domaine/interieurs';
import { armerMoteur, hauteurMer, type Moteur, type Scene } from './marine';
import { chargerVaisseauxPerso, type VaisseauPerso } from './vaisseauxPerso';
import { LAMPES_VAISSEAU, persoDeVisite } from './visiteInterieur3d';
import { cielA } from './nature';
import { useReglages } from './reglages';
import { usePleinEcran } from './pleinEcran';
import { Orbites } from './orbites';

/** La navigation du donjon (créée à la première mise à l'eau). */
export const navigationDe = (d: Donjon): Navigation => d.mer?.nav ?? nouvelleNavigation(Math.random);

/** 6.60 : la météo sur la mer : ce qu'elle fait au ciel, à la vue, à la houle. */
export function tempsEnMer(m: TypeMeteo | undefined): { couverture: number; visibilite: number; houle: number; gris: number } {
  switch (m) {
    case 'clair':
      return { couverture: 0.25, visibilite: 18000, houle: 0.9, gris: 0 };
    case 'canicule':
      return { couverture: 0.06, visibilite: 11000, houle: 0.7, gris: 0.05 };
    case 'couvert':
      return { couverture: 0.9, visibilite: 12000, houle: 1.05, gris: 0.45 };
    case 'vent':
      return { couverture: 0.55, visibilite: 15000, houle: 1.55, gris: 0.15 };
    case 'pluie':
      return { couverture: 0.95, visibilite: 6000, houle: 1.2, gris: 0.6 };
    case 'orage':
      return { couverture: 1, visibilite: 4500, houle: 1.75, gris: 0.75 };
    case 'tempete':
      return { couverture: 1, visibilite: 3000, houle: 2.4, gris: 0.8 };
    case 'brouillard':
      return { couverture: 0.8, visibilite: 1300, houle: 0.75, gris: 0.55 };
    case 'neige':
      return { couverture: 0.92, visibilite: 3500, houle: 1.1, gris: 0.6 };
    default:
      return { couverture: 0.52, visibilite: 16000, houle: 1, gris: 0.1 };
  }
}

const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
/** L'écart d'angle le plus court, de a vers b. */
const virer = (a: number, b: number) => ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

/** Le soleil (ou la lune) à cette heure : direction monde (x est, y haut, z sud), couleur, part de nuit. */
export function astres(heure: number) {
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

/** 6.88 : les astres de maintenant : avec le vrai ciel, le soleil (ou la lune) à sa vraie place, et les couleurs
 * du ciel qui suivent sa vraie hauteur (couchers tôt l'hiver, tard l'été) ; sinon, l'horloge comme avant. */
export function astresMaintenant(c: CielReel | undefined = cielActuel()) {
  const now = new Date();
  if (!c) return astres(now.getHours() + now.getMinutes() / 60);
  const as = astres(heureEquivalente(c));
  const norm = (v: V3): V3 => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  if (c.hauteurSoleil > -4) return { ...as, dir: norm([c.soleil[0], Math.max(0.04, c.soleil[1]), c.soleil[2]]) };
  if (c.hauteurLune > 3) return { ...as, dir: norm([c.lune[0], Math.max(0.2, c.lune[1]), c.lune[2]]), coul: as.coul.map((x) => x * (0.45 + 0.55 * c.eclairee)) as V3 };
  return { ...as, coul: as.coul.map((x) => x * 0.55) as V3 };
}

/** La boussole en 3D : une rose des vents sur un disque de laiton, vue de derrière, penchée vers l'avant. */
export function peindreBoussole(ctx: CanvasRenderingContext2D, cap: number) {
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

const km = (m: number) => (m >= 10000 ? `${Math.round(m / 1000)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);


/** Le nom d'un propriétaire d'île : la Compagnie, une nation, les pirates. */
export const nomProprietaire = (p: ProprietaireIle) => (p === 'compagnie' ? t('marine.compagnie') : t(`pavillon.${p}`));

/**
 * 6.60 : la carte marine en plein écran, à la barre : l'étage où l'on est (ou un autre), zoomable,
 * notre navire dessus avec sa route, son heure d'arrivée, les navires croisés. La même carte que dans l'Atlas.
 */
function CarteMerPlein({ d, nav, onFermer, onCiel }: { d: Donjon; nav: Navigation; onFermer: () => void; onCiel?: () => void }) {
  const [url, setUrl] = useState<string>();
  const [carteId, setCarteId] = useState<string>();
  const [vu, setVu] = useState(nav.etage);
  const [zoom, setZoom] = useState(1);
  const boite = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(340);
  const etages = etagesDe(nav);
  const dims = dimensionsCarteMer(etages);
  const { cols } = disposition(etages);
  useEffect(() => {
    let lien: string | undefined;
    void (async () => {
      // 6.126.1 : la carte n'entre plus seule dans l'Atlas : on la montre ; on la garde si on le décide (📷).
      const fiche = (nav.carteId && (await base.cartes.get(nav.carteId))) || (await carteDuDonjon(base, 'mer', d.id));
      if (fiche) {
        const { carteId: id } = await assurerCarteMer(base, d, dessinerFondMer);
        setCarteId(id);
        const img = await lireImage(base, id);
        if (img) setUrl((lien = URL.createObjectURL(new Blob([img.donnees], { type: img.type }))));
      } else {
        const img = await dessinerFondMer(etages, d.nom);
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
  // Le cadrage : un étage remplit la largeur ; zoomé, la vue se centre sur le navire (s'il est sur cet étage).
  const P = dims.parEtage;
  const s = (W / P) * zoom;
  const col = vu % cols;
  const rang = Math.floor(vu / cols);
  const ici = vu === nav.etage;
  const cx = ici ? nav.x / 160_000 : 0.5;
  const cy = ici ? nav.y / 160_000 : 0.5;
  const borne = (v: number) => Math.max(0, Math.min(P * (1 - 1 / zoom), v));
  const ox = col * P + borne(cx * P - P / zoom / 2);
  const oy = rang * P + borne(cy * P - P / zoom / 2);
  return (
    <div class="carte-mer-plein" role="dialog" aria-label={t('marine.carte')}>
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
      <div ref={boite} class="carte-mer-cadre" style={{ height: `${W}px` }}>
        {url ? (
          <div class="carte-mer-plan" style={{ width: `${dims.largeur}px`, height: `${dims.hauteur}px`, transform: `scale(${s}) translate(${-ox}px, ${-oy}px)` }}>
            <img src={url} alt="" width={dims.largeur} height={dims.hauteur} draggable={false} />
            <SurcoucheMer carte={dims} donjonId={d.id} s={s} navFournie={nav} navire />
          </div>
        ) : (
          <p class="contexte carte-attente">{t('marine.carteDessin')}</p>
        )}
      </div>
      <div class="rangee carte-mer-boutons">
        {etages > 1 &&
          Array.from({ length: etages }, (_, e) => (
            <button key={e} class={vu === e ? 'choix mini actif' : 'choix mini'} onClick={() => setVu(e)}>
              {t('marine.etageCourt', { n: e + 1 })}
              {e === nav.etage ? ' ⛵' : ''}
            </button>
          ))}
        {[1, 2, 4].map((z) => (
          <button key={z} class={zoom === z ? 'choix mini actif' : 'choix mini'} onClick={() => setZoom(z)}>
            ×{z}
          </button>
        ))}
      </div>
      {carteId ? (
        <Bouton discret onClick={() => ouvrirCarte({ carteId })}>
          {t('marine.ouvrirAtlas')}
        </Bouton>
      ) : (
        <Bouton discret onClick={async () => setCarteId((await assurerCarteMer(base, d, dessinerFondMer)).carteId)}>
          📷 {t('carte.garderAtlas')}
        </Bouton>
      )}
    </div>
  );
}

/** 6.60 : l'escale : la chaloupe touche la grève. L'île, sa taille, son maître ; la prendre si elle n'en a pas. */
function PanneauEscale({
  d,
  ile,
  lieu,
  marquee,
  onPrendre,
  onMarquer,
  onRembarquer,
  duCiel,
  enPlus,
}: {
  d: Donjon;
  ile: Ile;
  lieu: Lieu | undefined;
  marquee: boolean;
  onPrendre: () => void;
  onMarquer: () => void;
  onRembarquer: () => void;
  /** 6.89 : vu du ciel : remonter à bord de l'appareil (au lieu de la chaloupe), et d'autres boutons. */
  duCiel?: boolean;
  enPlus?: ComponentChildren;
}) {
  const [refus, setRefus] = useState(false);
  const proprio = proprietaireDe(ile, lieu);
  return (
    <div class="carte escale" aria-live="polite">
      <h2>🏝️ {ile.nom}</h2>
      <p class="contexte">{t('marine.ileTaille', { taille: t(`ile.taille.${lieu?.taille ?? tailleIle(ile)}`) })}</p>
      {proprio ? (
        <p class="escale-proprio">
          {proprio !== 'compagnie' && <PetitPavillon p={proprio} />}
          {proprio === 'compagnie' ? t('marine.aLaCompagnie') : t('marine.appartient', { qui: nomProprietaire(proprio) })}
        </p>
      ) : refus ? (
        <p class="contexte">{t('marine.sansMaitre')}</p>
      ) : (
        <div class="escale-question">
          <p>{t('marine.devenirProprio', { ile: ile.nom })}</p>
          <div class="rangee">
            <Bouton onClick={onPrendre}>{t('marine.oui')}</Bouton>
            <Bouton discret onClick={() => setRefus(true)}>
              {t('marine.non')}
            </Bouton>
          </div>
        </div>
      )}
      <div class="rangee">
        {!marquee && (
          <Bouton discret onClick={onMarquer}>
            📍 {t('marine.marquer')}
          </Bouton>
        )}
        {enPlus}
        <Bouton discret onClick={onRembarquer}>
          {duCiel ? `🎈 ${t('volMer.remonter')}` : `🚣 ${t('marine.rembarquer')}`}
        </Bouton>
      </div>
      <p class="contexte escale-mer">{t('marine.escaleDe', { nom: d.nom })}</p>
    </div>
  );
}

type Escale = { ile: Ile; phase: 'aller' | 'terre' | 'retour'; debut: number };

/** 6.89 : l'escale vue du ciel : posé sur une île, la même escale qu'en bateau (le lieu du carnet, la prendre, la marquer). */
export function EscaleDuCiel({ d, ile, onRembarquer, children }: { d: Donjon; ile: Ile; onRembarquer: () => void; children?: ComponentChildren }) {
  const [lieu, setLieu] = useState<Lieu>();
  const [marquees, setMarquees] = useState<string[]>([]);
  useEffect(() => {
    void (async () => {
      setLieu(await lieuPourIle(base, d.id, ile));
      setMarquees(await ilesMarquees(base, d));
      void noterDonjon(base, `${d.nom} : ${t('volMer.accoste', { ile: ile.nom })}`, 'lieu');
    })();
  }, [ile.id]);
  return (
    <PanneauEscale
      d={d}
      ile={ile}
      lieu={lieu}
      marquee={marquees.includes(ile.id)}
      duCiel
      enPlus={children}
      onPrendre={async () => {
        setLieu(await prendreIle(base, d.id, ile));
        void noterDonjon(base, `${d.nom} : ${t('marine.ileAPrise', { ile: ile.nom })}`, 'lieu');
      }}
      onMarquer={async () => {
        const actuel = (await base.donjons.get(d.id)) ?? d;
        const { d: d2, carteId } = await assurerCarteMer(base, actuel, dessinerFondMer);
        setLieu(await marquerIle(base, d2, carteId, ile));
        setMarquees(await ilesMarquees(base, d2));
      }}
      onRembarquer={onRembarquer}
    />
  );
}
const DUREE_CANOT = 9;
/** 6.74 : le Questanilus plonge (ou refait surface) en tant de secondes ; à 14 m sous l'eau, on ne le voit plus. */
export const DUREE_PLONGEE = 7;
const FOND_PLONGEE = 14;
/** Sa plongée, de 0 (en surface) à 1 (disparu sous l'eau), au fil des secondes ; à l'envers pour remonter. */
export function plongeeQuestanilus(u: number, remonter = false): number {
  const f = Math.min(1, Math.max(0, u / DUREE_PLONGEE));
  const e = f * f * (3 - 2 * f);
  return remonter ? 1 - e : e;
}

export function PartieMarine({ initial, onPlonger, onEnvol, onSortir }: { initial: Donjon; onPlonger: (d: Donjon) => void; onEnvol?: (d: Donjon) => void; onSortir: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const boussole = useRef<HTMLCanvasElement>(null);
  const reg = useReglages();
  const [erreur, setErreur] = useState(false);
  const [carte, setCarte] = useState(false);
  /** 6.88 : la carte du ciel (dans la fenêtre de la carte). */
  const [cielVu, setCielVu] = useState(false);
  const [message, setMessage] = useState<string>();
  // Ce qui change à chaque image vit dans des refs ; l'affichage se rafraîchit quatre fois par seconde.
  const navRef = useRef<Navigation>(navigationDe(initial));
  const [nav, setNav] = useState(navRef.current);
  const dRef = useRef(initial);
  const barre = useRef(0);
  /** 6.81 : la visite du navire (le pont, la chambre du capitaine), pendant qu'il fait route. */
  const visite = useRef(nouvelleVisite('navire'));
  const [dedans, setDedans] = useState(false);
  const [jeu, setJeu] = useState(false);
  // 6.109 : ses navires du Garage qui ont un modèle 3D (on les prend à la barre, à l'arrêt).
  const [naviresPerso, setNaviresPerso] = useState<VaisseauPerso[]>([]);
  const persoBarre = nav.navirePerso && (nav.navire ?? 'galion') === 'galion' ? naviresPerso.find((p) => p.id === nav.navirePerso) : undefined;
  // 6.112 : la caméra recule et monte avec la taille de son propre navire (réglée pour le galion, d'une quarantaine de mètres).
  const echelleCam = useRef(1);
  echelleCam.current = persoBarre ? Math.max(0.45, Math.min(2.5, persoBarre.longueur / 40)) : 1;
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['navire']).then(setNaviresPerso);
  }, []);
  const [fondu, setFondu] = useState(0);
  const [, rafraichir] = useState(0);
  const orbite = useRef({ yaw: 0, glisse: false, x: 0, retour: 0 });
  const horloge = useRef(0);
  /** 6.74 : la plongée du Questanilus (ou sa remontée) : quand elle a commencé, et dans quel sens. */
  const plongee = useRef<{ debut: number; remonter: boolean } | undefined>(navRef.current.navire === 'questanilus' && navRef.current.remontee ? { debut: 0, remonter: true } : undefined);
  const [plonge, setPlonge] = useState(false);
  // L'escale en chaloupe, et les îles marquées sur la carte.
  const escaleRef = useRef<Escale | undefined>(undefined);
  const [escale, setEscale] = useState<Escale>();
  const pe = usePleinEcran(Boolean(escale));
  const [lieuEscale, setLieuEscale] = useState<Lieu>();
  /** 6.89 : le terrain d'envol de l'île de l'escale (une fenêtre de mer prête). */
  const [envol, setEnvol] = useState<Nature>();
  const [marquees, setMarquees] = useState<string[]>([]);
  // La météo du jour (celle de la quête ; sans quête, une météo de saison).
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  const meteoRef = useRef(tempsEnMer(undefined));
  useEffect(() => {
    void lireEtat(base).then((e) => {
      const m = (e.etat === 'E0' ? undefined : e.journee?.meteo?.type) ?? tirerMeteo('tropical', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type;
      setTypeMeteo(m);
      meteoRef.current = tempsEnMer(m);
    });
    void ilesMarquees(base, initial).then(setMarquees);
  }, []);
  const meteoVue = meteoDuDonjon(typeMeteo, reg.donjonMeteos);

  const noter = (evs: Evenement[]) => {
    for (const e of evs) {
      const texte =
        e.sorte === 'terre' ? t('marine.terreEnVue', { ile: e.nom ?? '' }) : e.sorte === 'ile' ? t('marine.mouille', { ile: e.nom ?? '' }) : t('marine.maelstrom', { n: (e.vers ?? 0) + 1 });
      setMessage(texte);
      void noterDonjon(base, `${initial.nom} : ${texte}`, e.sorte === 'terre' ? 'note' : 'lieu');
    }
  };
  /** Enregistrer : la carte et l'épingle (réglées aussi depuis l'Atlas) sont relues, pas écrasées. */
  const garder = async (n: Navigation) => {
    const actuel = (await base.donjons.get(initial.id))?.mer?.nav;
    const nn: Navigation = { ...n, maj: new Date().toISOString() };
    if (actuel?.carteId) nn.carteId = actuel.carteId;
    if (actuel?.epingle !== undefined) nn.epingle = actuel.epingle;
    else delete nn.epingle;
    navRef.current = { ...navRef.current, ...(nn.carteId ? { carteId: nn.carteId } : {}) };
    return enregistrerDonjon(base, { ...dRef.current, mer: { ...dRef.current.mer!, nav: nn } });
  };

  // Au retour : le temps a passé, le navire a fait route.
  useEffect(() => {
    const r = rattraper(navRef.current);
    navRef.current = r.nav;
    setNav(r.nav);
    if (r.secondes > 60 && r.nav.allure > 0) setMessage(t('marine.absence', { duree: km((r.secondes * ALLURES[r.nav.allure] * NOEUD) as number) }));
    noter(r.evenements);
    void garder(r.nav);
    const id = setInterval(() => void garder(navRef.current), 5000);
    // 6.114 : en vrai voyage, l'iPhone verrouillé puis rouvert : le navire a fait route pendant ce temps-là aussi.
    const fin = surRetour(initial.id, () => {
      if (!dRef.current.voyage) return;
      const r2 = rattraper(navRef.current);
      navRef.current = r2.nav;
      setNav(r2.nav);
      if (r2.secondes > 60 && r2.nav.allure > 0) setMessage(t('marine.absence', { duree: km((r2.secondes * ALLURES[r2.nav.allure] * NOEUD) as number) }));
      noter(r2.evenements);
      void garder(r2.nav);
    });
    return () => {
      clearInterval(id);
      fin();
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
    // La voilure et l'ancre suivent les ordres, sans hâte ; le sillage se souvient ; la caméra suit le cap avec un temps de retard.
    let allureVue = navRef.current.allure;
    let ancre = navRef.current.allure === 0 ? 1 : 0;
    let camCap = navRef.current.cap;
    let anneau = 0;
    let helice = 0;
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
      horloge.current = s;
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
        if (r.evenements.some((e) => e.sorte === 'maelstrom')) {
          sillage.length = 0;
          camCap = n.cap;
        }
        sillage.unshift({ x: n.x, y: n.y, t: s, v: Math.min(1, v / (5 * NOEUD)) });
        if (sillage.length > 16) sillage.pop();
      }
      // La caméra : elle suit le cap avec un peu de retard (on voit le navire virer), puis se replace dans son
      // sillage. Tirée du doigt, elle y revient seule après un instant ; tenir la barre la ramène tout de suite.
      camCap += virer(camCap, n.cap) * (1 - Math.exp(-dt * 1.3));
      const o = orbite.current;
      // Pendant que la chaloupe est à l'eau, la caméra se décale un peu pour la voir filer vers la grève.
      if (escaleRef.current && escaleRef.current.phase !== 'terre' && !o.glisse && !barre.current) o.yaw += (0.6 - o.yaw) * (1 - Math.exp(-dt * 0.8));
      else if (barre.current && !o.glisse) o.yaw *= Math.pow(0.03, dt);
      else if (!o.glisse && s > o.retour) o.yaw *= Math.pow(0.12, dt);
      const regard = camCap + o.yaw;
      const fx = Math.sin(regard);
      const fz = -Math.cos(regard);
      const dist = 52 * echelleCam.current;
      let camX = n.x - fx * dist;
      let camZ = n.y - fz * dist;
      // La houle sous le navire : il pilonne, tangue, roule ; il gîte un peu sous la toile et dans les virages.
      const mt = meteoRef.current;
      const hm = (dx: number, dz: number) => hauteurMer(n.x + dx, n.y + dz, s, 4, mt.houle);
      const sx = Math.sin(n.cap);
      const sz = -Math.cos(n.cap);
      const avantH = hm(sx * 13, sz * 13);
      const arriereH = hm(-sx * 13, -sz * 13);
      const tribH = hm(-sz * 4, sx * 4);
      const babH = hm(sz * 4, -sx * 4);
      const pil = (avantH + arriereH + tribH + babH) / 4;
      const tangage = Math.atan2(avantH - arriereH, 26) * 0.9;
      const roulis = Math.atan2(babH - tribH, 8) * 0.7 + allureVue * 0.025 + barre.current * Math.min(1, v / 2) * 0.05;
      // 6.74 : le Questanilus : son anneau tourne toujours un peu, son hélice suit les machines ; il plonge.
      const sm = n.navire === 'questanilus';
      anneau += dt * (0.18 + allureVue * 0.3);
      helice += dt * allureVue * 5;
      const pl = plongee.current;
      let enfonce = 0;
      if (sm && pl) {
        enfonce = plongeeQuestanilus(s - pl.debut, pl.remonter);
        if (s - pl.debut >= DUREE_PLONGEE) {
          plongee.current = undefined;
          if (pl.remonter) {
            navRef.current = { ...navRef.current, remontee: false };
            void garder(navRef.current);
          } else void finirPlongee();
        }
      }
      const cr = cielActuel();
      const as = astresMaintenant(cr);
      // Le gris du mauvais temps voile le ciel et éteint le soleil.
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const e = etageDe(n.graine, n.etage, etagesDe(n));
      // 6.81 : dedans, le dehors se dessine depuis nos yeux, avec le même regard que l'intérieur (sans notre navire).
      const vis = visite.current;
      let dedansVue: { h: number; avant: V3; champ: number; f: [number, number]; r: [number, number] } | undefined;
      if (vis.actif) {
        tournerTete(vis, dt);
        const f: [number, number] = [Math.sin(n.cap), -Math.cos(n.cap)];
        const r: [number, number] = [Math.cos(n.cap), Math.sin(n.cap)];
        const rg = regardDe(vis);
        const o = ORIGINE_INTERIEUR[vis.type];
        const q = versMonde([o[0] + rg.oeil[0], o[1] + rg.oeil[1], o[2] + rg.oeil[2]], f, r);
        camX = n.x + q[0];
        camZ = n.y + q[2];
        dedansVue = { h: pil + q[1], avant: versMonde(rg.dir, f, r), champ: rg.champ, f, r };
      }
      const relX = (x: number) => ecart(camX, x);
      const relZ = (z: number) => ecart(camZ, z);
      // La chaloupe : du flanc du navire à la grève (et retour), à la rame.
      const es = escaleRef.current;
      let chaloupe: Scene['chaloupe'];
      if (es) {
        const flanc = { x: n.x + Math.cos(n.cap) * 7, y: n.y + Math.sin(n.cap) * 7 };
        const dx = ecart(es.ile.x, flanc.x);
        const dy = ecart(es.ile.y, flanc.y);
        const l = Math.hypot(dx, dy) || 1;
        const rive = es.ile.r * formeIle(es.ile)(relevement(es.ile.x, es.ile.y, flanc.x, flanc.y)) + 6;
        const greve = { x: es.ile.x + (dx / l) * rive, y: es.ile.y + (dy / l) * rive };
        const k = Math.min(1, (s - es.debut) / DUREE_CANOT);
        const lisse = k * k * (3 - 2 * k);
        const f = es.phase === 'aller' ? lisse : es.phase === 'terre' ? 1 : 1 - lisse;
        const px = flanc.x + ecart(flanc.x, greve.x) * f;
        const py = flanc.y + ecart(flanc.y, greve.y) * f;
        const capC = relevement(flanc.x, flanc.y, greve.x, greve.y) + (es.phase === 'retour' ? Math.PI : 0);
        chaloupe = { pos: [relX(px), hauteurMer(px, py, s, 4, mt.houle) * 0.9, relZ(py)], cap: capC, roulis: Math.sin(s * 1.7) * 0.06 };
        if (k >= 1 && es.phase === 'aller') {
          escaleRef.current = { ...es, phase: 'terre' };
          setEscale(escaleRef.current);
        }
        if (k >= 1 && es.phase === 'retour') {
          escaleRef.current = undefined;
          setEscale(undefined);
        }
      }
      const scene: Scene = {
        t: s,
        camH: dedansVue ? dedansVue.h : 15 * echelleCam.current,
        off: [((camX % 2048) + 2048) % 2048, ((camZ % 2048) + 2048) % 2048],
        avant: dedansVue ? dedansVue.avant : [fx * dist + fx * 8, 5.5 - 15 * echelleCam.current, fz * dist + fz * 8],
        ...(dedansVue ? { champ: dedansVue.champ, interieur: true } : {}),
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul.map((x) => x * (1 - mt.gris * 0.7)) as V3,
        zenith: melanger(as.zenith, gris, mt.gris),
        horizon: melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: as.nuit,
        visibilite: mt.visibilite,
        couverture: mt.couverture,
        houle: mt.houle,
        moi: {
          pos: [relX(n.x), pil - enfonce * FOND_PLONGEE, relZ(n.y)],
          cap: n.cap,
          roulis: sm ? roulis * 0.5 : roulis,
          // Il plonge le nez le premier ; il remonte le nez en l'air.
          tangage: tangage - (pl ? (pl.remonter ? -1 : 1) * 0.07 * Math.sin(Math.PI * enfonce) : 0),
          pavillon: n.pavillon,
          allure: allureVue,
          ancre,
          profondeur: 18,
          ...(sm ? { sousMarin: { anneau, helice } } : {}),
          ...(n.navire === 'questacorsaire' ? { corsaire: true } : {}),
          ...(n.navirePerso && (n.navire ?? 'galion') === 'galion' ? { perso: n.navirePerso } : {}),
        },
        autres: naviresEnVue(n, new Date())
          .filter((a) => distanceMer(n.x, n.y, a.x, a.y) < Math.min(9000, mt.visibilite * 1.2))
          .map((a) => ({ pos: [relX(a.x), hauteurMer(a.x, a.y, s, 4, mt.houle) * 0.8, relZ(a.y)] as V3, cap: a.cap, roulis: Math.sin(s * 0.7 + a.phase) * 0.04 * mt.houle, tangage: Math.sin(s * 0.5 + a.phase) * 0.03 * mt.houle, pavillon: a.pavillon, allure: a.suit ? allureVue : 3 })),
        iles: e.iles.filter((i) => ileVisible(distanceMer(camX, camZ, i.x, i.y) - i.r, i.h, Math.max(0.05, mt.visibilite / 16000))).map((i) => ({ ile: i, pos: [relX(i.x), 0, relZ(i.y)] as V3 })),
        sillage: sillage.map((p) => [relX(p.x), relZ(p.y), s - p.t, p.v]),
        maelstroms: e.maelstroms.filter((q) => distanceMer(camX, camZ, q.x, q.y) < 6000).map((q) => [relX(q.x), relZ(q.y), 1500, 1]),
        ...(chaloupe ? { chaloupe } : {}),
      };
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, L, H);
      if (dedansVue) dessinerVisite(vis, { soleil: versVehicule(as.dir, dedansVue.f, dedansVue.r), coulSoleil: scene.coulSoleil, ciel: scene.horizon, nuit: as.nuit, t: s, ...(vis.perso ? { lampes: LAMPES_VAISSEAU } : {}) }, L, H);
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
      // On ne lève pas l'ancre tant que la chaloupe est à l'eau.
      if (escaleRef.current && n.allure === 0 && d > 0) {
        setMessage(t('marine.attendreChaloupe'));
        return n;
      }
      const a = Math.max(0, Math.min(3, n.allure + d)) as Allure;
      if (a !== n.allure) {
        const sm = n.navire === 'questanilus';
        const texte = sm ? (a === 0 ? t('questanilus.stoppe') : t(`questanilus.allure.${a}`)) : a === 0 ? t('marine.ancreJetee') : n.allure === 0 ? t('marine.ancreLevee') : t(`marine.allure.${a}`);
        setMessage(texte);
        if (a === 0 || n.allure === 0) void noterDonjon(base, `${initial.nom} : ${texte}`);
      }
      return { ...n, allure: a };
    });
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (visite.current.actif) return;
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
      // Une seconde et demie, puis la caméra revient derrière le navire (sur la même horloge que la boucle).
      orbite.current.retour = horloge.current + 1.5;
    },
  };

  /** Au fond : le navire attend (le galion à l'ancre), ou l'on y est (le Questanilus). */
  async function finirPlongee() {
    await garder(navRef.current);
    const actuel = (await base.donjons.get(initial.id)) ?? dRef.current;
    const n = { ...actuel.mer!.nav!, plongee: true, maj: new Date().toISOString() };
    const d = await enregistrerDonjon(base, { ...actuel, mer: { ...actuel.mer!, nav: n } });
    if (n.navire !== 'questanilus') void noterDonjon(base, t('mer.journalPlonge', { nom: initial.nom }), 'lieu');
    onPlonger(d);
  }
  // 6.74 : il refait surface en arrivant.
  useEffect(() => {
    if (plongee.current?.remonter) setMessage(t('questanilus.refaitSurface'));
  }, []);

  // L'escale : sortir la chaloupe, toucher terre (le lieu du carnet naît), rembarquer.
  const sortirChaloupe = async (ile: Ile) => {
    escaleRef.current = { ile, phase: 'aller', debut: horloge.current };
    setEscale(escaleRef.current);
    setMessage(t('marine.chaloupeALEau'));
    setLieuEscale(await lieuDeLIle(base, initial.id, ile.id));
  };
  useEffect(() => {
    if (escale?.phase !== 'terre') return;
    void (async () => {
      const lieu = await lieuPourIle(base, initial.id, escale.ile);
      setLieuEscale(lieu);
      const texte = t('marine.accoste', { ile: escale.ile.nom });
      setMessage(texte);
      void noterDonjon(base, `${initial.nom} : ${texte}`, 'lieu');
    })();
  }, [escale?.phase]);
  const prendre = async (ile: Ile) => {
    const lieu = await prendreIle(base, initial.id, ile);
    setLieuEscale(lieu);
    const texte = t('marine.ileAPrise', { ile: ile.nom });
    setMessage(texte);
    void noterDonjon(base, `${initial.nom} : ${texte}`, 'lieu');
  };
  const marquer = async (ile: Ile) => {
    setMessage(t('marine.carteDessin'));
    await garder(navRef.current);
    const actuel = (await base.donjons.get(initial.id)) ?? dRef.current;
    const { d, carteId } = await assurerCarteMer(base, actuel, dessinerFondMer);
    dRef.current = d;
    navRef.current = { ...navRef.current, carteId };
    const lieu = await marquerIle(base, d, carteId, ile);
    if (escale) setLieuEscale(lieu);
    setMarquees(await ilesMarquees(base, d));
    setMessage(t('marine.marquee', { ile: ile.nom }));
  };

  const sousMarin = nav.navire === 'questanilus';
  const etages = etagesDe(nav);
  const proche = ilePlusProche(nav);
  const voisins = naviresEnVue(nav, new Date())
    .map((n) => ({ ...n, d: distanceMer(nav.x, nav.y, n.x, n.y) }))
    .sort((a, b) => a.d - b.d);
  const aPortee = voisins.find((n) => n.d < PORTEE_VOIX);
  const maelstrom = etageDe(nav.graine, nav.etage, etages).maelstroms.map((m) => ({ m, d: distanceMer(nav.x, nav.y, m.x, m.y) })).find((x) => x.d < 5000);
  const vueIle = proche && nav.vues.includes(proche.ile.id) && ileVisible(proche.plage, proche.ile.h, Math.max(0.05, tempsEnMer(typeMeteo).visibilite / 16000));
  const auMouillage = nav.allure === 0 && proche && proche.plage < PORTEE_ACCOSTAGE;

  return (
    <section class="ecran donjon marine">
      <h1>{initial.nom}</h1>
      <div class="marine-tete">
        <canvas ref={boussole} class="boussole-3d" width={336} height={192} aria-label={t('marine.boussole', { cap: capDegres(nav.cap) })} />
        <div class="marine-infos">
          <p>
            <strong>{capDegres(nav.cap)}°</strong> · {t('marine.noeuds', { n: ALLURES[nav.allure] })}
          </p>
          <p class="contexte">
            {etages > 1 ? t('marine.etage', { n: nav.etage + 1, total: etages }) : t('marine.uneMer')}
            {typeMeteo ? ` · ${nomType(typeMeteo)}` : ''}
          </p>
          <p class="contexte">{vueIle && proche ? t('marine.ile', { ile: proche.ile.nom, d: km(proche.plage), cap: capDegres(proche.cap) }) : t('marine.horizon')}</p>
        </div>
      </div>
      <div class={`cadre-vue marine-cadre${pe.classe}`} {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={t('marine.vueAria')} />}
        {pe.boutons}
        {/* 6.88 : la pluie et la neige tombent dehors : dedans, on les voit par les hublots et les fenêtres. */}
        {meteoVue && !erreur && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={typeMeteo === 'tempete'} />}
        {dedans && <ToileInterieure visite={visite.current} fondu={fondu} />}
        {message && <p key={message} class="message-donjon">{message}</p>}
      </div>
      {maelstrom && <p class="carte info">🌀 {t('marine.maelstromProche', { d: km(maelstrom.d), n: maelstrom.m.vers + 1, cap: capDegres(relevement(nav.x, nav.y, maelstrom.m.x, maelstrom.m.y)) })}</p>}
      {dedans ? (
        <CommandesInterieur
          visite={visite.current}
          onChange={(f) => {
            if (f) setFondu((x) => x + 1);
            rafraichir((x) => x + 1);
          }}
          onSortir={() => {
            visite.current.actif = false;
            setDedans(false);
            setMessage(undefined);
          }}
        />
      ) : (
        <>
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
      <p class="contexte marine-allure">
        {sousMarin ? (nav.allure === 0 ? t('questanilus.stoppe') : t(`questanilus.allure.${nav.allure}`)) : nav.allure === 0 ? t('marine.aLAncre') : t(`marine.allure.${nav.allure}`)}
      </p>
        </>
      )}
      {escale?.phase === 'terre' && (
        <PanneauEscale
          d={initial}
          ile={escale.ile}
          lieu={lieuEscale}
          marquee={marquees.includes(escale.ile.id)}
          onPrendre={() => void prendre(escale.ile)}
          onMarquer={() => void marquer(escale.ile)}
          {...(onEnvol
            ? {
                enPlus: (
                  <Bouton discret onClick={() => setEnvol(envolDepuisIle(navRef.current, escale.ile))}>
                    🎈 {t('volMer.envoler')}
                  </Bouton>
                ),
              }
            : {})}
          onRembarquer={() => {
            escaleRef.current = { ...escale, phase: 'retour', debut: horloge.current };
            setEscale(escaleRef.current);
            setMessage(t('marine.retourBord'));
          }}
        />
      )}
      {/* 6.89 : de l'escale, s'envoler : le terrain d'envol de l'île. */}
      {envol && escale?.phase === 'terre' && (
        <ChoixEnvol
          nat={envol}
          onChoisir={async (appareil, style, place, perso) => {
            await garder(navRef.current);
            const pose = { ...place, pose: true };
            // 6.108 : son propre vaisseau ou son propre avion, s'il en a choisi un.
            const { vaisseauPerso: _v, avionPerso: _a, ...envolNu } = envol;
            const nature: Nature = { ...envolNu, ...(appareil === 'avion' ? { aBordAvion: true, av: pose, ...(perso ? { avionPerso: perso } : {}) } : { aBord: true, zepStyle: style, zep: pose, ...(perso ? { vaisseauPerso: perso } : {}) }) };
            const actuel = (await base.donjons.get(initial.id)) ?? dRef.current;
            const d = await enregistrerDonjon(base, { ...actuel, nature });
            void noterDonjon(base, journalEmbarque(appareil, style, initial.nom), 'lieu');
            onEnvol?.(d);
          }}
          onRepartir={() => setEnvol(undefined)}
        />
      )}
      {escale && escale.phase !== 'terre' && <p class="contexte marine-allure">🚣 {escale.phase === 'aller' ? t('marine.versLaGreve', { ile: escale.ile.nom }) : t('marine.retourBord')}</p>}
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
      <div class="rangee">
        {auMouillage && !escale && (
          <Bouton onClick={() => void sortirChaloupe(proche.ile)}>🚣 {t('marine.sortirChaloupe')}</Bouton>
        )}
        {vueIle && proche && !marquees.includes(proche.ile.id) && !escale && (
          <Bouton discret onClick={() => void marquer(proche.ile)}>
            📍 {t('marine.marquerIle', { ile: proche.ile.nom })}
          </Bouton>
        )}
      </div>
      <div class="rangee marine-options icones-seules">
        {/* 6.113.1 : des icônes seules, comme en vol (leur nom reste pour les lecteurs d'écran). */}
        {!dedans && (
          <button aria-label={t('interieur.entrer')}
            class="choix mini"
            hidden={!!persoBarre && !persoBarre.interieur}
            onClick={() => {
              barre.current = 0;
              // 6.109 : son propre navire : son intérieur importé (sinon, celui du galion).
              if (persoBarre?.interieur) visite.current.perso = persoDeVisite(persoBarre.interieur);
              else delete visite.current.perso;
              entrer(visite.current);
              setDedans(true);
              setFondu((x) => x + 1);
              const bienvenue = t('interieur.bienvenue', { lieu: persoBarre ? persoBarre.nom : t('interieur.nom.navire') });
              setMessage(bienvenue);
              setTimeout(() => setMessage((m) => (m === bienvenue ? undefined : m)), 4500);
            }}
          >
            🪟
          </button>
        )}
        <button aria-label={t('marine.carte')} class="choix mini" onClick={() => setCarte(true)}>
          🗺️
        </button>
        {/* 6.99.1 : Orbites à bord aussi : les longues traversées. */}
        <button aria-label={t('orbites.ouvrir')} class="choix mini" onClick={() => setJeu(true)}>
          ♟️
        </button>
        {ECHELLES.map((e) => (
          <button key={e} class={nav.echelle === e ? 'choix mini texte actif' : 'choix mini texte'} onClick={() => changer((n) => ({ ...n, echelle: e as Echelle }))}>
            {e === 1 ? t('marine.tempsReel') : `×${e}`}
          </button>
        ))}
      </div>
      {jeu && <Orbites habit="laiton" onFermer={() => setJeu(false)} />}
      {/* 6.74 : à la barre du galion, ou du Questanilus (on change de navire à l'arrêt). */}
      <label class="champ marine-pavillon">
        {t('questanilus.navire')}
        <select
          class="saisie"
          value={nav.navirePerso && (nav.navire ?? 'galion') === 'galion' ? `perso:${nav.navirePerso}` : (nav.navire ?? 'galion')}
          disabled={nav.allure !== 0 || !!escale || plonge}
          onChange={(e) => {
            const brut = (e.target as HTMLSelectElement).value;
            // 6.109 : ou l'un de ses navires du Garage (il navigue comme le galion).
            const perso = brut.startsWith('perso:') ? brut.slice(6) : undefined;
            const v = (perso ? 'galion' : brut) as NavireMer;
            changer((n) => {
              const { navirePerso: _p, ...reste } = n;
              return { ...reste, navire: v, ...(perso ? { navirePerso: perso } : {}) };
            });
            setMessage(perso ? t('marine.persoALaBarre', { nom: naviresPerso.find((p) => p.id === perso)?.nom ?? '' }) : t(v === 'questanilus' ? 'questanilus.aLaBarre' : v === 'questacorsaire' ? 'corsaire.aLaBarre' : 'questanilus.galionALaBarre'));
            void garder(navRef.current);
          }}
        >
          <option value="galion">{t('questanilus.galion')}</option>
          <option value="questanilus">Questanilus</option>
          <option value="questacorsaire">Quest of the Seas</option>
          {naviresPerso.map((p) => (
            <option key={p.id} value={`perso:${p.id}`}>
              {p.nom}
            </option>
          ))}
        </select>
      </label>
      {!sousMarin && nav.navire !== 'questacorsaire' && (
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
      )}
      <div class="rangee">
        {sousMarin && !escale && !plonge && (
          <Bouton
            onClick={() => {
              // 6.74 : le Questanilus plonge : machines stoppées, il s'enfonce, et l'on se retrouve au fond.
              changer((n) => ({ ...n, allure: 0 }));
              plongee.current = { debut: horloge.current, remonter: false };
              setPlonge(true);
              setMessage(t('questanilus.plonge'));
              void noterDonjon(base, t('questanilus.journalPlonge', { nom: initial.nom }), 'lieu');
            }}
          >
            🌊 {t('questanilus.plonger')}
          </Bouton>
        )}
        {!sousMarin && nav.allure === 0 && !escale && (
          <Bouton discret onClick={() => void finirPlongee()}>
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
      {carte && !cielVu && <CarteMerPlein d={dRef.current} nav={nav} onFermer={() => setCarte(false)} {...(reg.cielReel ? { onCiel: () => setCielVu(true) } : {})} />}
      {carte && cielVu && <CarteDuCiel onFermer={() => (setCarte(false), setCielVu(false))} onCarte={() => setCielVu(false)} />}
    </section>
  );
}
