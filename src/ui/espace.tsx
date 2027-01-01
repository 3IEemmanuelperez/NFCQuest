import { arriveeGalactique, estGalactique, lireGalaxies, memoriserGalaxie, nomDeGalaxie, type Galaxies } from '../domaine/galaxie';
// 6.84 : en vol dans l'espace. Le vaisseau, vu de derrière (ou de l'intérieur, sur sa passerelle), au milieu des
// étoiles ; ◀ ▶ virent, ▲ ▼ cabrent ou piquent, les gaz de 0 à 100 %, et la durée d'un voyage (de 1 à 20 minutes
// d'une planète à sa voisine), selon l'humeur. On découvre les astres en s'en approchant ; tout près, une fenêtre
// propose de se poser.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import {
  aDecouvrir,
  avantDe,
  classeDuCorps,
  cielDe,
  DUREE_MAX,
  DUREE_MIN,
  dureeVoisine,
  entrerEnOrbite,
  surOrbite,
  TOUR_ORBITE,
  peutSePoserSur,
  plusProche,
  PORTEE_AMARRAGE,
  RAYONS_POSER,
  stationProche,
  teinteDe,
  vitesse,
  voler,
  type Corps,
  type EtatEspace,
  type Station,
  type V3,
  croisieres,
} from '../domaine/espace';
import { interieurDe } from '../domaine/interieurs';
import { planCinema, plansCinema, type PlanCinema } from '../domaine/cameraCinema';
import { arriveeInfini, lancerSautInfini, NOUVEAU, rayonSysteme, systemeCourant, systemeInfini } from '../domaine/espaceInfini';
import { CarteEspace, type NiveauCarte, ChoixVaisseauEspace, SautInfini } from './carteEspace';
import type { Lieu } from '../domaine/lieux';
import { altitudeCran, genererMassif, type Nature } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { genererMonde } from './monde';
import { arrivee as arriveeSaut, dureeSaut, galaxieDe, galaxiesDe, lancerSaut, MAISON, systemeDe, type Galaxie } from '../domaine/galaxies';
import { Hyperespace } from './hyperespace';
import { Orbites } from './orbites';
import { armerEspace, type MoteurEspace } from './moteurEspace';
import { CommandesInterieur, dessinerVisite, entrer, nouvelleVisite, regardDe, ToileInterieure, tournerTete } from './vueInterieure';
import { usePleinEcran } from './pleinEcran';
import { angleCamera } from './zeppelin';
import { absenceDe, messageAbsence, surRetour, tempsDeRoute } from './voyageLibre';
import { dureeLisible } from '../domaine/voyageLibre';
import { chargerVaisseauxPerso, echelleCamera, vaisseauPerso, vaisseauxAutonomes } from './vaisseauxPerso';
import { LAMPES_VAISSEAU, persoDeVisite } from './visiteInterieur3d';
import { jouerAmarrage, preparerAmarrage, taireAmarrage } from './musiqueAmarrage';
import { saisonDe } from '../domaine/melodie';

/** Le nom d'une sorte d'astre. */
export const nomSorte = (c: Pick<Corps, 'sorte'>) => t(`espace.sorte.${c.sorte}` as 'espace.sorte.lune');

/** 6.91 : la durée du calcul de la trajectoire, puis de l'approche du port (secondes). */
const CALCUL = 1.8;
const APPROCHE = 11;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const km = (d: number) => (d >= 1000 ? `${(d / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} Mm` : `${Math.round(d).toLocaleString()} km`);

/** Un hasard qui se répète, tiré d'une graine (le relief d'un astre est toujours le même). */
const hasardDe = (g: number) => {
  let n = (g % 2147483646) + 1;
  return () => ((n = (n * 16807) % 2147483647), n / 2147483647);
};

