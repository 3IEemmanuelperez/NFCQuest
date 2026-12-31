// 6.110 : au volant. Les véhicules terrestres du Garage qui ont un modèle 3D se conduisent sur la Nature, vus de
// derrière : ↶ ↷ (le doigt gardé) tournent, ▲ ▼ règlent l'allure (et la marche arrière). Le véhicule suit le relief ;
// l'eau et les rochers l'arrêtent. « Descendre » nous remet à pied, là où l'on s'est garé.
import { aireAPortee, aireDeRoute, longueurRoute, placeSurAire, plusProcheSurRoute, poserRoute, surLaRoute, tracerRoute, VOIE, type Route } from '../domaine/route';
import { reposDeLaCompagnie } from '../domaine/compagnie';
import { dureeLisible } from '../domaine/voyageLibre';
import { absenceDe, messageAbsence, messageNouveauPays, paysSuivant, rattraperVoyage, surRetour, tempsDeRoute } from './voyageLibre';
import { sortieDuPays } from '../domaine/voyageLibre';

/** 6.126 : un repos long, au volant : huit heures réelles. */
export const DUREE_REPOS_LONG = 8 * 3600 * 1000;
import { useEffect, useRef, useState } from 'preact/hooks';
import { meteoDuDonjon } from '../domaine/intemperies';
import type { TypeMeteo } from '../domaine/meteo';
import { Intemperies } from './intemperies';
import { INTERVALLE_METEO, meteoChoisie } from './meteoLocale';
import { useReglages } from './reglages';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { METRES_PAR_CASE, obstacleEn, type Nature } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { armerAerien, solEn, type MoteurAerien, type SceneAerienne, type V3 } from './aerien';
import { astres, astresMaintenant, peindreBoussole, tempsEnMer } from './aLaBarre';
import { cielActuel } from './cielVivant';
import { Bouton } from './commun';
import { usePleinEcran } from './pleinEcran';
import { creerSonMoteur, type SonMoteur } from './sonsMoteur';
import { chargerVaisseauxPerso, vaisseauPerso, type VaisseauPerso } from './vaisseauxPerso';
import { LAMPES_VAISSEAU, persoDeVisite } from './visiteInterieur3d';
import { CommandesInterieur, dessinerVisite, entrer, nouvelleVisite, regardDe, ToileInterieure, tournerTete, versVehicule } from './vueInterieure';
import { interieurDe, versMonde } from '../domaine/interieurs';

/** Les allures, en km/h : la marche arrière, l'arrêt, au pas, sur route, à fond. */
export const ALLURES_ROUTE = [-8, 0, 15, 40, 80, 90, 130] as const;
/** 6.118 : l'allure la plus vive : 80 km/h hors des routes ; 90 sur la route ; 130 sur l'autoroute. */
export const allureMax = (route?: Route) => (!route ? 4 : route.sorte === 'autoroute' ? 6 : 5);
/** 6.110 : le dessous du véhicule, sous sa position (le moteur aérien pose les roues des avions à 3,45 m sous elle). */
const SOUS_ROUES = 3.45;
const normer = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const VIRAGE = 0.9;
/** 6.111 : en vrai voyage, ce que l'on garde en passant d'un pays à l'autre (l'allure, la vitesse). */
let reprise: { allure: number; vitesse: number; message: string } | undefined;

/** 6.111 : là où l'on peut rouler, au plus près de ce point (en cases) : ni dans l'eau, ni sur la roche. */
export function routePres(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'desert' | 'mpc' | 'socle'>, x: number, y: number): { x: number; y: number } {
  for (let r = 0; r < 40; r++)
    for (let k = 0; k < Math.max(1, r * 8); k++) {
      const a = (k / Math.max(1, r * 8)) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (!bloqueEn(nat, px * METRES_PAR_CASE, py * METRES_PAR_CASE)) return { x: px, y: py };
    }
  return { x, y };
}

const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Le véhicule au volant : où il est (en cases), son cap, lequel. */
export interface AuVolant {
  perso: string;
  x: number;
  y: number;
  cap: number;
}

/** Ce qui arrête un véhicule à la position (en mètres) : l'eau, la roche, le bord du monde ; ou rien. */
export function bloqueEn(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'desert' | 'mpc' | 'socle'>, x: number, z: number): 'eau' | 'roc' | 'bord' | undefined {
  const o = obstacleEn(nat.hm, nat.n, x / METRES_PAR_CASE, z / METRES_PAR_CASE, nat.nh ?? nat.n);
  if (o === 'eau' && nat.desert) return undefined;
  // 6.112 : là où le sol passe sous la surface de l'eau (les hauts-fonds), on ne roule pas non plus (6.116.1 : ni à
  // moins d'un mètre au-dessus : les vagues la recouvrent, on aurait l'air de rouler dans l'eau).
  if (!o && !nat.desert && nat.socle === undefined && solEn(nat, x, z) < 1) return 'eau';
  return o;
}

