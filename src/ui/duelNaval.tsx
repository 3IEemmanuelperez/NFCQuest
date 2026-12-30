// 6.123 : le duel naval (Bêta), « As des as » sur la mer. Le même jeu que le duel aérien : chaque capitaine choisit
// en secret sa manœuvre, les deux se jouent en même temps, on regarde les navires évoluer sur la houle, puis les
// bordées partent (par le flanc), dans la fumée et les gerbes. Contre l'ordinateur, à deux sur un téléphone, ou
// chacun sur le sien (on s'annonce les lettres). Le galion, le Questacorsaire, ou ses navires du Garage.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { aspectDe, droiteDe, type Manoeuvre, type Repere, type V3, type Vitesse } from '../domaine/duel';
import {
  allureAuVent,
  allureNavale,
  angleAuVent,
  annoncerNaval,
  annonceOrdinateurNaval,
  apresPerdusNaval,
  bordeePossible,
  bordVers,
  choixOrdinateurNaval,
  DIRECTIONS_NAVALES,
  distanceNavale,
  hasardDuel,
  interditNaval,
  jouerTourNaval,
  manoeuvreNavale,
  MANOEUVRES_NAVALES,
  nouveauDuelNaval,
  perduOrdinateurNaval,
  permisesNavales,
  porteeNavale,
  positionNavaleEn,
  poursuiviNaval,
  PROFILS_NAVIRE,
  SORTES_NAVIRE,
  ventAuTour,
  type Capitaine,
  type DirectionNavale,
  type DuelNaval as Duel,
  type NiveauNaval,
  type SorteNavire,
} from '../domaine/duelNaval';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { astresMaintenant } from './aLaBarre';
import { cielActuel } from './cielVivant';
import { Bouton } from './commun';
import { contexte } from './intemperies';
import { armerMoteur, hauteurMer, type Moteur, type NavireScene, type Scene } from './marine';
import { usePleinEcran } from './pleinEcran';
import { bordee, impact, volumeDistance } from './sonsMoteur';
import { chargerVaisseauxPerso, vaisseauPerso, type VaisseauPerso } from './vaisseauxPerso';

type Mode = 'solo' | 'unTel' | 'deuxTel';
interface ReglageNaval {
  mode: Mode;
  niveau: NiveauNaval;
  cote: 0 | 1;
  sortes: [SorteNavire, SorteNavire];
  /** Le navire : 'galion', 'questacorsaire', ou 'perso:<id>' (un navire du Garage). */
  navires: [string, string];
}
type Etape = { k: 'choix'; qui: 0 | 1 } | { k: 'cache'; qui: 0 | 1 } | { k: 'echange' } | { k: 'anim' } | { k: 'resultat' };

const DUREE_ANIM = 4200;
const NAVIRES_ORIGINE = ['galion', 'questacorsaire'] as const;
const COULEURS: [V3, V3] = [
  [1, 0.3, 0.2],
  [0.35, 0.75, 1],
];
const PICTO_DIR: Record<DirectionNavale, string> = { gauche: '←', droit: '↑', droite: '→' };
const nomNavire = (n: string, persos: VaisseauPerso[]) => (n.startsWith('perso:') ? (persos.find((p) => `perso:${p.id}` === n)?.nom ?? '?') : t(`duelNaval.navire.${n}` as 'duelNaval.navire.galion'));
const nomManoeuvre = (l: string) => {
  const mn = manoeuvreNavale(l);
  return mn ? `${mn.lettre} · ${t(`duelNaval.m.${mn.cle}` as 'duelNaval.m.droitDevant')}` : l;
};
/** La longueur d'un navire (m) : le galion en fait 34. */
const longueurNavire = (n: string) => (n.startsWith('perso:') ? (vaisseauPerso(n.slice(6))?.longueur ?? 34) : 34);