export function PartieEspace({ initial, arrivee, onChangerCarte, onSortir }: { initial: Donjon; arrivee?: boolean; onChangerCarte: (d: Donjon, mode: 'atterrir' | 'retourEspace') => void; onSortir: () => void }) {
  const nat = initial.nature!;
  // 6.103 : un donjon Espace : l'espace infini, le système courant de sa carte.
  const infini = nat.espace!.infini;
  const ceSysteme = infini ? systemeCourant(infini) : undefined;
  const sys = useMemo(() => (ceSysteme ? systemeInfini(ceSysteme, genererMonde) : systemeDe(nat.espace!.graine, nat.espace!.galaxie, initial.nom, genererMonde)), []);
  const nomSysteme = ceSysteme ? t('infini.systeme', { nom: ceSysteme.nom }) : initial.nom;
  const galaxies = useMemo(() => galaxiesDe(nat.espace!.graine), []);
  const ici = galaxieDe(nat.espace!.graine, nat.espace!.galaxie);
  const nomGalaxie = (g: Galaxie) => (g.nom ? t('galaxie.nom', { nom: g.nom }) : t('galaxie.notre'));
  const etat = useRef<EtatEspace>(nat.espace!);
  const toile = useRef<HTMLCanvasElement>(null);
  const tourne = useRef({ cap: 0, site: 0 });
  // 6.114 : en vrai voyage, le pilote automatique est gardé (on y va encore sans nous).
  const [vise, setVise] = useState<string | undefined>(initial.voyage ? nat.espace!.vise : undefined);
  const viseRef = useRef<string | undefined>(undefined);
  viseRef.current = vise;
  if (initial.voyage && etat.current.vise !== vise) {
    const { vise: _v, ...sans } = etat.current;
    etat.current = vise ? { ...sans, vise } : sans;
  }
  const [hud, setHud] = useState({ v: 0, proche: sys.corps[0]!.nom, sorte: sys.corps[0]!, dist: 0 });
  const [message, setMessage] = useState<string>(nat.espace!.sortie ? (ceSysteme ? t('infini.sortie', { nom: ceSysteme.nom }) : t('galaxie.sortie', { nom: nomGalaxie(ici) })) : arrivee ? t('espace.arrivee') : undefined!);
  /** 6.103 : le saut de l'espace infini (sa durée à choisir), sa proposition au bord du système, la carte, le vaisseau. */
  const [sautInfini, setSautInfini] = useState<{ vers: string; nom: string }>();
  // 6.127 : les galaxies connues (en vrai voyage), pour le saut galactique.
  const [mesGalaxies, setMesGalaxies] = useState<Galaxies>();
  useEffect(() => {
    if (sautInfini && initial.voyage) void lireGalaxies(base).then(setMesGalaxies);
  }, [!!sautInfini]);
  const auBord = useRef(false);
  // 6.121.1 : la carte, à deux niveaux (les systèmes, puis le système vu de haut) ; le bouton 🗺 passe de l'un à l'autre.
  const [carte, setCarte] = useState<false | NiveauCarte>(false);
  const [changerVaisseau, setChangerVaisseau] = useState(false);
  const rayon = useMemo(() => rayonSysteme(sys), [sys]);
  /** 6.87 : l'hyperespace : la liste des galaxies, le saut choisi (à confirmer), le saut en cours, le plateau. */
  const [hyper, setHyper] = useState(false);
  const [versSaut, setVersSaut] = useState<Galaxie>();
  const [saut, setSaut] = useState(nat.espace!.saut);
  const [reste, setReste] = useState(0);
  const [jeu, setJeu] = useState(false);
  const sortie = useRef(Boolean(nat.espace!.sortie));
  const [poser, setPoser] = useState<Corps>();
  const pe = usePleinEcran(Boolean(poser));
  // On repart d'un astre : il ne nous redemande pas de nous y poser tant qu'on ne s'en est pas éloigné.
  const refuse = useRef<string | undefined>(
    (() => {
      const p = plusProche(sys, nat.espace!.pos).corps;
      return peutSePoserSur(p, nat.espace!.pos) ? p.id : undefined;
    })(),
  );
  const [destinations, setDestinations] = useState(false);
  const [, rafraichir] = useState(0);
  const visite = useRef(nouvelleVisite(interieurDe('zep', nat.espace!.style)));
  // 6.99 : son propre vaisseau (chargé du Garage, s'il ne l'est pas encore).
  const [, persoPret] = useState(0);
  useEffect(() => {
    if (nat.vaisseauPerso && !vaisseauPerso(nat.vaisseauPerso)) void chargerVaisseauxPerso(base).then(() => persoPret((x) => x + 1));
  }, []);
  const [dedans, setDedans] = useState(false);
  const [fondu, setFondu] = useState(0);
  const camera = useRef({ yaw: 0, haut: 0.18, dist: 1, glisse: false, x: 0, y: 0, but: { yaw: 0, haut: 0.18, dist: 1 } });
  /** 6.113.1 : comme en vol : l'angle de caméra choisi (0 : derrière ; de 1 à 4 d'un côté, de -1 à -4 de l'autre). */
  const [angle, setAngle] = useState(0);
  /** 6.113.1 : la vue rapprochée (la caméra à mi-distance du vaisseau) ; on y glisse en douceur. */
  const [proche, setProche] = useState(false);
  const zoom = useRef({ vise: 1, actuel: 1 });
  zoom.current.vise = proche ? 0.5 : 1;
  // 6.104 : la caméra cinématique (par défaut) : elle tourne autour du vaisseau en plans successifs, jusqu'à ce qu'on
  // prenne la vue en main (glisser le doigt, ou le bouton), ou qu'on monte à bord.
  const [cine, setCine] = useState(true);
  const cineRef = useRef(true);
  const cineDebut = useRef(performance.now());
  const dernierPlan = useRef<PlanCinema>({ yaw: 0, haut: 0.18, dist: 1 });
  const plans = useMemo(() => plansCinema(Math.floor(Math.random() * 1e9)), []);
  const basculerCine = (oui: boolean) => {
    if (oui === cineRef.current) return;
    cineRef.current = oui;
    setCine(oui);
    if (oui) cineDebut.current = performance.now();
    else Object.assign(camera.current, { yaw: Math.atan2(Math.sin(dernierPlan.current.yaw), Math.cos(dernierPlan.current.yaw)), haut: Math.max(-1.2, Math.min(1.3, dernierPlan.current.haut)) });
  };
  const viser = (n: number) => {
    basculerCine(false);
    setAngle(n);
    setMessage(n ? t(`zep.angle.${Math.abs(n) as 1}` as 'zep.angle.1') : t('zep.vueArriere'));
    camera.current.but = angleCamera(n, { haut: 0.18, dist: 1 });
  };

  // 6.120 : dans l'hyperespace, on voit son vaisseau filer : de derrière, un peu de haut (le doigt peut toujours
  // tourner autour de lui).
  useEffect(() => {
    if (!saut) return;
    basculerCine(false);
    setAngle(0);
    camera.current.but = { yaw: 0, haut: 0.34, dist: 1 };
  }, [!!saut]);

  const garder = () => {
    // La sortie d'hyperespace n'est annoncée qu'une fois.
    if (etat.current.sortie) {
      const { sortie: _, ...e } = etat.current;
      etat.current = e;
    }
    // 6.127 : en vrai voyage, la galaxie retient ce qu'on y découvre.
    if (initial.voyage) void memoriserGalaxie(base, etat.current).catch(() => undefined);
    return enregistrerDonjon(base, { ...initial, nature: { ...nat, espace: etat.current } });
  };
  useEffect(() => {
    const id = setInterval(() => void garder(), 3000);
    return () => {
      clearInterval(id);
      void garder();
    };
  }, []);

  /**
   * 6.114 : en vrai voyage, le vaisseau a continué pendant qu'on n'était pas là (l'app fermée, l'iPhone verrouillé) :
   * gaz et pilote automatique tels quels, jusqu'à l'astre visé (on s'arrête là où l'on peut se poser ou s'amarrer)
   * ou au bord du système ; les astres croisés sont découverts.
   */
  const rattraper = (absence: number) => {
    if (!initial.voyage) return;
    const e0 = etat.current;
    if (e0.amarre || e0.saut || e0.gaz <= 0 || amarrage.current) return;
    const s = tempsDeRoute(initial, absence);
    if (!s) return;
    // Déjà en orbite : il y a tourné tout ce temps (sa place se lit à l'heure qu'il est).
    const deja = e0.orbite && sys.corps.find((x) => x.id === e0.orbite!.autour);
    if (deja) return void setTimeout(() => setMessage(t('voyageLibre.absenceOrbite', { duree: dureeLisible(absence), nom: deja.nom })), 50);
    const id = viseRef.current;
    const station = id ? sys.stations.find((x) => x.id === id) : undefined;
    const corps = id && !station ? sys.corps.find((x) => x.id === id) : undefined;
    const trouves = new Map<string, Corps>();
    let e = e0;
    let reste = s;
    for (let i = 0; i < 500000 && reste > 0; i++) {
      const p = plusProche(sys, e.pos);
      const v = vitesse(e.gaz, e.duree, p.surface);
      // Des pas d'autant plus courts qu'on est près d'un astre (on n'avance jamais de plus d'un cinquième de l'écart).
      const dt = Math.min(reste, Math.max(1, Math.min(60, (0.2 * Math.max(p.surface, 1e-3)) / Math.max(v, 1e-6))));
      e = voler(e, sys, dt, { cap: 0, site: 0 }, (station ?? corps)?.pos);
      reste -= dt;
      for (const c of aDecouvrir(sys, e)) trouves.set(c.id, c);
      if (corps && peutSePoserSur(corps, e.pos)) {
        // 6.115 : arrivé, il attend en orbite (depuis le moment de son arrivée).
        e = { ...e, orbite: entrerEnOrbite(corps, e.pos, Date.now() - reste * 1000) };
        break;
      }
      if (station) {
        const sp = stationProche(sys, e.pos);
        if (sp && sp.station.id === station.id && sp.dist < PORTEE_AMARRAGE) break;
      }
      if (e.infini && Math.hypot(e.pos[0], e.pos[2]) > rayon) break;
    }
    if (e.orbite && corps) e = { ...e, pos: surOrbite(e.orbite, corps, Date.now()).pos };
    etat.current = e;
    for (const c of trouves.values()) void decouvrir(c);
    const enOrbite = e.orbite && corps;
    setTimeout(() => setMessage(enOrbite ? t('voyageLibre.absenceOrbite', { duree: dureeLisible(absence), nom: corps.nom }) : messageAbsence(absence)), 50);
    void garder();
  };
  useEffect(() => {
    rattraper(absenceDe(initial.id, 'route'));
    return surRetour(initial.id, rattraper);
  }, []);

  /** Une découverte : l'astre devient un Lieu de type planète. */
  const decouvrir = async (c: Corps) => {
    const e = etat.current;
    if (e.decouvertes.includes(c.id)) return;
    etat.current = { ...e, decouvertes: [...e.decouvertes, c.id] };
    setMessage(t('espace.decouverte', { nom: c.nom, sorte: nomSorte(c) }));
    if (c.maison) return;
    const lieu: Lieu = {
      id: crypto.randomUUID(),
      nom: c.nom,
      type: 'planete',
      eau: c.sorte === 'oceane',
      planete: c.sorte === 'lune' ? 'desertique' : c.sorte,
      monde: c.monde,
      notes: ceSysteme ? t('espace.noteLieu', { sorte: nomSorte(c), systeme: nomSysteme }) : ici.nom ? t('galaxie.noteLieu', { sorte: nomSorte(c), galaxie: nomGalaxie(ici) }) : t('espace.noteLieu', { sorte: nomSorte(c), systeme: initial.nom }),
      visites: [],
      creeLe: new Date().toISOString(),
    };
    await base.lieux.add(lieu);
    etat.current = { ...etat.current, lieux: { ...etat.current.lieux, [c.id]: lieu.id } };
    void noterDonjon(base, t('espace.journalDecouverte', { nom: c.nom, sorte: nomSorte(c) }), 'lieu');
  };

  /** 6.91 : la station : la proposition de s'amarrer, l'amarrage en cours (calcul puis approche), amarrés. */
  /** 6.95 : une station par planète : celle qu'on nous propose (la plus proche), celle qu'on a refusée. */
  const [offreStation, setOffreStation] = useState<Station>();
  const refuseStation = useRef<string | undefined>(nat.espace!.amarre);
  const amarrage = useRef<{ debut: number; de: V3; station: Station } | undefined>(undefined);
  const [enAmarrage, setEnAmarrage] = useState(false);
  const [amarre, setAmarre] = useState(nat.espace!.amarre);
  const stationAmarree = amarre ? sys.stations.find((st) => st.id === amarre) : undefined;
  /** 6.95 : la saison de Vivaldi qui va au monde que garde la station. */
  const saisonStation = (st: Station) => saisonDe(sys.corps.find((c) => c.id === st.autour)?.sorte);
  // 6.94 : la musique de l'amarrage se prépare dès que la station le propose ; elle se tait si l'on s'en va.
  useEffect(() => {
    if (offreStation) preparerAmarrage(base, saisonStation(offreStation));
  }, [offreStation]);
  useEffect(() => () => taireAmarrage(1), []);
  const amarrer = (st: Station) => {
    setOffreStation(undefined);
    setVise(undefined);
    if (visite.current.actif) (visite.current.actif = false), setDedans(false);
    amarrage.current = { debut: performance.now(), de: [...etat.current.pos] as V3, station: st };
    setEnAmarrage(true);
    setMessage(t('station.calcul'));
    setTimeout(() => setEnAmarrage(false), (CALCUL + APPROCHE) * 1000 + 200);
    // 6.94 : la phase automatique, sur fond de musique classique.
    void jouerAmarrage(base, CALCUL + APPROCHE, saisonStation(st));
  };
  const larguer = () => {
    const { amarre: quittee, ...e } = etat.current;
    // On recule un peu, dans l'axe du mât.
    etat.current = { ...e, pos: [e.pos[0] + 0.8, e.pos[1], e.pos[2]], cap: 0 };
    refuseStation.current = quittee;
    taireAmarrage();
    setAmarre(undefined);
    setMessage(t('station.largues'));
    void garder();
  };

  /** 6.87 : sauter dans l'hyperespace (le voyage se vit en temps réel ; on peut sortir et revenir, il continue). */
  const sauter = async (g: Galaxie) => {
    setVersSaut(undefined);
    setHyper(false);
    setPoser(undefined);
    if (visite.current.actif) (visite.current.actif = false), setDedans(false);
    etat.current = lancerSaut(etat.current, etat.current.graine, g.id, Date.now());
    setSaut(etat.current.saut);
    void noterDonjon(base, t('galaxie.journalSaut', { de: nomGalaxie(ici), vers: nomGalaxie(g), n: dureeSaut(ici, g) }), 'lieu');
    await garder();
  };
  /** 6.103 : sauter dans l'espace infini : vers un système nouveau, ou vers un système de la carte. */
  const sauterInfini = async (vers: string, minutes: number, galaxie?: string) => {
    if (galaxie) return sauterGalaxie(galaxie, minutes);
    setSautInfini(undefined);
    setCarte(false);
    setPoser(undefined);
    setAmarre(undefined);
    taireAmarrage();
    if (visite.current.actif) (visite.current.actif = false), setDedans(false);
    etat.current = lancerSautInfini(etat.current, vers, minutes, Date.now());
    setSaut(etat.current.saut);
    const cible = vers === NOUVEAU ? undefined : etat.current.infini!.systemes.find((x) => x.id === vers);
    void noterDonjon(base, t(cible ? 'infini.journalSautRetour' : 'infini.journalSaut', { de: ceSysteme?.nom ?? nomSysteme, nom: cible?.nom ?? '', n: minutes }), 'lieu');
    await garder();
  };
  /** 6.127 : le saut galactique : vers une galaxie inconnue (tout à découvrir), ou une galaxie déjà parcourue. */
  const sauterGalaxie = async (vers: string, minutes: number) => {
    setSautInfini(undefined);
    setCarte(false);
    setPoser(undefined);
    setAmarre(undefined);
    taireAmarrage();
    if (visite.current.actif) (visite.current.actif = false), setDedans(false);
    await memoriserGalaxie(base, etat.current);
    etat.current = lancerSautInfini(etat.current, vers, minutes, Date.now());
    setSaut(etat.current.saut);
    void noterDonjon(base, t('infini.journalSautGalaxie', { de: nomDeGalaxie(etat.current.graine), n: minutes }), 'lieu');
    await garder();
  };
  /** 6.103 : changer de vaisseau, à quai (un vaisseau d'origine, ou l'un des siens du Garage). */
  const prendreVaisseau = async (style: string, perso?: string) => {
    setChangerVaisseau(false);
    const { vaisseauPerso: _v, ...reste } = nat;
    etat.current = { ...etat.current, style };
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...reste, ...(perso ? { vaisseauPerso: perso } : {}), espace: etat.current } });
    onChangerCarte(d, 'retourEspace');
  };
  // Le compte à rebours ; à l'heure dite, la sortie d'hyperespace, dans l'autre galaxie.
  useEffect(() => {
    if (!saut) return;
    let fini = false;
    const tic = async () => {
      const r = saut.fin - Date.now();
      setReste(Math.max(0, r));
      if (r > 0 || fini) return;
      fini = true;
      // 6.127 : la sortie d'un saut galactique : le port de l'autre galaxie (neuve, ou déjà parcourue).
      if (etat.current.infini && estGalactique(saut.vers)) {
        const a = arriveeGalactique(etat.current, await lireGalaxies(base), genererMonde);
        etat.current = a.etat;
        await memoriserGalaxie(base, etat.current);
        void noterDonjon(base, t(a.nouvelle ? 'infini.journalGalaxieNouvelle' : 'infini.journalGalaxieRetour', { nom: nomDeGalaxie(a.graine) }), 'lieu');
        const d = await enregistrerDonjon(base, { ...initial, nature: { ...nat, espace: etat.current } });
        onChangerCarte(d, 'retourEspace');
        return;
      }
      // 6.103 : l'espace infini : un système nouveau, ou celui de la carte où l'on retourne.
      if (etat.current.infini) {
        const a = arriveeInfini(etat.current, genererMonde);
        etat.current = a.etat;
        void noterDonjon(base, t(a.nouveau ? 'infini.journalNouveau' : 'infini.journalRetour', { nom: a.systeme.nom }), 'lieu');
        const d = await enregistrerDonjon(base, { ...initial, nature: { ...nat, espace: etat.current } });
        onChangerCarte(d, 'retourEspace');
        return;
      }
      const vers = galaxieDe(etat.current.graine, saut.vers);
      const sys2 = systemeDe(etat.current.graine, saut.vers === MAISON ? undefined : saut.vers, initial.nom, genererMonde);
      etat.current = arriveeSaut(etat.current, sys2, saut.vers);
      void noterDonjon(base, t('galaxie.journalArrivee', { nom: nomGalaxie(vers) }), 'lieu');
      const d = await enregistrerDonjon(base, { ...initial, nature: { ...nat, espace: etat.current } });
      onChangerCarte(d, 'retourEspace');
    };
    void tic();
    const id = setInterval(() => void tic(), 1000);
    return () => clearInterval(id);
  }, [saut]);

  /** Se poser : sur notre planète, on rentre ; ailleurs, une plateforme sur un terrain à ses couleurs. */
  const sePoser = async (c: Corps) => {
    setPoser(undefined);
    const e = { ...etat.current, gaz: 0 };
    if (c.maison) {
      void noterDonjon(base, t('espace.journalRetour', { nom: initial.nom }), 'lieu');
      const d = await enregistrerDonjon(base, { ...initial, nature: { ...nat, espace: { ...e, actif: false }, aBord: true } });
      onChangerCarte(d, 'retourEspace');
      return;
    }
    const cl = classeDuCorps(c);
    const m = genererMassif(hasardDe(c.monde.graine), cl, 700);
    const hp = m.hm[m.a.y * m.n + m.a.x]!;
    const plateforme = Math.round(altitudeCran(hp, m.mpc, m.socle));
    // 6.103 : l'espace infini garde les astres où l'on s'est posé.
    if (e.infini && !e.infini.posees.includes(c.id)) e.infini = { ...e.infini, posees: [...e.infini.posees, c.id] };
    // 6.115 : posé, on n'est plus en orbite, et le pilote automatique a fini son travail.
    if (initial.voyage) void memoriserGalaxie(base, e).catch(() => undefined);
    const { orbite: _o, vise: _v, ...sansOrbite } = e;
    const retour: Nature = { ...nat, espace: sansOrbite };
    const sol: Nature = {
      ...m,
      zepStyle: e.style as Nature['zepStyle'],
      zep: { x: m.a.x + 0.5, y: m.a.y + 0.5, cap: e.cap, pose: false, alt: plateforme + 45 },
      aBord: true,
      massif: { classe: cl, plateforme, retour },
      ...(nat.vaisseauPerso ? { vaisseauPerso: nat.vaisseauPerso } : {}),
      planete: { corpsId: c.id, nom: c.nom, sorte: c.sorte, teinte: teinteDe(c), ciel: cielDe(c), graine: c.monde.graine },
    };
    void noterDonjon(base, t('espace.journalPose', { nom: c.nom, sorte: nomSorte(c) }), 'lieu');
    const d = await enregistrerDonjon(base, { ...initial, nature: sol });
    onChangerCarte(d, 'atterrir');
  };

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurEspace | undefined;
    try {
      m = armerEspace(c, sys);
    } catch (e) {
      console.error(e);
    }
    if (!m) return;
    const moteur = m;
    // 6.102 : les vaisseaux autonomes du Garage, qu'on croise près des stations.
    let vivantA = true;
    void chargerVaisseauxPerso(base).then(() => {
      if (!vivantA) return;
      persoPret((x) => x + 1);
      const liste = vaisseauxAutonomes();
      const boucles = croisieres(sys, liste);
      moteur.poserAutonomes(boucles.map((c) => ({ id: c.id, longueur: liste.find((v) => v.id === c.id)!.longueur, croisiere: c })));
    });
    let id = 0;
    let avant = performance.now();
    const t0 = avant;
    let affiche = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) {
        avant = ms;
        return;
      }
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const cible = viseRef.current ? (sys.stations.find((x) => x.id === viseRef.current) ?? sys.corps.find((x) => x.id === viseRef.current)) : undefined;
      // 6.91 : l'amarrage automatique : le calcul, puis l'approche jusqu'au port ; amarrés, on ne bouge plus.
      const am = amarrage.current;
      if (am) {
        const station = am.station;
        const tt = (performance.now() - am.debut) / 1000;
        if (tt > CALCUL) {
          const k = Math.min(1, (tt - CALCUL) / APPROCHE);
          const e3 = k * k * (3 - 2 * k);
          const fin: V3 = [station.port[0] + 0.07, station.port[1], station.port[2]];
          // Une courbe douce : on passe un peu au large, puis on glisse dans l'axe du mât.
          const large: V3 = [fin[0] + 0.6, fin[1] + 0.15, fin[2]];
          const b = (u: number, i: number) => (1 - u) * (1 - u) * am.de[i]! + 2 * (1 - u) * u * large[i]! + u * u * fin[i]!;
          const pos: V3 = [b(e3, 0), b(e3, 1), b(e3, 2)];
          const d: V3 = [pos[0] - etat.current.pos[0], pos[1] - etat.current.pos[1], pos[2] - etat.current.pos[2]];
          const ld = Math.hypot(d[0], d[1], d[2]);
          const capVers = ld > 1e-6 ? Math.atan2(d[2], d[0]) : etat.current.cap;
          const cap = k > 0.85 ? Math.PI : capVers;
          etat.current = { ...etat.current, pos, cap: etat.current.cap + Math.atan2(Math.sin(cap - etat.current.cap), Math.cos(cap - etat.current.cap)) * Math.min(1, dt * 2), site: etat.current.site * (1 - Math.min(1, dt * 2)), gaz: 0 };
          if (k >= 1) {
            amarrage.current = undefined;
            etat.current = { ...etat.current, pos: fin, cap: Math.PI, site: 0, amarre: station.id };
            setAmarre(station.id);
            setMessage(t('station.amarres', { nom: station.nom }));
            void noterDonjon(base, t('station.journal', { nom: station.nom }), 'lieu');
            void garder();
          }
        }
      } else if (!etat.current.saut && !etat.current.amarre) {
        // 6.115 : en orbite autour de l'astre visé, tant qu'on le vise et que les gaz sont ouverts.
        const o = etat.current.orbite;
        const autour = o ? sys.corps.find((x) => x.id === o.autour) : undefined;
        if (o && (!autour || viseRef.current !== o.autour || etat.current.gaz <= 0)) {
          const { orbite: _o, ...sans } = etat.current;
          etat.current = sans;
        }
        if (etat.current.orbite && autour) {
          const p = surOrbite(etat.current.orbite, autour, Date.now());
          const ec = etat.current;
          etat.current = { ...ec, pos: p.pos, cap: ec.cap + Math.atan2(Math.sin(p.cap - ec.cap), Math.cos(p.cap - ec.cap)) * Math.min(1, dt * 2), site: ec.site * (1 - Math.min(1, dt * 2)) };
        } else {
          etat.current = voler(etat.current, sys, dt, tourne.current, cible?.pos);
          // Arrivé à l'astre visé : on s'y met en orbite (le vaisseau attend qu'on se pose).
          const c2 = cible && sys.corps.find((x) => x.id === cible.id);
          if (c2 && etat.current.gaz > 0 && peutSePoserSur(c2, etat.current.pos)) {
            etat.current = { ...etat.current, orbite: entrerEnOrbite(c2, etat.current.pos, Date.now()) };
            setMessage(t('espace.orbite', { nom: c2.nom }));
          }
        }
      }
      const e = etat.current;
      const a = avantDe(e.cap, e.site);
      const vis = visite.current;
      let cam: V3;
      let dir: V3;
      let champ = (55 * Math.PI) / 180;
      if (vis.actif) {
        // Dedans : nos yeux sur la passerelle (en mètres), le vaisseau tourné selon son cap et son site.
        tournerTete(vis, dt);
        const rg = regardDe(vis);
        const cs = Math.cos(e.site);
        const ss = Math.sin(e.site);
        const ax: V3 = a;
        const ay: V3 = [-ss * Math.cos(e.cap), cs, -ss * Math.sin(e.cap)];
        const az: V3 = [-Math.sin(e.cap), 0, Math.cos(e.cap)];
        const loc = (v: V3): V3 => [ax[0] * v[0] + ay[0] * v[1] + az[0] * v[2], ax[1] * v[0] + ay[1] * v[1] + az[1] * v[2], ax[2] * v[0] + ay[2] * v[1] + az[2] * v[2]];
        const o = loc(rg.oeil);
        cam = [e.pos[0] + o[0] * 0.001, e.pos[1] + o[1] * 0.001, e.pos[2] + o[2] * 0.001];
        dir = loc(rg.dir);
        champ = rg.champ;
      } else {
        // Derrière le vaisseau, un peu au-dessus (le doigt fait tourner la caméra autour de lui).
        const k = camera.current;
        const ech0 = echelleCamera(nat.vaisseauPerso);
        zoom.current.actuel += (zoom.current.vise - zoom.current.actuel) * (1 - Math.exp(-dt * 2.5));
        const zm = zoom.current.actuel;
        if (cineRef.current && !k.glisse) {
          // 6.104 : le plan cinématique du moment : autour du vaisseau, de près ou de loin, le regard sur lui.
          const c = planCinema(plans, (ms - cineDebut.current) / 1000);
          dernierPlan.current = c;
          const g = e.cap + Math.PI + c.yaw;
          const d = 0.13 * ech0 * c.dist * zm;
          cam = [e.pos[0] + Math.cos(g) * Math.cos(c.haut) * d, e.pos[1] + Math.sin(c.haut) * d, e.pos[2] + Math.sin(g) * Math.cos(c.haut) * d];
          dir = [e.pos[0] - cam[0], e.pos[1] - cam[1], e.pos[2] - cam[2]];
        } else {
          const g = e.cap + Math.PI + k.yaw;
          // 6.99 : son propre vaisseau, à sa taille : la caméra recule (ou s'approche) d'autant.
          const ech = echelleCamera(nat.vaisseauPerso);
          const dist = 0.13 * ech * k.dist * zm;
          cam = [e.pos[0] + Math.cos(g) * Math.cos(k.haut) * dist + a[0] * 0.0, e.pos[1] + Math.sin(k.haut + e.site * 0.8) * dist, e.pos[2] + Math.sin(g) * Math.cos(k.haut) * dist];
          const vers: V3 = [e.pos[0] + a[0] * 0.03 * ech - cam[0], e.pos[1] + a[1] * 0.03 * ech - cam[1], e.pos[2] + a[2] * 0.03 * ech - cam[2]];
          dir = vers;
          // Lâchée, la caméra revient en douceur à l'angle choisi (derrière, par défaut).
          if (!k.glisse) {
            const r = 1 - Math.pow(0.4, dt);
            const b = k.but;
            const dy = Math.atan2(Math.sin(b.yaw - k.yaw), Math.cos(b.yaw - k.yaw));
            k.yaw += dy * r;
            k.haut += (b.haut - k.haut) * r;
            k.dist += (b.dist - k.dist) * r;
          }
        }
      }
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      // 6.124.2 : en hyperespace, le vaisseau vit : il oscille doucement de gauche à droite, roule un peu, comme
      // secoué par la vitesse (deux houles mêlées, qui ne se répètent pas).
      const ts = (ms - t0) / 1000;
      const vibre = etat.current.saut ? Math.max(0, Math.min(1, (Date.now() - etat.current.saut.debut) / 2500)) : 0;
      const roulis = vibre * (0.07 * Math.sin(ts * 1.25) + 0.025 * Math.sin(ts * 3.4 + 1));
      const ecart = vibre * echelleCamera(nat.vaisseauPerso) * 0.094 * (0.09 * Math.sin(ts * 0.95 + 0.4) + 0.03 * Math.sin(ts * 2.3));
      const capV = e.cap + vibre * 0.018 * Math.sin(ts * 0.8 + 2);
      moteur.dessiner({ t: ts, cam, avant: dir, champ, vaisseau: { pos: e.pos, cap: capV, site: e.site, style: nat.vaisseauPerso ? `perso:${nat.vaisseauPerso}` : e.style, roulis, ecart }, interieur: vis.actif }, L, H);
      if (vis.actif) {
        const etoile: V3 = [-e.pos[0], -e.pos[1], -e.pos[2]];
        const l = Math.hypot(...etoile) || 1;
        // Le soleil, dans le repère du vaisseau (à plat).
        const s: V3 = [(etoile[0] * Math.cos(e.cap) + etoile[2] * Math.sin(e.cap)) / l, etoile[1] / l, (-etoile[0] * Math.sin(e.cap) + etoile[2] * Math.cos(e.cap)) / l];
        dessinerVisite(vis, { soleil: s, coulSoleil: [1, 0.93, 0.8], ciel: [0.05, 0.06, 0.1], nuit: 0.7, t: (ms - t0) / 1000, ...(vis.perso ? { lampes: LAMPES_VAISSEAU } : {}) }, L, H);
      }
      if (ms - affiche > 300 && !etat.current.saut) {
        affiche = ms;
        const p = plusProche(sys, e.pos);
        // 6.115 : en orbite, la vitesse sur l'orbite.
        setHud({ v: e.orbite ? (2 * Math.PI * e.orbite.r) / TOUR_ORBITE : vitesse(e.gaz, e.duree, p.surface), proche: p.corps.nom, sorte: p.corps, dist: p.surface });
        for (const c2 of aDecouvrir(sys, e)) void decouvrir(c2);
        // Tout près d'un astre où l'on peut se poser : la fenêtre (une fois, tant qu'on ne s'éloigne pas).
        const pc = p.corps;
        const loin = Math.hypot(e.pos[0] - pc.pos[0], e.pos[1] - pc.pos[1], e.pos[2] - pc.pos[2]) > pc.rayon * RAYONS_POSER * 1.6;
        if (loin && refuse.current === pc.id) refuse.current = undefined;
        if (peutSePoserSur(pc, e.pos) && refuse.current !== pc.id && !e.amarre && !amarrage.current) setPoser((x) => x ?? pc);
        // 6.103 : au bord du système (l'espace infini), on propose un saut ; une fois, tant qu'on n'est pas revenu.
        if (etat.current.infini) {
          const loinEtoile = Math.hypot(e.pos[0], e.pos[2]) > rayon;
          if (loinEtoile && !auBord.current) {
            auBord.current = true;
            setSautInfini((x) => x ?? { vers: NOUVEAU, nom: '' });
          } else if (!loinEtoile && Math.hypot(e.pos[0], e.pos[2]) < rayon * 0.9) auBord.current = false;
        }
        // 6.91 : près d'une station (6.95 : il y en a une près de chaque planète), on propose de s'amarrer.
        const sp = stationProche(sys, e.pos);
        if (sp && !e.amarre && !amarrage.current) {
          if (sp.dist > PORTEE_AMARRAGE * 1.5 && refuseStation.current === sp.station.id) refuseStation.current = undefined;
          const offre = sp.dist < PORTEE_AMARRAGE && refuseStation.current !== sp.station.id ? sp.station : undefined;
          setOffreStation((x) => (x?.id === offre?.id ? x : offre));
        }
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      vivantA = false;
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (visite.current.actif) return;
      const k = tourne.current;
      if (e.key === 'ArrowLeft') k.cap = -1;
      else if (e.key === 'ArrowRight') k.cap = 1;
      else if (e.key === 'ArrowUp') k.site = 1;
      else if (e.key === 'ArrowDown') k.site = -1;
      else if (e.key === '+' || e.key === 'PageUp') gaz(1);
      else if (e.key === '-' || e.key === 'PageDown') gaz(-1);
      else return;
      if (e.key.startsWith('Arrow')) setVise(undefined);
      e.preventDefault();
    };
    const haut = (e: KeyboardEvent) => {
      const k = tourne.current;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') k.cap = 0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') k.site = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
    };
  }, []);

  const gaz = (d: number) => {
    const e = etat.current;
    etat.current = { ...e, gaz: Math.max(0, Math.min(10, e.gaz + d)) };
    rafraichir((x) => x + 1);
  };
  const tenir = (axe: 'cap' | 'site', s: number) => ({
    onPointerDown: (ev: PointerEvent) => {
      ev.preventDefault();
      tourne.current[axe] = s;
      setVise(undefined);
    },
    onPointerUp: () => (tourne.current[axe] = 0),
    onPointerLeave: () => (tourne.current[axe] = 0),
    onPointerCancel: () => (tourne.current[axe] = 0),
    onContextMenu: (ev: Event) => ev.preventDefault(),
  });
  const glisser = {
    onPointerDown: (ev: PointerEvent) => {
      // 6.104 : prendre la vue en main met fin au mode cinéma.
      basculerCine(false);
      Object.assign(camera.current, { glisse: true, x: ev.clientX, y: ev.clientY });
      (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
    },
    onPointerMove: (ev: PointerEvent) => {
      const k = camera.current;
      if (!k.glisse) return;
      k.yaw += (ev.clientX - k.x) * 0.01;
      k.haut = Math.max(-1.2, Math.min(1.3, k.haut + (ev.clientY - k.y) * 0.006));
      k.x = ev.clientX;
      k.y = ev.clientY;
    },
    onPointerUp: () => (camera.current.glisse = false),
  };

  const entrerABord = () => {
    tourne.current = { cap: 0, site: 0 };
    // 6.99 : son propre vaisseau : son intérieur importé.
    const perso = vaisseauPerso(nat.vaisseauPerso);
    if (perso?.interieur) visite.current.perso ??= persoDeVisite(perso.interieur);
    entrer(visite.current);
    setDedans(true);
    setFondu((x) => x + 1);
  };
  const e = etat.current;
  const connus = sys.corps.filter((c) => e.decouvertes.includes(c.id));
  return (
    <section class="ecran donjon espace">
      <h1>{initial.nom}</h1>
      {ceSysteme && <p class="contexte espace-galaxie">✦ {nomSysteme}</p>}
      {!ceSysteme && ici.nom && <p class="contexte espace-galaxie">🌌 {majuscule(nomGalaxie(ici))} · {t(`galaxie.classe.${ici.classe}` as 'galaxie.classe.proche')}</p>}
      <div class="marine-infos">
        <p>
          <strong>{hud.v >= 1 ? `${hud.v.toFixed(1)} km/s` : `${Math.round(hud.v * 1000)} m/s`}</strong> · {t('espace.gaz', { n: e.gaz * 10 })}
        </p>
        <p class="contexte">
          {t('espace.proche', { nom: hud.proche, sorte: nomSorte(hud.sorte), d: km(Math.max(0, hud.dist)) })}
          {vise ? ` · 🧭 ${sys.corps.find((c) => c.id === vise)?.nom ?? t('station.nom', { nom: sys.stations.find((st) => st.id === vise)?.nom ?? '' })}` : ''}
        </p>
      </div>
      <div class={`cadre-vue marine-cadre${pe.classe}`} {...glisser}>
        <canvas ref={toile} class="marine-vue" role="img" aria-label={t('espace.vueAria')} />
        {pe.boutons}
        {/* 6.120 : l'hyperespace passe sous l'intérieur : de la passerelle, on le voit par les vitres. */}
        {saut && <Hyperespace debut={saut.debut} />}
        {dedans && <ToileInterieure visite={visite.current} fondu={fondu} />}
        {arrivee && <div class="arrivee-espace" aria-hidden="true" />}
        {sortie.current && <div class="sortie-hyperespace" aria-hidden="true" />}
        {message && <p key={message} class="message-donjon">{message}</p>}
      </div>
      {saut && (
        <div class="carte hyper-saut">
          <p class="meteo-titre">
            🌀{' '}
            {infini && estGalactique(saut.vers)
              ? t('infini.enRouteGalaxie')
              : infini
              ? saut.vers === NOUVEAU
                ? t('infini.enRouteNouveau')
                : t('infini.enRoute', { nom: infini.systemes.find((x) => x.id === saut.vers)?.nom ?? '' })
              : t('galaxie.enRoute', { nom: nomGalaxie(galaxieDe(etat.current.graine, saut.vers)) })}
          </p>
          <p class="hyper-reste">{t('galaxie.reste', { t: `${Math.floor(reste / 60000)}:${String(Math.floor((reste % 60000) / 1000)).padStart(2, '0')}` })}</p>
          <p class="contexte">{t('galaxie.patience')}</p>
          <Bouton onClick={() => setJeu(true)}>♟️ {t('orbites.ouvrir')}</Bouton>
        </div>
      )}
      {jeu && <Orbites habit="holo" onFermer={() => setJeu(false)} />}
      {offreStation && !saut && !amarre && !enAmarrage && (
        <div class="carte">
          <p class="meteo-titre">🛰️ {t('station.question', { nom: offreStation.nom })}</p>
          <div class="rangee">
            <Bouton onClick={() => amarrer(offreStation)}>⚓ {t('station.amarrer')}</Bouton>
            <Bouton
              discret
              onClick={() => {
                refuseStation.current = offreStation.id;
                setOffreStation(undefined);
              }}
            >
              {t('espace.plusTard')}
            </Bouton>
          </div>
        </div>
      )}
      {enAmarrage && <p class="contexte marine-allure">🛰️ {t('station.enCours')}</p>}
      {amarre && stationAmarree && (
        <div class="carte station-camp">
          <p class="meteo-titre">⚓ {t('station.amarres', { nom: stationAmarree.nom })}</p>
          <p>{t('station.camp')}</p>
          <Bouton discret onClick={larguer}>
            {t('station.larguer')}
          </Bouton>
          {infini && (
            <div class="rangee">
              <Bouton discret onClick={() => setSautInfini({ vers: NOUVEAU, nom: '' })}>
                🌀 {t('infini.saut')}
              </Bouton>
              <Bouton discret onClick={() => setCarte('systemes')}>
                🗺 {t('infini.carte')}
              </Bouton>
              <Bouton discret onClick={() => setChangerVaisseau(true)}>
                🚀 {t('infini.changerVaisseau')}
              </Bouton>
            </div>
          )}
        </div>
      )}
      {changerVaisseau && <ChoixVaisseauEspace actuel={nat.vaisseauPerso ?? etat.current.style} onChoisir={(st, p) => void prendreVaisseau(st, p)} onFermer={() => setChangerVaisseau(false)} />}
      {sautInfini && !saut && (
        <SautInfini
          nom={sautInfini.nom}
          auBord={sautInfini.vers === NOUVEAU && auBord.current}
          onSauter={(m, g) => void sauterInfini(sautInfini.vers, m, g)}
          onRester={() => setSautInfini(undefined)}
          {...(initial.voyage
            ? {
                ici: etat.current.graine,
                galaxies: (mesGalaxies?.connues ?? [])
                  .filter((g) => g.graine !== etat.current.graine)
                  .map((g) => ({ graine: g.graine, systemes: g.systemes.length, decouvertes: g.decouvertes.length })),
              }
            : {})}
        />
      )}
      {carte && infini && (
        <CarteEspace
          etat={etat.current}
          monde={genererMonde}
          niveau={carte}
          onNiveau={setCarte}
          onRetour={(s2) => (setCarte(false), setSautInfini({ vers: s2.id, nom: s2.nom }))}
          onViser={(id) => {
            setCarte(false);
            setVise(id);
            const c = sys.corps.find((x) => x.id === id);
            setMessage(t('infini.capSur', { nom: c && etat.current.decouvertes.includes(id) ? c.nom : t('infini.inconnue') }));
          }}
          onFermer={() => setCarte(false)}
        />
      )}
      {poser && !saut && (
        <div class="carte">
          <p class="meteo-titre">🪐 {t(poser.maison ? 'espace.rentrerQuestion' : 'espace.poserQuestion', { nom: poser.nom, sorte: nomSorte(poser) })}</p>
          <div class="rangee">
            <Bouton onClick={() => void sePoser(poser)}>{t(poser.maison ? 'espace.rentrer' : 'espace.poser')}</Bouton>
            <Bouton
              discret
              onClick={() => {
                refuse.current = poser.id;
                setPoser(undefined);
              }}
            >
              {t('espace.plusTard')}
            </Bouton>
          </div>
        </div>
      )}
      {amarre || enAmarrage ? null : dedans ? (
        <CommandesInterieur
          visite={visite.current}
          onChange={(f) => {
            if (f) setFondu((x) => x + 1);
            rafraichir((x) => x + 1);
          }}
          onSortir={() => {
            visite.current.actif = false;
            setDedans(false);
          }}
        />
      ) : saut ? (
        // 6.120 : pendant le saut, on ne pilote pas, mais on peut monter sur la passerelle.
        <div class="rangee marine-options serree icones-seules">
          <button aria-label={t('interieur.entrer')} class="choix mini" hidden={!!nat.vaisseauPerso && !vaisseauPerso(nat.vaisseauPerso)?.interieur} onClick={entrerABord}>
            🪟
          </button>
        </div>
      ) : (
        <>
          <div class="marine-commandes">
            <button aria-label={t('espace.gauche')} {...tenir('cap', -1)}>
              ◀
            </button>
            <button aria-label={t('espace.cabrer')} {...tenir('site', 1)}>
              ▲
            </button>
            <button aria-label={t('espace.piquer')} {...tenir('site', -1)}>
              ▼
            </button>
            <button aria-label={t('espace.droite')} {...tenir('cap', 1)}>
              ▶
            </button>
          </div>
          <div class="marine-reglages">
            <span class="double-reglage" role="group" aria-label={t('espace.gazAria')}>
              <button class="choix mini" aria-label={t('espace.moinsGaz')} onClick={() => gaz(-1)} disabled={e.gaz === 0}>
                −
              </button>
              <span class="double-reglage-nom">🔥 {e.gaz * 10} %</span>
              <button class="choix mini" aria-label={t('espace.plusGaz')} onClick={() => gaz(1)} disabled={e.gaz === 10}>
                +
              </button>
            </span>
            <span class="double-reglage" role="group" aria-label={t('espace.dureeAria')}>
              <button class="choix mini" aria-label={t('espace.plusVite')} onClick={() => ((etat.current = { ...e, duree: dureeVoisine(e.duree, -1) }), rafraichir((x) => x + 1))} disabled={e.duree <= DUREE_MIN}>
                −
              </button>
              <span class="double-reglage-nom">⏱ {e.duree < 60 ? t('espace.duree', { n: e.duree }) : t('espace.dureeHeures', { n: e.duree / 60 })}</span>
              <button class="choix mini" aria-label={t('espace.plusLent')} onClick={() => ((etat.current = { ...e, duree: dureeVoisine(e.duree, 1) }), rafraichir((x) => x + 1))} disabled={e.duree >= DUREE_MAX}>
                +
              </button>
            </span>
          </div>
          <div class="marine-reglages">
            {/* 6.113.1 : la caméra, comme en vol : le mode cinéma, l'angle entre ses deux flèches, et la vue rapprochée. */}
            <button class={cine ? 'choix mini actif' : 'choix mini'} aria-pressed={cine} aria-label={t('cine.bouton')} onClick={() => (cine ? viser(angle) : basculerCine(true))}>
              🎬
            </button>
            <span class="double-reglage" role="group" aria-label={t('zep.cameraAria')}>
              <button class="choix mini" aria-label={t('zep.cameraMoins')} onClick={() => viser(Math.max(-4, angle - 1))} disabled={angle === -4}>
                ‹
              </button>
              <button class="choix mini" aria-label={angle ? t(`zep.angle.${Math.abs(angle) as 1}` as 'zep.angle.1') : t('zep.vueArriere')} onClick={() => viser(0)}>
                🎥
              </button>
              <button class="choix mini" aria-label={t('zep.cameraPlus')} onClick={() => viser(Math.min(4, angle + 1))} disabled={angle === 4}>
                ›
              </button>
            </span>
            <button class={proche ? 'choix mini actif' : 'choix mini'} aria-pressed={proche} aria-label={t('zep.rapprocher')} onClick={() => setProche(!proche)}>
              🔍
            </button>
          </div>
          <div class="rangee marine-options serree icones-seules">
            {/* 6.113.1 : des icônes seules, comme en vol (leur nom reste pour les lecteurs d'écran). */}
            <button aria-label={t('interieur.entrer')}
              class="choix mini"
              hidden={!!nat.vaisseauPerso && !vaisseauPerso(nat.vaisseauPerso)?.interieur}
              onClick={entrerABord}
            >
              🪟
            </button>
            <button aria-label={t('espace.destinations')} class={destinations ? 'choix mini actif' : 'choix mini'} aria-pressed={destinations} onClick={() => setDestinations(!destinations)}>
              🧭
            </button>
            {infini ? (
              <>
                <button aria-label={t('infini.saut')} class="choix mini" onClick={() => setSautInfini({ vers: NOUVEAU, nom: '' })}>
                  🌀
                </button>
                <button aria-label={t('infini.carte')} class={carte ? 'choix mini actif' : 'choix mini'} aria-pressed={!!carte} onClick={() => setCarte(carte === 'systemes' ? 'systeme' : carte === 'systeme' ? false : 'systemes')}>
                  🗺
                </button>
              </>
            ) : (
              <button aria-label={t('galaxie.hyperespace')} class={hyper ? 'choix mini actif' : 'choix mini'} aria-pressed={hyper} onClick={() => (setHyper(!hyper), setVersSaut(undefined))}>
                🌀
              </button>
            )}
            {/* 6.108 : changer de vaisseau partout dans l'espace, sur place (pas seulement à quai). */}
            <button aria-label={t('espace.changer')} class="choix mini" onClick={() => setChangerVaisseau(true)} disabled={!!saut}>
              🔄
            </button>
            {/* 6.99.1 : Orbites partout dans l'espace, pas seulement pendant les sauts. */}
            <button aria-label={t('orbites.ouvrir')} class="choix mini" onClick={() => setJeu(true)}>
              ♟️
            </button>
          </div>
          {hyper && (
            <div class="carte espace-destinations">
              {versSaut ? (
                <>
                  <p class="meteo-titre">{t('galaxie.confirmer', { nom: nomGalaxie(versSaut), n: dureeSaut(ici, versSaut) })}</p>
                  <div class="rangee">
                    <Bouton onClick={() => void sauter(versSaut)}>🌀 {t('galaxie.lancer')}</Bouton>
                    <Bouton discret onClick={() => setVersSaut(undefined)}>
                      {t('espace.plusTard')}
                    </Bouton>
                  </div>
                </>
              ) : (
                <>
                  <p class="contexte">{t('galaxie.aide')}</p>
                  {galaxies
                    .filter((g) => g.id !== ici.id)
                    .map((g) => (
                      <button key={g.id} class="choix" onClick={() => setVersSaut(g)}>
                        {g.classe === 'maison' ? '🏠' : '🌌'} {majuscule(nomGalaxie(g))} · {g.classe === 'maison' ? t('galaxie.retour') : t(`galaxie.classe.${g.classe}` as 'galaxie.classe.proche')} · ⏱ {t('espace.duree', { n: dureeSaut(ici, g) })}
                        {(etat.current.visitees ?? []).includes(g.id) ? ' · ✓' : ''}
                      </button>
                    ))}
                </>
              )}
            </div>
          )}
          {destinations && (
            <div class="carte espace-destinations">
              <p class="contexte">{t('espace.destinationsAide')}</p>
              {/* 6.95 : les stations des planètes déjà découvertes (et celle de chez nous). */}
              {sys.stations
                .filter((st) => st.id === sys.stations[0]?.id || connus.some((c) => c.id === st.autour))
                .map((st) => (
                  <button key={st.id} class={vise === st.id ? 'choix actif' : 'choix'} onClick={() => setVise(vise === st.id ? undefined : st.id)}>
                    🛰️ {t('station.nom', { nom: st.nom })} · {sys.corps.find((c) => c.id === st.autour)?.nom} · {km(Math.max(0, Math.hypot(e.pos[0] - st.pos[0], e.pos[1] - st.pos[1], e.pos[2] - st.pos[2])))}
                  </button>
                ))}
              {connus.map((c) => (
                <button key={c.id} class={vise === c.id ? 'choix actif' : 'choix'} onClick={() => setVise(vise === c.id ? undefined : c.id)}>
                  {c.maison ? '🏠' : c.sorte === 'gazeuse' ? '🪐' : c.sorte === 'lune' ? '🌑' : '🌍'} {c.nom} · {nomSorte(c)}
                  {c.anneaux ? ' · ◯' : ''}
                  {c.asteroides ? ' · ☄' : ''} · {km(Math.max(0, Math.hypot(e.pos[0] - c.pos[0], e.pos[1] - c.pos[1], e.pos[2] - c.pos[2]) - c.rayon))}
                </button>
              ))}
              <p class="contexte">{t('espace.restent', { n: sys.corps.length - connus.length })}</p>
            </div>
          )}
        </>
      )}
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
