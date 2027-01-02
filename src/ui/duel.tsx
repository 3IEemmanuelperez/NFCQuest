// 6.105 : le duel spatial (Bêta). Deux chasseurs ; à chaque tour, chaque pilote choisit en secret une manœuvre,
// puis les deux se jouent en même temps : on les regarde voler, et l'on découvre la nouvelle position en plan fixe,
// depuis son cockpit (ou de l'extérieur). Contre l'ordinateur, à deux sur un téléphone qu'on se passe, ou chacun
// sur le sien : on s'annonce alors les lettres, et les deux téléphones calculent le même combat.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  angleVers,
  annoncer,
  annonceOrdinateur,
  apresPerdus,
  aspectDe,
  choixOrdinateur,
  distance,
  droiteDe,
  hasardDuel,
  interdit,
  jouerTour,
  manoeuvre,
  MANOEUVRES,
  estJet,
  droiteDe as droiteDeRepere,
  nouveauDuel,
  perduOrdinateur,
  permises,
  portee,
  positionEn,
  poursuivi,
  PROFILS,
  tirPossible,
  vueVers,
  allureDe,
  type Direction,
  type Duel,
  type Niveau,
  type Pilote,
  type Repere,
  type SorteProfil,
  type V3,
} from '../domaine/duel';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { cielActuel } from './cielVivant';
import { DuelNavalJeu } from './duelNaval';
import { EcoleDuel } from './ecoleDuel';
import { dernierDuel, garderDernierDuel, ReplayDuel } from './replayDuel';
import type { DonneesReplay } from '../domaine/replayDuel';
import { armerDuel, AVIONS_ORIGINE, CHASSEURS_ORIGINE, longueurStyle, type Eclat, type Trait } from './moteurDuel';
import { usePleinEcran } from './pleinEcran';
import { contexte } from './intemperies';
import { creerSonMoteur, impact, rafale, volumeDistance, type SonMoteur, type SorteMoteur } from './sonsMoteur';
import { chargerVaisseauxPerso, vaisseauPerso, type VaisseauPerso } from './vaisseauxPerso';

type Mode = 'solo' | 'unTel' | 'deuxTel';
/** 6.106 : le décor du duel, l'espace ou le ciel (le même jeu, en avions). */
type Decor = 'espace' | 'ciel';

interface Reglage {
  mode: Mode;
  decor: Decor;
  niveau: Niveau;
  /** Chacun sur son téléphone : le pilote qu'on est (0 : le joueur 1, 1 : le joueur 2). */
  cote: 0 | 1;
  profils: [SorteProfil, SorteProfil];
  styles: [string, string];
}

type Etape = { k: 'choix'; qui: 0 | 1 } | { k: 'cache'; qui: 0 | 1 } | { k: 'echange' } | { k: 'anim' } | { k: 'resultat' };

const DUREE_ANIM = 3400;
const COULEURS: [V3, V3] = [
  [1, 0.28, 0.16],
  [0.3, 1, 0.4],
];
// Dans le ciel, des balles traçantes, jaunes et orangées.
const TRACANTES: [V3, V3] = [
  [1, 0.85, 0.35],
  [1, 0.55, 0.2],
];
const ORIGINE: Record<Decor, readonly string[]> = { espace: CHASSEURS_ORIGINE, ciel: AVIONS_ORIGINE };
/** 6.107 : le bruit d'un appareil : la propulsion d'un avion du Garage ; l'hélice pour le Biplan et le Triplan ;
 * la réaction pour les vaisseaux, quand ils volent dans le ciel. */
function sorteDe(style: string): SorteMoteur {
  if (style.startsWith('perso:')) {
    const p = vaisseauPerso(style.slice(6));
    return p?.famille === 'avion' ? (p.propulsion ?? 'helice') : 'reaction';
  }
  return style === 'biplan' || style === 'triplan' ? 'helice' : 'reaction';
}
const titreDuel = (d: Decor) => t(d === 'ciel' ? 'duel.titreCiel' : 'duel.titre');
/** 6.129 : dans le ciel, les avions à réaction (la postcombustion leur est ouverte). */
const reacteursDe = (r: Reglage): [boolean, boolean] => (r.decor === 'ciel' ? [sorteDe(r.styles[0]) === 'reaction', sorteDe(r.styles[1]) === 'reaction'] : [false, false]);
const nomProfil = (d: Decor, p: SorteProfil) => t(`duel.${d === 'ciel' ? 'profilCiel' : 'profil'}.${p}` as 'duel.profil.boucliers');
const aideProfil = (d: Decor, p: SorteProfil) => t(`duel.${d === 'ciel' ? 'profilAideCiel' : 'profilAide'}.${p}` as 'duel.profilAide.boucliers');
const DIRECTIONS: Direction[] = ['gauche', 'droit', 'droite', 'haut', 'bas'];
const PICTO_DIR: Record<Direction, string> = { gauche: '←', droit: '↑', droite: '→', haut: '⤴', bas: '⤵' };

const nomStyle = (style: string, persos: VaisseauPerso[]) => (style.startsWith('perso:') ? (persos.find((p) => `perso:${p.id}` === style)?.nom ?? '?') : t(`duel.vaisseau.${style}` as 'duel.vaisseau.fleche'));
const nomManoeuvre = (l: string) => {
  const mn = manoeuvre(l);
  return mn ? `${mn.lettre} · ${t(`duel.m.${mn.cle}` as 'duel.m.toutDroit')}` : l;
};

