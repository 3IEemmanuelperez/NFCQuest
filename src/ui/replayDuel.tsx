// 6.134 : le replay du duel, comme dans Gran Turismo. Tous les tours à la suite, avec un réalisateur qui choisit ses
// plans et coupe au bon moment (ou la caméra qu'on préfère), un zoom ×3 toujours à portée, la lecture (pause,
// vitesse, frise pour aller où l'on veut), et l'export en vidéo, pour garder ou partager un beau dogfight.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { droiteDe, manoeuvre, PAS, PROFILS, positionEn, type Repere, type V3 } from '../domaine/duel';
import { debutTour, dureeReplay, instant, MODES_CAMERA, nomFichierReplay, planDe, sujetDe, type DonneesReplay, type ModeCamera, type Plan } from '../domaine/replayDuel';
import { Bouton } from './commun';
import { cielActuel } from './cielVivant';
import { contexte } from './intemperies';
import { armerDuel, longueurStyle, type Eclat, type Trait } from './moteurDuel';
import { usePleinEcran } from './pleinEcran';
import { creerSonMoteur, impact, rafale, volumeDistance, type SonMoteur, type SorteMoteur } from './sonsMoteur';

const CLE_DERNIER = 'nfcquest.dernierDuel';
/** Garder le dernier duel, pour le revoir plus tard depuis les réglages du duel. */
export function garderDernierDuel(d: DonneesReplay) {
  try {
    localStorage.setItem(CLE_DERNIER, JSON.stringify(d));
  } catch {
    /* plus de place : tant pis, le replay reste visible tout de suite */
  }
}
export function dernierDuel(): DonneesReplay | undefined {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_DERNIER) ?? 'null') as DonneesReplay | null;
    return d?.version === 1 && d.historique?.length ? d : undefined;
  } catch {
    return undefined;
  }
}

const COULEURS: [V3, V3] = [
  [1, 0.28, 0.16],
  [0.3, 1, 0.4],
];
const TRACANTES: [V3, V3] = [
  [1, 0.85, 0.35],
  [1, 0.55, 0.2],
];
const VITESSES = [0.5, 1, 2];
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const norme = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const tourner = (v: V3, axe: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const d = axe[0] * v[0] + axe[1] * v[1] + axe[2] * v[2];
  const x: V3 = [axe[1] * v[2] - axe[2] * v[1], axe[2] * v[0] - axe[0] * v[2], axe[0] * v[1] - axe[1] * v[0]];
  return [v[0] * c + x[0] * s + axe[0] * d * (1 - c), v[1] * c + x[1] * s + axe[1] * d * (1 - c), v[2] * c + x[2] * s + axe[2] * d * (1 - c)];
};