export function PartieConduite({ initial, onDescendre, onSortir }: { initial: Donjon; onDescendre: (d: Donjon) => void; onSortir: () => void }) {
  const nat = initial.nature!;
  const volant = nat.auVolant!;
  const toile = useRef<HTMLCanvasElement>(null);
  const boussole = useRef<HTMLCanvasElement>(null);
  const [erreur, setErreur] = useState(false);
  const [message, setMessage] = useState<string>();
  const [, pret] = useState(0);
  // 6.114 : en vrai voyage, on reprend à l'allure où on l'avait laissé.
  const allureGardee = initial.voyage && volant.allure && volant.allure > 1 ? volant.allure : undefined;
  const [hud, setHud] = useState({ kmh: 0, allure: reprise?.allure ?? allureGardee ?? 1, aire: false });
  const [changer, setChanger] = useState(false);
  const reg = useReglages();
  const pe = usePleinEcran(false);
  const barre = useRef(0);
  // 6.119 : les phares, qu'on allume et qu'on éteint.
  const [phares, setPhares] = useState(false);
  const pharesRef = useRef(false);
  /** 6.116.1 : ce que la caméra de poursuite monte pour voir par-dessus une bosse (lissé). */
  const camHaut = useRef(0);
  // 6.118 : sur la route du voyage, on la suit de soi-même (sauf si l'on a pris le volant) ; s : où l'on en est (en cases).
  const route = nat.route;
  // 6.126 (Bêta) : l'aire de cette route (une par pays) ; et le repos long, à l'arrêt, sur l'aire ou au bord de la route.
  const aire = reg.beta && route ? aireDeRoute(route, nat) : undefined;
  const reposRef = useRef(volant.repos);
  const [repos, setRepos] = useState(volant.repos);
  const [, tic] = useState(0);
  const etat = useRef({
    x: volant.x * METRES_PAR_CASE,
    z: volant.y * METRES_PAR_CASE,
    cap: volant.cap,
    vitesse: reprise?.vitesse ?? (allureGardee ? ALLURES_ROUTE[allureGardee]! / 3.6 : 0),
    allure: Math.min(allureMax(route), reprise?.allure ?? allureGardee ?? 1),
    bloque: 0,
    secours: 0,
    auto: !!route && volant.auto !== false && plusProcheSurRoute(route, volant.x, volant.y).d < 3,
    s: route ? plusProcheSurRoute(route, volant.x, volant.y).s : 0,
  });
  const [auto, setAuto] = useState(etat.current.auto);
  const son = useRef<SonMoteur | undefined>(undefined);
  const meteo = useRef(tempsEnMer(undefined));
  // 6.110 : l'intérieur du véhicule (le sien, importé), où l'on s'assoit pendant qu'il roule.
  const visite = useRef(nouvelleVisite(interieurDe('avion')));
  const [dedans, setDedans] = useState(false);
  const [fondu, setFondu] = useState(0);
  const [, rafraichir] = useState(0);

  useEffect(() => {
    if (!vaisseauPerso(volant.perso)) void chargerVaisseauxPerso(base).then(() => pret((x) => x + 1));
  }, []);
  const perso = vaisseauPerso(volant.perso);
  // 6.112 : la boucle lit le véhicule ici (il arrive du Garage un instant après le premier affichage).
  const persoRef = useRef(perso);
  persoRef.current = perso;

  /** Là où l'on est : le véhicule garé, et soi à côté, à pied. */
  const naturePresente = (): Nature => {
    const e = etat.current;
    return { ...nat, auVolant: { perso: volant.perso, x: e.x / METRES_PAR_CASE, y: e.z / METRES_PAR_CASE, cap: e.cap, ...(initial.voyage && e.allure > 1 ? { allure: e.allure } : {}), ...(route ? { auto: e.auto } : {}), ...(reposRef.current ? { repos: reposRef.current } : {}) } };
  };
  /**
   * 6.118 : le véhicule dans un pays neuf : sur la route qu'on y trace (de là où l'on entre, dans notre direction),
   * s'il y en avait une ici ; sinon au plus près de là où l'on peut rouler.
   */
  const placerSurRoute = (neuf: Nature, en: { x: number; y: number }, cap: number, en_plus: { allure?: number }): Nature => {
    const e = etat.current;
    if (!route) {
      const p = routePres(neuf, en.x, en.y);
      return { ...neuf, auVolant: { perso: volant.perso, x: p.x, y: p.y, cap, ...en_plus } };
    }
    // La route vient du bord par où l'on entre (si l'on arrive au milieu du pays, après une longue absence, on la fait
    // partir de ce bord, à reculons, et l'on se pose sur elle là où l'on en est).
    let d0 = { x: en.x, y: en.y };
    const nh = neuf.nh ?? neuf.n;
    for (let k = 0; k < 400 && d0.x > 14 && d0.y > 14 && d0.x < neuf.n - 14 && d0.y < nh - 14; k++) d0 = { x: d0.x - Math.cos(cap), y: d0.y - Math.sin(cap) };
    const avec = poserRoute(neuf, tracerRoute(neuf, d0, cap, route.sorte, Math.random));
    const q = surLaRoute(avec.route, plusProcheSurRoute(avec.route, en.x, en.y).s);
    return { ...avec, auVolant: { perso: volant.perso, x: q.x, y: q.y, cap: q.cap, auto: e.auto, ...en_plus } };
  };
  /** 6.118 : le véhicule à sa place sur la route (sur sa voie, à droite), d'après s. */
  const poserSurLaRoute = (e: typeof etat.current) => {
    if (!route) return;
    const q = surLaRoute(route, e.s);
    const o = VOIE[route.sorte];
    e.x = q.x * METRES_PAR_CASE - Math.sin(q.cap) * o;
    e.z = q.y * METRES_PAR_CASE + Math.cos(q.cap) * o;
    const d = Math.atan2(Math.sin(q.cap - e.cap), Math.cos(q.cap - e.cap));
    e.cap += d * 0.25;
  };
  /** 6.111 : figé quand on passe au pays suivant (l'ancien ne doit plus être gardé par-dessus le nouveau). */
  const fige = useRef(false);
  const garder = async () => (fige.current ? initial : enregistrerDonjon(base, { ...initial, nature: naturePresente() }));
  useEffect(() => {
    if (!reprise) return;
    setMessage(reprise.message);
    reprise = undefined;
  }, []);
  useEffect(() => {
    const id = setInterval(() => void garder(), 3000);
    return () => {
      clearInterval(id);
      void garder();
    };
  }, []);
  /**
   * 6.114 : en vrai voyage, le véhicule a roulé pendant qu'on n'était pas là (l'app fermée, l'iPhone verrouillé) : à
   * son allure, dans sa direction, de pays en pays (la route suit) ; on le retrouve sur un endroit où l'on peut rouler.
   */
  const rattraper = (absence: number) => {
    const e = etat.current;
    if (!initial.voyage || e.allure <= 1 || fige.current) return;
    const s = tempsDeRoute(initial, absence);
    if (!s) return;
    const allure = e.allure;
    fige.current = true;
    const dist = ((ALLURES_ROUTE[allure]! / 3.6) * s) / METRES_PAR_CASE;
    // 6.118 : sur la route, on avance le long d'elle ; au bout, les pays suivants (chacun avec sa route).
    if (route && e.auto && e.s + dist < longueurRoute(route) - 0.5) {
      e.s += dist;
      fige.current = false;
      poserSurLaRoute(e);
      setMessage(messageAbsence(absence));
      void garder();
      return;
    }
    void rattraperVoyage(initial, naturePresente(), e.x / METRES_PAR_CASE, e.z / METRES_PAR_CASE, e.cap, dist, (neuf, en) => placerSurRoute(neuf, en, e.cap, { allure })).then((r) => {
      if (r.d) {
        reprise = { allure, vitesse: ALLURES_ROUTE[allure]! / 3.6, message: messageAbsence(absence, r.pays) };
        onDescendre(r.d);
        return;
      }
      fige.current = false;
      const p = routePres(nat, r.x, r.y);
      e.x = p.x * METRES_PAR_CASE;
      e.z = p.y * METRES_PAR_CASE;
      setMessage(messageAbsence(absence));
      void garder();
    });
  };
  useEffect(() => {
    rattraper(absenceDe(initial.id, 'route'));
    return surRetour(initial.id, rattraper);
  }, []);

  // 6.118 : la météo choisie dans les Réglages (la locale, ou celle de la quête) : le ciel, la brume, la pluie ; relue
  // toutes les 5 minutes. Le moteur attend de la connaître (pour ses nuages).
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  const [meteoPrete, setMeteoPrete] = useState(false);
  useEffect(() => {
    let vivant = true;
    const lire = () =>
      void meteoChoisie(!!nat.desert).then((m) => {
        if (!vivant) return;
        meteo.current = tempsEnMer(m.type);
        setTypeMeteo(m.type);
        setMeteoPrete(true);
      });
    if (nat.planete) setMeteoPrete(true);
    else lire();
    const id = nat.planete ? 0 : setInterval(lire, INTERVALLE_METEO);
    return () => {
      vivant = false;
      clearInterval(id);
    };
  }, []);
  const meteoVue = nat.planete ? undefined : meteoDuDonjon(typeMeteo, reg.donjonMeteos);

  useEffect(() => {
    const c = toile.current;
    if (!c || !meteoPrete) return;
    let m: MoteurAerien | undefined;
    try {
      m = armerAerien(c, aire ? { ...nat, aireRoute: aire } : nat, meteo.current.couverture);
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
    let sonRegle = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const e = etat.current;
      // L'allure, lentement atteinte ; le volant tourne d'autant plus qu'on roule (et à l'envers en marche arrière).
      const cible = ALLURES_ROUTE[e.allure]! / 3.6;
      e.vitesse += (cible - e.vitesse) * (1 - Math.exp(-dt * 1.4));
      // 6.118 : sur la route, de soi-même : on avance le long d'elle ; au bout, la route continue dans le pays suivant.
      if (route && e.auto && barre.current) {
        e.auto = false;
        setAuto(false);
        setMessage(t('route.volant'));
      }
      if (route && e.auto) {
        const fin = longueurRoute(route) - 0.5;
        e.s = Math.max(0, Math.min(fin, e.s + (e.vitesse * dt) / METRES_PAR_CASE));
        if (e.s <= 0 && e.vitesse < 0) e.vitesse = 0;
        poserSurLaRoute(e);
        if (initial.voyage && !fige.current && e.vitesse > 0.5 && e.s >= fin - 0.01) {
          const q = surLaRoute(route, fin);
          const al = e.allure;
          const vi = e.vitesse;
          fige.current = true;
          void paysSuivant(initial, naturePresente(), q.x, q.y, q.cap, (neuf, en) => placerSurRoute(neuf, en, q.cap, {}), 20).then((d) => {
            if (!d) return void (fige.current = false);
            reprise = { allure: al, vitesse: vi, message: messageNouveauPays(d) };
            onDescendre(d);
          });
        }
      }
      if (barre.current) e.cap += barre.current * VIRAGE * Math.min(1, Math.abs(e.vitesse) / 4) * Math.sign(e.vitesse || 1) * dt;
      const surRoute = !!route && e.auto;
      const nx = surRoute ? e.x : e.x + Math.cos(e.cap) * e.vitesse * dt;
      const nz = surRoute ? e.z : e.z + Math.sin(e.cap) * e.vitesse * dt;
      // 6.111 : en vrai voyage, juste avant le bord, le pays suivant ; ou, arrêté par l'eau ou la roche à moins de
      // 40 cases du bord (les côtes des pays), on passe au suivant comme si la route continuait.
      const chainer = (marge: number, allure: number, vitesse: number) => {
        fige.current = true;
        void paysSuivant(
          initial,
          naturePresente(),
          nx / METRES_PAR_CASE,
          nz / METRES_PAR_CASE,
          e.cap,
          (neuf, en) => placerSurRoute(neuf, en, e.cap, {}),
          marge,
        ).then((d) => {
          if (!d) return void (fige.current = false);
          reprise = { allure, vitesse, message: messageNouveauPays(d) };
          onDescendre(d);
        });
      };
      if (!surRoute && initial.voyage && !fige.current && e.vitesse > 0.5 && sortieDuPays(nat, nx / METRES_PAR_CASE, nz / METRES_PAR_CASE, e.cap, 10)) chainer(10, e.allure, e.vitesse);
      const devant = surRoute ? undefined : bloqueEn(nat, nx + Math.cos(e.cap) * 3 * Math.sign(e.vitesse || 1), nz + Math.sin(e.cap) * 3 * Math.sign(e.vitesse || 1));
      if (devant && initial.voyage && !fige.current && e.vitesse > 0.5 && sortieDuPays(nat, nx / METRES_PAR_CASE, nz / METRES_PAR_CASE, e.cap, 40)) chainer(40, e.allure, e.vitesse);
      if (devant && Math.abs(e.vitesse) > 0.05) {
        e.vitesse = 0;
        e.allure = 1;
        if (ms - e.bloque > 2500) {
          e.bloque = ms;
          setMessage(t(`conduite.bloque.${devant}` as 'conduite.bloque.eau'));
        }
      } else {
        e.x = nx;
        e.z = nz;
      }
      // 6.116.1 : jamais dans l'eau, même posé là au départ ou en entrant dans un pays : on regagne la terre ferme.
      if (!surRoute && !fige.current && ms - e.secours > 1000) {
        e.secours = ms;
        if (bloqueEn(nat, e.x, e.z) === 'eau') {
          const p = routePres(nat, e.x / METRES_PAR_CASE, e.z / METRES_PAR_CASE);
          e.x = p.x * METRES_PAR_CASE;
          e.z = p.y * METRES_PAR_CASE;
        }
      }
      // Il suit le relief : penché dans les pentes, en long et en travers.
      const L = persoRef.current?.longueur ?? 5;
      const f: [number, number] = [Math.cos(e.cap), Math.sin(e.cap)];
      const sol = solEn(nat, e.x, e.z);
      const hAv = solEn(nat, e.x + f[0] * L * 0.4, e.z + f[1] * L * 0.4);
      const hAr = solEn(nat, e.x - f[0] * L * 0.4, e.z - f[1] * L * 0.4);
      const hG = solEn(nat, e.x + f[1] * L * 0.2, e.z - f[0] * L * 0.2);
      const hD = solEn(nat, e.x - f[1] * L * 0.2, e.z + f[0] * L * 0.2);
      const tangage = Math.atan2(hAv - hAr, L * 0.8);
      const roulis = Math.atan2(hD - hG, L * 0.4) * 0.6;
      const y = Math.max(sol, (hAv + hAr) / 2) + SOUS_ROUES;
      // La caméra : derrière, à hauteur de poursuite (6.112 : plus près et plus bas, à l'échelle du véhicule),
      // jamais sous le sol.
      const d = Math.max(7.5, L * 2);
      const cx = e.x - f[0] * d;
      const cz = e.z - f[1] * d;
      let cy = Math.max(y - SOUS_ROUES + Math.max(2.4, L * 0.48), solEn(nat, cx, cz) + 2);
      // 6.116.1 : une bosse entre la caméra et le véhicule (au sommet d'une côte) ? La caméra monte d'autant, en
      // douceur, pour toujours le voir.
      const ty = y - SOUS_ROUES + Math.max(0.8, L * 0.18);
      const tx = e.x + f[0] * L * 0.9, tz = e.z + f[1] * L * 0.9;
      let monte = 0;
      for (const k of [0.2, 0.4, 0.6, 0.8]) {
        const g = solEn(nat, cx + (tx - cx) * k, cz + (tz - cz) * k) + 1.2;
        const ligne = cy + monte + (ty - cy - monte) * k;
        if (g > ligne) monte += Math.min(40, (g - ligne) / (1 - k));
      }
      camHaut.current += (monte - camHaut.current) * Math.min(1, dt * 3);
      cy += Math.max(0, camHaut.current);
      // Dedans : le dehors se dessine depuis nos yeux, avec le regard de l'intérieur (et sans le véhicule).
      const vis = visite.current;
      let dedansVue: { cam: V3; cible: V3; champ: number; f: [number, number]; r: [number, number] } | undefined;
      if (vis.actif) {
        tournerTete(vis, dt);
        const fv: [number, number] = [Math.cos(e.cap), Math.sin(e.cap)];
        const rv: [number, number] = [-Math.sin(e.cap), Math.cos(e.cap)];
        const rg = regardDe(vis);
        const p = versMonde(rg.oeil, fv, rv);
        const dv = versMonde(rg.dir, fv, rv);
        const cam: V3 = [e.x + p[0], y - SOUS_ROUES + p[1], e.z + p[2]];
        dedansVue = { cam, cible: [cam[0] + dv[0] * 100, cam[1] + dv[1] * 100, cam[2] + dv[2] * 100], champ: rg.champ, f: fv, r: rv };
      }
      const mt = meteo.current;
      const cr = nat.planete ? undefined : cielActuel();
      const as = cr ? astresMaintenant(cr) : astres(new Date().getHours() + new Date().getMinutes() / 60);
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const s = ms / 1000;
      const scene: SceneAerienne = {
        t: s,
        cam: dedansVue ? dedansVue.cam : [cx, cy, cz],
        ...(dedansVue ? { champ: dedansVue.champ, interieur: true } : {}),
        cible: dedansVue ? dedansVue.cible : [e.x + f[0] * L * 0.9, y - SOUS_ROUES + Math.max(0.8, L * 0.18), e.z + f[1] * L * 0.9],
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul.map((x) => x * (1 - mt.gris * 0.7)) as V3,
        zenith: nat.planete ? melanger(nat.planete.ciel.zenith, [0, 0, 0], as.nuit * 0.85) : melanger(as.zenith, gris, mt.gris),
        horizon: nat.planete ? melanger(nat.planete.ciel.horizon, [0, 0, 0], as.nuit * 0.8) : melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: nat.planete?.ciel.sansAir ? Math.max(0.7, as.nuit) : as.nuit,
        ...(nat.planete ? { sansEau: true, ...(nat.planete.ciel.sansAir ? { sansNuages: true } : {}) } : nat.desert ? { sansEau: true } : {}),
        visibilite: Math.min(nat.massif ? 4000 : 9000, mt.visibilite * 0.6),
        couverture: mt.couverture,
        zep: { pos: [e.x, y, e.z], cap: e.cap, tangage, roulis, helices: 0 },
        appareil: 'avion',
        avionPerso: volant.perso,
        avecPhares: true,
        // 6.119 : les phares, à hauteur de pare-chocs, un peu vers le bas ; ils portent mieux la nuit.
        ...(pharesRef.current
          ? { phares: { pos: [e.x + f[0] * L * 0.5, y - SOUS_ROUES + 0.95, e.z + f[1] * L * 0.5] as V3, dir: normer([f[0], -0.06, f[1]]), force: 0.35 + 0.65 * as.nuit } }
          : {}),
        ombre: 0.5 * (1 - as.nuit) * (1 - mt.gris * 0.8),
        feu: Math.sin(s * 7.3) * 0.5 + Math.sin(s * 3.1) * 0.5,
      };
      const Lp = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const Hp = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, Lp, Hp);
      if (dedansVue) dessinerVisite(vis, { soleil: versVehicule(as.dir, dedansVue.f, dedansVue.r), coulSoleil: scene.coulSoleil, ciel: scene.horizon, nuit: as.nuit, t: s, lampes: LAMPES_VAISSEAU }, Lp, Hp);
      const b = boussole.current?.getContext('2d');
      if (b) peindreBoussole(b, e.cap + Math.PI / 2);
      if (son.current && ms - sonRegle > 200) {
        sonRegle = ms;
        son.current.regler(Math.min(1, Math.abs(e.vitesse * 3.6) / 80), 0.7, 0.3);
      }
      if (ms - affiche > 250) {
        affiche = ms;
        setHud({ kmh: Math.round(Math.abs(e.vitesse) * 3.6), allure: e.allure, aire: !!aire && !!route && e.auto && aireAPortee(aire, e.s) });
      }
    };
    id = requestAnimationFrame(boucle);
    // Le moteur s'entend dès le premier toucher (les téléphones n'accordent le son qu'à ce moment-là).
    const demarrer = () => {
      son.current ??= creerSonMoteur('pistons');
    };
    const cache = () => son.current?.attendre(document.hidden);
    addEventListener('pointerdown', demarrer);
    document.addEventListener('visibilitychange', cache);
    const bas = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft') barre.current = -1;
      else if (ev.key === 'ArrowRight') barre.current = 1;
      else if (ev.key === 'ArrowUp' && !ev.repeat) allure(1);
      else if (ev.key === 'ArrowDown' && !ev.repeat) allure(-1);
      else return;
      ev.preventDefault();
    };
    const haut = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') barre.current = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
      removeEventListener('pointerdown', demarrer);
      document.removeEventListener('visibilitychange', cache);
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
      son.current?.finir();
      son.current = undefined;
    };
  }, [meteoPrete]);

  const allure = (d: number) => {
    const e = etat.current;
    if (reposRef.current) return;
    e.allure = Math.max(0, Math.min(allureMax(route), e.allure + d));
    setHud((h) => ({ ...h, allure: e.allure }));
  };
  /** 6.126 : se garer sur l'aire : on quitte la route pour sa place, à l'arrêt. */
  const garerSurAire = () => {
    if (!aire || !route) return;
    const e = etat.current;
    const p = placeSurAire(route, aire);
    Object.assign(e, { x: p.x, z: p.z, cap: p.cap, auto: false, allure: 1, vitesse: 0 });
    setAuto(false);
    setHud((h) => ({ ...h, allure: 1, kmh: 0, aire: false }));
    setMessage(t(`aire.garee.${aire.sorte}` as 'aire.garee.aire'));
    void noterDonjon(base, t(`aire.journal.${aire.sorte}` as 'aire.journal.aire'), 'lieu');
    void garder();
  };
  /** 6.126 : le repos long : à l'arrêt seulement ; huit heures réelles sans toucher au volant. */
  const commencerRepos = () => {
    const e = etat.current;
    if (e.allure > 1 || Math.abs(e.vitesse) > 0.5) return setMessage(t('aire.reposArret'));
    const maintenant = Date.now();
    const r = { debut: maintenant, fin: maintenant + DUREE_REPOS_LONG };
    e.allure = 1;
    reposRef.current = r;
    setRepos(r);
    setHud((h) => ({ ...h, allure: 1 }));
    setMessage(t('aire.reposCommence', { heure: heureLisible(r.fin) }));
    void noterDonjon(base, t('aire.journalRepos'), 'note');
    void garder();
  };
  /** La fin du repos : accompli (la compagnie se repose vraiment), ou interrompu (rien de gagné). */
  const finirRepos = async (accompli: boolean) => {
    if (!reposRef.current) return;
    reposRef.current = undefined;
    setRepos(undefined);
    if (accompli) {
      const heros = await reposDeLaCompagnie(base, 'long').catch(() => []);
      setMessage(t(heros.length ? 'aire.reposFini' : 'aire.reposFiniSeul'));
      void noterDonjon(base, t('aire.journalReposFini'), 'note');
    } else {
      setMessage(t('aire.reposInterrompu'));
      void noterDonjon(base, t('aire.journalReposInterrompu'), 'note');
    }
    void garder();
  };
  useEffect(() => {
    const voir = () => {
      const r = reposRef.current;
      if (r && Date.now() >= r.fin) void finirRepos(true);
      else tic((x) => x + 1);
    };
    voir();
    const id = setInterval(voir, 15000);
    const retour = () => !document.hidden && voir();
    document.addEventListener('visibilitychange', retour);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', retour);
    };
  }, []);
  /** Descendre : à pied, sur la case où l'on s'est garé, tourné comme le véhicule. */
  const descendre = async () => {
    const e = etat.current;
    const { auVolant: _v, ...reste } = nat;
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...reste, px: Math.floor(e.x / METRES_PAR_CASE) + 0.5, py: Math.floor(e.z / METRES_PAR_CASE) + 0.5, dir: e.cap } });
    void noterDonjon(base, t('conduite.journalDescend', { nom: perso?.nom ?? '' }), 'lieu');
    onDescendre(d);
  };
  /** Changer de véhicule, sur place. */
  const prendre = async (id: string) => {
    setChanger(false);
    const e = etat.current;
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...nat, auVolant: { perso: id, x: e.x / METRES_PAR_CASE, y: e.z / METRES_PAR_CASE, cap: e.cap } } });
    onDescendre(d);
  };
  const tenir = (v: number) => ({
    onPointerDown: (ev: PointerEvent) => {
      (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
      barre.current = v;
    },
    onPointerUp: () => (barre.current = 0),
    onPointerCancel: () => (barre.current = 0),
    onPointerLeave: () => (barre.current = 0),
  });

  return (
    <section class="ecran donjon zeppelin">
      <h1>{initial.nom}</h1>
      <div class="marine-tete">
        <canvas ref={boussole} class="boussole-3d" width={336} height={192} aria-hidden="true" />
        <div class="marine-infos">
          <p>
            <strong>{t('conduite.vitesse', { n: hud.kmh })}</strong>
          </p>
          <p class="contexte">🚙 {perso?.nom ?? '…'}</p>
        </div>
      </div>
      <div class={`cadre-vue marine-cadre${pe.classe}`}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={t('conduite.vueAria', { nom: perso?.nom ?? '' })} />}
        {/* 6.118 : la pluie et la neige de la météo choisie (dedans, on les voit par les vitres). */}
        {meteoVue && !erreur && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={typeMeteo === 'tempete'} />}
        {dedans && <ToileInterieure visite={visite.current} fondu={fondu} />}
        {pe.boutons}
        {message && (
          <p key={message} class="message-donjon">
            {message}
          </p>
        )}
      </div>
      {dedans ? (
        <CommandesInterieur
          visite={visite.current}
          onChange={(fo) => {
            if (fo) setFondu((x) => x + 1);
            rafraichir((x) => x + 1);
          }}
          onSortir={() => {
            visite.current.actif = false;
            setDedans(false);
          }}
        />
      ) : (
        <>
      <div class="marine-commandes">
        <button aria-label={t('conduite.gauche')} {...tenir(-1)}>
          ↶
        </button>
        <button aria-label={t('conduite.plusVite')} onClick={() => allure(1)} disabled={hud.allure >= allureMax(route) || !!repos}>
          ▲
        </button>
        <button aria-label={t('conduite.moinsVite')} onClick={() => allure(-1)} disabled={hud.allure === 0 || !!repos}>
          ▼
        </button>
        <button aria-label={t('conduite.droite')} {...tenir(1)}>
          ↷
        </button>
      </div>
      <p class="contexte marine-allure">{t(`conduite.allure.${hud.allure}` as 'conduite.allure.0')}</p>
      {/* 6.126 (Bêta) : l'aire à portée ; le repos long en cours. */}
      {hud.aire && aire && !repos && (
        <Bouton onClick={garerSurAire}>🅿️ {t(`aire.garer.${aire.sorte}` as 'aire.garer.aire')}</Bouton>
      )}
      {repos && (
        <div class="carte repos-route">
          <p>
            🛏️ <strong>{t('aire.reposEnCours')}</strong>
          </p>
          <p class="contexte">{t('aire.reposReste', { heure: heureLisible(repos.fin), duree: dureeLisible(Math.max(60, (repos.fin - Date.now()) / 1000)) })}</p>
          <Bouton discret onClick={() => void finirRepos(false)}>
            {t('aire.interrompre')}
          </Bouton>
        </div>
      )}
      <div class="rangee marine-options icones-seules">
        {/* 6.113.1 : des icônes seules, comme en vol (leur nom reste pour les lecteurs d'écran). */}
        <button aria-label={t('conduite.interieur')}
          class="choix mini"
          hidden={!perso?.interieur}
          onClick={() => {
            barre.current = 0;
            if (perso?.interieur) visite.current.perso ??= persoDeVisite(perso.interieur);
            entrer(visite.current);
            setDedans(true);
            setFondu((x) => x + 1);
          }}
        >
          🚪
        </button>
        {/* 6.118 : suivre la route de soi-même, ou tenir le volant. */}
        {route && (
          <button
            aria-label={t(auto ? 'route.tenirVolant' : 'route.suivre')}
            aria-pressed={auto}
            class={auto ? 'choix mini actif' : 'choix mini'}
            onClick={() => {
              const e = etat.current;
              if (e.auto) {
                e.auto = false;
                setAuto(false);
                setMessage(t('route.volant'));
                return;
              }
              const p = plusProcheSurRoute(route, e.x / METRES_PAR_CASE, e.z / METRES_PAR_CASE);
              if (p.d > 4) return setMessage(t('route.tropLoin'));
              e.s = p.s;
              e.auto = true;
              setAuto(true);
              setMessage(t('route.suit'));
            }}
          >
            🛣️
          </button>
        )}
        {/* 6.119 : allumer ou éteindre les phares. */}
        <button
          aria-label={t(phares ? 'conduite.phares.eteindre' : 'conduite.phares.allumer')}
          aria-pressed={phares}
          class={phares ? 'choix mini actif' : 'choix mini'}
          onClick={() => {
            pharesRef.current = !phares;
            setPhares(!phares);
            setMessage(t(phares ? 'conduite.phares.eteints' : 'conduite.phares.allumes'));
          }}
        >
          💡
        </button>
        {reg.beta && (
          <button aria-label={t('aire.reposLong')} class="choix mini" disabled={!!repos || hud.kmh > 1 || hud.allure > 1} onClick={commencerRepos}>
            🛏️
          </button>
        )}
        <button aria-label={t('conduite.changer')} class="choix mini" disabled={!!repos} onClick={() => setChanger(true)}>
          🔄
        </button>
        <button aria-label={t('conduite.descendre')} class="choix mini" disabled={!!repos} onClick={() => void descendre()}>
          🚶
        </button>
      </div>
        </>
      )}
      {changer && <ChoixConduite actuel={volant.perso} onChoisir={(id) => void prendre(id)} onFermer={() => setChanger(false)} />}
      <Bouton
        discret
        icone="retour"
        onClick={async () => {
          await garder();
          onSortir();
        }}
      >
        {t('nature.sortir')}
      </Bouton>
    </section>
  );
}

/** 6.126 : une heure lisible (« 6 h 05 »). */
export function heureLisible(ms: number): string {
  const d = new Date(ms);
  return t('aire.heure', { h: d.getHours(), m: String(d.getMinutes()).padStart(2, '0') });
}

/** Le choix d'un véhicule terrestre du Garage (ceux qui ont un modèle 3D). */
export function ChoixConduite({ actuel, onChoisir, onFermer }: { actuel?: string; onChoisir: (id: string) => void; onFermer: () => void }) {
  const [liste, setListe] = useState<VaisseauPerso[] | undefined>();
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['terrestre']).then(setListe);
  }, []);
  return (
    <div class="carte">
      <p class="meteo-titre">🚙 {t('conduite.choisir')}</p>
      {liste && liste.length === 0 && <p class="contexte">{t('conduite.aucun')}</p>}
      <div class="univers-filtre">
        {(liste ?? []).map((p) => (
          <button key={p.id} class={p.id === actuel ? 'puce actif' : 'puce'} disabled={p.id === actuel} onClick={() => onChoisir(p.id)}>
            🚙 {p.nom}
          </button>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        {t('espace.plusTard')}
      </Bouton>
    </div>
  );
}