/** Le réglage du duel : le mode, le niveau, les deux chasseurs (profil et vaisseau). */
function ReglageDuel({ initial, onCommencer, onSortir, onNaval, onEcole, onReplay }: { initial: Reglage; onCommencer: (r: Reglage) => void; onSortir: () => void; onNaval: () => void; onEcole: (r: Reglage) => void; onReplay: (d: DonneesReplay) => void }) {
  const [r, setR] = useState<Reglage>(initial);
  const dernier = useMemo(() => dernierDuel(), []);
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['spatial', 'avion']).then(setPersos);
  }, []);
  // Les siens d'abord : les avions dans le ciel, les vaisseaux dans l'espace ; puis les autres.
  const famille = r.decor === 'ciel' ? 'avion' : 'spatial';
  const tries = [...persos.filter((p) => p.famille === famille), ...persos.filter((p) => p.famille !== famille)];
  const styles = [...ORIGINE[r.decor], ...tries.map((p) => `perso:${p.id}`)];
  const changerDecor = (d: Decor) =>
    setR((x) => ({
      ...x,
      decor: d,
      styles: x.styles.map((s, i) => (s.startsWith('perso:') ? s : ORIGINE[d][i]!)) as [string, string],
    }));
  const nomPilote = (i: 0 | 1) => (r.mode === 'solo' ? t(i ? 'duel.ordinateur' : 'duel.vous') : r.mode === 'unTel' ? t('duel.joueur', { n: i + 1 }) : t(i === r.cote ? 'duel.vous' : 'duel.adversaire'));
  const maj = (p: Partial<Reglage>) => setR((x) => ({ ...x, ...p }));
  return (
    <section class="ecran donjon duel">
      <h1>⚔️ {titreDuel(r.decor)}</h1>
      <p class="contexte">{t('duel.aide')}</p>
      <div class="carte">
        <p class="meteo-titre">{t('duel.decorTitre')}</p>
        <div class="univers-filtre">
          {(['espace', 'ciel'] as Decor[]).map((d) => (
            <button key={d} class={r.decor === d ? 'puce actif' : 'puce'} onClick={() => changerDecor(d)}>
              {d === 'ciel' ? '☁️' : '🌌'} {t(`duel.decor.${d}` as 'duel.decor.ciel')}
            </button>
          ))}
          {/* 6.123 : la mer : le duel naval (ses navires, ses bordées, son vent). */}
          <button class="puce" onClick={onNaval}>
            🌊 {t('duel.decor.mer')}
          </button>
        </div>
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
            {(['cadet', 'as'] as Niveau[]).map((n) => (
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
            {nomPilote(i)}
          </p>
          <div class="univers-filtre">
            {(['boucliers', 'intercepteur'] as SorteProfil[]).map((p) => (
              <button
                key={p}
                class={r.profils[i] === p ? 'puce actif' : 'puce'}
                onClick={() => maj({ profils: (i ? [r.profils[0], p] : [p, r.profils[1]]) as [SorteProfil, SorteProfil] })}
              >
                {nomProfil(r.decor, p)}
              </button>
            ))}
          </div>
          <p class="contexte">{aideProfil(r.decor, r.profils[i])}</p>
          <div class="univers-filtre">
            {styles.map((s) => (
              <button key={s} class={r.styles[i] === s ? 'puce actif' : 'puce'} onClick={() => maj({ styles: (i ? [r.styles[0], s] : [s, r.styles[1]]) as [string, string] })}>
                {s.startsWith('perso:') ? (persos.find((p) => `perso:${p.id}` === s)?.famille === 'avion' ? '🛩️' : '🛸') : r.decor === 'ciel' ? '✈️' : '🚀'} {nomStyle(s, persos)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div class="rangee">
        <Bouton onClick={() => onCommencer(r)}>⚔️ {t('duel.commencer')}</Bouton>
        {/* 6.131 : l'école de pilotage : son appareil seul, pour apprendre les manœuvres. */}
        <Bouton discret onClick={() => onEcole(r)}>
          🎓 {t('duel.ecole.entrer')}
        </Bouton>
        {/* 6.134 : revoir le dernier duel joué. */}
        {dernier && (
          <Bouton discret onClick={() => onReplay(dernier)}>
            🎬 {t('duel.replay.dernier')}
          </Bouton>
        )}
        <Bouton discret onClick={onSortir}>
          {t('duel.quitter')}
        </Bouton>
      </div>
    </section>
  );
}

/** Les manœuvres d'un pilote, par vitesse ; les interdites sont grisées, avec leur raison. */
function GrilleManoeuvres({ pilote, choisie, onChoisir }: { pilote: Pilote; choisie?: string; onChoisir: (l: string) => void }) {
  const peut = permises(pilote).map((m) => m.lettre);
  return (
    <div class="duel-grille">
      {(pilote.reacteur ? [0, 1, 2, 3] : [0, 1, 2]).map((v) => (
        <div key={v} class="duel-vitesse">
          <p class="duel-vitesse-titre">
            {t(`duel.vitesse.${v}` as 'duel.vitesse.0')}
            {v === 3 ? ` · ${t('duel.kerosene', { n: pilote.pc ?? 0 })} · ${t('duel.aerofreinsReste', { n: pilote.af ?? 0 })}` : ''}
          </p>
          <div class="duel-boutons">
            {MANOEUVRES.filter((m) => (v === 3 ? estJet(m) : m.vitesse === v && !estJet(m))).map((m) => {
              const ok = peut.includes(m.lettre);
              const pourquoi = ok ? undefined : interdit(pilote, m);
              return (
                <button
                  key={m.lettre}
                  class={`duel-m${choisie === m.lettre ? ' actif' : ''}`}
                  disabled={!ok}
                  title={pourquoi ? t(`duel.interdit.${pourquoi}` as 'duel.interdit.rapides') : undefined}
                  onClick={() => onChoisir(m.lettre)}
                >
                  <span class="duel-picto" aria-hidden="true">
                    {m.picto}
                  </span>
                  <span class="duel-lettre">{m.lettre}</span>
                  <span class="duel-nom">{t(`duel.m.${m.cle}` as 'duel.m.toutDroit')}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Les directions qu'un pilote poursuivi peut annoncer (celles d'au moins une manœuvre permise). */
const directionsPossibles = (p: Pilote) => DIRECTIONS.filter((d) => permises({ ...p, annonce: undefined }).some((m) => m.direction === d));

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export function DuelSpatial({ onSortir }: { onSortir: () => void }) {
  const [reglage, setReglage] = useState<Reglage>({ mode: 'solo', decor: 'espace', niveau: 'cadet', cote: 0, profils: ['boucliers', 'intercepteur'], styles: ['fleche', 'guepe'] });
  const [enJeu, setEnJeu] = useState(false);
  const [naval, setNaval] = useState(false);
  const [ecole, setEcole] = useState(false);
  const [replay, setReplay] = useState<DonneesReplay>();
  if (replay) return <ReplayDuel donnees={replay} sortes={[sorteDe(replay.styles[0]), sorteDe(replay.styles[1])]} onFermer={() => setReplay(undefined)} />;
  if (naval) return <DuelNavalJeu onRetour={() => setNaval(false)} onSortir={onSortir} />;
  if (ecole)
    return (
      <EcoleDuel
        decor={reglage.decor}
        profils={reglage.profils}
        styles={reglage.styles}
        reacteurs={reacteursDe(reglage)}
        sorte={sorteDe(reglage.styles[0])}
        onRetour={() => setEcole(false)}
        onSortir={onSortir}
      />
    );
  if (!enJeu)
    return (
      <ReglageDuel
        initial={reglage}
        onNaval={() => setNaval(true)}
        onEcole={(r) => {
          setReglage(r);
          setEcole(true);
        }}
        onReplay={setReplay}
        onSortir={onSortir}
        onCommencer={(r) => {
          setReglage(r);
          setEnJeu(true);
        }}
      />
    );
  return <PartieDuel reglage={reglage} onReglage={() => setEnJeu(false)} onSortir={onSortir} />;
}

function PartieDuel({ reglage, onReglage, onSortir }: { reglage: Reglage; onReglage: () => void; onSortir: () => void }) {
  const { mode, cote, decor } = reglage;
  const ciel = decor === 'ciel';
  const alea = useMemo(() => hasardDuel(Date.now() | 0), []);
  const [duel, setDuel] = useState<Duel>(() => nouveauDuel(reglage.profils[0], reglage.profils[1], reacteursDe(reglage)));
  const premiere = (): Etape => (mode === 'solo' ? { k: 'choix', qui: 0 } : mode === 'unTel' ? { k: 'cache', qui: 0 } : { k: 'choix', qui: cote });
  const [etape, setEtape] = useState<Etape>(premiere);
  const choix = useRef<[string | undefined, string | undefined]>([undefined, undefined]);
  const [selection, setSelection] = useState<string>();
  const [annonceIa, setAnnonceIa] = useState<Direction>();
  const [perdusChoix, setPerdusChoix] = useState<['cherche' | 'fuit' | undefined, 'cherche' | 'fuit' | undefined]>([undefined, undefined]);
  const [erreur, setErreur] = useState('');
  const [exterieur, setExterieur] = useState(false);
  // 6.134 : le replay du duel, une fois fini.
  const [replay, setReplay] = useState<DonneesReplay>();
  // La vue : le cockpit de qui (à deux sur un téléphone, celui qui choisit ; sinon le sien).
  const local: 0 | 1 = mode === 'deuxTel' ? cote : 0;
  const [vueDe, setVueDe] = useState<0 | 1>(local);
  const pe = usePleinEcran(false);
  const toile = useRef<HTMLCanvasElement>(null);
  const viseur = useRef<HTMLDivElement>(null);
  const cible = useRef<HTMLDivElement>(null);
  const eclair = useRef<HTMLDivElement>(null);
  const etat = useRef({ duel, exterieur, vueDe, anim: 0, finAnim: 0 });
  // 6.130 : la caméra extérieure, qui garde son côté et glisse doucement.
  const camExt = useRef<{ cote: V3; oeil?: V3; vise?: V3; quand: number; de?: number }>({ cote: [1, 0, 0], quand: 0 });
  // 6.107 : les bruits : les deux moteurs (dans le ciel), les rafales, les coups au but.
  const [sonActif, setSonActif] = useState(true);
  const sons = useRef<{ moteurs?: (SonMoteur | undefined)[]; actif: boolean }>({ actif: true });
  sons.current.actif = sonActif;
  /** À chaque toucher : le son s'éveille (les téléphones ne l'accordent qu'à ce moment-là). */
  const reveiller = () => {
    if (!sons.current.actif) return;
    contexte();
    if (ciel && !sons.current.moteurs) sons.current.moteurs = [creerSonMoteur(sorteDe(reglage.styles[0])), creerSonMoteur(sorteDe(reglage.styles[1]))];
  };
  const couperMoteurs = () => {
    for (const m of sons.current.moteurs ?? []) m?.finir();
    sons.current.moteurs = undefined;
  };
  useEffect(() => {
    reveiller();
    const cache = () => {
      for (const m of sons.current.moteurs ?? []) m?.attendre(document.hidden);
    };
    document.addEventListener('visibilitychange', cache);
    return () => {
      document.removeEventListener('visibilitychange', cache);
      couperMoteurs();
    };
  }, []);
  /** Les rafales du dernier tour, et les coups au but (plus forts quand c'est sur soi). */
  const sonsTirs = (d: Duel) => {
    if (!sons.current.actif) return;
    const dernier = d.historique.at(-1);
    if (!dernier) return;
    const dist = distance(d);
    const v = etat.current.vueDe;
    for (const tir of dernier.tirs) {
      const soi = tir.de === v;
      rafale(ciel ? sorteDe(reglage.styles[tir.de]) : 'laser', soi ? 0.8 : Math.max(0.25, volumeDistance(dist, 60)));
      if (tir.degats > 0) impact(soi ? volumeDistance(dist, 60) : 1, 0.35);
    }
  };
  etat.current.duel = duel;
  etat.current.exterieur = exterieur;
  etat.current.vueDe = vueDe;

  const nom = (i: 0 | 1) => (mode === 'solo' ? t(i ? 'duel.ordinateur' : 'duel.vous') : mode === 'unTel' ? t('duel.joueur', { n: i + 1 }) : t(i === cote ? 'duel.vous' : 'duel.adversaire'));
  const estMoi = (i: 0 | 1) => mode !== 'unTel' && i === local;

  // La boucle de dessin : les vaisseaux (en pleine manœuvre, ou à leur place), les tirs, la caméra.
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const moteur = armerDuel(c);
    if (!moteur) return;
    // 6.124 : dans l'espace, nos vraies étoiles (si le vrai ciel est allumé dans les Réglages).
    const cielEspace = cielActuel();
    let id = 0;
    let dernierSon = 0;
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const e = etat.current;
      const d = e.duel;
      const maintenant = performance.now();
      const dernier = d.historique.at(-1);
      let reps: [Repere, Repere] = [d.pilotes[0].repere, d.pilotes[1].repere];
      const enAnim = dernier && e.anim > 0 && maintenant - e.anim < DUREE_ANIM;
      if (dernier && enAnim) {
        const f = ease((maintenant - e.anim) / DUREE_ANIM);
        reps = [0, 1].map((i) => positionEn(dernier.avant[i]!, manoeuvre(dernier.lettres[i]!)!, f, allureDe(d.pilotes[i]!))) as [Repere, Repere];
      }
      // Les tirs, après la manœuvre : trois traits chacun, puis l'éclat (bleu sur les boucliers, orange sur la coque).
      const traits: Trait[] = [];
      const eclats: Eclat[] = [];
      let flash = 0;
      let flashBouclier = false;
      // 6.129 : la postcombustion : une flamme longue et vive derrière le réacteur, qui tremble.
      if (ciel && dernier && enAnim) {
        for (const i of [0, 1] as const) {
          const mnI = manoeuvre(dernier.lettres[i]);
          // 6.129.1 : les aérofreins : des volutes de condensation qui s'arrachent des ailes, d'un coup.
          if (mnI?.jet && mnI.vitesse === 0) {
            const r = reps[i];
            const L = longueurStyle(reglage.styles[i]!);
            const f = Math.min(1, (maintenant - e.anim) / DUREE_ANIM);
            const dr = droiteDeRepere(r);
            for (const cote of [-1, 1]) {
              for (let k = 0; k < 4; k++) {
                const q = k / 3;
                eclats.push({ pos: plus(plus(plus(r.pos, dr, cote * L * 0.45), r.av, -L * (0.1 + q * 0.8)), r.haut, L * 0.05), taille: L * (0.16 + q * 0.12), couleur: [0.5, 0.52, 0.55].map((x) => x * (1 - f) * (1 - q * 0.6)) as V3 });
              }
            }
            continue;
          }
          if (mnI?.vitesse !== 3) continue;
          const r = reps[i];
          const L = longueurStyle(reglage.styles[i]!);
          for (let k = 0; k < 7; k++) {
            const q = k / 6;
            const tremble = 0.85 + 0.3 * Math.sin(maintenant / 23 + k * 1.7 + i * 3);
            const c: V3 = [1, 0.92 - 0.55 * q, 0.62 - 0.55 * q];
            eclats.push({ pos: plus(r.pos, r.av, -L * (0.52 + q * 0.9)), taille: L * (0.34 - q * 0.035) * tremble, couleur: c.map((x) => x * (1.1 - q * 0.75)) as V3 });
          }
        }
      }
      if (dernier && !enAnim && e.anim > 0) {
        const s = (maintenant - e.anim - DUREE_ANIM) / 1000;
        for (const tir of dernier.tirs) {
          const a = reps[tir.de];
          const b = reps[1 - tir.de]!;
          const La = longueurStyle(reglage.styles[tir.de]);
          const Lb = longueurStyle(reglage.styles[1 - tir.de]!);
          const droite = droiteDe(a);
          const dir: V3 = [b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]];
          const l = Math.hypot(...dir) || 1;
          const u: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
          // Un tir esquivé passe à côté et file au loin.
          const vise = tir.degats > 0 ? b.pos : plus(plus(b.pos, droiteDe(b), Lb * 1.6), u, 90);
          for (let k = 0; k < 3; k++) {
            const s0 = k * 0.22;
            const p = (s - s0) / 0.32;
            if (p < 0 || p > 1.15) continue;
            const cotes = [-1, 1];
            for (const cs of cotes) {
              const o = plus(plus(a.pos, droite, cs * La * 0.32), a.av, La * 0.3);
              const tete = lerp(o, vise, Math.min(1, p));
              const queue = lerp(o, vise, Math.max(0, Math.min(1, p - 0.22)));
              traits.push({ a: queue, b: tete, couleur: (ciel ? TRACANTES : COULEURS)[tir.de], largeur: Math.max(0.12, La * (ciel ? 0.012 : 0.018)) });
            }
          }
          if (tir.degats > 0) {
            const debut = 0.32;
            const fin = 1.4;
            if (s > debut && s < fin) {
              const k = (s - debut) / (fin - debut);
              const bouclier = tir.surBoucliers >= tir.degats;
              // Touché soi-même, dans le cockpit : l'écran s'éclaire (bleu sur les boucliers, rouge sur la coque).
              if (1 - tir.de === e.vueDe && !e.exterieur) {
                flash = Math.max(flash, (1 - k) * 0.55);
                flashBouclier = bouclier;
                continue;
              }
              eclats.push({ pos: b.pos, taille: Lb * (0.5 + k * 0.9), couleur: (bouclier ? (ciel ? [0.6, 0.6, 0.6] : [0.3, 0.6, 1]) : [1, 0.55, 0.2]).map((x) => x * (1 - k) * 1.2) as V3 });
            }
          }
        }
      }
      // La caméra : le cockpit (l'œil un peu au-dessus de la verrière, le regard sur l'autre), ou l'extérieur.
      const v = e.vueDe;
      const moi = reps[v];
      const lui = reps[1 - v]!;
      const L = longueurStyle(reglage.styles[v]);
      const Lh = longueurStyle(reglage.styles[1 - v]!);
      const dist = Math.hypot(lui.pos[0] - moi.pos[0], lui.pos[1] - moi.pos[1], lui.pos[2] - moi.pos[2]);
      let camera;
      if (e.exterieur) {
        // 6.130 : les deux appareils dans le champ. On vise entre les deux (un peu plus près du sien), et l'on se
        // place de côté, un peu au-dessus et un peu en arrière, assez loin pour que l'écart tienne dans l'image (en
        // portrait, c'est la largeur qui compte). L'œil et le regard glissent doucement, sans à-coups.
        const u: V3 = dist > 0.01 ? [(lui.pos[0] - moi.pos[0]) / dist, (lui.pos[1] - moi.pos[1]) / dist, (lui.pos[2] - moi.pos[2]) / dist] : moi.av;
        const monde: V3 = ciel ? [0, 1, 0] : moi.haut;
        let cote: V3 = [u[1] * monde[2] - u[2] * monde[1], u[2] * monde[0] - u[0] * monde[2], u[0] * monde[1] - u[1] * monde[0]];
        let lc = Math.hypot(...cote);
        if (lc < 0.15) {
          cote = droiteDe(moi);
          lc = Math.hypot(...cote) || 1;
        }
        const ce = camExt.current;
        if (ce.de !== v) ce.oeil = ce.vise = undefined;
        ce.de = v;
        // Toujours du même côté d'une image à l'autre (la caméra ne saute pas d'un flanc à l'autre).
        const sg = cote[0] * ce.cote[0] + cote[1] * ce.cote[1] + cote[2] * ce.cote[2] < 0 ? -1 / lc : 1 / lc;
        cote = [cote[0] * sg, cote[1] * sg, cote[2] * sg];
        ce.cote = cote;
        const milieu = plus(moi.pos, u, dist * 0.45);
        let d: V3 = plus(plus(plus([0, 0, 0], cote, 0.85), monde, 0.28), u, -0.25);
        const ldd = Math.hypot(...d) || 1;
        d = [d[0] / ldd, d[1] / ldd, d[2] / ldd];
        const champ = (55 * Math.PI) / 180;
        const aspect = c.clientWidth / Math.max(1, c.clientHeight);
        // Vus de côté, les deux appareils s'étalent en largeur : c'est l'angle horizontal qui compte.
        const demi = Math.atan(Math.tan(champ / 2) * aspect);
        const D = Math.max(L * 5, ((dist / 2 + Math.max(L, Lh) * 1.6) / Math.tan(demi)) * 1.08);
        const oeilVoulu = plus(milieu, d, D);
        const ms = performance.now();
        const k = ce.oeil ? 1 - Math.exp(-Math.min(0.1, (ms - ce.quand) / 1000) * 4) : 1;
        ce.quand = ms;
        ce.oeil = ce.oeil ? lerp(ce.oeil, oeilVoulu, k) : oeilVoulu;
        ce.vise = ce.vise ? lerp(ce.vise, milieu, k) : milieu;
        camera = { oeil: ce.oeil, vise: ce.vise, haut: monde, champ };
      } else {
        camExt.current.oeil = camExt.current.vise = undefined;
        const oeil = plus(plus(moi.pos, moi.haut, L * 0.3), moi.av, -L * 0.08);
        const dir: V3 = [lui.pos[0] - oeil[0], lui.pos[1] - oeil[1], lui.pos[2] - oeil[2]];
        const ld = Math.hypot(...dir) || 1;
        const haut = Math.abs((dir[0] * moi.haut[0] + dir[1] * moi.haut[1] + dir[2] * moi.haut[2]) / ld) > 0.97 ? moi.av : moi.haut;
        const champ = Math.max((9 * Math.PI) / 180, Math.min((58 * Math.PI) / 180, 2 * Math.atan((Lh * 3) / Math.max(dist, 1))));
        camera = { oeil, vise: lui.pos, haut, champ };
      }
      const L0 = c.clientWidth * Math.min(2, devicePixelRatio || 1);
      const H0 = c.clientHeight * Math.min(2, devicePixelRatio || 1);
      const ecran = moteur.dessiner(
        {
          decor,
          ...(decor === 'espace' && cielEspace ? { cielReel: cielEspace } : {}),
          camera,
          vaisseaux: [
            { repere: reps[0], style: reglage.styles[0] },
            { repere: reps[1], style: reglage.styles[1] },
          ],
          traits,
          eclats,
        },
        Math.max(1, Math.round(L0)),
        Math.max(1, Math.round(H0)),
        [plus(moi.pos, moi.av, 2000), lui.pos],
      );
      // Le viseur (là où pointe son nez) et le cadre autour de l'autre.
      const placer = (el: HTMLDivElement | null, p: [number, number] | undefined) => {
        if (!el) return;
        const dedans = !e.exterieur && p && p[0] > -0.05 && p[0] < 1.05 && p[1] > -0.05 && p[1] < 1.05;
        el.style.display = dedans ? 'block' : 'none';
        if (dedans) {
          el.style.left = `${p[0] * 100}%`;
          el.style.top = `${p[1] * 100}%`;
        }
      };
      // Les moteurs : le régime suit la vitesse de la manœuvre ; le sien est proche, l'autre s'entend selon la distance.
      const ms = sons.current.moteurs;
      if (ms && maintenant - dernierSon > 150) {
        dernierSon = maintenant;
        for (const i of [0, 1] as const) {
          const vit = enAnim && dernier ? manoeuvre(dernier.lettres[i])!.vitesse : 1;
          const regime = enAnim ? [0.15, 0.55, 0.9, 1][vit]! : 0.45;
          const p = reps[i].pos;
          const loin = Math.hypot(p[0] - camera.oeil[0], p[1] - camera.oeil[1], p[2] - camera.oeil[2]);
          // 6.129 : la postcombustion rugit.
          const vol = (i === v && !e.exterieur ? 0.55 : volumeDistance(loin, 35) * 0.9) * (vit === 3 && enAnim ? 1.45 : 1);
          ms[i]?.regler(regime, vol, 0.25);
        }
      }
      placer(viseur.current, ecran[0]);
      placer(cible.current, ecran[1]);
      const fl = eclair.current;
      if (fl) {
        fl.style.opacity = String(flash);
        fl.style.background = flashBouclier ? (ciel ? 'radial-gradient(circle, transparent 30%, rgba(200,200,200,0.9))' : 'radial-gradient(circle, transparent 30%, rgba(70,140,255,0.9))') : 'radial-gradient(circle, transparent 25%, rgba(255,60,30,0.95))';
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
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
    const suite = jouerTour(duel, l0, l1);
    etat.current.anim = performance.now();
    setAnnonceIa(undefined);
    setDuel(suite);
    setEtape({ k: 'anim' });
    if (mode === 'unTel') setVueDe(0);
    setTimeout(() => setEtape({ k: 'resultat' }), DUREE_ANIM + 1200);
    setTimeout(() => sonsTirs(suite), DUREE_ANIM);
  };

  const verrouiller = () => {
    reveiller();
    if (etape.k !== 'choix' || !selection) return;
    const qui = etape.qui;
    choix.current[qui] = selection;
    setSelection(undefined);
    if (mode === 'solo') {
      const l1 = choixOrdinateur(duel, 1, reglage.niveau, alea);
      resoudre(selection, l1);
    } else if (mode === 'unTel') {
      if (qui === 0) setEtape({ k: 'cache', qui: 1 });
      else resoudre(choix.current[0]!, selection);
    } else setEtape({ k: 'echange' });
  };

  const saisirLettreAdverse = (l: string) => {
    reveiller();
    const autre = (1 - cote) as 0 | 1;
    const mn = manoeuvre(l)!;
    if (interdit({ ...duel.pilotes[autre], annonce: undefined }, mn)) return setErreur(t('duel.lettreImpossible'));
    const mienne = choix.current[cote]!;
    resoudre(cote === 0 ? mienne : l, cote === 0 ? l : mienne);
  };

  // Après le résultat : l'annonce du poursuivi, puis le tour suivant.
  const q = etape.k === 'resultat' && !duel.fin && !duel.perdus ? poursuivi(duel) : undefined;
  const humainAnnonce = q !== undefined && (mode === 'unTel' || (mode === 'solo' ? q === 0 : q === cote));
  const continuer = () => {
    reveiller();
    let d = duel;
    if (q !== undefined && mode === 'solo' && q === 1) {
      const dir = annonceOrdinateur(d, 1, reglage.niveau, alea);
      d = annoncer(d, 1, dir);
      setAnnonceIa(dir);
      setDuel(d);
    }
    debutTour(d);
  };
  const annoncerDir = (dir: Direction) => {
    if (q === undefined) return;
    const d = annoncer(duel, q, dir);
    setDuel(d);
    debutTour(d);
  };
  const choisirPerdus = (i: 0 | 1, c: 'cherche' | 'fuit') => {
    const nv: typeof perdusChoix = [...perdusChoix];
    nv[i] = c;
    if (mode === 'solo') nv[1] = perduOrdinateur(duel, 1);
    setPerdusChoix(nv);
    if (nv[0] && nv[1]) {
      const d = apresPerdus(duel, [nv[0], nv[1]]);
      if (!d.fin) etat.current.anim = 0;
      setDuel(d);
      debutTour(d);
    }
  };
  const rejouer = () => {
    const d = nouveauDuel(reglage.profils[0], reglage.profils[1], reacteursDe(reglage));
    etat.current.anim = 0;
    setDuel(d);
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
    setTimeout(() => sonsTirs(d), DUREE_ANIM);
  };
  const basculerSon = () => {
    const oui = !sonActif;
    setSonActif(oui);
    sons.current.actif = oui;
    if (oui) reveiller();
    else couperMoteurs();
  };

  // ------------------------------------------------------------ l'affichage

  const v = vueDe;
  const moi = duel.pilotes[v];
  const lui = duel.pilotes[1 - v]!;
  const d = distance(duel);
  const pt = portee(d);
  const dernier = duel.historique.at(-1);
  const enPosition = tirPossible(moi.repere, lui.repere);
  const libelleTir = (tir: NonNullable<typeof dernier>['tirs'][number]) => {
    const p = t(`duel.portee.${tir.portee}` as 'duel.portee.courte');
    const de = tir.de;
    if (tir.degats <= 0) return estMoi(de) ? t('duel.tir.manqueMoi', { portee: p }) : t('duel.tir.manque', { nom: nom(de), portee: p });
    const b = tir.surBoucliers ? t('duel.tir.boucliers', { n: tir.surBoucliers }) : '';
    return estMoi(de) ? t('duel.tir.moi', { portee: p, n: tir.degats, b }) : t('duel.tir.autre', { nom: nom(de), portee: p, n: tir.degats, b });
  };
  const fin = duel.fin;
  const donneesReplay = (): DonneesReplay => ({ version: 1, decor, styles: reglage.styles, profils: reglage.profils, noms: [nom(0), nom(1)], historique: duel.historique, ...(fin ? { fin } : {}), date: new Date().toISOString() });
  // 6.134 : le duel fini est gardé, pour le revoir plus tard.
  useEffect(() => {
    if (fin && duel.historique.length) garderDernierDuel(donneesReplay());
  }, [fin]);
  const texteFin = () => {
    if (!fin) return '';
    if (fin === 'separes') return t('duel.fin.separes');
    if (fin === 'nul') return t('duel.fin.nul');
    const gagnant: 0 | 1 = fin === 'victoire0' || fin === 'fuite1' ? 0 : 1;
    const fuite = fin.startsWith('fuite');
    if (mode === 'unTel') return t(fuite ? 'duel.fin.gagneFuite' : 'duel.fin.gagne', { nom: nom(gagnant) });
    if (gagnant === local) return t(fuite ? 'duel.fin.fuiteLui' : 'duel.fin.victoire', { nom: nom((1 - local) as 0 | 1) });
    return t(fuite ? 'duel.fin.fuiteMoi' : 'duel.fin.defaite');
  };

  const Barre = ({ i }: { i: 0 | 1 }) => {
    const p = duel.pilotes[i];
    const pr = PROFILS[p.profil];
    return (
      <div class="duel-sante">
        <span class="duel-sante-nom" style={{ color: `rgb(${COULEURS[i].map((x) => Math.round(x * 230)).join(',')})` }}>
          {nom(i)}
        </span>
        <span class="duel-cases" aria-label={`${t('duel.coque')} ${p.coque}/${pr.coque}`}>
          {Array.from({ length: pr.coque }, (_, k) => (
            <i key={k} class={k < p.coque ? 'plein' : ''} />
          ))}
        </span>
        {pr.boucliers > 0 && (
          <span class="duel-cases boucliers" aria-label={`${t(ciel ? 'duel.blindage' : 'duel.boucliers')} ${p.boucliers}/${pr.boucliers}`}>
            {Array.from({ length: pr.boucliers }, (_, k) => (
              <i key={k} class={k < p.boucliers ? 'plein' : ''} />
            ))}
          </span>
        )}
      </div>
    );
  };

  const qui = etape.k === 'choix' ? etape.qui : undefined;
  const autreQue = (i: 0 | 1) => (1 - i) as 0 | 1;
  const annonceAdverse = qui !== undefined ? duel.pilotes[autreQue(qui)].annonce : undefined;

  if (replay) return <ReplayDuel donnees={replay} sortes={[sorteDe(replay.styles[0]), sorteDe(replay.styles[1])]} onFermer={() => setReplay(undefined)} />;
  return (
    <section class="ecran donjon duel">
      <h1>⚔️ {titreDuel(decor)}</h1>
      <div class="duel-hud">
        <Barre i={0} />
        <Barre i={1} />
      </div>
      <div class={`cadre-vue marine-cadre duel-cadre${pe.classe}`}>
        <canvas ref={toile} class="marine-vue" role="img" aria-label={t('duel.vueAria', { nom: nom(v) })} />
        <div ref={viseur} class="duel-viseur" aria-hidden="true" />
        <div ref={cible} class="duel-cible" aria-hidden="true" />
        <div ref={eclair} class="duel-eclair" aria-hidden="true" />
        {pe.boutons}
      </div>
      <div class="marine-infos duel-infos">
        <p>
          <strong>{t('duel.tour', { n: duel.tour })}</strong> · {t(`duel.portee.${pt}` as 'duel.portee.courte')}
          {pt !== 'perdu' && ` · ${t(`duel.vue.${vueVers(moi.repere, lui.repere)}` as 'duel.vue.avant')} · ${t(`duel.aspect.${aspectDe(moi.repere, lui.repere)}` as 'duel.aspect.face')}`}
        </p>
        <p class="contexte">
          {mode === 'unTel' ? `${t('duel.vueDe', { nom: nom(v) })} · ` : ''}
          {enPosition ? `🎯 ${t('duel.enPosition')}` : `${Math.round(angleVers(moi.repere, lui.repere))}° · ${Math.round(d)} m`}
        </p>
      </div>
      <div class="rangee duel-vues">
        <Bouton discret onClick={() => setExterieur((x) => !x)}>
          {exterieur ? `👁 ${t('duel.cockpit')}` : `🎥 ${t('duel.exterieur')}`}
        </Bouton>
        <Bouton discret onClick={basculerSon}>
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
          {duel.pilotes[autreQue(qui)].derniere && <p class="contexte">{t('duel.saDerniere', { nom: nom(autreQue(qui)), m: nomManoeuvre(duel.pilotes[autreQue(qui)].derniere!) })}</p>}
          {(annonceAdverse || (mode === 'solo' && annonceIa)) && <p class="contexte duel-annonce">📣 {t('duel.annonceDe', { nom: nom(autreQue(qui)), dir: t(`duel.dir.${annonceAdverse ?? annonceIa}` as 'duel.dir.gauche') })}</p>}
          {duel.pilotes[qui].annonce && <p class="contexte duel-annonce">📣 {t('duel.votreAnnonce', { dir: t(`duel.dir.${duel.pilotes[qui].annonce}` as 'duel.dir.gauche') })}</p>}
          <GrilleManoeuvres pilote={duel.pilotes[qui]} choisie={selection} onChoisir={setSelection} />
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
            {MANOEUVRES.map((m) => (
              <button key={m.lettre} class="puce" disabled={Boolean(interdit({ ...duel.pilotes[autreQue(cote)], annonce: undefined }, m))} onClick={() => saisirLettreAdverse(m.lettre)}>
                {m.lettre}
              </button>
            ))}
          </div>
          {erreur && <p class="contexte erreur">{erreur}</p>}
        </div>
      )}

      {etape.k === 'anim' && <p class="contexte marine-allure">✈️ {t('duel.enVol')}</p>}

      {etape.k === 'resultat' && dernier && (
        <div class="carte duel-resultat">
          <p class="meteo-titre">
            {t('duel.manoeuvres', { a: t('duel.saManoeuvre', { nom: nom(0), m: nomManoeuvre(dernier.lettres[0]) }), b: t('duel.saManoeuvre', { nom: nom(1), m: nomManoeuvre(dernier.lettres[1]) }) })}
          </p>
          {dernier.tirs.length ? dernier.tirs.map((tir) => <p key={tir.de}>💥 {libelleTir(tir)}</p>) : <p class="contexte">{t('duel.aucunTir')}</p>}
        </div>
      )}

      {etape.k === 'resultat' && fin && (
        <div class="carte duel-fin">
          <p class="meteo-titre">🏁 {texteFin()}</p>
          <div class="rangee">
            <Bouton onClick={() => setReplay(donneesReplay())}>🎬 {t('duel.replay.voir')}</Bouton>
            <Bouton discret onClick={rejouer}>🔁 {t('duel.rejouer')}</Bouton>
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
          <p class="meteo-titre">🌫️ {t('duel.perdus')}</p>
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
              <p class="meteo-titre">📣 {mode === 'unTel' ? t('duel.poursuiviJoueur', { nom: nom(q) }) : t('duel.poursuiviMoi')}</p>
              <div class="univers-filtre">
                {directionsPossibles(duel.pilotes[q]).map((dir) => (
                  <button key={dir} class="puce" onClick={() => annoncerDir(dir)}>
                    {PICTO_DIR[dir]} {t(`duel.dir.${dir}` as 'duel.dir.gauche')}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {q !== undefined && mode === 'deuxTel' && <p class="contexte">📣 {t('duel.poursuiviDire', { nom: nom(q) })}</p>}
              {q !== undefined && mode === 'solo' && <p class="contexte">🎯 {t('duel.dansSaQueue', { nom: nom(q) })}</p>}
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
