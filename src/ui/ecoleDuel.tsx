// 6.131 : l'école de pilotage du duel. Un seul appareil, le sien, toujours sous les yeux : on choisit une manœuvre,
// on la regarde se faire, elle recommence d'elle-même, encore et encore, jusqu'à ce qu'on l'ait bien saisie. Sa
// trajectoire est tracée dans le ciel ; on peut ralentir, figer, et changer de point de vue (l'ensemble de la figure,
// derrière l'appareil pour la sentir, ou vue de dessus). À côté : où elle mène, à quoi elle sert, et les règles du
// duel qui la concernent.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { droiteDe, estJet, manoeuvre, MANOEUVRES, permises, PROFILS, positionEn, type Manoeuvre, type Repere, type SorteProfil, type V3 } from '../domaine/duel';
import { bilanManoeuvre, DEPART_ECOLE, reglesDe } from '../domaine/ecoleDuel';
import { analyser, preparerSeance, situationAuHasard, SITUATIONS, tableau, type Analyse, type Seance, type Situation, type Tableau } from '../domaine/seancesDuel';
import { hasardAGraine } from '../domaine/hasard';
import { Bouton } from './commun';
import { cielActuel } from './cielVivant';
import { contexte } from './intemperies';
import { armerDuel, longueurStyle, type Eclat, type Trait } from './moteurDuel';
import { usePleinEcran } from './pleinEcran';
import { creerSonMoteur, volumeDistance, type SonMoteur, type SorteMoteur } from './sonsMoteur';

type VueEcole = 'ensemble' | 'poursuite' | 'dessus';
const VUES: VueEcole[] = ['ensemble', 'poursuite', 'dessus'];
const PICTO_VUE: Record<VueEcole, string> = { ensemble: '🎥', poursuite: '🛩️', dessus: '🗺️' };
/** La durée d'une manœuvre (comme au duel), et la pause à la fin avant qu'elle recommence. */
const DUREE = 3400;
const PAUSE = 1100;

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const norme = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Un appareil de la scène : d'où il part, la manœuvre qu'il fait (ou aucune : il attend), son style, la couleur de sa trace. */
interface AvionScene {
  depart: Repere;
  lettre?: string;
  style: string;
  allure: number;
  trace: V3;
}
const TRACE_MOI: V3 = [0.55, 0.85, 1];
const TRACE_LUI: V3 = [1, 0.55, 0.45];

