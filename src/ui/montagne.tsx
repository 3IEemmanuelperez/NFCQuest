// 6.121 : le donjon Montagne. On marche, à la première personne, des plaines jusqu'au sommet : ▲ ▼ (le doigt gardé)
// pour avancer ou reculer, ↶ ↷ pour tourner, le doigt sur la vue pour regarder autour ; 🥾 suit le sentier de
// soi-même (vers le haut, ou vers le bas si l'on s'est retourné). La montée prend le temps choisi (de 1 à 10 heures de
// marche réelle), ralentie dans le dernier tiers. On plante la tente où l'on veut (⛺) ; la nuit, la frontale (🔦).
// La météo est celle de la montagne : elle change, et l'altitude la transforme. En Aventure, la fatigue et les
// dangers ; en mode Enchanteresse, rien que la beauté.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { etageDuSommet, type ClasseMassif } from '../domaine/bivouac';
import { enregistrerDonjon, genererDonjon, noterDonjon, nouveauDonjon, type Donjon } from '../domaine/donjon';
import { meteoDuDonjon } from '../domaine/intemperies';
import { nomType, saisonReelle, type TypeMeteo } from '../domaine/meteo';
import {
  allureMarche,
  BASE_MONTAGNE,
  capSentier,
  dangerPour,
  delaiDanger,
  fatigue,
  geoMontagne,
  hasard2,
  issueDanger,
  meteoAltitude,
  meteoVallee,
  NEIGES,
  progression,
  REPOS,
  sentierV,
  zoneMontagne,
  type DangerMontagne,
  type EtatMontagne,
  type MeteoAltitude,
  type ZoneMontagne,
  heureMontagne,
  heureSuivante,
} from '../domaine/montagne';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { armerAerien, type Clairiere, type MoteurAerien, type SceneAerienne, type V3 } from './aerien';
import { astres, astresMaintenant, peindreBoussole } from './aLaBarre';
import { cielActuel, cielALHeure } from './cielVivant';
import { CarteMontagne } from './carteMontagne';
import { Bouton } from './commun';
import { Intemperies } from './intemperies';
import { construireDetails, LARGE_TRONCON, LONG_TRONCON, solMontagne, troncon, type Troncon } from './montagne3d';
import { usePleinEcran } from './pleinEcran';
import { useReglages } from './reglages';

/** La hauteur des yeux (en mètres), debout et assis devant la tente. */
const YEUX = 1.68;
const ASSIS = 1.05;
/** On recentre le tronçon quand on s'approche à moins de tant de mètres de ses bords. */
const MARGE_U = 650;
const MARGE_V = 320;
/** Ce qu'on peut gravir (une pente de 50° environ arrête la marche hors du sentier). */
const RAIDE = 1.15;
const TOUR = 1.1;