function ReglageDuelNaval({ initial, onCommencer, onRetour }: { initial: ReglageNaval; onCommencer: (r: ReglageNaval) => void; onRetour: () => void }) {
  const [r, setR] = useState<ReglageNaval>(initial);
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['navire']).then(setPersos);
  }, []);
  const navires = [...NAVIRES_ORIGINE, ...persos.map((p) => `perso:${p.id}`)];
  const maj = (p: Partial<ReglageNaval>) => setR((x) => ({ ...x, ...p }));
  const nomCapitaine = (i: 0 | 1) => (r.mode === 'solo' ? t(i ? 'duel.ordinateur' : 'duel.vous') : r.mode === 'unTel' ? t('duel.joueur', { n: i + 1 }) : t(i === r.cote ? 'duel.vous' : 'duel.adversaire'));
  return (
    <section class="ecran donjon duel">
      <h1>⚓ {t('duelNaval.titre')}</h1>
      <p class="contexte">{t('duelNaval.aide')}</p>
      <div class="carte">
        <p class="meteo-titre">{t('duel.modeTitre')}</p>
        <div class="univers-filtre">
          {(['solo', 'unTel', 'deuxTel'] as Mode[]).map((m) => (
            <button key={m} class={r.mode === m ? 'puce actif' : 'puce'} onClick={() => maj({ mode: m })}>
              {t(`duel.mode.${m}` as 'duel.mode.solo')}
            </button>
          ))}
        </div>
        <p class="contexte">{t(`duel.modeAide.${r.mode}` as 'duel.modeAide.solo')}</p>
        {r.mode === 'solo' && (
          <div class="univers-filtre">
            {(['cadet', 'as'] as NiveauNaval[]).map((n) => (
              <button key={n} class={r.niveau === n ? 'puce actif' : 'puce'} onClick={() => maj({ niveau: n })}>
                {t(`duel.niveau.${n}` as 'duel.niveau.as')}
              </button>
            ))}
          </div>
        )}
        {r.mode === 'deuxTel' && (
          <div class="univers-filtre">
            {([0, 1] as const).map((c) => (
              <button key={c} class={r.cote === c ? 'puce actif' : 'puce'} onClick={() => maj({ cote: c })}>
                {t('duel.jeSuis', { n: c + 1 })}
              </button>
            ))}
          </div>
        )}
      </div>
      {([0, 1] as const).map((i) => (
        <div class="carte" key={i}>
          <p class="meteo-titre">
            {r.mode === 'unTel' ? '' : `${t('duel.joueur', { n: i + 1 })} · `}
            {nomCapitaine(i)}
          </p>
          <div class="univers-filtre">
            {SORTES_NAVIRE.map((s) => (
              <button key={s} class={r.sortes[i] === s ? 'puce actif' : 'puce'} onClick={() => maj({ sortes: (i ? [r.sortes[0], s] : [s, r.sortes[1]]) as [SorteNavire, SorteNavire] })}>
                {t(`duelNaval.sorte.${s}` as 'duelNaval.sorte.vaisseau')}
              </button>
            ))}
          </div>
          <p class="contexte">{t(`duelNaval.sorteAide.${r.sortes[i]}` as 'duelNaval.sorteAide.vaisseau')}</p>
          <div class="univers-filtre">
            {navires.map((n) => (
              <button key={n} class={r.navires[i] === n ? 'puce actif' : 'puce'} onClick={() => maj({ navires: (i ? [r.navires[0], n] : [n, r.navires[1]]) as [string, string] })}>
                {n.startsWith('perso:') ? '🛳️' : '⛵'} {nomNavire(n, persos)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div class="rangee">
        <Bouton onClick={() => onCommencer(r)}>⚓ {t('duelNaval.commencer')}</Bouton>
        <Bouton discret onClick={onRetour}>
          {t('duelNaval.retour')}
        </Bouton>
      </div>
    </section>
  );
}

function GrilleNavale({ capitaine, choisie, onChoisir }: { capitaine: Capitaine; choisie?: string; onChoisir: (l: string) => void }) {
  const peut = permisesNavales(capitaine).map((m) => m.lettre);
  return (
    <div class="duel-grille">
      {([0, 1, 2] as Vitesse[]).map((v) => (
        <div key={v} class="duel-vitesse">
          <p class="duel-vitesse-titre">{t(`duelNaval.vitesse.${v}` as 'duelNaval.vitesse.0')}</p>
          <div class="duel-boutons">
            {MANOEUVRES_NAVALES.filter((m) => m.vitesse === v).map((m: Manoeuvre) => {
              const ok = peut.includes(m.lettre);
              const pourquoi = ok ? undefined : interditNaval(capitaine, m);
              return (
                <button key={m.lettre} class={`duel-m${choisie === m.lettre ? ' actif' : ''}`} disabled={!ok} title={pourquoi ? t(`duelNaval.interdit.${pourquoi}` as 'duelNaval.interdit.rapides') : undefined} onClick={() => onChoisir(m.lettre)}>
                  <span class="duel-picto" aria-hidden="true">
                    {m.picto}
                  </span>
                  <span class="duel-lettre">{m.lettre}</span>
                  <span class="duel-nom">{t(`duelNaval.m.${m.cle}` as 'duelNaval.m.droitDevant')}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * La carte tactique (la vue du ciel) : les deux navires vus de haut, l'angle de tir de leurs batteries (vert : chargée ;
 * gris : elle recharge), les portées autour de soi, et le vent.
 */
function PlanTactique({ duel, vueDe }: { duel: Duel; vueDe: 0 | 1 }) {
  const W = 320;
  const H = 240;
  const [a, b] = duel.capitaines.map((c) => c.repere);
  const mx = (a!.pos[0] + b!.pos[0]) / 2;
  const mz = (a!.pos[2] + b!.pos[2]) / 2;
  const etendue = Math.max(260, Math.hypot(a!.pos[0] - b!.pos[0], a!.pos[2] - b!.pos[2]) * 1.5);
  const k = Math.min(W, H) / etendue;
  const X = (x: number) => W / 2 + (x - mx) * k;
  const Y = (z: number) => H / 2 + (z - mz) * k;
  const moi = duel.capitaines[vueDe].repere;
  const secteur = (r: Repere, bord: 1 | -1, portee: number, couleur: string, cle: string) => {
    const dr = droiteDe(r);
    const base = Math.atan2(dr[2] * bord, dr[0] * bord);
    const arc = (arcDuPlan * Math.PI) / 180;
    const p0 = [X(r.pos[0]), Y(r.pos[2])];
    const pa = [X(r.pos[0] + Math.cos(base - arc) * portee), Y(r.pos[2] + Math.sin(base - arc) * portee)];
    const pb = [X(r.pos[0] + Math.cos(base + arc) * portee), Y(r.pos[2] + Math.sin(base + arc) * portee)];
    return <path key={cle} d={`M${p0[0]},${p0[1]} L${pa[0]},${pa[1]} A${portee * k},${portee * k} 0 0 1 ${pb[0]},${pb[1]} Z`} fill={couleur} opacity="0.28" />;
  };
  const vent = ventAuTour(duel.tour);
  return (
    <svg class="duel-plan" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('duelNaval.ciel')}>
      <rect x="0" y="0" width={W} height={H} fill="#0b2a3a" opacity="0.92" />
      {[95, 190, 310].map((r) => (
        <circle key={r} cx={X(moi.pos[0])} cy={Y(moi.pos[2])} r={r * k} fill="none" stroke="#7fb3c9" stroke-width="0.6" stroke-dasharray="3 3" opacity="0.6" />
      ))}
      {duel.capitaines.map((c, i) => [
        secteur(c.repere, -1, 310, c.charges[0] ? (i ? '#5bc0ff' : '#ff6a4d') : '#888', `b${i}`),
        secteur(c.repere, 1, 310, c.charges[1] ? (i ? '#5bc0ff' : '#ff6a4d') : '#888', `t${i}`),
      ])}
      {duel.capitaines.map((c, i) => {
        const r = c.repere;
        const ang = (Math.atan2(r.av[2], r.av[0]) * 180) / Math.PI;
        return (
          <g key={i} transform={`translate(${X(r.pos[0])},${Y(r.pos[2])}) rotate(${ang})`}>
            <path d="M12,0 L4,-4 L-10,-4 L-10,4 L4,4 Z" fill={i ? '#5bc0ff' : '#ff6a4d'} stroke="#fff" stroke-width="0.8" />
          </g>
        );
      })}
      <g transform={`translate(${W - 26},26)`}>
        <circle r="18" fill="#000" opacity="0.35" />
        <line x1={-vent[0] * 13} y1={-vent[2] * 13} x2={vent[0] * 13} y2={vent[2] * 13} stroke="#e8f4ff" stroke-width="2" />
        <circle cx={vent[0] * 13} cy={vent[2] * 13} r="3" fill="#e8f4ff" />
        <text y="30" fill="#e8f4ff" font-size="9" text-anchor="middle">
          💨
        </text>
      </g>
    </svg>
  );
}
/** L'angle de tir d'une batterie, sur la carte (à mi-portée). */
const arcDuPlan = 36;

const directionsPossibles = (c: Capitaine) => DIRECTIONS_NAVALES.filter((d) => permisesNavales({ ...c, annonce: undefined }).some((m) => m.direction === d));
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Le cap du moteur de la mer (son avant : sin, −cos) d'un repère du duel. */
const capDe = (r: Repere) => Math.atan2(r.av[0], -r.av[2]);

export function DuelNavalJeu({ onRetour, onSortir }: { onRetour: () => void; onSortir: () => void }) {
  const [reglage, setReglage] = useState<ReglageNaval>({ mode: 'solo', niveau: 'cadet', cote: 0, sortes: ['vaisseau', 'fregate'], navires: ['galion', 'questacorsaire'] });
  const [enJeu, setEnJeu] = useState(false);
  if (!enJeu)
    return (
      <ReglageDuelNaval
        initial={reglage}
        onRetour={onRetour}
        onCommencer={(r) => {
          setReglage(r);
          setEnJeu(true);
        }}
      />
    );
  return <PartieNavale reglage={reglage} onReglage={() => setEnJeu(false)} onSortir={onSortir} />;
}

function PartieNavale({ reglage, onReglage, onSortir }: { reglage: ReglageNaval; onReglage: () => void; onSortir: () => void }) {
  const { mode, cote } = reglage;
  const alea = useMemo(() => hasardDuel(Date.now() | 0), []);
  const [duel, setDuel] = useState<Duel>(() => nouveauDuelNaval(reglage.sortes[0], reglage.sortes[1]));
  const premiere = (): Etape => (mode === 'solo' ? { k: 'choix', qui: 0 } : mode === 'unTel' ? { k: 'cache', qui: 0 } : { k: 'choix', qui: cote });
  const [etape, setEtape] = useState<Etape>(premiere);
  const choix = useRef<[string | undefined, string | undefined]>([undefined, undefined]);
  const [selection, setSelection] = useState<string>();
  const [annonceIa, setAnnonceIa] = useState<DirectionNavale>();
  const [perdusChoix, setPerdusChoix] = useState<['cherche' | 'fuit' | undefined, 'cherche' | 'fuit' | undefined]>([undefined, undefined]);
  const [erreur, setErreur] = useState('');
  /** La vue : derrière son navire (de trois quarts), sur le pont, ou du ciel (pour juger les angles). */
  const [vue, setVue] = useState<'exterieur' | 'pont' | 'ciel'>('exterieur');
  const local: 0 | 1 = mode === 'deuxTel' ? cote : 0;
  const [vueDe, setVueDe] = useState<0 | 1>(local);
  const pe = usePleinEcran(false);
  const toile = useRef<HTMLCanvasElement>(null);
  const cible = useRef<HTMLDivElement>(null);
  const etat = useRef({ duel, vue, vueDe, anim: 0 });
  etat.current.duel = duel;
  etat.current.vue = vue;
  etat.current.vueDe = vueDe;
  const [sonActif, setSonActif] = useState(true);
  const sonRef = useRef(true);
  sonRef.current = sonActif;
  // Les navires du Garage : chargés pour qu'on les voie (le moteur les lit à la demande).
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['navire']);
  }, []);
  const reveiller = () => {
    if (sonRef.current) contexte();
  };
  /** Les bordées du dernier tour : le grondement des canons, puis les coups au but. */
  const sonsBordees = (d: Duel) => {
    if (!sonRef.current) return;
    const dernier = d.historique.at(-1);
    if (!dernier) return;
    const dist = distanceNavale(d);
    for (const b of dernier.bordees) {
      const soi = b.de === etat.current.vueDe;
      bordee(soi ? 0.9 : Math.max(0.3, volumeDistance(dist, 80)), b.de * 0.25);
      if (b.degats > 0) impact(soi ? volumeDistance(dist, 80) : 1, 0.5 + b.de * 0.25);
    }
  };

  const nom = (i: 0 | 1) => (mode === 'solo' ? t(i ? 'duel.ordinateur' : 'duel.vous') : mode === 'unTel' ? t('duel.joueur', { n: i + 1 }) : t(i === cote ? 'duel.vous' : 'duel.adversaire'));
  const estMoi = (i: 0 | 1) => mode !== 'unTel' && i === local;

  // La boucle de dessin : la mer, les deux navires (en pleine manœuvre, ou à leur place), la canonnade.
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let moteur: Moteur | undefined;
    try {
      moteur = armerMoteur(c);
    } catch (e) {
      console.error(e);
    }
    if (!moteur) return;
    const mot = moteur;
    let id = 0;
    const t0 = performance.now();
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const e = etat.current;
      const d = e.duel;
      const maintenant = performance.now();
      const s = (maintenant - t0) / 1000;
      const dernier = d.historique.at(-1);
      let reps: [Repere, Repere] = [d.capitaines[0].repere, d.capitaines[1].repere];
      const enAnim = !!dernier && e.anim > 0 && maintenant - e.anim < DUREE_ANIM;
      if (dernier && enAnim) {
        const f = ease((maintenant - e.anim) / DUREE_ANIM);
        reps = [0, 1].map((i) => positionNavaleEn(dernier.avant[i]!, manoeuvreNavale(dernier.lettres[i]!)!, f, dernier.allures[i]!)) as [Repere, Repere];
      }
      const v = e.vueDe;
      const moi = reps[v];
      const lui = reps[1 - v]!;
      const dx = lui.pos[0] - moi.pos[0];
      const dz = lui.pos[2] - moi.pos[2];
      const dist = Math.hypot(dx, dz) || 1;
      const u: V3 = [dx / dist, 0, dz / dist];
      const L = longueurNavire(reglage.navires[v]);
      // La caméra : sur la dunette (à la poupe, haut), le regard sur l'autre ; ou derrière son navire, dans l'axe.
      let cam: V3;
      let camH: number;
      let vise: V3;
      let viseH = 3;
      const cote: V3 = [-u[2], 0, u[0]];
      if (e.vue !== 'pont') {
        // De trois quarts arrière, un peu en hauteur : son navire devant, l'autre au loin, à côté de ses voiles.
        cam = plus(plus(moi.pos, u, -L * 2.4), cote, L * 1.5);
        camH = L * 0.95;
        vise = plus(moi.pos, u, Math.min(dist * 0.55, L * 6));
      } else {
        cam = plus(moi.pos, moi.av, -L * 0.36);
        camH = L * 0.36;
        vise = lui.pos;
        viseH = lui.pos[1] + 4;
      }
      const rel = (p: V3): V3 => [p[0] - cam[0], p[1], p[2] - cam[2]];
      const vent = ventAuTour(d.tour);
      const houle = 1.1;
      const navire = (i: 0 | 1, r: Repere): NavireScene => {
        const hm = (ox: number, oz: number) => hauteurMer(r.pos[0] + ox, r.pos[2] + oz, s, 4, houle);
        const av = hm(r.av[0] * 13, r.av[2] * 13);
        const ar = hm(-r.av[0] * 13, -r.av[2] * 13);
        const dr = droiteDe(r);
        const tri = hm(dr[0] * 4, dr[2] * 4);
        const bab = hm(-dr[0] * 4, -dr[2] * 4);
        const vit = enAnim && dernier ? manoeuvreNavale(dernier.lettres[i])!.vitesse : 1;
        const st = reglage.navires[i];
        return {
          pos: rel([r.pos[0], (av + ar + tri + bab) / 4, r.pos[2]]),
          cap: capDe(r),
          roulis: Math.atan2(bab - tri, 8) * 0.7 + 0.04,
          tangage: Math.atan2(av - ar, 26) * 0.9,
          pavillon: i ? 'france' : 'angleterre',
          allure: 1 + vit,
          ...(st === 'questacorsaire' ? { corsaire: true } : st.startsWith('perso:') ? { perso: st.slice(6) } : {}),
        } as NavireScene;
      };
      // La canonnade, après la manœuvre : les éclairs le long du flanc qui tire, la fumée qui dérive sous le vent ; sur
      // l'autre, les coups au but (un éclair, de la fumée noire) ou les gerbes des boulets perdus.
      const effets: NonNullable<Scene['effets']> = [];
      if (dernier && !enAnim && e.anim > 0) {
        const tps = (maintenant - e.anim - DUREE_ANIM) / 1000;
        dernier.bordees.forEach((b, k) => {
          const a = reps[b.de];
          const cib = reps[1 - b.de]!;
          const La = longueurNavire(reglage.navires[b.de]);
          const Lc = longueurNavire(reglage.navires[1 - b.de]!);
          const flanc = b.bord === 'tribord' ? 1 : -1;
          const dr = droiteDe(a);
          const t1 = tps - k * 0.25;
          for (let c = 0; c < 7; c++) {
            const tc = t1 - c * 0.13;
            if (tc < 0) continue;
            const o = plus(plus(a.pos, a.av, (c / 6 - 0.5) * La * 0.7), dr, flanc * La * 0.2);
            const bouche = rel([o[0], 3, o[2]]);
            if (tc < 0.25) effets.push({ pos: bouche, taille: 3.5 * (1 - tc * 2), couleur: [1, 0.7, 0.3], alpha: 1, additif: true });
            if (tc < 5) {
              const f = tc / 5;
              const p = plus(plus(o, dr, flanc * (3 + tc * 4)), vent, tc * 3);
              effets.push({ pos: rel([p[0], 3 + tc * 2.2, p[2]]), taille: 3 + tc * 4, couleur: [0.85, 0.85, 0.82], alpha: 0.75 * (1 - f) });
            }
          }
          const ta = t1 - 0.45;
          if (ta > 0 && ta < 3) {
            for (let c = 0; c < 6; c++) {
              const tc = ta - c * 0.1;
              if (tc < 0) continue;
              const q = (hasardDuel(d.tour * 31 + c * 7 + b.de)() - 0.5) * Lc * 0.8;
              if (b.degats > 0) {
                const p = plus(cib.pos, cib.av, q);
                if (tc < 0.3) effets.push({ pos: rel([p[0], 4, p[2]]), taille: 5 * (1 - tc * 3), couleur: [1, 0.55, 0.2], alpha: 1, additif: true });
                if (tc < 2.5) effets.push({ pos: rel([p[0], 5 + tc * 3, p[2]]), taille: 3 + tc * 3, couleur: [0.18, 0.16, 0.15], alpha: 0.8 * (1 - tc / 2.5) });
              } else {
                const p = plus(plus(cib.pos, cib.av, q), droiteDe(cib), (hasardDuel(d.tour * 17 + c)() > 0.5 ? 1 : -1) * Lc * (0.45 + c * 0.05));
                if (tc < 1.4) effets.push({ pos: rel([p[0], -0.5, p[2]]), taille: 1.6, couleur: [0.92, 0.95, 0.97], alpha: 0.85 * (1 - tc / 1.4), etire: 4 * Math.min(1, tc * 4) });
              }
            }
          }
        });
      }
      // 6.124 : notre vrai ciel, celui de maintenant (le soleil à sa place, la nuit ses étoiles et ses constellations).
      const cr = cielActuel();
      const as = astresMaintenant(cr);
      const scene: Scene = {
        t: s,
        camH,
        off: [((cam[0] % 2048) + 2048) % 2048, ((cam[2] % 2048) + 2048) % 2048],
        avant: [vise[0] - cam[0], viseH - camH, vise[2] - cam[2]],
        champ: ((e.vue !== 'pont' ? 52 : Math.max(14, Math.min(55, (2 * Math.atan((longueurNavire(reglage.navires[1 - v]!) * 1.6) / dist) * 180) / Math.PI))) * Math.PI) / 180,
        soleil: as.dir,
        coulSoleil: as.coul,
        ...(cr ? { cielReel: cr } : {}),
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: 9000,
        couverture: 0.35,
        houle,
        moi: { ...navire(v, moi), ancre: 0, profondeur: 18 },
        autres: [navire((1 - v) as 0 | 1, lui)],
        iles: [],
        sillage: [],
        maelstroms: [],
        effets,
      };
      const Lp = Math.max(1, Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)));
      const Hp = Math.max(1, Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1)));
      const ecran = mot.dessiner(scene, Lp, Hp, [rel([lui.pos[0], 8, lui.pos[2]])]);
      const el = cible.current;
      const p = ecran[0];
      if (el) {
        const dedans = e.vue === 'pont' && p && p[0] > -0.05 && p[0] < 1.05 && p[1] > -0.05 && p[1] < 1.05;
        el.style.display = dedans ? 'block' : 'none';
        if (dedans) {
          el.style.left = `${p[0] * 100}%`;
          el.style.top = `${p[1] * 100}%`;
        }
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      mot.detruire();
    };
  }, []);

  // ------------------------------------------------------------ le déroulement d'un tour

  const debutTour = (d: Duel) => {
    choix.current = [undefined, undefined];
    setSelection(undefined);
    setErreur('');
    setPerdusChoix([undefined, undefined]);
    if (d.fin || d.perdus) return setEtape({ k: 'resultat' });
    if (mode === 'solo') {
      setVueDe(0);
      setEtape({ k: 'choix', qui: 0 });
    } else if (mode === 'unTel') setEtape({ k: 'cache', qui: 0 });
    else setEtape({ k: 'choix', qui: cote });
  };
  const resoudre = (l0: string, l1: string) => {
    const suite = jouerTourNaval(duel, l0, l1);
    etat.current.anim = performance.now();
    setAnnonceIa(undefined);
    setDuel(suite);
    setEtape({ k: 'anim' });
    if (mode === 'unTel') setVueDe(0);
    setTimeout(() => setEtape({ k: 'resultat' }), DUREE_ANIM + 1600);
    setTimeout(() => sonsBordees(suite), DUREE_ANIM);
  };
  const verrouiller = () => {
    reveiller();
    if (etape.k !== 'choix' || !selection) return;
    const qui = etape.qui;
    choix.current[qui] = selection;
    setSelection(undefined);
    if (mode === 'solo') resoudre(selection, choixOrdinateurNaval(duel, 1, reglage.niveau, alea));
    else if (mode === 'unTel') {
      if (qui === 0) setEtape({ k: 'cache', qui: 1 });
      else resoudre(choix.current[0]!, selection);
    } else setEtape({ k: 'echange' });
  };
  const saisirLettreAdverse = (l: string) => {
    reveiller();
    const autre = (1 - cote) as 0 | 1;
    if (interditNaval({ ...duel.capitaines[autre], annonce: undefined }, manoeuvreNavale(l)!)) return setErreur(t('duel.lettreImpossible'));
    const mienne = choix.current[cote]!;
    resoudre(cote === 0 ? mienne : l, cote === 0 ? l : mienne);
  };
  const q = etape.k === 'resultat' && !duel.fin && !duel.perdus ? poursuiviNaval(duel) : undefined;
  const humainAnnonce = q !== undefined && (mode === 'unTel' || (mode === 'solo' ? q === 0 : q === cote));
  const continuer = () => {
    reveiller();
    let d = duel;
    if (q !== undefined && mode === 'solo' && q === 1) {
      const dir = annonceOrdinateurNaval(d, 1, reglage.niveau, alea);
      d = annoncerNaval(d, 1, dir);
      setAnnonceIa(dir);
      setDuel(d);
    }
    debutTour(d);
  };
  const annoncerDir = (dir: DirectionNavale) => {
    if (q === undefined) return;
    const d = annoncerNaval(duel, q, dir);
    setDuel(d);
    debutTour(d);
  };
  const choisirPerdus = (i: 0 | 1, c: 'cherche' | 'fuit') => {
    const nv: typeof perdusChoix = [...perdusChoix];
    nv[i] = c;
    if (mode === 'solo') nv[1] = perduOrdinateurNaval(duel, 1);
    setPerdusChoix(nv);
    if (nv[0] && nv[1]) {
      const d = apresPerdusNaval(duel, [nv[0], nv[1]]);
      if (!d.fin) etat.current.anim = 0;
      setDuel(d);
      debutTour(d);
    }
  };
  const rejouer = () => {
    etat.current.anim = 0;
    setDuel(nouveauDuelNaval(reglage.sortes[0], reglage.sortes[1]));
    setAnnonceIa(undefined);
    setVueDe(local);
    setEtape(premiere());
    choix.current = [undefined, undefined];
  };
  const revoir = () => {
    reveiller();
    if (!duel.historique.length) return;
    etat.current.anim = performance.now();
    const d = duel;
    setTimeout(() => sonsBordees(d), DUREE_ANIM);
  };

  // ------------------------------------------------------------ l'affichage

  const v = vueDe;
  const moi = duel.capitaines[v];
  const lui = duel.capitaines[1 - v]!;
  const d = distanceNavale(duel);
  const pt = porteeNavale(d);
  const dernier = duel.historique.at(-1);
  const enPosition = bordeePossible(moi.repere, lui.repere);
  const libelleBordee = (b: NonNullable<typeof dernier>['bordees'][number]) => {
    const p = t(`duel.portee.${b.portee}` as 'duel.portee.courte');
    const bord = t(`duelNaval.bord.${b.bord}` as 'duelNaval.bord.babord');
    const enf = b.enfilade ? ` ${t('duelNaval.enfilade')}` : '';
    if (b.degats <= 0) return estMoi(b.de) ? t('duelNaval.tir.manqueMoi', { bord, portee: p }) : t('duelNaval.tir.manque', { nom: nom(b.de), bord, portee: p });
    const r = b.surRenforts ? t('duelNaval.tir.renforts', { n: b.surRenforts }) : '';
    return (estMoi(b.de) ? t('duelNaval.tir.moi', { bord, portee: p, n: b.degats, r }) : t('duelNaval.tir.autre', { nom: nom(b.de), bord, portee: p, n: b.degats, r })) + enf;
  };
  const fin = duel.fin;
  const texteFin = () => {
    if (!fin) return '';
    if (fin === 'separes') return t('duelNaval.fin.separes');
    if (fin === 'nul') return t('duelNaval.fin.nul');
    const gagnant: 0 | 1 = fin === 'victoire0' || fin === 'fuite1' ? 0 : 1;
    const fuite = fin.startsWith('fuite');
    if (mode === 'unTel') return t(fuite ? 'duelNaval.fin.gagneFuite' : 'duelNaval.fin.gagne', { nom: nom(gagnant) });
    if (gagnant === local) return t(fuite ? 'duelNaval.fin.fuiteLui' : 'duelNaval.fin.victoire', { nom: nom((1 - local) as 0 | 1) });
    return t(fuite ? 'duelNaval.fin.fuiteMoi' : 'duelNaval.fin.defaite');
  };
  const Barre = ({ i }: { i: 0 | 1 }) => {
    const c = duel.capitaines[i];
    const pr = PROFILS_NAVIRE[c.sorte];
    return (
      <div class="duel-sante">
        <span class="duel-sante-nom" style={{ color: `rgb(${COULEURS[i].map((x) => Math.round(x * 230)).join(',')})` }}>
          {nom(i)}
        </span>
        <span class="duel-cases" aria-label={`${t('duelNaval.coque')} ${c.coque}/${pr.coque}`}>
          {Array.from({ length: pr.coque }, (_, k) => (
            <i key={k} class={k < c.coque ? 'plein' : ''} />
          ))}
        </span>
        {pr.renforts > 0 && (
          <span class="duel-cases boucliers" aria-label={`${t('duelNaval.renforts')} ${c.renforts}/${pr.renforts}`}>
            {Array.from({ length: pr.renforts }, (_, k) => (
              <i key={k} class={k < c.renforts ? 'plein' : ''} />
            ))}
          </span>
        )}
        <span class="duel-charges" title={t('duelNaval.charges')}>
          {c.charges[0] ? '🟢' : '⏳'}
          {c.charges[1] ? '🟢' : '⏳'}
        </span>
      </div>
    );
  };
  const qui = etape.k === 'choix' ? etape.qui : undefined;
  const autreQue = (i: 0 | 1) => (1 - i) as 0 | 1;
  const annonceAdverse = qui !== undefined ? duel.capitaines[autreQue(qui)].annonce : undefined;
  const angleVent = angleAuVent(moi.repere, duel.tour);
  const bv = bordVers(moi.repere, lui.repere);

  return (
    <section class="ecran donjon duel">
      <h1>⚓ {t('duelNaval.titre')}</h1>
      <div class="duel-hud">
        <Barre i={0} />
        <Barre i={1} />
      </div>
      <div class={`cadre-vue marine-cadre duel-cadre${pe.classe}`}>
        <canvas ref={toile} class="marine-vue" role="img" aria-label={t('duelNaval.vueAria', { nom: nom(v) })} />
        <div ref={cible} class="duel-cible" aria-hidden="true" />
        {vue === 'ciel' && <PlanTactique duel={duel} vueDe={v} />}
        {pe.boutons}
      </div>
      <div class="marine-infos duel-infos">
        <p>
          <strong>{t('duel.tour', { n: duel.tour })}</strong> · {t(`duel.portee.${pt}` as 'duel.portee.courte')}
          {pt !== 'perdu' && ` · ${t(`duelNaval.bord.${bv.bord}` as 'duelNaval.bord.babord')} · ${t(`duel.aspect.${aspectDe(moi.repere, lui.repere)}` as 'duel.aspect.face')}`}
        </p>
        <p class="contexte">
          💨 {t(`duelNaval.allure.${allureAuVent(angleVent)}` as 'duelNaval.allure.largue')} (×{allureNavale(moi, duel.tour).toFixed(2)}) ·{' '}
          {enPosition && moi.charges[enPosition.bord === 'babord' ? 0 : 1] ? `🎯 ${t('duelNaval.enPosition', { bord: t(`duelNaval.bord.${enPosition.bord}` as 'duelNaval.bord.babord') })}` : `${Math.round(bv.ecart)}° · ${Math.round(d)} m`}
        </p>
        {mode === 'unTel' && <p class="contexte">{t('duel.vueDe', { nom: nom(v) })}</p>}
      </div>
      <div class="rangee duel-vues">
        <Bouton discret onClick={() => setVue((x) => (x === 'exterieur' ? 'pont' : x === 'pont' ? 'ciel' : 'exterieur'))}>
          {vue === 'exterieur' ? `👁 ${t('duelNaval.pont')}` : vue === 'pont' ? `🗺 ${t('duelNaval.ciel')}` : `🎥 ${t('duel.exterieur')}`}
        </Bouton>
        <Bouton discret onClick={() => setSonActif((x) => !x)}>
          {sonActif ? `🔊 ${t('duel.son')}` : `🔇 ${t('duel.sonCoupe')}`}
        </Bouton>
        {dernier && (
          <Bouton discret onClick={revoir}>
            🔁 {t('duel.revoir')}
          </Bouton>
        )}
        {mode === 'unTel' && etape.k === 'resultat' && (
          <Bouton discret onClick={() => setVueDe((x) => autreQue(x))}>
            🔀 {t('duel.vueDe', { nom: nom(autreQue(v)) })}
          </Bouton>
        )}
      </div>

      {etape.k === 'cache' && (
        <div class="carte duel-cache">
          <p class="meteo-titre">📱 {t('duel.passe', { nom: nom(etape.qui) })}</p>
          <Bouton
            onClick={() => {
              reveiller();
              setVueDe(etape.qui);
              setEtape({ k: 'choix', qui: etape.qui });
            }}
          >
            {t('duel.pret', { nom: nom(etape.qui) })}
          </Bouton>
        </div>
      )}

      {etape.k === 'choix' && qui !== undefined && (
        <div class="carte duel-choix">
          <p class="meteo-titre">
            {mode === 'unTel' ? `${nom(qui)} · ` : ''}
            {t('duel.choisir')}
          </p>
          {duel.capitaines[autreQue(qui)].derniere && <p class="contexte">{t('duel.saDerniere', { nom: nom(autreQue(qui)), m: nomManoeuvre(duel.capitaines[autreQue(qui)].derniere!) })}</p>}
          {(annonceAdverse || (mode === 'solo' && annonceIa)) && <p class="contexte duel-annonce">📣 {t('duel.annonceDe', { nom: nom(autreQue(qui)), dir: t(`duel.dir.${annonceAdverse ?? annonceIa}` as 'duel.dir.gauche') })}</p>}
          {duel.capitaines[qui].annonce && <p class="contexte duel-annonce">📣 {t('duel.votreAnnonce', { dir: t(`duel.dir.${duel.capitaines[qui].annonce}` as 'duel.dir.gauche') })}</p>}
          <GrilleNavale capitaine={duel.capitaines[qui]} choisie={selection} onChoisir={setSelection} />
          <div class="rangee">
            <Bouton desactive={!selection} onClick={verrouiller}>
              🔒 {selection ? t('duel.verrouillerM', { m: nomManoeuvre(selection) }) : t('duel.verrouiller')}
            </Bouton>
          </div>
        </div>
      )}

      {etape.k === 'echange' && (
        <div class="carte duel-echange">
          <p class="meteo-titre">📣 {t('duel.annoncezLettre', { l: choix.current[cote] ?? '' })}</p>
          <p class="contexte">{t('duel.saisirLettre')}</p>
          <div class="duel-lettres">
            {MANOEUVRES_NAVALES.map((m) => (
              <button key={m.lettre} class="puce" disabled={Boolean(interditNaval({ ...duel.capitaines[autreQue(cote)], annonce: undefined }, m))} onClick={() => saisirLettreAdverse(m.lettre)}>
                {m.lettre}
              </button>
            ))}
          </div>
          {erreur && <p class="contexte erreur">{erreur}</p>}
        </div>
      )}

      {etape.k === 'anim' && <p class="contexte marine-allure">⛵ {t('duelNaval.enManoeuvre')}</p>}

      {etape.k === 'resultat' && dernier && (
        <div class="carte duel-resultat">
          <p class="meteo-titre">{t('duel.manoeuvres', { a: t('duel.saManoeuvre', { nom: nom(0), m: nomManoeuvre(dernier.lettres[0]) }), b: t('duel.saManoeuvre', { nom: nom(1), m: nomManoeuvre(dernier.lettres[1]) }) })}</p>
          {dernier.bordees.length ? dernier.bordees.map((b) => <p key={b.de}>💥 {libelleBordee(b)}</p>) : <p class="contexte">{t('duelNaval.aucuneBordee')}</p>}
        </div>
      )}

      {etape.k === 'resultat' && fin && (
        <div class="carte duel-fin">
          <p class="meteo-titre">🏁 {texteFin()}</p>
          <div class="rangee">
            <Bouton onClick={rejouer}>🔁 {t('duel.rejouer')}</Bouton>
            <Bouton discret onClick={onReglage}>
              ⚙️ {t('duel.autreDuel')}
            </Bouton>
            <Bouton discret onClick={onSortir}>
              {t('duel.quitter')}
            </Bouton>
          </div>
        </div>
      )}

      {etape.k === 'resultat' && !fin && duel.perdus && (
        <div class="carte duel-perdus">
          <p class="meteo-titre">🌫️ {t('duelNaval.perdus')}</p>
          {([0, 1] as const)
            .filter((i) => (mode === 'solo' ? i === 0 : true))
            .map((i) => (
              <div key={i} class="rangee">
                <span class="duel-perdus-nom">{mode === 'deuxTel' && i !== cote ? t('duel.etLui', { nom: nom(i) }) : nom(i)}</span>
                {(['cherche', 'fuit'] as const).map((c) => (
                  <button key={c} class={perdusChoix[i] === c ? 'puce actif' : 'puce'} onClick={() => choisirPerdus(i, c)}>
                    {t(c === 'cherche' ? 'duel.chercher' : 'duel.fuir')}
                  </button>
                ))}
              </div>
            ))}
        </div>
      )}

      {etape.k === 'resultat' && !fin && !duel.perdus && (
        <div class="carte duel-suite">
          {q !== undefined && humainAnnonce ? (
            <>
              <p class="meteo-titre">📣 {mode === 'unTel' ? t('duelNaval.poursuiviJoueur', { nom: nom(q) }) : t('duelNaval.poursuiviMoi')}</p>
              <div class="univers-filtre">
                {directionsPossibles(duel.capitaines[q]).map((dir) => (
                  <button key={dir} class="puce" onClick={() => annoncerDir(dir)}>
                    {PICTO_DIR[dir]} {t(`duel.dir.${dir}` as 'duel.dir.gauche')}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {q !== undefined && mode === 'deuxTel' && <p class="contexte">📣 {t('duel.poursuiviDire', { nom: nom(q) })}</p>}
              {q !== undefined && mode === 'solo' && <p class="contexte">🎯 {t('duelNaval.dansSonSillage', { nom: nom(q) })}</p>}
              <Bouton onClick={continuer}>➡️ {t('duel.tourSuivant')}</Bouton>
            </>
          )}
        </div>
      )}
      {etape.k !== 'resultat' && (
        <div class="rangee">
          <Bouton discret onClick={onSortir}>
            {t('duel.quitter')}
          </Bouton>
        </div>
      )}
    </section>
  );
}