export function EcoleDuel({ decor, profils, styles, reacteurs, sorte, onRetour, onSortir }: { decor: 'espace' | 'ciel'; profils: [SorteProfil, SorteProfil]; styles: [string, string]; reacteurs: [boolean, boolean]; sorte: SorteMoteur; onRetour: () => void; onSortir: () => void }) {
  const ciel = decor === 'ciel';
  const profil = profils[0];
  const style = styles[0];
  const reacteur = reacteurs[0];
  const allure = PROFILS[profil].allure;
  const allureLui = PROFILS[profils[1]].allure;
  const [onglet, setOnglet] = useState<'manoeuvres' | 'seances'>('manoeuvres');
  const [lettre, setLettre] = useState('M');
  const [vue, setVue] = useState<VueEcole>('ensemble');
  const [ralenti, setRalenti] = useState(false);
  const [fige, setFige] = useState(false);
  const [sonActif, setSonActif] = useState(true);
  const pe = usePleinEcran(false);
  const toile = useRef<HTMLCanvasElement>(null);
  // Ce que la boucle lit : la manœuvre, son départ (en temps), la vue, l'allure du temps, le gel.
  const etat = useRef({
    avions: [{ depart: DEPART_ECOLE, lettre, style, allure, trace: TRACE_MOI }] as AvionScene[],
    debut: performance.now(),
    vue,
    vitesse: 1,
    figeA: 0 as number,
    fige: false,
  });
  const cam = useRef<{ oeil?: V3; vise?: V3; haut?: V3; quand: number }>({ quand: 0 });
  const sons = useRef<{ moteur?: SonMoteur; actif: boolean }>({ actif: true });
  sons.current.actif = sonActif;
  etat.current.vue = vue;

  const reveiller = () => {
    if (!sons.current.actif) return;
    contexte();
    if (ciel && !sons.current.moteur) sons.current.moteur = creerSonMoteur(sorte);
  };
  useEffect(() => {
    reveiller();
    const cache = () => sons.current.moteur?.attendre(document.hidden);
    document.addEventListener('visibilitychange', cache);
    return () => {
      document.removeEventListener('visibilitychange', cache);
      sons.current.moteur?.finir();
    };
  }, []);

  /** Le temps écoulé dans la manœuvre (ms, au rythme choisi), gel compris. */
  const ecoule = (ms: number) => {
    const e = etat.current;
    return ((e.fige ? e.figeA : ms) - e.debut) * e.vitesse;
  };

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const moteur = armerDuel(c);
    if (!moteur) return;
    const cielEspace = cielActuel();
    const L = longueurStyle(style);
    let id = 0;
    let dernierSon = 0;
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const e = etat.current;
      const ms = performance.now();
      // Elle recommence d'elle-même : la manœuvre, une courte pause à la fin, puis de nouveau.
      let x = ecoule(ms);
      if (x >= DUREE + PAUSE && !e.fige) {
        e.debut = ms;
        x = 0;
      }
      const enVol = x < DUREE;
      const f = ease(Math.min(1, Math.max(0, x / DUREE)));
      const traits: Trait[] = [];
      const eclats: Eclat[] = [];
      const larg = Math.max(0.15, L * 0.035);
      // Tous les points à garder dans l'image (pour la vue d'ensemble).
      const pts: V3[] = [];
      const reps: Repere[] = e.avions.map((av) => {
        const mn = av.lettre ? manoeuvre(av.lettre) : undefined;
        if (!mn) {
          // Il attend : un trait montre où il va.
          const bout = plus(av.depart.pos, av.depart.av, 70);
          traits.push({ a: av.depart.pos, b: bout, couleur: av.trace.map((v) => v * 0.6) as V3, largeur: larg });
          pts.push(av.depart.pos, bout);
          return av.depart;
        }
        const r = positionEn(av.depart, mn, f, av.allure);
        // La trajectoire : toute la figure, pâle ; le chemin déjà fait, plus vif.
        const chemin = Array.from({ length: 41 }, (_, k) => positionEn(av.depart, mn, k / 40, av.allure).pos);
        for (let k = 0; k < chemin.length - 1; k++) {
          const fait = k / (chemin.length - 1) < f;
          traits.push({ a: chemin[k]!, b: chemin[k + 1]!, couleur: (fait ? av.trace : av.trace.map((v) => v * 0.42)) as V3, largeur: fait ? larg * 1.3 : larg });
        }
        pts.push(...chemin);
        eclats.push({ pos: chemin[0]!, taille: L * 0.35, couleur: av.trace.map((v) => v * 0.45) as V3 });
        // La postcombustion et les aérofreins, comme au duel.
        if (ciel && enVol && mn.vitesse === 3) {
          for (let k = 0; k < 7; k++) {
            const q = k / 6;
            const tremble = 0.85 + 0.3 * Math.sin(ms / 23 + k * 1.7);
            const cc: V3 = [1, 0.92 - 0.55 * q, 0.62 - 0.55 * q];
            eclats.push({ pos: plus(r.pos, r.av, -L * (0.52 + q * 0.9)), taille: L * (0.34 - q * 0.035) * tremble, couleur: cc.map((v) => v * (1.1 - q * 0.75)) as V3 });
          }
        }
        if (ciel && enVol && mn.jet && mn.vitesse === 0) {
          const dr = droiteDe(r);
          for (const cs of [-1, 1]) {
            for (let k = 0; k < 4; k++) {
              const q = k / 3;
              eclats.push({ pos: plus(plus(plus(r.pos, dr, cs * L * 0.45), r.av, -L * (0.1 + q * 0.8)), r.haut, L * 0.05), taille: L * (0.16 + q * 0.12), couleur: [0.5, 0.52, 0.55].map((v) => v * (1 - f) * (1 - q * 0.6)) as V3 });
            }
          }
        }
        return r;
      });
      const r = reps[0]!;
      const mn = e.avions[0]!.lettre ? manoeuvre(e.avions[0]!.lettre) : undefined;
      // La caméra.
      const av0 = DEPART_ECOLE.av;
      const haut0 = DEPART_ECOLE.haut;
      const dr0 = droiteDe(DEPART_ECOLE);
      const champ = (55 * Math.PI) / 180;
      const aspect = c.clientWidth / Math.max(1, c.clientHeight);
      const demi = Math.min(champ / 2, Math.atan(Math.tan(champ / 2) * aspect));
      let oeil: V3;
      let vise: V3;
      let haut: V3;
      if (e.vue === 'poursuite') {
        // Derrière lui, un peu au-dessus : on sent la figure (le ciel bascule avec lui).
        oeil = plus(plus(r.pos, r.av, -L * 3.6), r.haut, L * 1.1);
        vise = plus(r.pos, r.av, L * 2);
        haut = r.haut;
      } else {
        // Toute la figure dans l'image : son milieu, son rayon ; de côté et un peu au-dessus, ou de dessus.
        const lo: V3 = [Infinity, Infinity, Infinity];
        const hi: V3 = [-Infinity, -Infinity, -Infinity];
        for (const p of [...pts, ...reps.map((q) => q.pos)]) for (let i = 0; i < 3; i++) (lo[i] = Math.min(lo[i]!, p[i]!)), (hi[i] = Math.max(hi[i]!, p[i]!));
        const centre: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
        let rayon = L * 2;
        for (const p of pts) rayon = Math.max(rayon, Math.hypot(p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]) + L * 1.5);
        const D = (rayon / Math.sin(demi)) * 0.82;
        if (e.vue === 'dessus') {
          oeil = plus(centre, haut0, D);
          vise = centre;
          haut = av0;
        } else {
          const d = norme(plus(plus(plus([0, 0, 0], dr0, 0.85), haut0, 0.45), av0, -0.3));
          oeil = plus(centre, d, D);
          vise = centre;
          haut = haut0;
        }
      }
      // L'œil glisse (plus vite derrière l'appareil, pour ne pas le perdre).
      const k0 = cam.current.oeil ? 1 - Math.exp(-Math.min(0.1, (ms - cam.current.quand) / 1000) * (e.vue === 'poursuite' ? 9 : 3)) : 1;
      cam.current.quand = ms;
      const ce = cam.current;
      ce.oeil = ce.oeil ? lerp(ce.oeil, oeil, k0) : oeil;
      ce.vise = ce.vise ? lerp(ce.vise, vise, k0) : vise;
      ce.haut = norme(ce.haut ? lerp(ce.haut, haut, k0) : haut);
      const L0 = c.clientWidth * Math.min(2, devicePixelRatio || 1);
      const H0 = c.clientHeight * Math.min(2, devicePixelRatio || 1);
      moteur.dessiner(
        {
          decor,
          ...(decor === 'espace' && cielEspace ? { cielReel: cielEspace } : {}),
          camera: { oeil: ce.oeil, vise: ce.vise, haut: ce.haut, champ },
          vaisseaux: reps.map((q, i) => ({ repere: q, style: e.avions[i]!.style })),
          traits,
          eclats,
        },
        Math.max(1, Math.round(L0)),
        Math.max(1, Math.round(H0)),
      );
      const s = sons.current.moteur;
      if (s && ms - dernierSon > 150) {
        dernierSon = ms;
        const regime = mn && enVol && !e.fige ? [0.15, 0.55, 0.9, 1][mn.vitesse]! : 0.4;
        const loin = Math.hypot(r.pos[0] - ce.oeil[0], r.pos[1] - ce.oeil[1], r.pos[2] - ce.oeil[2]);
        s.regler(regime, volumeDistance(loin, 35) * 0.9 * (mn?.vitesse === 3 && enVol ? 1.4 : 1), 0.25);
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  /** Ce que la scène montre : on repart du début, sans gel, et l'on remonte voir. */
  const montrer = (avions: AvionScene[], remonter = true) => {
    reveiller();
    const e = etat.current;
    e.avions = avions;
    e.debut = performance.now();
    e.fige = false;
    setFige(false);
    cam.current.oeil = undefined;
    if (remonter) toile.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const choisir = (l: string) => {
    setLettre(l);
    montrer([{ depart: DEPART_ECOLE, lettre: l, style, allure, trace: TRACE_MOI }]);
  };

  // ------------------------------------------------------------ les séances pratiques
  // La séance : sa situation (l'une des situations d'école, dans l'ordre, ou au hasard), la manœuvre choisie, et
  // après validation, l'analyse (la sienne et celle de la meilleure), et ce que la scène montre.
  const [numero, setNumero] = useState(0);
  const [situation, setSituation] = useState<Situation>(SITUATIONS[0]!);
  const [seance, setSeance] = useState<Seance>(() => preparerSeance(SITUATIONS[0]!, profils, reacteurs));
  const [choix, setChoix] = useState<string>();
  const [analyse, setAnalyse] = useState<{ moi: Analyse; meilleure: Analyse }>();
  const [montre, setMontre] = useState<'moi' | 'meilleure'>('moi');
  const [bilan, setBilan] = useState<Record<string, Analyse['note']>>({});
  const graine = useRef((Date.now() >>> 0) ^ 0x2545f491);
  const sceneSeance = (se: Seance, lettre?: string): AvionScene[] => [
    { depart: se.duel.pilotes[0].repere, ...(lettre ? { lettre } : {}), style, allure, trace: TRACE_MOI },
    { depart: se.duel.pilotes[1].repere, ...(lettre ? { lettre: se.reponse.lettre } : {}), style: styles[1], allure: allureLui, trace: TRACE_LUI },
  ];
  const ouvrirSeance = (n: number) => {
    const s = n < SITUATIONS.length ? SITUATIONS[n]! : situationAuHasard(hasardAGraine((graine.current = (graine.current * 1664525 + 1013904223) >>> 0)));
    const se = preparerSeance(s, profils, reacteurs);
    setNumero(n);
    setSituation(s);
    setSeance(se);
    setChoix(undefined);
    setAnalyse(undefined);
    montrer(sceneSeance(se), false);
  };
  const allerA = (o: 'manoeuvres' | 'seances') => {
    setOnglet(o);
    if (o === 'seances') ouvrirSeance(numero);
    else montrer([{ depart: DEPART_ECOLE, lettre, style, allure, trace: TRACE_MOI }], false);
  };
  const valider = () => {
    if (!choix) return;
    const moi = analyser(seance, choix);
    const meilleure = analyser(seance, seance.classement[0]!.mn.lettre);
    setAnalyse({ moi, meilleure });
    setMontre('moi');
    setBilan((b) => (situation.cle === 'hasard' || b[situation.cle] ? b : { ...b, [situation.cle]: moi.note }));
    montrer(sceneSeance(seance, choix));
  };
  const voir = (qui: 'moi' | 'meilleure') => {
    if (!analyse) return;
    setMontre(qui);
    montrer(sceneSeance(seance, qui === 'moi' ? analyse.moi.mn.lettre : analyse.meilleure.mn.lettre));
  };
  const reessayer = () => {
    setChoix(undefined);
    setAnalyse(undefined);
    montrer(sceneSeance(seance), false);
  };
  const recommencer = () => {
    reveiller();
    const e = etat.current;
    e.debut = performance.now();
    e.fige = false;
    setFige(false);
  };
  const basculerRalenti = () => {
    reveiller();
    const e = etat.current;
    const ms = performance.now();
    // On garde l'endroit où l'on en est.
    const x = ecoule(ms);
    e.vitesse = ralenti ? 1 : 0.35;
    e.debut = (e.fige ? e.figeA : ms) - x / e.vitesse;
    setRalenti(!ralenti);
  };
  const basculerFige = () => {
    reveiller();
    const e = etat.current;
    const ms = performance.now();
    if (e.fige) e.debut += ms - e.figeA;
    else e.figeA = ms;
    e.fige = !e.fige;
    setFige(e.fige);
  };
  const basculerSon = () => {
    const oui = !sonActif;
    setSonActif(oui);
    sons.current.actif = oui;
    if (oui) reveiller();
    else {
      sons.current.moteur?.finir();
      sons.current.moteur = undefined;
    }
  };

  const mn = manoeuvre(lettre)!;
  const b = bilanManoeuvre(mn, allure);
  const nomM = (l: string) => t(`duel.m.${manoeuvre(l)!.cle}` as 'duel.m.toutDroit');
  const lignes: string[] = [
    b.cap === undefined ? t('duel.ecole.bilan.vertical') : b.cap === 0 ? t('duel.ecole.bilan.capStable') : Math.abs(b.cap) === 180 ? t('duel.ecole.bilan.demiTour') : t(b.cap > 0 ? 'duel.ecole.bilan.droite' : 'duel.ecole.bilan.gauche', { n: Math.abs(b.cap) }),
    Math.abs(b.altitude) < 3 ? t('duel.ecole.bilan.altStable') : t(b.altitude > 0 ? 'duel.ecole.bilan.monte' : 'duel.ecole.bilan.descend', { n: Math.abs(b.altitude) }),
    b.avance >= 0 ? t('duel.ecole.bilan.avance', { n: b.avance }) : t('duel.ecole.bilan.revient', { n: -b.avance }),
  ];
  if (Math.abs(b.cote) >= 5) lignes.push(t(b.cote > 0 ? 'duel.ecole.bilan.coteDroite' : 'duel.ecole.bilan.coteGauche', { n: Math.abs(b.cote) }));
  if (b.dos) lignes.push(t('duel.ecole.bilan.dos'));
  if (b.nez) lignes.push(t(b.nez > 0 ? 'duel.ecole.bilan.nezHaut' : 'duel.ecole.bilan.nezBas'));
  const conseil = mn.jet ? (mn.vitesse === 0 ? 'duel.ecole.jet.aerofreins' : 'duel.ecole.jet.pc') : `duel.ecole.famille.${mn.famille}`;
  const regles = reglesDe(mn, profil, reacteur);
  const vitesses = reacteur ? [0, 1, 2, 3] : [0, 1, 2];

  // Ce qu'on dit d'une situation : où il est, ce qu'on voit de lui, qui tire, qui est dans la queue de qui.
  const lignesTableau = (tb: Tableau, donnes?: number, recus?: number): string[] => {
    const l = [t('duel.seance.ou', { vue: t(`duel.seance.vue.${tb.vue}` as 'duel.seance.vue.avant'), aspect: t(`duel.aspect.${tb.aspect}` as 'duel.aspect.face'), d: tb.distance, portee: t(`duel.portee.${tb.portee}` as 'duel.portee.courte') })];
    if (tb.jeSuisDansSaQueue) l.push(`🦅 ${t('duel.seance.dansSaQueue')}`);
    if (tb.ilEstDansMaQueue) l.push(`⚠️ ${t('duel.seance.dansTaQueue')}`);
    l.push(tb.jeTire ? `🎯 ${donnes !== undefined ? t('duel.seance.jeTireN', { n: donnes }) : t('duel.seance.jeTire')}` : t('duel.seance.jeNeTirePas'));
    l.push(tb.ilTire ? `💥 ${recus !== undefined ? t('duel.seance.ilTireN', { n: recus }) : t('duel.seance.ilTire')}` : t('duel.seance.ilNeTirePas'));
    return l;
  };
  const lignesAnalyse = (a: Analyse) => [...lignesTableau(a.apres, a.donnes, a.recus), t('duel.seance.reponses', { n: a.reponses, a: a.jeTireSur, b: a.ilTireSur })];
  const depart = tableau(seance.duel.pilotes[0].repere, seance.duel.pilotes[1].repere);
  const miennes = permises(seance.duel.pilotes[0]);
  const NOTE: Record<Analyse['note'], string> = { excellent: '🏅', bien: '👍', aRevoir: '📚' };
  const titreSeance = situation.cle === 'hasard' ? t('duel.seance.hasard') : t(`duel.seance.s.${situation.cle}.titre` as 'duel.seance.s.queue.titre');
  const Grille = ({ liste, choisie, onChoisir }: { liste: Manoeuvre[]; choisie?: string; onChoisir: (l: string) => void }) => (
    <div class="duel-grille">
      {vitesses.map((v) => {
        const l = liste.filter((m) => (v === 3 ? estJet(m) : m.vitesse === v && !estJet(m)));
        if (!l.length) return null;
        return (
          <div key={v} class="duel-vitesse">
            <p class="duel-vitesse-titre">{t(`duel.vitesse.${v}` as 'duel.vitesse.0')}</p>
            <div class="duel-boutons">
              {l.map((m) => (
                <button key={m.lettre} class={`duel-m${choisie === m.lettre ? ' actif' : ''}`} onClick={() => onChoisir(m.lettre)}>
                  <span class="duel-picto" aria-hidden="true">
                    {m.picto}
                  </span>
                  <span class="duel-lettre">{m.lettre}</span>
                  <span class="duel-nom">{t(`duel.m.${m.cle}` as 'duel.m.toutDroit')}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
  const bandeau = onglet === 'manoeuvres' ? `${mn.picto} ${mn.lettre} · ${nomM(lettre)}` : analyse ? `${NOTE[analyse.moi.note]} ${montre === 'moi' ? nomM(analyse.moi.mn.lettre) : `${t('duel.seance.laMeilleure')} : ${nomM(analyse.meilleure.mn.lettre)}`}` : `${titreSeance}`;

  return (
    <section class="ecran donjon duel ecole-duel">
      <h1>🎓 {t('duel.ecole.titre')}</h1>
      <div class="univers-filtre ecole-onglets">
        <button class={onglet === 'manoeuvres' ? 'puce actif' : 'puce'} onClick={() => allerA('manoeuvres')}>
          ✈️ {t('duel.ecole.onglet.manoeuvres')}
        </button>
        <button class={onglet === 'seances' ? 'puce actif' : 'puce'} onClick={() => allerA('seances')}>
          🎯 {t('duel.ecole.onglet.seances')}
        </button>
      </div>
      <p class="contexte">{t(onglet === 'manoeuvres' ? 'duel.ecole.intro' : 'duel.seance.intro')}</p>
      <div class={`cadre-vue marine-cadre duel-cadre${pe.classe}`}>
        <canvas ref={toile} class="marine-vue" role="img" aria-label={t('duel.ecole.vueAria', { m: bandeau })} />
        <div class="ecole-bandeau" aria-live="polite">
          {bandeau}
          {ralenti ? ` · 🐢` : ''}
          {fige ? ` · ⏸` : ''}
        </div>
        {pe.boutons}
      </div>
      <div class="univers-filtre ecole-vues">
        {VUES.map((x) => (
          <button key={x} class={vue === x ? 'puce actif' : 'puce'} onClick={() => setVue(x)}>
            {PICTO_VUE[x]} {t(`duel.ecole.vue.${x}` as 'duel.ecole.vue.ensemble')}
          </button>
        ))}
      </div>
      <div class="rangee duel-vues">
        <Bouton discret onClick={recommencer}>
          🔁 {t('duel.ecole.recommencer')}
        </Bouton>
        <Bouton discret onClick={basculerRalenti}>
          {ralenti ? `🐇 ${t('duel.ecole.normal')}` : `🐢 ${t('duel.ecole.ralenti')}`}
        </Bouton>
        <Bouton discret onClick={basculerFige}>
          {fige ? `▶️ ${t('duel.ecole.reprendre')}` : `⏸ ${t('duel.ecole.figer')}`}
        </Bouton>
        {ciel && (
          <Bouton discret onClick={basculerSon}>
            {sonActif ? `🔊 ${t('duel.son')}` : `🔇 ${t('duel.sonCoupe')}`}
          </Bouton>
        )}
      </div>

      {onglet === 'manoeuvres' && (
        <>
          <div class="carte ecole-fiche">
            <p class="meteo-titre">
              {mn.picto} {mn.lettre} · {nomM(lettre)}
            </p>
            <p class="contexte">{t(`duel.vitesse.${estJet(mn) ? 3 : mn.vitesse}` as 'duel.vitesse.0')}</p>
            <p>{t(conseil as 'duel.ecole.jet.pc')}</p>
            <ul class="ecole-bilan">
              {lignes.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            {regles.length > 0 && (
              <>
                <p class="contexte">{t('duel.ecole.aSavoir')}</p>
                <ul class="ecole-bilan">
                  {regles.map((r) => (
                    <li key={r}>{t(`duel.interdit.${r}` as 'duel.interdit.rapides')}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div class="carte duel-choix">
            <p class="meteo-titre">{t('duel.ecole.choisir')}</p>
            <Grille liste={MANOEUVRES.filter((m) => reacteur || !estJet(m))} choisie={lettre} onChoisir={choisir} />
          </div>
        </>
      )}

      {onglet === 'seances' && (
        <>
          <div class="univers-filtre ecole-progres">
            {SITUATIONS.map((s, n) => (
              <button key={s.cle} class={numero === n ? 'puce actif' : 'puce'} onClick={() => ouvrirSeance(n)} title={t(`duel.seance.s.${s.cle}.titre` as 'duel.seance.s.queue.titre')}>
                {n + 1} {bilan[s.cle] ? NOTE[bilan[s.cle]!] : ''}
              </button>
            ))}
            <button class={numero === SITUATIONS.length ? 'puce actif' : 'puce'} onClick={() => ouvrirSeance(SITUATIONS.length)}>
              🎲 {t('duel.seance.hasardCourt')}
            </button>
          </div>
          {Object.keys(bilan).length > 0 && (
            <p class="contexte">{t('duel.seance.score', { a: Object.values(bilan).filter((x) => x === 'excellent').length, b: Object.values(bilan).filter((x) => x === 'bien').length, n: SITUATIONS.length })}</p>
          )}
          <div class="carte ecole-fiche">
            <p class="meteo-titre">
              {situation.cle === 'hasard' ? '🎲' : `${numero + 1}/${SITUATIONS.length}`} · {titreSeance}
            </p>
            {situation.cle !== 'hasard' && <p>{t(`duel.seance.s.${situation.cle}.brief` as 'duel.seance.s.queue.brief')}</p>}
            <ul class="ecole-bilan">
              {lignesTableau(depart).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <p class="contexte">{t('duel.seance.legende')}</p>
          </div>
          {!analyse ? (
            <div class="carte duel-choix">
              <p class="meteo-titre">{t('duel.seance.question')}</p>
              <Grille liste={miennes} choisie={choix} onChoisir={setChoix} />
              <div class="rangee">
                <Bouton desactive={!choix} onClick={valider}>
                  ✅ {choix ? t('duel.seance.validerM', { m: nomM(choix) }) : t('duel.seance.valider')}
                </Bouton>
              </div>
            </div>
          ) : (
            <div class={`carte ecole-verdict note-${analyse.moi.note}`}>
              <p class="meteo-titre">
                {NOTE[analyse.moi.note]} {t(`duel.seance.note.${analyse.moi.note}` as 'duel.seance.note.bien')}
              </p>
              <p class="contexte">{t('duel.seance.saReponse', { m: nomM(seance.reponse.lettre) })}</p>
              <p>
                <strong>{t('duel.seance.avecTa', { m: nomM(analyse.moi.mn.lettre) })}</strong>
              </p>
              <ul class="ecole-bilan">
                {lignesAnalyse(analyse.moi).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              {analyse.moi.rang > 0 && (
                <>
                  <p>
                    <strong>{t('duel.seance.meilleureEtait', { m: nomM(analyse.meilleure.mn.lettre) })}</strong>
                  </p>
                  <ul class="ecole-bilan">
                    {lignesAnalyse(analyse.meilleure).map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </>
              )}
              <p class="ecole-principe">💡 {situation.cle === 'hasard' ? t('duel.seance.principeHasard') : t(`duel.seance.s.${situation.cle}.principe` as 'duel.seance.s.queue.principe')}</p>
              <div class="rangee">
                {analyse.moi.rang > 0 && (
                  <Bouton discret onClick={() => voir(montre === 'moi' ? 'meilleure' : 'moi')}>
                    ▶️ {montre === 'moi' ? t('duel.seance.voirMeilleure') : t('duel.seance.voirMienne')}
                  </Bouton>
                )}
                <Bouton discret onClick={reessayer}>
                  🔁 {t('duel.seance.reessayer')}
                </Bouton>
                <Bouton onClick={() => ouvrirSeance(numero >= SITUATIONS.length ? numero : numero + 1)}>➡️ {t(numero >= SITUATIONS.length ? 'duel.seance.autreHasard' : 'duel.seance.suivante')}</Bouton>
              </div>
            </div>
          )}
        </>
      )}

      <div class="rangee">
        <Bouton discret onClick={onRetour}>
          ⚙️ {t('duel.ecole.retour')}
        </Bouton>
        <Bouton discret onClick={onSortir}>
          {t('duel.quitter')}
        </Bouton>
      </div>
    </section>
  );
}