const CLASSE: Record<1 | 3 | 6 | 10, ClasseMassif> = { 1: 'moyen', 3: 'haut', 6: 'tresHaut', 10: 'tresHaut' };
const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const ecart = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const horlogeLisible = (h: number) => `${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
export const dureeLisibleMarche = (s: number) => {
  const m = Math.floor(s / 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
};
const ICONES: Record<TypeMeteo, string> = { clair: '☀️', canicule: '🔥', couvert: '☁️', vent: '💨', brouillard: '🌫', pluie: '🌧', neige: '🌨', orage: '⛈', tempete: '❄️' };
/** Les rencontres des montagnes (sans danger) : ce qu'on voit passer, selon la zone. */
const BETES: Record<ZoneMontagne, number> = { plaine: 3, foret: 4, alpage: 4, pierrier: 3, neiges: 3, crete: 2, sommet: 1 };

export function PartieMontagne({ initial, onSortir, onDonjon }: { initial: Donjon; onSortir: () => void; onDonjon: (d: Donjon) => void }) {
  const m0 = initial.montagne!;
  const geo = useMemo(() => geoMontagne(m0.graine, m0.duree), [m0.graine, m0.duree]);
  const saison = saisonReelle(new Date());
  const neige = NEIGES[saison];
  const reg = useReglages();
  const pe = usePleinEcran(false);
  const toile = useRef<HTMLCanvasElement>(null);
  const boussole = useRef<HTMLCanvasElement>(null);
  const [erreur, setErreur] = useState(false);
  const [message, setMessage] = useState<string>();
  // L'état de la marche. Revenu à la tente, l'énergie a remonté pendant l'absence.
  const etat = useRef<EtatMontagne>(
    (() => {
      const e = { ...m0 };
      if (e.camp && e.mode === 'aventure') e.energie = Math.min(100, e.energie + REPOS * Math.max(0, (Date.now() - Date.parse(e.camp.depuis)) / 1000));
      if (e.camp) e.camp = { ...e.camp, depuis: new Date().toISOString() };
      return e;
    })(),
  );
  const regard = useRef({ haut: 0.03, decal: 0, glisse: false, x: 0, y: 0, lache: 0 });
  const tenu = useRef({ marche: 0, tourne: 0 });
  const [auto, setAuto] = useState(false);
  const autoRef = useRef({ oui: false, sens: 1 });
  const [frontale, setFrontale] = useState(false);
  const frontaleRef = useRef(false);
  const [danger, setDanger] = useState<DangerMontagne | undefined>(m0.danger);
  const [sommetVu, setSommetVu] = useState(false);
  const [carte, setCarte] = useState(false);
  const [heureFixe, setHeureFixe] = useState<number | undefined>(m0.heureDepart);
  const [hud, setHud] = useState({ alt: 0, prog: 0, marche: m0.marche, energie: m0.energie });

  // La météo de la montagne, relue toutes les vingt secondes (et à chaque changement d'altitude notable).
  const meteoDe = (alt: number): MeteoAltitude & { etape: number } => {
    const v = meteoVallee(m0.graine, m0.debut, saison, Date.now());
    return { ...meteoAltitude(v.type, v.tendance, saison, alt, m0.graine, v.etape), etape: v.etape };
  };
  const tr = useRef<Troncon>(troncon(geo, etat.current.u, etat.current.v, neige, saison === 'automne'));
  const solIci = (u: number, v: number) => solMontagne(tr.current.nat, u - tr.current.u0, v - tr.current.v0);
  const meteo = useRef(meteoDe(solIci(etat.current.u, etat.current.v)));
  const [meteoHud, setMeteoHud] = useState(meteo.current);
  /** Ce qui reconstruit le monde : le tronçon, l'étape de la météo, la mer de nuages, la tente, la lanterne. */
  // 6.125 : l'heure de la montagne : la réelle, ou celle de son horloge quand l'heure du départ est fixée.
  // Le vrai ciel à cette heure-là (recalculé toutes les trente secondes de montagne, pas à chaque image).
  const cielMemo = useRef<{ k: number; c: ReturnType<typeof cielALHeure> } | undefined>(undefined);
  const cielEtAstres = () => {
    const h = heureMontagne(etat.current);
    if (h === undefined) {
      const cr = cielActuel();
      return { cr, as: cr ? astresMaintenant(cr) : astres(new Date().getHours() + new Date().getMinutes() / 60) };
    }
    const k = Math.floor(h * 120);
    if (cielMemo.current?.k !== k) cielMemo.current = { k, c: cielALHeure(h) };
    const cr = cielMemo.current.c;
    return { cr, as: cr ? astresMaintenant(cr) : astres(h) };
  };
  const nuitMaintenant = () => cielEtAstres().as.nuit > 0.5;
  const cleDe = (nuit = nuitMaintenant()) => {
    const e = etat.current;
    const mt = meteo.current;
    return `${tr.current.u0},${tr.current.v0}|${mt.etape}|${mt.merDeNuages ? Math.round(mt.merDeNuages / 100) : '-'}|${e.camp ? `${Math.round(e.camp.u)},${Math.round(e.camp.v)}|${nuit ? 1 : 0}` : '-'}`;
  };
  const [cle, setCle] = useState(() => cleDe());

  const garder = (x: Partial<EtatMontagne> = {}) => {
    etat.current = { ...etat.current, ...x };
    const e = etat.current;
    if (e.camp) e.camp = { ...e.camp, depuis: new Date().toISOString() };
    return enregistrerDonjon(base, { ...initial, montagne: e });
  };
  useEffect(() => {
    const id = setInterval(() => void garder(), 15000);
    return () => {
      clearInterval(id);
      void garder();
    };
  }, []);

  /** Les messages qu'on ne répète pas (le nuage, la mer de nuages, la nuit). */
  const dits = useRef(new Set<string>());
  const dire = (cle: string, texte: string) => {
    if (dits.current.has(cle)) return;
    dits.current.add(cle);
    setMessage(texte);
  };
  const prochaineBete = useRef(etat.current.marche + 150 + hasard2(m0.graine, Math.floor(etat.current.marche), 3) * 240);

  // Le moteur : réarmé quand le tronçon change (ou la météo, la tente, la lanterne).
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const g = geo;
    const T = tr.current;
    const e0 = etat.current;
    const mt0 = meteo.current;
    const extras = construireDetails(g, T, {
      neige,
      fleurs: saison === 'printemps' || saison === 'ete',
      ...(mt0.merDeNuages !== undefined ? { merDeNuages: mt0.merDeNuages } : {}),
      ...(e0.camp ? { camp: e0.camp } : {}),
      lanterne: nuitMaintenant(),
    });
    // Pas d'arbres sur le sentier, ni sur la tente.
    const clairieres: Clairiere[] = [];
    for (let u = Math.max(T.u0, 0) - 40; u < T.u0 + LONG_TRONCON + 40; u += 30)
      clairieres.push({ a: [u - T.u0, sentierV(g, u) - T.v0], b: [u + 30 - T.u0, sentierV(g, u + 30) - T.v0], r: 4.5 });
    if (e0.camp) clairieres.push({ a: [e0.camp.u - T.u0, e0.camp.v - T.v0], b: [e0.camp.u - T.u0 + 0.1, e0.camp.v - T.v0], r: 7 });
    let m: MoteurAerien | undefined;
    try {
      m = armerAerien(c, T.nat, mt0.couverture, clairieres, { extras, nuages: { ...mt0.nuages, etendue: 16000 } });
    } catch (err) {
      console.error(err);
    }
    if (!m) {
      setErreur(true);
      return;
    }
    const moteur = m;
    let id = 0;
    let avant = performance.now();
    let affiche = 0;
    let verifie = 0;
    let pas = 0;
    let bloque = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const e = etat.current;
      if (e.heureDepart !== undefined) e.horloge = (e.horloge ?? 0) + dt;
      const T2 = tr.current;
      const r = regard.current;
      const arrete = !!e.camp || !!e.danger;
      // Tourner (le doigt gardé), et la marche : à la main, ou le long du sentier.
      if (!arrete && tenu.current.tourne) e.cap += tenu.current.tourne * TOUR * dt;
      let avance = 0;
      const vit = allureMarche(g, e.u, e.mode === 'aventure' ? e.energie : 100);
      if (!arrete && tenu.current.marche) {
        avance = tenu.current.marche > 0 ? vit : -vit * 0.5;
        if (autoRef.current.oui) {
          autoRef.current.oui = false;
          setAuto(false);
        }
      } else if (!arrete && autoRef.current.oui) {
        const sens = autoRef.current.sens;
        const ut = e.u + sens * 9;
        const voulu = Math.atan2(sentierV(g, ut) - e.v, ut - e.u);
        e.cap += ecart(voulu, e.cap) * Math.min(1, dt * 2.5);
        avance = vit;
        if ((sens > 0 && e.u >= g.L - 1) || (sens < 0 && e.u <= 2)) {
          autoRef.current.oui = false;
          setAuto(false);
        }
      }
      if (avance) {
        const nu = e.u + Math.cos(e.cap) * avance * dt;
        const nv = e.v + Math.sin(e.cap) * avance * dt;
        const s = Math.sign(avance);
        const h0 = solIci(e.u, e.v);
        const h1 = solIci(e.u + Math.cos(e.cap) * 1.5 * s, e.v + Math.sin(e.cap) * 1.5 * s);
        const surSentier = Math.abs(nv - sentierV(g, nu)) < 3;
        if (!surSentier && Math.abs(h1 - h0) / 1.5 > RAIDE) {
          if (ms - bloque > 3000) {
            bloque = ms;
            setMessage(t('montagne.raide'));
          }
        } else {
          e.u = nu;
          e.v = nv;
          e.marche += dt;
          pas += Math.abs(avance) * dt;
          if (e.mode === 'aventure') e.energie = Math.max(0, e.energie - fatigue(g, e.u) * dt);
        }
      }
      if (e.camp && e.mode === 'aventure') e.energie = Math.min(100, e.energie + REPOS * dt);
      // Recentrer le tronçon : on s'approche de ses bords.
      const lx = e.u - T2.u0;
      const lz = e.v - T2.v0;
      if (lx < MARGE_U || lx > LONG_TRONCON - MARGE_U || lz < MARGE_V || lz > LARGE_TRONCON - MARGE_V) {
        tr.current = troncon(g, e.u, e.v, neige, saison === 'automne');
        setCle(cleDe());
        return;
      }
      // Le regard : le doigt le décale ; lâché, il revient doucement droit devant pendant qu'on marche.
      if (!r.glisse && (avance || autoRef.current.oui) && ms - r.lache > 1500) r.decal *= 1 - Math.min(1, dt * 1.5);
      const sol = solIci(e.u, e.v);
      const bob = Math.sin(pas * 2.1) * 0.035 * Math.min(1, Math.abs(avance));
      const yeux = e.camp ? ASSIS : YEUX;
      const x = e.u - T2.u0;
      const z = e.v - T2.v0;
      const cap = e.cap + r.decal;
      const cam: V3 = [x, sol + yeux + bob, z];
      const dir: V3 = [Math.cos(cap) * Math.cos(r.haut), Math.sin(r.haut), Math.sin(cap) * Math.cos(r.haut)];
      const mt = meteo.current;
      const { cr, as } = cielEtAstres();
      const gris: V3 = [0.6, 0.62, 0.66].map((v) => v * (1 - as.nuit * 0.8)) as V3;
      // Là-haut, le ciel est plus profond.
      const prof = Math.min(1, Math.max(0, (sol - 1500) / 3000));
      const zenith = melanger(melanger(as.zenith, [as.zenith[0] * 0.55, as.zenith[1] * 0.65, as.zenith[2] * 0.95], prof * (1 - as.nuit)), gris, mt.gris);
      const sc = ms / 1000;
      const scene: SceneAerienne = {
        t: sc,
        cam,
        cible: [cam[0] + dir[0] * 100, cam[1] + dir[1] * 100, cam[2] + dir[2] * 100],
        champ: (62 * Math.PI) / 180,
        pres: 0.35,
        interieur: true,
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul.map((v) => v * (1 - mt.gris * 0.65)) as V3,
        zenith,
        horizon: melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: as.nuit,
        sansEau: true,
        visibilite: mt.visibilite,
        couverture: mt.couverture,
        zep: { pos: [x, -9999, z], cap: 0, tangage: 0, roulis: 0, helices: 0 },
        appareil: 'avion',
        // La frontale : elle éclaire là où l'on regarde.
        ...(frontaleRef.current ? { phares: { pos: [cam[0], cam[1] + 0.1, cam[2]] as V3, dir, force: 0.4 + 0.6 * as.nuit } } : {}),
        ombre: 0,
        feu: Math.sin(sc * 7.3) * 0.5 + Math.sin(sc * 3.1) * 0.5,
      };
      const Lp = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const Hp = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, Lp, Hp);
      const b = boussole.current?.getContext('2d');
      if (b) peindreBoussole(b, cap + Math.PI / 2);
      // Chaque seconde : la météo, la zone, le sommet, les rencontres, les dangers.
      if (ms - verifie > 1000) {
        verifie = ms;
        const ancien = meteo.current;
        const neuf = meteoDe(sol);
        meteo.current = neuf;
        if (neuf.etape !== ancien.etape && neuf.vallee !== ancien.vallee) setMessage(t(`montagne.tendance.${neuf.tendance}` as 'montagne.tendance.pire', { meteo: nomType(neuf.vallee) }));
        if (neuf.dansLeNuage && !ancien.dansLeNuage) dire(`nuage-${neuf.etape}`, t('montagne.dansLeNuage'));
        if (neuf.merDeNuages && !ancien.merDeNuages) dire(`mer-${neuf.etape}`, t('montagne.merDeNuages'));
        if (as.nuit > 0.6 && !frontaleRef.current && avance) dire('nuit', t('montagne.nuit'));
        if (e.altMax < sol) e.altMax = sol;
        const zone = zoneMontagne(g, e.u, sol, neige);
        if (zone !== e.zone) {
          if (e.zone) setMessage(t(`montagne.zone.${zone}` as 'montagne.zone.foret'));
          e.zone = zone;
        }
        // Le sommet !
        if (e.u >= g.L * 0.985 && Math.abs(e.v - sentierV(g, e.u)) < 40 && !e.sommet) {
          e.sommet = new Date().toISOString();
          autoRef.current.oui = false;
          setAuto(false);
          setSommetVu(true);
          void noterDonjon(base, t('montagne.journal.sommet', { nom: initial.nom, alt: Math.round(geo.sommet), duree: dureeLisibleMarche(e.marche), meteo: nomType(neuf.type), c: neuf.temperature }), 'lieu');
          void garder();
        }
        // Les bêtes des montagnes (on les voit passer ; elles ne nous veulent rien).
        if (e.marche >= prochaineBete.current) {
          const k = Math.floor(hasard2(m0.graine, Math.floor(e.marche), 11) * BETES[zone]);
          setMessage(t(`montagne.bete.${zone}.${k}` as 'montagne.bete.foret.0'));
          prochaineBete.current = e.marche + 240 + hasard2(m0.graine, Math.floor(e.marche), 13) * 300;
        }
        // L'Aventure : un danger, de temps en temps.
        if (e.mode === 'aventure' && !e.danger && !e.camp && e.marche >= e.prochainDanger) {
          const d = dangerPour(zone, neuf.type, hasard2(m0.graine, Math.floor(e.marche), 17));
          e.prochainDanger = e.marche + delaiDanger(m0.graine, Math.floor(e.marche));
          if (d) {
            e.danger = d;
            autoRef.current.oui = false;
            setAuto(false);
            setDanger(d);
            void garder();
          }
        }
        if (e.mode === 'aventure' && e.energie <= 0) dire(`epuise-${Math.floor(e.marche / 600)}`, t('montagne.epuise'));
        // La météo qui tourne, la mer de nuages, la lanterne au crépuscule : on réarme le monde (rarement).
        const cleNeuve = cleDe(as.nuit > 0.5);
        if (cleNeuve !== cle) setCle(cleNeuve);
      }
      if (ms - affiche > 300) {
        affiche = ms;
        setHud({ alt: Math.round(sol), prog: progression(g, sol), marche: e.marche, energie: e.energie });
        setMeteoHud(meteo.current);
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, [cle]);

  const tenir = (quoi: 'marche' | 'tourne', v: number) => ({
    onPointerDown: (ev: PointerEvent) => {
      (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
      tenu.current[quoi] = v;
    },
    onPointerUp: () => (tenu.current[quoi] = 0),
    onPointerCancel: () => (tenu.current[quoi] = 0),
    onPointerLeave: () => (tenu.current[quoi] = 0),
  });
  // Le doigt sur la vue : regarder autour de soi (et, à la main, tourner).
  const glisser = {
    onPointerDown: (ev: PointerEvent) => {
      Object.assign(regard.current, { glisse: true, x: ev.clientX, y: ev.clientY });
      (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
    },
    onPointerMove: (ev: PointerEvent) => {
      const r = regard.current;
      if (!r.glisse) return;
      const dx = (ev.clientX - r.x) * 0.006;
      if (autoRef.current.oui || etat.current.camp) r.decal += dx;
      else etat.current.cap += dx;
      r.haut = Math.max(-1.2, Math.min(1.2, r.haut - (ev.clientY - r.y) * 0.005));
      r.x = ev.clientX;
      r.y = ev.clientY;
    },
    onPointerUp: () => Object.assign(regard.current, { glisse: false, lache: performance.now() }),
  };

  const e = etat.current;
  const basculerAuto = () => {
    if (autoRef.current.oui) {
      autoRef.current.oui = false;
      setAuto(false);
      return;
    }
    // Vers le haut, ou vers le bas si l'on regarde vers la vallée.
    const sens = Math.cos(e.cap - capSentier(geo, e.u)) >= 0 ? 1 : -1;
    autoRef.current = { oui: true, sens };
    regard.current.decal = 0;
    setAuto(true);
    setMessage(t(sens > 0 ? 'montagne.suitMonte' : 'montagne.suitDescend'));
  };
  const planterTente = () => {
    const ici = solIci(e.u, e.v);
    const u = e.u + Math.cos(e.cap + 0.5) * 3.2;
    const v = e.v + Math.sin(e.cap + 0.5) * 3.2;
    const la = solIci(u, v);
    if (Math.abs(la - ici) > 1.6) return setMessage(t('montagne.tentePente'));
    autoRef.current.oui = false;
    setAuto(false);
    regard.current.decal = 0;
    // La tente regarde vers nous (son entrée tournée vers là où l'on est assis).
    void garder({ camp: { u, v, cap: Math.atan2(e.v - v, e.u - u), depuis: new Date().toISOString() } });
    setMessage(t('montagne.tentePlantee'));
    setCle(cleDe());
  };
  const leverCamp = () => {
    const { camp: _c, ...reste } = etat.current;
    etat.current = reste as EtatMontagne;
    void garder();
    setMessage(t('montagne.campLeve'));
    setCle(cleDe());
  };
  /** 6.125 : 🕐 : le temps réel, ou une heure de départ fixée (l'horloge de la montagne repart de là). */
  const changerHeure = () => {
    const h = heureSuivante(heureFixe);
    const { heureDepart: _h, horloge: _o, ...reste } = etat.current;
    etat.current = (h === undefined ? reste : { ...reste, heureDepart: h, horloge: 0 }) as EtatMontagne;
    setHeureFixe(h);
    setMessage(h === undefined ? t('montagne.heureReelle') : t('montagne.heureFixee', { h }));
    void garder();
    setCle(cleDe());
  };
  const choisirDanger = (choix: 'prudent' | 'hardi') => {
    const d = etat.current.danger;
    if (!d) return;
    const r = issueDanger(choix, hasard2(m0.graine, Math.floor(etat.current.marche), 23));
    const { danger: _d, ...reste } = etat.current;
    etat.current = { ...(reste as EtatMontagne), energie: Math.max(0, etat.current.energie - r.perte) };
    setDanger(undefined);
    setMessage(t(`montagne.danger.${d}.${choix === 'prudent' ? 'prudent' : r.reussi ? 'reussi' : 'rate'}` as 'montagne.danger.pierres.prudent'));
    void garder();
  };
  const entrerDonjon = async () => {
    const etage = etageDuSommet(CLASSE[m0.duree]);
    const gd = genererDonjon(etage, Math.random);
    const nom = t('montagne.nomDonjon', { nom: initial.nom });
    await garder();
    const x = await enregistrerDonjon(base, nouveauDonjon(gd, nom, 'hasard', { etage }));
    void noterDonjon(base, t('montagne.journal.donjon', { nom }), 'lieu');
    onDonjon(x);
  };

  const mt = meteoHud;
  const nuitTombee = nuitMaintenant();
  const meteoVue = meteoDuDonjon(mt.type, reg.donjonMeteos);
  return (
    <section class="ecran donjon zeppelin montagne">
      <h1>{initial.nom}</h1>
      <div class="marine-tete">
        <canvas ref={boussole} class="boussole-3d" width={336} height={192} aria-hidden="true" />
        <div class="marine-infos">
          <p>
            <strong>{t('montagne.altitude', { n: hud.alt })}</strong> · {Math.round(hud.prog * 100)} %
          </p>
          <p class="contexte">
            🥾 {dureeLisibleMarche(hud.marche)}
            {heureFixe !== undefined ? ` · 🕐 ${horlogeLisible(heureMontagne(etat.current) ?? heureFixe)}` : ''}
            {e.mode === 'aventure' ? ` · ⚡ ${Math.round(hud.energie)} %` : ''}
          </p>
          <p class="contexte">
            {ICONES[mt.type]} {nomType(mt.type)} · {t('montagne.meteoDetail', { c: mt.temperature, vent: mt.vent })} · {t(`montagne.fleche.${mt.tendance}` as 'montagne.fleche.pire')}
          </p>
        </div>
      </div>
      <div class={`cadre-vue marine-cadre montagne-vue${pe.classe}`} {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas key={`toile-${cle}`} ref={toile} class="marine-vue" role="img" aria-label={t('montagne.vueAria')} />}
        {meteoVue && !erreur && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={mt.type === 'tempete'} />}
        <div key={`fondu-${cle}`} class="montagne-fondu" aria-hidden="true" />
        {pe.boutons}
        {message && (
          <p key={message} class="message-donjon">
            {message}
          </p>
        )}
      </div>
      {carte ? (
        <CarteMontagne g={geo} e={etat.current} nom={initial.nom} neige={neige} onFermer={() => setCarte(false)} />
      ) : sommetVu ? (
        <div class="carte">
          <p class="meteo-titre">🏔 {t('montagne.sommet', { alt: Math.round(geo.sommet) })}</p>
          <p class="contexte">{t(e.mode === 'aventure' ? 'montagne.sommetAventure' : 'montagne.sommetTexte', { duree: dureeLisibleMarche(e.marche) })}</p>
          <div class="rangee">
            <Bouton onClick={() => setSommetVu(false)}>🌄 {t('montagne.contempler')}</Bouton>
            <Bouton onClick={() => void entrerDonjon()}>🚪 {t('montagne.entrerDonjon')}</Bouton>
          </div>
        </div>
      ) : danger ? (
        <div class="carte">
          <p class="meteo-titre">⚠️ {t(`montagne.danger.${danger}` as 'montagne.danger.pierres')}</p>
          <p class="contexte">{t(`montagne.danger.${danger}.texte` as 'montagne.danger.pierres.texte')}</p>
          <div class="rangee">
            <Bouton onClick={() => choisirDanger('prudent')}>🛡 {t(`montagne.danger.${danger}.choixPrudent` as 'montagne.danger.pierres.choixPrudent')}</Bouton>
            <Bouton onClick={() => choisirDanger('hardi')}>🎲 {t(`montagne.danger.${danger}.choixHardi` as 'montagne.danger.pierres.choixHardi')}</Bouton>
          </div>
        </div>
      ) : e.camp ? (
        <div class="carte">
          <p class="meteo-titre">⛺ {t('montagne.camp')}</p>
          <p class="contexte">{t(nuitTombee ? 'montagne.campNuit' : 'montagne.campJour')}</p>
          {e.mode === 'aventure' && <p class="contexte">⚡ {t('montagne.campEnergie', { n: Math.round(hud.energie) })}</p>}
          <div class="rangee">
            <Bouton onClick={leverCamp}>🎒 {t('montagne.leverCamp')}</Bouton>
            <Bouton discret onClick={() => setCarte(true)}>
              🗺 {t('montagne.carte')}
            </Bouton>
          </div>
        </div>
      ) : (
        <>
          <div class="marine-commandes">
            <button aria-label={t('montagne.gauche')} {...tenir('tourne', -1)}>
              ↶
            </button>
            <button aria-label={t('montagne.avancer')} {...tenir('marche', 1)}>
              ▲
            </button>
            <button aria-label={t('montagne.reculer')} {...tenir('marche', -1)}>
              ▼
            </button>
            <button aria-label={t('montagne.droite')} {...tenir('tourne', 1)}>
              ↷
            </button>
          </div>
          <div class="rangee marine-options icones-seules">
            <button aria-label={t(auto ? 'montagne.arreter' : 'montagne.suivre')} aria-pressed={auto} class={auto ? 'choix mini actif' : 'choix mini'} onClick={basculerAuto}>
              🥾
            </button>
            <button
              aria-label={t(frontale ? 'montagne.frontaleEteindre' : 'montagne.frontaleAllumer')}
              aria-pressed={frontale}
              class={frontale ? 'choix mini actif' : 'choix mini'}
              onClick={() => {
                frontaleRef.current = !frontale;
                setFrontale(!frontale);
              }}
            >
              🔦
            </button>
            <button aria-label={t('montagne.planterTente')} class="choix mini" onClick={planterTente}>
              ⛺
            </button>
            <button aria-label={t('montagne.carte')} class="choix mini" onClick={() => setCarte(true)}>
              🗺
            </button>
            <button
              aria-label={heureFixe === undefined ? t('montagne.heureAriaReelle') : t('montagne.heureAriaFixee', { h: heureFixe })}
              aria-pressed={heureFixe !== undefined}
              class={heureFixe !== undefined ? 'choix mini actif' : 'choix mini'}
              onClick={changerHeure}
            >
              🕐
            </button>
          </div>
        </>
      )}
      <div class="rangee">
        <Bouton
          discret
          onClick={() => {
            void garder().then(() => onSortir());
          }}
        >
          {t('montagne.sortir')}
        </Bouton>
      </div>
      <p class="contexte montagne-aide">{t(e.mode === 'aventure' ? 'montagne.modeAventure' : 'montagne.modeEnchanteresse')} · {t('montagne.depart', { alt: BASE_MONTAGNE, sommet: Math.round(geo.sommet) })}</p>
    </section>
  );
}