export function ReplayDuel({ donnees, sortes, onFermer }: { donnees: DonneesReplay; sortes: [SorteMoteur, SorteMoteur]; onFermer: () => void }) {
  const d = donnees;
  const ciel = d.decor === 'ciel';
  const total = dureeReplay(d);
  const [mode, setMode] = useState<ModeCamera>('auto');
  const [zoom, setZoom] = useState(false);
  const [lecture, setLecture] = useState(true);
  const [vitesse, setVitesse] = useState(1);
  const [temps, setTemps] = useState(0);
  const [sonActif, setSonActif] = useState(true);
  // L'export : en cours (la part faite), ou fini (la vidéo prête à partager).
  const [export_, setExport] = useState<{ k: 'en-cours'; part: number } | { k: 'pret'; fichier: File; url: string } | { k: 'impossible' }>();
  const pe = usePleinEcran(false);
  const toile = useRef<HTMLCanvasElement>(null);
  const compo = useRef<HTMLCanvasElement>(null);
  // Ce que la boucle lit : le temps du replay (ms), la lecture, la vitesse, la caméra, le zoom, l'enregistrement.
  const etat = useRef({ t: 0, lecture: true, vitesse: 1, mode: 'auto' as ModeCamera, zoom: false, enreg: undefined as undefined | MediaRecorder, sauts: 0 });
  etat.current.mode = mode;
  etat.current.zoom = zoom;
  const sons = useRef<{ moteurs?: (SonMoteur | undefined)[]; actif: boolean }>({ actif: true });
  sons.current.actif = sonActif;
  const reveiller = () => {
    if (!sons.current.actif) return;
    contexte();
    if (ciel && !sons.current.moteurs) sons.current.moteurs = [creerSonMoteur(sortes[0]), creerSonMoteur(sortes[1])];
  };
  const couper = () => {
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
      couper();
      etat.current.enreg?.state === 'recording' && etat.current.enreg.stop();
    };
  }, []);

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const moteur = armerDuel(c);
    if (!moteur) return;
    const cielEspace = cielActuel();
    const L = [longueurStyle(d.styles[0]), longueurStyle(d.styles[1])] as const;
    const allures = [PROFILS[d.profils[0]].allure, PROFILS[d.profils[1]].allure] as const;
    let id = 0;
    let avant = performance.now();
    let affiche = 0;
    let dernierSon = 0;
    let planPrec: Plan | undefined;
    let tourPrec = -1;
    let tirsJoues = -1;
    const cam: { oeil?: V3; vise?: V3; haut?: V3; fixe?: V3 } = {};
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      const e = etat.current;
      const ms = performance.now();
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      if (document.hidden && !e.enreg) return;
      if (e.lecture) {
        e.t += dt * 1000 * e.vitesse;
        if (e.t >= total) {
          e.t = total;
          // À la fin : l'enregistrement s'arrête ; sinon, la lecture se met en pause sur la dernière image.
          if (e.enreg) {
            if (e.enreg.state === 'recording') e.enreg.stop();
          } else {
            e.lecture = false;
            setLecture(false);
          }
        }
      }
      const it = instant(d, e.t);
      const tr = d.historique[it.tour]!;
      // Les deux appareils : en pleine manœuvre ; après, ils filent droit devant, et l'épave tombe.
      const mns = [manoeuvre(tr.lettres[0])!, manoeuvre(tr.lettres[1])!] as const;
      const f = ease(it.f);
      let reps: Repere[] = [0, 1].map((i) => positionEn(tr.avant[i as 0 | 1], mns[i]!, f, allures[i]));
      // L'épave : au dernier tour, juste après le coup fatal (le temps se compte depuis l'impact).
      const se = it.s - 0.45;
      const fatal = it.tour === d.historique.length - 1 && it.phase !== 'manoeuvre' && se > 0;
      const epave = !fatal ? -1 : d.fin === 'victoire0' ? 1 : d.fin === 'victoire1' ? 0 : d.fin === 'nul' ? 2 : -1;
      if (it.phase !== 'manoeuvre') {
        reps = reps.map((r, i) => {
          // Après la manœuvre, chacun file droit devant, à son allure.
          const v = (PAS[mns[i]!.vitesse] * allures[i]!) / (3400 / 1000);
          let pos = plus(r.pos, r.av, v * it.s * 0.6);
          let haut = r.haut;
          let av = r.av;
          if (epave === i || epave === 2) {
            // L'épave part en vrille et tombe (dans l'espace : elle dérive en tournoyant).
            pos = plus(pos, [0, 1, 0], ciel ? -9.81 * se * se : 0);
            haut = tourner(r.haut, r.av, se * 2.6);
            av = ciel ? norme(plus(r.av, [0, -1, 0], Math.min(1.5, se * 0.5))) : tourner(r.av, r.haut, se * 0.7);
          }
          return { pos, av, haut };
        });
      }
      const dist = Math.hypot(reps[0]!.pos[0] - reps[1]!.pos[0], reps[0]!.pos[1] - reps[1]!.pos[1], reps[0]!.pos[2] - reps[1]!.pos[2]);
      // Les effets : la postcombustion, les aérofreins, les tirs, les coups au but, l'explosion finale.
      const traits: Trait[] = [];
      const eclats: Eclat[] = [];
      if (ciel && it.phase === 'manoeuvre') {
        for (const i of [0, 1] as const) {
          const mn = mns[i]!;
          const r = reps[i]!;
          if (mn.jet && mn.vitesse === 0) {
            const dr = droiteDe(r);
            for (const cs of [-1, 1])
              for (let k = 0; k < 4; k++) {
                const q = k / 3;
                eclats.push({ pos: plus(plus(plus(r.pos, dr, cs * L[i] * 0.45), r.av, -L[i] * (0.1 + q * 0.8)), r.haut, L[i] * 0.05), taille: L[i] * (0.16 + q * 0.12), couleur: [0.5, 0.52, 0.55].map((x) => x * (1 - it.f) * (1 - q * 0.6)) as V3 });
              }
          } else if (mn.vitesse === 3) {
            for (let k = 0; k < 7; k++) {
              const q = k / 6;
              const tremble = 0.85 + 0.3 * Math.sin(ms / 23 + k * 1.7 + i * 3);
              const cc: V3 = [1, 0.92 - 0.55 * q, 0.62 - 0.55 * q];
              eclats.push({ pos: plus(r.pos, r.av, -L[i] * (0.52 + q * 0.9)), taille: L[i] * (0.34 - q * 0.035) * tremble, couleur: cc.map((x) => x * (1.1 - q * 0.75)) as V3 });
            }
          }
        }
      }
      if (it.phase !== 'manoeuvre') {
        const s = it.s;
        for (const tir of tr.tirs) {
          const a = reps[tir.de]!;
          const b = reps[1 - tir.de]!;
          const La = L[tir.de];
          const Lb = L[1 - tir.de]!;
          const u = norme([b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]]);
          const vise = tir.degats > 0 ? b.pos : plus(plus(b.pos, droiteDe(b), Lb * 1.6), u, 90);
          for (let k = 0; k < 3; k++) {
            const p = (s - k * 0.22) / 0.32;
            if (p < 0 || p > 1.15) continue;
            for (const cs of [-1, 1]) {
              const o = plus(plus(a.pos, droiteDe(a), cs * La * 0.32), a.av, La * 0.3);
              traits.push({ a: lerp(o, vise, Math.max(0, Math.min(1, p - 0.22))), b: lerp(o, vise, Math.min(1, p)), couleur: (ciel ? TRACANTES : COULEURS)[tir.de], largeur: Math.max(0.12, La * (ciel ? 0.012 : 0.018)) });
            }
          }
          if (tir.degats > 0 && s > 0.32 && s < 1.4) {
            const k = (s - 0.32) / 1.08;
            const bouclier = tir.surBoucliers >= tir.degats;
            eclats.push({ pos: b.pos, taille: Lb * (0.5 + k * 0.9), couleur: (bouclier ? (ciel ? [0.6, 0.6, 0.6] : [0.3, 0.6, 1]) : [1, 0.55, 0.2]).map((x) => x * (1 - k) * 1.2) as V3 });
          }
        }
        // Les sons des tirs, une fois par tour.
        if (tirsJoues !== it.tour && it.phase === 'tirs' && e.lecture && sons.current.actif && !e.enreg) {
          tirsJoues = it.tour;
          for (const tir of tr.tirs) {
            rafale(ciel ? sortes[tir.de] : 'laser', 0.6);
            if (tir.degats > 0) impact(0.7, 0.35);
          }
        }
      }
      if (epave >= 0) {
        // L'explosion, puis la fumée qui suit l'épave.
        for (const i of epave === 2 ? [0, 1] : [epave]) {
          const r = reps[i]!;
          const k = Math.min(1, se / 0.9);
          if (se < 0.9) eclats.push({ pos: r.pos, taille: L[i]! * (1 + k * 3), couleur: [1, 0.6 - 0.3 * k, 0.2].map((x) => x * (1.3 - k)) as V3 });
          for (let q = 0; q < 8; q++) {
            const g = 0.3 + q * 0.5;
            if (se < g * 0.2) continue;
            eclats.push({ pos: plus(r.pos, r.av, -L[i]! * g * 1.4), taille: L[i]! * (0.5 + q * 0.18), couleur: (ciel ? [0.22, 0.2, 0.19] : [0.5, 0.3, 0.15]).map((x) => x * (1 - q / 9)) as V3 });
          }
        }
      }
      // La caméra.
      const plan = planDe(e.mode, d, it, dist);
      const sujet = sujetDe(plan, d, it);
      const coupe = plan !== planPrec || (it.tour !== tourPrec && (plan === 'fixe0' || plan === 'fixe1'));
      planPrec = plan;
      tourPrec = it.tour;
      const monde: V3 = ciel ? [0, 1, 0] : (reps[0]!.haut as V3);
      let oeil: V3;
      let vise: V3;
      let haut: V3 = monde;
      let champ = (55 * Math.PI) / 180;
      const i0 = (plan.endsWith('1') ? 1 : 0) as 0 | 1;
      const a = reps[i0]!;
      const b = reps[1 - i0]!;
      if (plan === 'poursuite0' || plan === 'poursuite1') {
        oeil = plus(plus(a.pos, a.av, -L[i0] * 4.2), a.haut, L[i0] * 1.3);
        vise = lerp(plus(a.pos, a.av, L[i0] * 3), b.pos, 0.25);
        haut = a.haut;
      } else if (plan === 'epaule0' || plan === 'epaule1') {
        oeil = plus(plus(plus(a.pos, a.av, -L[i0] * 2.6), a.haut, L[i0] * 0.9), droiteDe(a), L[i0] * 0.7);
        vise = b.pos;
        haut = a.haut;
        champ = Math.max((16 * Math.PI) / 180, Math.min(champ, 2 * Math.atan((L[1 - i0]! * 5) / Math.max(dist, 1))));
      } else if (plan === 'cockpit0' || plan === 'cockpit1') {
        oeil = plus(plus(a.pos, a.haut, L[i0] * 0.3), a.av, -L[i0] * 0.08);
        vise = b.pos;
        haut = a.haut;
      } else if (plan === 'fixe0' || plan === 'fixe1') {
        // Une caméra posée au bord du chemin : l'appareil arrive, passe, s'éloigne ; elle le suit des yeux.
        if (coupe || !cam.fixe) {
          const fin = positionEn(tr.avant[i0], mns[i0]!, 0.6, allures[i0]);
          cam.fixe = plus(plus(fin.pos, droiteDe(fin), L[i0] * 7), monde, L[i0] * 1.5);
        }
        oeil = cam.fixe;
        vise = a.pos;
        const da = Math.hypot(a.pos[0] - oeil[0], a.pos[1] - oeil[1], a.pos[2] - oeil[2]);
        champ = Math.max((14 * Math.PI) / 180, Math.min((55 * Math.PI) / 180, 2 * Math.atan((L[i0] * 2.5) / Math.max(da, 1))));
      } else if (plan === 'dessus') {
        const m = lerp(reps[0]!.pos, reps[1]!.pos, 0.5);
        const D = Math.max(L[0] * 8, (dist / 2 + L[0] * 3) / Math.tan(champ / 2)) * 1.1;
        oeil = plus(plus(m, monde, D), [1, 0, 0], D * 0.05);
        vise = m;
        haut = [1, 0, 0];
      } else {
        // De côté : les deux dans l'image (comme la vue extérieure du duel).
        const m = lerp(reps[0]!.pos, reps[1]!.pos, 0.5);
        const u = dist > 0.01 ? norme([reps[1]!.pos[0] - reps[0]!.pos[0], reps[1]!.pos[1] - reps[0]!.pos[1], reps[1]!.pos[2] - reps[0]!.pos[2]]) : reps[0]!.av;
        let cote: V3 = [u[1] * monde[2] - u[2] * monde[1], u[2] * monde[0] - u[0] * monde[2], u[0] * monde[1] - u[1] * monde[0]];
        if (Math.hypot(...cote) < 0.15) cote = droiteDe(reps[0]!);
        cote = norme(cote);
        const dir = norme(plus(plus([0, 0, 0], cote, 0.85), monde, 0.3));
        const aspect = c.clientWidth / Math.max(1, c.clientHeight);
        const demi = Math.atan(Math.tan(champ / 2) * Math.min(aspect, 1.6));
        const D = Math.max(L[0] * 5, ((dist / 2 + Math.max(L[0], L[1]) * 1.8) / Math.tan(demi)) * 1.08);
        oeil = plus(m, dir, D);
        vise = m;
      }
      // Le zoom ×3 : le champ se resserre trois fois, sur l'appareil suivi.
      if (e.zoom) {
        champ /= 3;
        vise = reps[sujet]!.pos;
      }
      // Les plans qui suivent de près glissent un peu ; à la coupe, on saute net.
      const lisse = plan === 'poursuite0' || plan === 'poursuite1' || plan === 'cote' || plan === 'dessus' ? 1 - Math.exp(-dt * 6) : 1;
      const k = coupe || !cam.oeil || e.sauts ? 1 : lisse;
      e.sauts = 0;
      cam.oeil = cam.oeil ? lerp(cam.oeil, oeil, k) : oeil;
      cam.vise = cam.vise ? lerp(cam.vise, vise, k) : vise;
      cam.haut = norme(cam.haut ? lerp(cam.haut, haut, k) : haut);
      // En tournage, une image d'au moins 1280 pixels de large (la vidéo reste nette, quel que soit l'écran).
      const r0 = Math.min(2, devicePixelRatio || 1);
      const ech = e.enreg ? Math.max(r0, 1280 / Math.max(1, c.clientWidth)) : r0;
      const L0 = c.clientWidth * ech;
      const H0 = c.clientHeight * ech;
      moteur.dessiner(
        {
          decor: d.decor,
          ...(d.decor === 'espace' && cielEspace ? { cielReel: cielEspace } : {}),
          camera: { oeil: cam.oeil, vise: cam.vise, haut: cam.haut, champ },
          vaisseaux: [
            { repere: reps[0]!, style: d.styles[0] },
            { repere: reps[1]!, style: d.styles[1] },
          ],
          traits,
          eclats,
        },
        Math.max(1, Math.round(L0)),
        Math.max(1, Math.round(H0)),
      );
      // L'enregistrement : on recopie l'image, avec un bandeau, dans la toile que l'on filme.
      const cp = compo.current;
      if (e.enreg && cp) {
        if (cp.width !== c.width || cp.height !== c.height) {
          cp.width = c.width;
          cp.height = c.height;
        }
        const g = cp.getContext('2d');
        if (g) {
          g.drawImage(c, 0, 0);
          const h = Math.max(14, Math.round(cp.height * 0.045));
          g.font = `600 ${h}px system-ui, sans-serif`;
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.fillRect(0, cp.height - h * 1.9, cp.width, h * 1.9);
          g.fillStyle = '#fff';
          g.fillText(`Questaria · ${d.noms[0]} ⚔ ${d.noms[1]}`, h * 0.6, cp.height - h * 0.6);
          const tx = t('duel.replay.tourN', { n: it.tour + 1, total: d.historique.length });
          g.fillText(tx, cp.width - g.measureText(tx).width - h * 0.6, cp.height - h * 0.6);
        }
      }
      // Les moteurs.
      const mot = sons.current.moteurs;
      if (mot && ms - dernierSon > 150) {
        dernierSon = ms;
        for (const i of [0, 1] as const) {
          const enVol = it.phase === 'manoeuvre' && e.lecture;
          const regime = enVol ? [0.15, 0.55, 0.9, 1][mns[i]!.vitesse]! : epave === i ? 0.1 : 0.45;
          const p = reps[i]!.pos;
          const loin = Math.hypot(p[0] - cam.oeil[0], p[1] - cam.oeil[1], p[2] - cam.oeil[2]);
          mot[i]?.regler(regime, e.enreg || !e.lecture ? 0 : volumeDistance(loin, 35) * 0.9 * (epave === i ? 0.3 : 1), 0.25);
        }
      }
      if (ms - affiche > 120) {
        affiche = ms;
        setTemps(e.t);
        if (e.enreg) setExport({ k: 'en-cours', part: e.t / total });
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  const aller = (ms: number) => {
    reveiller();
    const e = etat.current;
    e.t = Math.max(0, Math.min(total, ms));
    e.sauts = 1;
    setTemps(e.t);
  };
  const basculerLecture = () => {
    reveiller();
    const e = etat.current;
    if (!e.lecture && e.t >= total) e.t = 0;
    e.lecture = !e.lecture;
    setLecture(e.lecture);
  };
  const changerVitesse = () => {
    const v = VITESSES[(VITESSES.indexOf(vitesse) + 1) % VITESSES.length]!;
    etat.current.vitesse = v;
    setVitesse(v);
  };
  const basculerSon = () => {
    const oui = !sonActif;
    setSonActif(oui);
    sons.current.actif = oui;
    if (oui) reveiller();
    else couper();
  };
  const it = instant(d, temps);

  /** L'export : on rejoue depuis le début, à vitesse normale, en filmant la toile (avec son bandeau). */
  const exporter = () => {
    const cp = compo.current;
    const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((x) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(x));
    if (!cp || !type || !('captureStream' in cp)) return setExport({ k: 'impossible' });
    const flux = (cp as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(30);
    const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const morceaux: Blob[] = [];
    rec.ondataavailable = (ev) => ev.data.size && morceaux.push(ev.data);
    rec.onstop = () => {
      const e = etat.current;
      e.enreg = undefined;
      e.vitesse = vitesse;
      e.lecture = false;
      setLecture(false);
      const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
      const blob = new Blob(morceaux, { type: type.split(';')[0] });
      const fichier = new File([blob], nomFichierReplay(d, ext), { type: blob.type });
      setExport({ k: 'pret', fichier, url: URL.createObjectURL(blob) });
    };
    const e = etat.current;
    e.t = 0;
    e.sauts = 1;
    e.vitesse = 1;
    e.lecture = true;
    setLecture(true);
    e.enreg = rec;
    setExport({ k: 'en-cours', part: 0 });
    rec.start(500);
  };
  const partager = async () => {
    if (export_?.k !== 'pret') return;
    const f = export_.fichier;
    if (navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: t('duel.replay.titre') });
        return;
      } catch {
        /* partage annulé : on propose le téléchargement */
      }
    }
    const a = document.createElement('a');
    a.href = export_.url;
    a.download = f.name;
    a.click();
  };
  useEffect(() => () => void (export_?.k === 'pret' && URL.revokeObjectURL(export_.url)), [export_]);

  const enCours = export_?.k === 'en-cours';
  const mn = (l: string) => t(`duel.m.${manoeuvre(l)!.cle}` as 'duel.m.toutDroit');
  const tr = d.historique[it.tour]!;
  return (
    <section class="ecran donjon duel replay-duel">
      <h1>🎬 {t('duel.replay.titre')}</h1>
      <p class="contexte">
        {d.noms[0]} ⚔ {d.noms[1]} · {new Date(d.date).toLocaleString()}
      </p>
      <div class={`cadre-vue marine-cadre duel-cadre${pe.classe}`}>
        <canvas ref={toile} class="marine-vue" role="img" aria-label={t('duel.replay.titre')} />
        <div class="ecole-bandeau" aria-live="off">
          {t('duel.replay.tourN', { n: it.tour + 1, total: d.historique.length })} · {mn(tr.lettres[0])} / {mn(tr.lettres[1])}
          {zoom ? ' · 🔍×3' : ''}
        </div>
        {enCours && <div class="replay-rec">● REC</div>}
        {pe.boutons}
      </div>
      <canvas ref={compo} class="replay-compo" aria-hidden="true" />
      <input
        class="replay-frise"
        type="range"
        min={0}
        max={total}
        step={50}
        value={temps}
        disabled={enCours}
        aria-label={t('duel.replay.frise')}
        onInput={(ev) => aller(Number((ev.currentTarget as HTMLInputElement).value))}
      />
      <div class="rangee duel-vues">
        <Bouton discret desactive={enCours} onClick={() => aller(debutTour(d, Math.max(0, it.tour - (temps - debutTour(d, it.tour) < 800 ? 1 : 0))))}>
          ⏮
        </Bouton>
        <Bouton desactive={enCours} onClick={basculerLecture}>
          {lecture ? `⏸ ${t('duel.replay.pause')}` : `▶️ ${t('duel.replay.lire')}`}
        </Bouton>
        <Bouton discret desactive={enCours || it.tour >= d.historique.length - 1} onClick={() => aller(debutTour(d, it.tour + 1))}>
          ⏭
        </Bouton>
        <Bouton discret desactive={enCours} onClick={changerVitesse}>
          ×{vitesse}
        </Bouton>
        <Bouton discret onClick={() => setZoom((z) => !z)}>
          🔍 {zoom ? t('duel.replay.zoomNon') : t('duel.replay.zoom')}
        </Bouton>
        {ciel && (
          <Bouton discret onClick={basculerSon}>
            {sonActif ? '🔊' : '🔇'}
          </Bouton>
        )}
      </div>
      <p class="meteo-titre">{t('duel.replay.camera')}</p>
      <div class="univers-filtre">
        {MODES_CAMERA.map((m) => (
          <button key={m} class={mode === m ? 'puce actif' : 'puce'} onClick={() => setMode(m)}>
            {t(`duel.replay.cam.${m}` as 'duel.replay.cam.auto', { a: d.noms[0], b: d.noms[1] })}
          </button>
        ))}
      </div>
      <div class="carte replay-export">
        <p class="meteo-titre">🎞️ {t('duel.replay.exporter')}</p>
        {!export_ && <p class="contexte">{t('duel.replay.exportAide')}</p>}
        {enCours && <p class="contexte">{t('duel.replay.exportEnCours', { p: Math.round((export_ as { part: number }).part * 100) })}</p>}
        {export_?.k === 'impossible' && <p class="contexte">{t('duel.replay.exportImpossible')}</p>}
        {export_?.k === 'pret' && <p class="contexte">{t('duel.replay.exportPret', { nom: export_.fichier.name })}</p>}
        <div class="rangee">
          {export_?.k === 'pret' && <Bouton onClick={() => void partager()}>📤 {t('duel.replay.partager')}</Bouton>}
          <Bouton discret={export_?.k === 'pret'} desactive={enCours} onClick={exporter}>
            🎞️ {export_?.k === 'pret' ? t('duel.replay.refaire') : t('duel.replay.filmer')}
          </Bouton>
        </div>
      </div>
      <div class="rangee">
        <Bouton discret desactive={enCours} onClick={onFermer}>
          {t('duel.replay.fermer')}
        </Bouton>
      </div>
    </section>
  );
}
