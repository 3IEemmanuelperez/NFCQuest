// Le Donjon (3.0) : un dungeon crawler à l'ancienne, en fil de fer vert, comme sur le PicoCalc.
// Une liste de donjons (au hasard, importés en CSV, dessinés), la partie en vue subjective,
// et un petit éditeur. Les rencontres, les coffres et les pièges passent par ce que l'app
// sait déjà faire : le Bestiaire et le Combat, les trouvailles, les dés.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ajouterNiveau,
  avecCaveau,
  bouger,
  caseBrute,
  caseEn,
  changerNiveau,
  effacerDonjon,
  nbNiveaux,
  ouvrirPassage,
  passageLePlusProche,
  passages,
  passagesSecrets,
  perceptionPassive,
  repererPieges,
  retirerNiveau,
  voir,
  enregistrerDonjon,
  evenementSur,
  genererDonjon,
  grilleVide,
  indice,
  lireCsv,
  listerDonjons,
  LIEUX_DONJON,
  marquerFait,
  NOMS_CAPS,
  position,
  noterDonjon,
  nouveauDonjon,
  poserCase,
  relative,
  reposerRencontres,
  tirerPiege,
  versCsv,
  donjonDuLieu,
  donjonsLiables,
  entrerPar,
  issueIci,
  lieuxDuDonjon,
  lierDonjon,
  nomChoixEntree,
  portesDe,
  reserverLieux,
  ressortir,
  type ChoixEntree,
  type Peuplement,
  type Case,
  type Donjon,
  type Evenement,
  type Geste,
  type Piege,
} from '../domaine/donjon';
import { signeDe, valeurFp, type Bestiaire, type Creature, type Rencontre, NOMS_DIFFICULTES } from '../domaine/bestiaire';
import {
  COMPETENCE_VERBE,
  equipement,
  modeDuJet,
  porteeVue,
  type Equipement,
  type Mode,
  complementsIci,
  modJet,
  nomJet,
  NOMS_VERBES,
  nouveauDeclencheur,
  NOMS_COMPLEMENTS,
  NOMS_EFFETS,
  phrase,
  possede,
  QUOI_JETS,
  resoudre,
  resumeDeclencheur,
  VERBES,
  type ChoixComplement,
  type Complement,
  type Effet,
  type Declencheur,
  type Issue,
  type Verbe,
} from '../domaine/actions';
import { herosPresents } from '../domaine/compagnie';
import { calculer, type Heros } from '../domaine/heros';
import { changerPv, reposDeLaCompagnie } from '../domaine/compagnie';
import type { Carac } from '../domaine/bestiaire';
import { ReposCourt, signalerHeros } from './compagnie';
import { cleNom } from '../domaine/lieux';
import { chargerBestiaireComplet, SRD, type Univers } from '../domaine/univers';
import { rencontreDuDonjon, textePeuplement } from '../domaine/peuplement';
import { FPS } from '../domaine/combat';
import { niveauxCompagnie } from '../domaine/compagnie';
import { proposerTrouvailles, libelleTrouvaille, type Trouvaille } from '../domaine/trouvailles';
import { ajouterTrouvaille, listerLieux, listerObjets } from '../domaine/jeu';
import type { Lieu } from '../domaine/lieux';
import { libelleFp, type Fp } from '../domaine/combat';
import { choisir } from '../domaine/hasard';
import { base } from '../donnees/base';
import { lirePortrait } from '../domaine/portraits';
import { Bouton } from './commun';
import { choisirMode, jeterD20, jeterFormule } from './des';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { FicheCreature } from './bestiaire';
import { Pastille } from './creatures';
import { Ico } from './icones';
import { useReglages } from './reglages';
import { FACTEUR_RENCONTRES } from '../domaine/reglages';
import { PortraitDe } from './portrait';

// ---------------------------------------------------------------- la vue en fil de fer

const W = 320;
/** La taille apparente d'une case selon sa distance (0 = la case du héros). */
const ECHELLES = [1, 0.56, 0.33, 0.21, 0.14, 0.095];
const PROFONDEUR = ECHELLES.length - 1;
type Rect = { l: number; t: number; r: number; b: number };
const rect = (k: number): Rect => {
  const i = (W / 2) * (1 - ECHELLES[Math.min(k, PROFONDEUR)]!);
  return { l: i, t: i, r: W - i, b: W - i };
};
/** Le rectangle à mi-chemin entre deux profondeurs : le centre d'une case. */
const milieu = (k: number): Rect => {
  const a = rect(k);
  const b = rect(k + 1);
  return { l: (a.l + b.l) / 2, t: (a.t + b.t) / 2, r: (a.r + b.r) / 2, b: (a.b + b.b) / 2 };
};

type Ligne = [number, number, number, number, number?]; // x1 y1 x2 y2 opacité

export function lignesVue(d: Donjon): Ligne[] {
  const L: Ligne[] = [];
  const seg = (x1: number, y1: number, x2: number, y2: number, o = 1) => L.push([x1, y1, x2, y2, o]);
  const fade = (k: number) => Math.max(0.35, 1 - k * 0.16);
  const loin = Math.min(PROFONDEUR, d.portee ?? PROFONDEUR);
  for (let k = 0; k < loin; k++) {
    const a = rect(k);
    const b = rect(k + 1);
    const o = fade(k);
    // Les côtés.
    for (const cote of [-1, 1] as const) {
      const xa = cote < 0 ? a.l : a.r;
      const xb = cote < 0 ? b.l : b.r;
      if (relative(d, k, cote) === '#') {
        seg(xa, a.t, xb, b.t, o);
        seg(xa, a.b, xb, b.b, o);
        seg(xb, b.t, xb, b.b, o);
        if (k === 0) seg(xa, a.t, xa, a.b, o);
      } else {
        // Un passage : on voit le mur du fond du couloir de côté, s'il y en a un.
        if (relative(d, k + 1, cote) === '#' || relative(d, k, cote * 2) === '#') {
          seg(xa, b.t, xb, b.t, o);
          seg(xa, b.b, xb, b.b, o);
          seg(xa, b.t, xa, b.b, o);
          seg(xb, b.t, xb, b.b, o);
        }
        // Le sol du passage.
        seg(xa, a.b, xb, b.b, o * 0.45);
      }
    }
    // Le sol et le plafond, en lignes fines, pour la profondeur.
    seg(b.l, b.b, b.r, b.b, o * 0.45);
    seg(b.l, b.t, b.r, b.t, o * 0.3);
    // Ce qui se trouve dans la case devant (coffre, escalier, échelle, piège découvert).
    if (k >= 1 || relative(d, 0, 0) === 'E') objet(d, k, L, o);
    // Le mur d'en face.
    if (relative(d, k + 1, 0) === '#') {
      seg(b.l, b.t, b.r, b.t, o);
      seg(b.l, b.b, b.r, b.b, o);
      seg(b.l, b.t, b.l, b.b, o);
      seg(b.r, b.t, b.r, b.b, o);
      // Quelques pierres, pour le mur d'à côté.
      if (k <= 1) {
        const h = (b.b - b.t) / 4;
        for (let j = 1; j < 4; j++) seg(b.l, b.t + j * h, b.r, b.t + j * h, o * 0.35);
      }
      return L;
    }
  }
  return L;
}

/** Un coffre, un escalier ou un piège découvert, posé au sol de la case k. */
function objet(d: Donjon, k: number, L: Ligne[], o: number) {
  const c = relative(d, k, 0);
  const cap = d.cap;
  const DX = [0, 1, 0, -1][cap]!;
  const DY = [-1, 0, 1, 0][cap]!;
  const i = indice(d, d.x + DX * k, d.y + DY * k);
  const m = milieu(k);
  const cx = (m.l + m.r) / 2;
  const w = (m.r - m.l) * 0.28;
  const sol = m.b;
  const seg = (x1: number, y1: number, x2: number, y2: number) => L.push([x1, y1, x2, y2, o]);
  if (c === 'C' && !d.faits.includes(i)) {
    const h = w * 0.6;
    seg(cx - w, sol, cx + w, sol);
    seg(cx - w, sol - h, cx + w, sol - h);
    seg(cx - w, sol, cx - w, sol - h);
    seg(cx + w, sol, cx + w, sol - h);
    seg(cx - w, sol - h, cx - w * 0.8, sol - h * 1.5);
    seg(cx + w, sol - h, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.8, sol - h * 1.5, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.15, sol - h * 0.7, cx + w * 0.15, sol - h * 0.7);
  } else if (c === 'S') {
    for (let j = 0; j < 4; j++) {
      const y = sol - (j * w) / 3;
      const r = w * (1.4 - j * 0.25);
      seg(cx - r, y, cx + r, y);
    }
    seg(cx - w * 1.4, sol, cx - w * 0.65, sol - w);
    seg(cx + w * 1.4, sol, cx + w * 0.65, sol - w);
  } else if (c === 'E') {
    // Une échelle : deux montants du sol au plafond, et ses barreaux.
    const e = w * 0.55;
    seg(cx - e, m.b, cx - e, m.t);
    seg(cx + e, m.b, cx + e, m.t);
    const n = 7;
    for (let j = 1; j < n; j++) {
      const y = m.b - ((m.b - m.t) * j) / n;
      seg(cx - e, y, cx + e, y);
    }
  } else if (c === 'T' && (d.faits.includes(i) || d.reperes?.includes(i))) {
    seg(cx - w, sol - w * 0.2, cx + w, sol + w * 0.05);
    seg(cx + w, sol - w * 0.2, cx - w, sol + w * 0.05);
  }
}

function VueFilDeFer({ d, alerte }: { d: Donjon; alerte?: boolean }) {
  const lignes = useMemo(() => lignesVue(d), [d.x, d.y, d.z, d.cap, d.cases, d.faits.length, d.ouverts?.length, d.reperes?.length, d.portee]);
  return (
    <svg class={alerte ? 'fildefer alerte' : 'fildefer'} viewBox={`0 0 ${W} ${W}`} role="img" aria-label={`Vue du donjon, face au ${NOMS_CAPS[d.cap]}`}>
      <rect x="0.5" y="0.5" width={W - 1} height={W - 1} class="cadre" />
      {lignes.map(([x1, y1, x2, y2, o], n) => (
        <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} opacity={o ?? 1} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- la carte (cases vues)

function Carte({ d }: { d: Donjon }) {
  const c = Math.max(4, Math.min(14, Math.floor(300 / Math.max(d.largeur, d.hauteur))));
  const fleche = ['▲', '▶', '▼', '◀'][d.cap];
  const cases: preact.JSX.Element[] = [];
  for (let y = 0; y < d.hauteur; y++)
    for (let x = 0; x < d.largeur; x++) {
      const i = indice(d, x, y);
      if (d.vues[i] !== '1') continue;
      const k = caseEn(d, x, y);
      const cls =
        k === '#' ? 'mur' : k === 'S' ? 'escalier' : k === 'E' ? 'echelle' : k === 'C' && !d.faits.includes(i) ? 'coffre' : k === 'T' && d.reperes?.includes(i) && !d.faits.includes(i) ? 'piege-vu' : 'sol';
      cases.push(<rect key={i} x={x * c} y={y * c} width={c} height={c} class={cls} />);
    }
  return (
    <svg class="carte-donjon" viewBox={`0 0 ${d.largeur * c} ${d.hauteur * c}`} role="img" aria-label="Carte des cases déjà vues">
      {cases}
      <text x={d.x * c + c / 2} y={d.y * c + c * 0.8} class="heros" font-size={c}>
        {fleche}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------- la partie

const NOMS_ORIGINES = { hasard: 'au hasard', csv: 'importé', dessin: 'dessiné' } as const;
const NOMS_DONJONS = ['La crypte oubliée', 'Les galeries du roi nain', 'Le terrier des ombres', 'Les catacombes', 'La mine abandonnée', 'Le temple englouti', 'Les oubliettes', 'Le dédale de givre', 'La tanière du ver', 'Les caves du baron'];

type Etat =
  | { type: 'rien' }
  | { type: 'rencontre'; r: Rencontre }
  /** Un coffre (i : sa case), ou un trésor donné par une action (i = −1). */
  | { type: 'coffre'; i: number; choix?: Trouvaille[] }
  | { type: 'piege'; i: number; p: Piege }
  /** Un piège repéré avant de marcher dessus : le désamorcer, l'enjamber, ou reculer. */
  | { type: 'piege-repere'; i: number; p: Piege; jet?: 'desamorcer' | 'enjamber'; note?: string }
  | { type: 'escalier' }
  | { type: 'repos'; court?: boolean }
  /** Le bouton Action : on choisit le verbe, puis le complément. */
  | { type: 'action'; verbe?: Verbe }
  /** Une action qui demande un jet de dé. */
  | { type: 'test'; phrase: string; verbe: Verbe; jet: { quoi: string; dd: number }; reussite: Issue; echec: Issue; decl?: Declencheur };

function Partie({ initial, onSortir }: { initial: Donjon; onSortir: () => void }) {
  const [d, setD] = useState(initial);
  const reg = useReglages();
  const [etat, setEtat] = useState<Etat>({ type: 'rien' });
  const [carte, setCarte] = useState(false);
  const [fiche, setFiche] = useState<Creature>();
  const [message, setMessage] = useState<string>();
  /** Le récit de la dernière action, en lettres vertes sous la vue. */
  const [recit, setRecit] = useState<{ phrase: string; texte: string }>();
  const [b, setB] = useState<Bestiaire & { univers: Univers[] }>();
  const [niveaux, setNiveaux] = useState<number[]>([1]);
  const [sac, setSac] = useState<string[]>([]);
  const [heros, setHeros] = useState<Heros[]>([]);
  const touche = useRef<{ x: number; y: number } | undefined>(undefined);
  /** 5.7 : les noms des lieux, pour les issues. */
  const [nomsLieux, setNomsLieux] = useState(new Map<string, string>());

  const relireSac = () => void listerObjets(base).then((o) => setSac(o.filter((x) => !x.epuise).map((x) => x.nom)));
  const relireHeros = () => void herosPresents(base).then((h) => setHeros(h.filter((x) => x.agonie?.etat !== 'mort')));
  useEffect(() => {
    void chargerBestiaireComplet(base).then(setB);
    void niveauxCompagnie(base).then((n) => setNiveaux(n.length ? n : [1]));
    void listerLieux(base).then((l) => setNomsLieux(new Map(l.map((x) => [x.id, x.nom]))));
    relireHeros();
    relireSac();
  }, []);

  // L'équipement de la Compagnie : la lumière (ou la vision dans le noir) règle jusqu'où l'on voit.
  const eq = useMemo(() => equipement(sac, heros), [sac, heros]);
  const portee = porteeVue(eq);
  useEffect(() => {
    if (d.portee !== portee) setD((v) => voir({ ...v, portee }));
  }, [portee]);
  const debout = heros.filter((h) => h.pv.actuels > 0);
  const tete = debout.find((h) => h.id === d.tete) ?? debout[0] ?? heros[0];
  const pp = debout.length ? Math.max(...debout.map((h) => calculer(h).perceptionPassive)) : 10;
  const vigie = debout.find((h) => calculer(h).perceptionPassive === pp);
  useEffect(() => {
    void enregistrerDonjon(base, d);
  }, [d]);

  const niveau = Math.max(...niveaux);
  const bloque = etat.type !== 'rien';
  const z = d.z ?? 0;
  // Dans un donjon au hasard, le caveau reste secret tant qu'on n'y est pas descendu.
  const multi = nbNiveaux(d) > 1 && (d.origine !== 'hasard' || z > 0);

  /** Ce que la case dit d'elle-même en y arrivant : une échelle, un escalier qui remonte. */
  const annoncer = (x: Donjon) => {
    const ici = caseBrute(x, x.x, x.y);
    const p = passages(x);
    const issue = issueIci(x);
    if (issue?.lieuId) setMessage(`Une issue : elle mène à ${nomsLieux.get(issue.lieuId) ?? 'un lieu'}.`);
    else if (ici === 'E') setMessage(p.monter && p.descendre ? 'Une échelle monte et descend.' : p.monter ? 'Une échelle monte.' : p.descendre ? 'Une échelle descend.' : 'Une échelle.');
    else if (p.monter) setMessage('Un escalier remonte ici.');
  };

  const declencher = (x: Donjon, e: Evenement | undefined) => {
    if (!e) return annoncer(x);
    if (e.type === 'coffre') setEtat({ type: 'coffre', i: e.i });
    else if (e.type === 'escalier') setEtat({ type: 'escalier' });
    else if (e.type === 'piege-repere') setEtat({ type: 'piege-repere', i: e.i, p: tirerPiege(niveau, x.etage, Math.random) });
    else if (e.type === 'piege') {
      setEtat({ type: 'piege', i: e.i, p: tirerPiege(niveau, x.etage, Math.random) });
      setD(marquerFait(x, e.i));
    } else if (e.type === 'rencontre' && b) {
      const r = rencontre(b, x, niveaux);
      setD(reposerRencontres(x));
      if (r) lancerRencontre(x, r);
    }
  };
  const lancerRencontre = (x: Donjon, r: Rencontre) => {
    setEtat({ type: 'rencontre', r });
    void noterDonjon(base, `Donjon « ${x.nom} » : ${r.nombre > 1 ? `${r.nombre} × ` : ''}${r.creature.nom} surgit.`);
  };

  const geste = (g: Geste) => {
    if (bloque) return;
    setMessage(undefined);
    setRecit(undefined);
    const r = bouger(d, g);
    // La Perception passive veille à chaque pas : un piège devant, un courant d'air dans un mur.
    const pa = perceptionPassive(r.d, pp);
    setD(pa.d);
    const qui = vigie?.nom ?? 'Tu';
    const vu = pa.pieges.length
      ? `${qui} ${vigie ? 'repère' : 'repères'} un piège devant !`
      : pa.secrets.length
        ? `${qui} ${vigie ? 'sent' : 'sens'} un courant d’air dans le mur…`
        : undefined;
    if (r.deplace) declencher(pa.d, evenementSur(pa.d, Math.random, FACTEUR_RENCONTRES[reg.donjonRencontres]));
    else if (g === 'avancer' || g === 'reculer') setMessage('Un mur.');
    if (vu) setMessage(vu);
  };

  // ------------------------------------------------ changer de niveau ou d'étage
  const etageSuivant = () => {
    // Un étage neuf n'a qu'une entrée : elle garde le lieu par où l'on est venu.
    const lieuEtage = d.porteActuelle ?? lieuxDuDonjon(d)[0];
    const x = nouveauDonjon(avecCaveau(genererDonjon(d.etage + 1, Math.random), Math.random), d.nom, 'hasard', {
      etage: d.etage + 1,
      ...(d.universId ? { universId: d.universId } : {}),
      ...(lieuEtage ? { lieuId: lieuEtage } : {}),
    });
    setD({ ...x, id: d.id, creeLe: d.creeLe, ...(d.porteActuelle ? { porteActuelle: d.porteActuelle } : {}) });
    setEtat({ type: 'rien' });
    setRecit(undefined);
    void noterDonjon(base, `Donjon « ${d.nom} » : on descend à l’étage ${d.etage + 1}.`, 'lieu');
  };
  const changer = (dz: 1 | -1) => {
    const x = changerNiveau(d, dz);
    setD(x);
    setEtat({ type: 'rien' });
    setMessage(dz > 0 ? `Tu descends : niveau ${(x.z ?? 0) + 1}.` : `Tu montes : niveau ${(x.z ?? 0) + 1}.`);
  };
  const descendre = () => {
    const p = passages(d);
    if (p.descendre === 'etage') etageSuivant();
    else if (p.descendre === 'niveau') changer(1);
  };

  // ------------------------------------------------ le bouton Action
  const choisirComplement = (v: Verbe, c: ChoixComplement) => {
    const ph = phrase(v, c);
    const r = resoudre(d, v, c, Math.random);
    setMessage(undefined);
    if (r.type === 'monter') {
      setRecit({ phrase: ph, texte: 'Barreau après barreau, tu te hisses dans le noir.' });
      return changer(-1);
    }
    if (r.type === 'descendre') {
      setRecit({ phrase: ph, texte: 'Tu descends, à tâtons.' });
      return descendre();
    }
    if (r.type === 'coffre') {
      setRecit(undefined);
      return setEtat({ type: 'coffre', i: indice(d, d.x, d.y) });
    }
    if (r.type === 'issue') return void appliquer(ph, r.issue, true, r.decl);
    if (r.test.type === 'objet') {
      const a = possede(sac, r.test.nom);
      return void appliquer(ph, a ? r.reussite : r.echec, a, r.decl);
    }
    setEtat({ type: 'test', phrase: ph, verbe: v, jet: r.test, reussite: r.reussite, echec: r.echec, ...(r.decl ? { decl: r.decl } : {}) });
  };

  /** Ce qui arrive : le texte, puis l'effet (passage, objet, trésor, rencontre, piège). */
  const appliquer = async (ph: string, issue: Issue, reussi: boolean, decl?: Declencheur) => {
    let x = d;
    if (decl?.unique && reussi) x = { ...x, joues: [...(x.joues ?? []), decl.id] };
    const e = issue.effet;
    let suite: Etat = { type: 'rien' };
    let texte = issue.texte?.trim() ?? '';
    if (e.type === 'ouvrir') {
      const i = e.cible ?? passageLePlusProche(x, decl?.x ?? x.x, decl?.y ?? x.y, decl?.z ?? z);
      if (i !== undefined && !x.ouverts?.includes(i)) {
        x = ouvrirPassage(x, i);
        texte ||= 'Un grondement sourd : quelque part, la pierre a pivoté.';
      }
    } else if (e.type === 'objet' && e.nom.trim()) {
      const t: Trouvaille = { type: 'objet', nom: e.nom.trim(), sorte: 'divers', quantite: 1 };
      const entree = await noterDonjon(base, `Trouvaille : ${t.nom} (donjon « ${x.nom} »)`, 'trouvaille');
      await ajouterTrouvaille(base, entree, t);
      relireSac();
      texte = `${texte}${texte ? ' ' : ''}Tu prends : ${t.nom}.`;
    } else if (e.type === 'reperer') {
      const r = repererPieges(x);
      x = r.d;
      texte = `${texte}${texte ? ' ' : ''}${r.n ? `Une dalle trop propre, un fil tendu : ${r.n > 1 ? `${r.n} pièges repérés` : 'un piège repéré'} devant.` : 'Rien de suspect : la voie semble sûre.'}`;
    } else if (e.type === 'tresor') {
      suite = { type: 'coffre', i: -1 };
    } else if (e.type === 'piege') {
      suite = { type: 'piege', i: -1, p: tirerPiege(niveau, x.etage, Math.random) };
    } else if (e.type === 'rencontre' && b) {
      const r = e.creature?.trim() ? rencontreNommee(b, e.creature) : rencontre(b, x, niveaux);
      if (r) {
        x = reposerRencontres(x);
        setD(x);
        setRecit({ phrase: ph, texte: texte || '…' });
        return lancerRencontre(x, r);
      }
    }
    if (e.type !== 'rien' && e.type !== 'reperer') void noterDonjon(base, `Donjon « ${x.nom} » : ${ph}${texte ? ` — ${texte}` : ''}`);
    setD(x);
    setRecit({ phrase: ph, texte: texte || (reussi ? 'C’est fait.' : 'Rien ne se passe.') });
    setEtat(suite);
  };

  /** Se reposer : le d6 dit si l'on est dérangé ; dérangé, une rencontre surgit. */
  const reposer = async (long: boolean) => {
    const de = jeterFormule(long ? 'Repos long : dérangé ?' : 'Repos court : dérangé ?', '1d6').total;
    const derange = de <= (long ? 2 : 1);
    if (derange && b) {
      const r = rencontre(b, d, niveaux);
      if (long) await reposDeLaCompagnie(base, 'court');
      relireHeros();
      signalerHeros();
      setRecit({
        phrase: long ? 'Repos long' : 'Repos court',
        texte: long ? 'Au cœur de la nuit, un bruit vous réveille en sursaut. Le repos ne vaut qu’un repos court.' : 'À peine assis, des pas approchent…',
      });
      void noterDonjon(base, `Donjon « ${d.nom} » : repos ${long ? 'long' : 'court'} dérangé.`);
      if (r) return lancerRencontre(d, r);
      return setEtat({ type: 'rien' });
    }
    if (!long) return setEtat({ type: 'repos', court: true });
    await reposDeLaCompagnie(base, 'long');
    relireHeros();
    signalerHeros();
    setD(reposerRencontres(d));
    setEtat({ type: 'rien' });
    setRecit({ phrase: 'Repos long', texte: 'Huit heures à veiller tour à tour. Au réveil, la Compagnie a retrouvé ses forces.' });
    void noterDonjon(base, `Donjon « ${d.nom} » : repos long.`);
  };

  // Le clavier : flèches ou ZQSD / WASD, A et E pour pivoter, Entrée pour agir, M pour la carte.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement | null)?.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
      const k = e.key.toLowerCase();
      const g: Geste | undefined =
        k === 'arrowup' || k === 'z' || k === 'w' ? 'avancer' : k === 'arrowdown' || k === 's' ? 'reculer' : k === 'arrowleft' || k === 'q' || k === 'a' ? 'gauche' : k === 'arrowright' || k === 'd' || k === 'e' ? 'droite' : undefined;
      if (g) {
        e.preventDefault();
        geste(g);
      } else if (k === 'm') setCarte((c) => !c);
      else if (k === 'enter' && etat.type === 'rien') setEtat({ type: 'action' });
      else if (k === 'escape' && etat.type === 'action') setEtat({ type: 'rien' });
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });

  // Glisser du doigt sur la vue : haut avance, bas recule, côtés pivotent.
  const debut = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) touche.current = { x: t.clientX, y: t.clientY };
  };
  const fin = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    const a = touche.current;
    touche.current = undefined;
    if (!t || !a) return;
    const dx = t.clientX - a.x;
    const dy = t.clientY - a.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    geste(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy < 0 ? 'avancer' : 'reculer');
  };

  if (fiche) return <FicheCreature c={fiche} onRetour={() => setFiche(undefined)} retour="Retour au donjon" />;

  const pe = passages(d);
  /** Pour les raccourcis Monter et Descendre : l'échelle, ou l'escalier. */
  const parLa: ChoixComplement = caseBrute(d, d.x, d.y) === 'E' ? { cle: 'echelle', nom: NOMS_COMPLEMENTS.echelle } : { cle: 'escalier', nom: NOMS_COMPLEMENTS.escalier };
  const enCours = etat.type === 'action' ? (etat.verbe ? `> ${NOMS_VERBES[etat.verbe].toUpperCase()} …` : '> …') : undefined;

  return (
    <section class="ecran donjon">
      <h1>{d.nom}</h1>
      <p class="contexte">
        Étage {d.etage}
        {multi ? (d.origine === 'hasard' ? ' · le caveau secret' : ` · niveau ${z + 1} sur ${nbNiveaux(d)}`) : ''}
        {reg.donjonPosition ? '' : ` · face au ${NOMS_CAPS[d.cap]}`}
        {b && d.universId && d.universId !== SRD.id ? ` · ${b.univers.find((u) => u.id === d.universId)?.nom ?? ''}` : ''}
        {' · '}
        {eq.lumiere ? `☼ ${eq.lumiere.toLowerCase()}` : eq.visionNoir.length ? `vision dans le noir (${eq.visionNoir.join(', ')})` : 'dans le noir'}
      </p>
      {heros.length > 0 && (
        <div class="compagnie-donjon" aria-label="La Compagnie (touche un héros pour le mettre en tête)">
          {heros.map((h) => {
            const v = calculer(h);
            return (
              <button key={h.id} class={`${h.id === tete?.id ? 'en-tete' : ''}${h.pv.actuels < 1 ? ' a-terre' : ''}`} onClick={() => setD({ ...d, tete: h.id })}>
                {h.id === tete?.id ? '★ ' : ''}
                {h.nom} <span>{h.pv.actuels}/{v.pvMax}</span>
              </button>
            );
          })}
        </div>
      )}
      {reg.donjonPosition && <p class="hud-donjon">{position({ ...d, niveaux: multi ? nbNiveaux(d) : 1 })}</p>}
      <div class="cadre-vue" onTouchStart={debut} onTouchEnd={fin}>
        {carte ? <Carte d={d} /> : <VueFilDeFer d={d} alerte={etat.type === 'rencontre' || etat.type === 'piege'} />}
        {etat.type === 'rencontre' && !carte && <Adversaire r={etat.r} />}
        {(enCours ?? message) && <p class="message-donjon">{enCours ?? message}</p>}
      </div>

      {recit && etat.type !== 'action' && (
        <div class="recit-donjon" aria-live="polite">
          <p class="recit-phrase">&gt; {recit.phrase.toUpperCase()}</p>
          <p>{recit.texte}</p>
        </div>
      )}

      {etat.type === 'rien' && (
        <>
          <div class="croix-donjon" aria-label="Se déplacer">
            <button class="pas" aria-label="Pas à gauche" onClick={() => geste('pas-gauche')}>
              ⇤
            </button>
            <button aria-label="Avancer" onClick={() => geste('avancer')}>
              ▲
            </button>
            <button class="pas" aria-label="Pas à droite" onClick={() => geste('pas-droite')}>
              ⇥
            </button>
            <button aria-label="Pivoter à gauche" onClick={() => geste('gauche')}>
              ↶
            </button>
            <button aria-label="Reculer" onClick={() => geste('reculer')}>
              ▼
            </button>
            <button aria-label="Pivoter à droite" onClick={() => geste('droite')}>
              ↷
            </button>
          </div>
          <div class="croix-donjon action-donjon">
            {pe.monter && <button onClick={() => choisirComplement('monter', parLa)}>Monter</button>}
            <button class="action" onClick={() => setEtat({ type: 'action' })}>
              Action
            </button>
            {pe.descendre && <button onClick={() => choisirComplement('descendre', parLa)}>Descendre</button>}
          </div>
        </>
      )}

      {etat.type === 'action' && (
        <div class="phrase-donjon">
          {!etat.verbe ? (
            <>
              <p class="recit-phrase">Que fais-tu ?</p>
              <div class="croix-donjon verbes">
                {VERBES.map((v) => (
                  <button key={v.v} onClick={() => setEtat({ type: 'action', verbe: v.v })}>
                    {v.nom}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p class="recit-phrase">{NOMS_VERBES[etat.verbe]} quoi ?</p>
              <div class="complements">
                {complementsIci(d, sac).map((c) => (
                  <button key={c.cle + (c.objet ?? '')} class={c.cle === 'objet' ? 'objet' : ''} onClick={() => choisirComplement(etat.verbe!, c)}>
                    {c.cle === 'objet' ? c.objet : c.nom}
                  </button>
                ))}
              </div>
            </>
          )}
          <div class="rangee">
            {etat.verbe && (
              <Bouton discret icone="retour" onClick={() => setEtat({ type: 'action' })}>
                Autre verbe
              </Bouton>
            )}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              Annuler
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'test' && (
        <JetAction
          phrase={etat.phrase}
          verbe={etat.verbe}
          jet={etat.jet}
          heros={debout}
          eq={eq}
          onResultat={(ok) => {
            const t = etat;
            void appliquer(t.phrase, ok ? t.reussite : t.echec, ok, t.decl);
          }}
          onAnnuler={() => setEtat({ type: 'rien' })}
        />
      )}

      {etat.type === 'rencontre' && (
        <div class="carte rencontre-b">
          <p class="presage">{etat.r.signe}</p>
          <p class="meteo-titre">
            {etat.r.nombre > 1 ? `${etat.r.nombre} × ` : ''}
            {etat.r.creature.nom}
          </p>
          <p class="contexte">
            FP {libelleFp(etat.r.creature.fp as Fp)} · {etat.r.xp} PX · difficulté {NOMS_DIFFICULTES[etat.r.difficulte]}
          </p>
          <div class="rangee">
            <Bouton discret onClick={() => setFiche(etat.r.creature)}>
              Voir la fiche
            </Bouton>
            <Bouton
              icone="combat"
              onClick={() => {
                void engagerCreature(etat.r.creature, etat.r.nombre);
                setEtat({ type: 'rien' });
                allerA({ onglet: 'grimoire', haut: 'combat' });
              }}
            >
              Combattre
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                setD(bouger(d, 'reculer').d);
                setEtat({ type: 'rien' });
                setMessage('Tu recules dans l’ombre…');
              }}
            >
              Fuir
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'coffre' && (
        <div class="carte">
          <p class="meteo-titre">{etat.i < 0 ? 'Un trésor' : 'Un coffre'}</p>
          {!etat.choix ? (
            <>
              <p class="presage">{etat.i < 0 ? 'Quelque chose brille dans l’ombre.' : choisir(['Couvert de poussière, cerclé de fer rouillé.', 'Un coffre de chêne, à demi enfoui sous les gravats.', 'Une malle au couvercle orné d’une tête de lion.', 'Un petit coffret de pierre, scellé à la cire.'], () => (etat.i % 97) / 97)}</p>
              <div class="rangee">
                <Bouton onClick={() => setEtat({ ...etat, choix: proposerTrouvailles({ typeLieu: 'souterrain' }, niveau, Math.random, 3) })}>{etat.i < 0 ? 'Regarder' : 'Ouvrir'}</Bouton>
                <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
                  Le laisser
                </Bouton>
              </div>
            </>
          ) : (
            <>
              <p class="contexte">Tu en gardes une :</p>
              <div class="bloc">
                {etat.choix.map((t) => (
                  <button
                    key={libelleTrouvaille(t)}
                    class="ligne"
                    onClick={async () => {
                      const entree = await noterDonjon(base, `Trouvaille : ${libelleTrouvaille(t)} (donjon « ${d.nom} »)`, 'trouvaille');
                      await ajouterTrouvaille(base, entree, t);
                      relireSac();
                      if (etat.i >= 0) setD(marquerFait(d, etat.i));
                      setEtat({ type: 'rien' });
                      setMessage(`Gardé : ${libelleTrouvaille(t)}.`);
                    }}
                  >
                    <span class="ligne-texte">
                      <span class="ligne-resume">{libelleTrouvaille(t)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {etat.type === 'piege' && (
        <PiegeDeclenche
          p={etat.p}
          heros={debout}
          tete={tete}
          onFini={(bilan) => {
            void noterDonjon(base, `Donjon « ${d.nom} » : ${etat.p.nom} (JS ${etat.p.carac} DD ${etat.p.dd})${bilan ? ` — ${bilan}` : ''}.`);
            relireHeros();
            signalerHeros();
            setEtat({ type: 'rien' });
            if (bilan) setMessage(bilan);
          }}
        />
      )}

      {etat.type === 'piege-repere' && !etat.jet && (
        <div class="carte">
          <p class="meteo-titre">Piège repéré : {etat.p.nom}</p>
          <p class="presage">Tu t’arrêtes juste à temps : le mécanisme est là, sous tes yeux.</p>
          {etat.note && <p class="contexte">{etat.note}</p>}
          <Bouton onClick={() => setEtat({ ...etat, jet: 'desamorcer' })}>Désamorcer</Bouton>
          <div class="rangee">
            <Bouton discret onClick={() => setEtat({ ...etat, jet: 'enjamber' })}>
              L’enjamber
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                setD(bouger(d, 'reculer').d);
                setEtat({ type: 'rien' });
                setMessage('Tu recules prudemment.');
              }}
            >
              Reculer
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'piege-repere' && etat.jet && (
        <JetAction
          phrase={etat.jet === 'desamorcer' ? `Désamorcer : ${etat.p.nom}` : `Enjamber : ${etat.p.nom}`}
          verbe={etat.jet}
          jet={etat.jet === 'desamorcer' ? { quoi: 'dex', dd: etat.p.dd } : { quoi: 'Acrobaties', dd: 10 }}
          heros={debout}
          eq={eq}
          onAnnuler={() => setEtat({ ...etat, jet: undefined } as Etat)}
          onResultat={(ok, total) => {
            const t = etat;
            if (ok && t.jet === 'desamorcer') {
              setD(marquerFait(d, t.i));
              setEtat({ type: 'rien' });
              setRecit({ phrase: `Désamorcer : ${t.p.nom}`, texte: 'Un déclic, puis plus rien : le piège est désamorcé.' });
              void noterDonjon(base, `Donjon « ${d.nom} » : ${t.p.nom} désamorcé.`);
            } else if (ok) {
              setEtat({ type: 'rien' });
              setRecit({ phrase: `Enjamber : ${t.p.nom}`, texte: 'Tu passes par-dessus sans rien effleurer. Le piège reste armé derrière toi.' });
            } else if (t.jet === 'desamorcer' && total !== undefined && total > t.p.dd - 5) {
              // Raté de peu : rien ne se déclenche, on peut réessayer.
              setEtat({ type: 'piege-repere', i: t.i, p: t.p, note: 'Raté, mais de peu : le mécanisme n’a pas bronché. Tu peux réessayer.' });
            } else {
              setD(marquerFait(d, t.i));
              setEtat({ type: 'piege', i: t.i, p: t.p });
            }
          }}
        />
      )}

      {etat.type === 'escalier' && (
        <div class="carte">
          <p class="meteo-titre">Un escalier</p>
          {pe.descendre ? (
            <p class="presage">Des marches usées s’enfoncent dans le noir. Un souffle froid remonte d’en bas.</p>
          ) : (
            <p class="presage">Les marches s’arrêtent sur un éboulis : on ne descend pas plus bas.</p>
          )}
          <div class="rangee">
            {pe.descendre && <Bouton onClick={descendre}>{pe.descendre === 'etage' ? `Descendre (étage ${d.etage + 1})` : `Descendre (niveau ${z + 2})`}</Bouton>}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              Rester ici
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'repos' && !etat.court && (
        <div class="carte repos">
          <p class="meteo-titre">Se reposer ici</p>
          <p>
            Dans un donjon, rien n’est sûr : un repos court (1 heure) est dérangé sur un 1 au d6 ; un repos long (8 heures) sur un 1 ou un 2. Un repos long interrompu ne
            vaut qu’un repos court.
          </p>
          <div class="rangee">
            <Bouton icone="reposCourt" onClick={() => void reposer(false)}>
              Repos court
            </Bouton>
            <Bouton icone="repos" onClick={() => void reposer(true)}>
              Repos long
            </Bouton>
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              Annuler
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'repos' && etat.court && (
        <ReposCourt
          heros={heros.filter((h) => h.pv.actuels > 0)}
          onFini={() => {
            relireHeros();
            setEtat({ type: 'rien' });
            setRecit({ phrase: 'Repos court', texte: 'Une heure de halte, adossés à la pierre froide. On repart.' });
            void noterDonjon(base, `Donjon « ${d.nom} » : repos court.`);
          }}
        />
      )}

      {etat.type === 'rien' && issueIci(d)?.lieuId && (
        <Bouton
          icone="lieu"
          onClick={async () => {
            await ressortir(base, d, issueIci(d)!.lieuId!);
            onSortir();
          }}
        >
          Ressortir à {nomsLieux.get(issueIci(d)!.lieuId!) ?? 'ce lieu'}
        </Bouton>
      )}
      <div class="rangee">
        {etat.type === 'rien' && (
          <Bouton discret icone="repos" onClick={() => setEtat({ type: 'repos' })}>
            Repos
          </Bouton>
        )}
        <Bouton discret icone="carte" onClick={() => setCarte((c) => !c)}>
          {carte ? 'La vue' : 'La carte'}
        </Bouton>
        <Bouton discret icone="retour" onClick={onSortir}>
          Remonter
        </Bouton>
      </div>
    </section>
  );
}

const NOMS_MODES: Record<Mode, string> = { normal: 'Normal', avantage: 'Avantage', desavantage: 'Désavantage' };

/**
 * Le jet d'une action, à la façon d'un MJ : la compétence du verbe (on peut en tenter une autre),
 * le héros de la Compagnie qui a le meilleur bonus (on peut en désigner un autre), l'avantage ou le
 * désavantage que donne l'équipement, plus un bonus ou un malus. Le d20 de l'app, ou tes propres dés.
 */
function JetAction({
  phrase: ph,
  verbe,
  jet,
  heros,
  eq,
  onResultat,
  onAnnuler,
}: {
  phrase: string;
  verbe: Verbe | 'desamorcer' | 'enjamber';
  jet: { quoi: string; dd: number };
  heros: Heros[];
  eq: Equipement;
  onResultat: (reussi: boolean, total?: number) => void;
  onAnnuler: () => void;
}) {
  const [quoi, setQuoi] = useState(jet.quoi);
  const vals = heros.map((h) => calculer(h));
  /** Le bonus d'un héros pour ce jet ; les outils de voleur ajoutent la maîtrise du Roublard. */
  const bonusDe = (k: number) => {
    const h = heros[k]!;
    const v = vals[k]!;
    const outils = quoi === 'dex' && (verbe === 'desamorcer' || verbe === 'ouvrir') && eq.outils && h.classe === 'roublard' ? v.maitrise : 0;
    return modJet(quoi, v) + outils;
  };
  const meilleur = heros.length ? heros.map((_, k) => k).reduce((a, k) => (bonusDe(k) > bonusDe(a) ? k : a), 0) : -1;
  const [choisi, setChoisi] = useState<number>();
  const qui = choisi ?? meilleur;
  const conseil = modeDuJet(quoi, verbe, eq);
  const [mode, setMode] = useState<Mode>();
  const m = mode ?? conseil.mode;
  const [bonus, setBonus] = useState(0);
  const [lance, setLance] = useState<{ total: number; ok: boolean }>();
  const h = heros[qui];
  const base_ = h ? bonusDe(qui) : 0;
  const mod = base_ + bonus;
  const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
  const outilsRoublard = h && quoi === 'dex' && (verbe === 'desamorcer' || verbe === 'ouvrir') && eq.outils && h.classe === 'roublard';
  return (
    <div class="carte jet-action">
      <p class="recit-phrase">&gt; {ph.toUpperCase()}</p>
      <p class="meteo-titre">
        {nomJet(quoi)} DD {jet.dd}
      </p>
      <select
        class="saisie"
        aria-label="Tenter une autre compétence"
        value={quoi}
        onChange={(e) => {
          setQuoi((e.target as HTMLSelectElement).value);
          setChoisi(undefined);
          setMode(undefined);
          setLance(undefined);
        }}
      >
        {QUOI_JETS.map((q) => (
          <option key={q.quoi} value={q.quoi}>
            {q.quoi === jet.quoi ? `${q.nom} (proposé)` : q.nom}
          </option>
        ))}
      </select>
      {heros.length > 1 && (
        <div class="univers-filtre">
          {heros.map((x, k) => (
            <button key={x.id} class={k === qui ? 'puce actif' : 'puce'} onClick={() => setChoisi(k)}>
              {x.nom} {signe(bonusDe(k))}
              {k === meilleur ? ' ★' : ''}
            </button>
          ))}
        </div>
      )}
      <div class="univers-filtre">
        {(Object.keys(NOMS_MODES) as Mode[]).map((k) => (
          <button key={k} class={m === k ? 'puce actif' : 'puce'} onClick={() => setMode(k)}>
            {NOMS_MODES[k]}
          </button>
        ))}
      </div>
      {conseil.raison && (
        <p class="contexte">
          {NOMS_MODES[conseil.mode]} : {conseil.raison}.
        </p>
      )}
      <div class="compteur-bonus">
        <span>
          {h ? `${h.nom} ${signe(base_)}` : 'Modificateur'}
          {outilsRoublard ? ' (outils de voleur)' : ''}
          {bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = <strong>{signe(mod)}</strong>
        </span>
        <span class="rangee">
          <button class="choix" aria-label="Malus" onClick={() => setBonus((x) => x - 1)}>
            −
          </button>
          <button class="choix" aria-label="Bonus" onClick={() => setBonus((x) => x + 1)}>
            +
          </button>
        </span>
      </div>
      {lance && (
        <p class={lance.ok ? 'resultat-jet reussi' : 'resultat-jet rate'}>
          {lance.total} contre DD {jet.dd} : {lance.ok ? 'réussi' : 'raté'}
        </p>
      )}
      {!lance ? (
        <>
          <Bouton
            icone="des"
            onClick={() => {
              choisirMode(m);
              const l = jeterD20(`${h ? `${h.nom} · ` : ''}${ph} : ${nomJet(quoi)} DD ${jet.dd}`, mod);
              setLance({ total: l.total, ok: l.total >= jet.dd });
            }}
          >
            Lancer le d20
          </Bouton>
          <p class="contexte">Avec tes propres dés :</p>
          <div class="rangee">
            <Bouton discret onClick={() => onResultat(true)}>
              Réussi
            </Bouton>
            <Bouton discret onClick={() => onResultat(false)}>
              Raté
            </Bouton>
            <Bouton discret onClick={onAnnuler}>
              Renoncer
            </Bouton>
          </div>
        </>
      ) : (
        <Bouton onClick={() => onResultat(lance.ok, lance.total)}>La suite</Bouton>
      )}
    </div>
  );
}

const CARAC_PIEGE: Record<Piege['carac'], Carac> = { Dextérité: 'dex', Constitution: 'con', Force: 'for', Sagesse: 'sag' };

/**
 * Un piège qui se déclenche : il vise le héros de tête (ou un autre). Son jet de sauvegarde (son JS,
 * plus bonus ou malus), puis les dégâts : entiers, ou la moitié en cas de réussite, retirés de ses PV.
 */
function PiegeDeclenche({ p, heros, tete, onFini }: { p: Piege; heros: Heros[]; tete: Heros | undefined; onFini: (bilan?: string) => void }) {
  const [id, setId] = useState(tete?.id);
  const [bonus, setBonus] = useState(0);
  const [sauve, setSauve] = useState<boolean>();
  const [degats, setDegats] = useState<number>();
  const [saisie, setSaisie] = useState('');
  const h = heros.find((x) => x.id === id) ?? heros[0];
  const js = h ? calculer(h).js[CARAC_PIEGE[p.carac]] : 0;
  const mod = js + bonus;
  const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
  const subis = degats === undefined ? undefined : sauve ? Math.floor(degats / 2) : degats;
  const appliquer = async () => {
    if (!h || subis === undefined) return onFini();
    const apres = await changerPv(base, h.id, -subis);
    onFini(`${h.nom} perd ${subis} PV${apres && apres.pv.actuels < 1 ? ' et s’effondre' : ''}`);
  };
  return (
    <div class="carte jet-action">
      <p class="meteo-titre">Piège : {p.nom}</p>
      <p class="presage">{p.texte}</p>
      <p>
        Jet de sauvegarde de {p.carac} DD {p.dd} ; sinon {p.degats} dégâts {p.type}, la moitié en cas de réussite.
      </p>
      {heros.length > 1 && (
        <div class="univers-filtre">
          {heros.map((x) => (
            <button key={x.id} class={x.id === h?.id ? 'puce actif' : 'puce'} onClick={() => setId(x.id)}>
              {x.id === tete?.id ? '★ ' : ''}
              {x.nom}
            </button>
          ))}
        </div>
      )}
      {sauve === undefined ? (
        <>
          <div class="compteur-bonus">
            <span>
              {h ? `${h.nom}, JS ${p.carac} ${signe(js)}` : 'Modificateur'}
              {bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = <strong>{signe(mod)}</strong>
            </span>
            <span class="rangee">
              <button class="choix" aria-label="Malus" onClick={() => setBonus((x) => x - 1)}>
                −
              </button>
              <button class="choix" aria-label="Bonus" onClick={() => setBonus((x) => x + 1)}>
                +
              </button>
            </span>
          </div>
          <Bouton
            icone="des"
            onClick={() => {
              const l = jeterD20(`${h ? `${h.nom} · ` : ''}JS ${p.carac} DD ${p.dd}`, mod);
              setSauve(l.total >= p.dd);
            }}
          >
            Le jet de sauvegarde
          </Bouton>
          <div class="rangee">
            <Bouton discret onClick={() => setSauve(true)}>
              Réussi
            </Bouton>
            <Bouton discret onClick={() => setSauve(false)}>
              Raté
            </Bouton>
          </div>
        </>
      ) : (
        <>
          <p class={sauve ? 'resultat-jet reussi' : 'resultat-jet rate'}>{sauve ? 'Sauvegarde réussie : la moitié des dégâts.' : 'Sauvegarde ratée : tous les dégâts.'}</p>
          {degats === undefined ? (
            <>
              <Bouton icone="des" onClick={() => setDegats(jeterFormule(`${p.nom} : dégâts ${p.type}`, p.degats).total)}>
                Les dégâts ({p.degats})
              </Bouton>
              <div class="rangee">
                <input
                  class="saisie"
                  type="number"
                  min={0}
                  placeholder="Tes dés : le total"
                  value={saisie}
                  onInput={(e) => setSaisie((e.target as HTMLInputElement).value)}
                />
                <Bouton discret onClick={() => saisie !== '' && setDegats(Math.max(0, Number(saisie) || 0))}>
                  Valider
                </Bouton>
              </div>
            </>
          ) : (
            <Bouton onClick={() => void appliquer()}>{h ? `${h.nom} perd ${subis} PV` : `${subis} dégâts : continuer`}</Bouton>
          )}
        </>
      )}
      <Bouton discret onClick={() => onFini()}>
        Ignorer
      </Bouton>
    </div>
  );
}

/** Une créature précise, nommée dans l'éditeur (recherche tolérante sur le nom). */
function rencontreNommee(b: Bestiaire, nom: string): Rencontre | undefined {
  const k = cleNom(nom);
  const c = b.creatures.find((x) => cleNom(x.nom) === k) ?? b.creatures.find((x) => cleNom(x.nom).includes(k));
  if (!c) return undefined;
  return { creature: c, nombre: 1, xp: c.xp, difficulte: 'moderee', signe: signeDe(c, Math.random) };
}

/** L'adversaire, au fond du couloir : son portrait s'il en a un, sinon son nom en lettres vertes. */
function Adversaire({ r }: { r: Rencontre }) {
  const [lien, setLien] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    void lirePortrait(base, r.creature.id).then((p) => {
      if (!p) return;
      u = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
      setLien(u);
    });
    return () => u && URL.revokeObjectURL(u);
  }, [r.creature.id]);
  return (
    <div class="adversaire" aria-hidden="true">
      {lien && <img src={lien} alt="" />}
      <span>
        {r.nombre > 1 ? `${r.nombre} × ` : ''}
        {r.creature.nom.toUpperCase()}
      </span>
    </div>
  );
}

/** Une rencontre à la mesure de la Compagnie : les habitants des souterrains, ou ceux d'un univers ; 5.9 : de la plage de FP du donjon. */
function rencontre(b: Bestiaire & { univers: Univers[] }, d: Donjon, niveaux: number[]): Rencontre | undefined {
  return rencontreDuDonjon(b, d, niveaux, Math.random);
}

/** 5.9 : la plage de FP des monstres errants (FP min, FP max), ou « à la mesure de la Compagnie ». */
function ChoixPeuplement({ valeur, onChange }: { valeur: Peuplement | undefined; onChange: (p: Peuplement | undefined) => void }) {
  const p = valeur ?? { fpMin: '1/4' as Fp, fpMax: '2' as Fp };
  const changer = (k: 'fpMin' | 'fpMax', v: Fp) => {
    const n = { ...p, [k]: v };
    // Le minimum ne dépasse jamais le maximum.
    if (valeurFp(n.fpMin) > valeurFp(n.fpMax)) {
      if (k === 'fpMin') n.fpMax = v;
      else n.fpMin = v;
    }
    onChange(n);
  };
  const choix = (k: 'fpMin' | 'fpMax') => (
    <label class="champ">
      {k === 'fpMin' ? 'FP minimum' : 'FP maximum'}
      <select class="saisie" value={p[k]} onChange={(e) => changer(k, (e.target as HTMLSelectElement).value as Fp)}>
        {FPS.map((f) => (
          <option key={f} value={f}>
            FP {libelleFp(f)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div class="peuplement">
      <label class="case">
        <input type="checkbox" checked={!!valeur} onChange={(e) => onChange((e.target as HTMLInputElement).checked ? p : undefined)} />
        Peupler : les monstres errants viennent d’une plage de FP
      </label>
      {valeur ? (
        <div class="rangee">
          {choix('fpMin')}
          {choix('fpMax')}
        </div>
      ) : (
        <p class="contexte">Sans peuplement, les monstres sont à la mesure de la Compagnie.</p>
      )}
    </div>
  );
}

/** 5.9 : peupler un donjon de la liste ; s'il l'est déjà, on le dit et on demande avant d'écraser. */
function Peupler({ d, onFini }: { d: Donjon; onFini: () => void }) {
  const [p, setP] = useState<Peuplement | undefined>(d.peuplement);
  const [confirmer, setConfirmer] = useState(false);
  const garder = async () => {
    const { peuplement: _, ...reste } = d;
    await enregistrerDonjon(base, p ? { ...reste, peuplement: p } : reste);
    onFini();
  };
  const change = JSON.stringify(p) !== JSON.stringify(d.peuplement);
  return (
    <div class="carte info">
      {d.peuplement && <p>Ce donjon est déjà peuplé : {textePeuplement(d.peuplement)}.</p>}
      <ChoixPeuplement
        valeur={p}
        onChange={(n) => {
          setP(n);
          setConfirmer(false);
        }}
      />
      {confirmer ? (
        <>
          <p>
            Remplacer {textePeuplement(d.peuplement!)} par {p ? textePeuplement(p) : 'des monstres à la mesure de la Compagnie'} ?
          </p>
          <div class="rangee">
            <Bouton onClick={() => void garder()}>Oui, remplacer</Bouton>
            <Bouton discret onClick={() => setConfirmer(false)}>
              Non
            </Bouton>
          </div>
        </>
      ) : (
        <div class="rangee">
          <Bouton desactive={!change} onClick={() => (d.peuplement ? setConfirmer(true) : void garder())}>
            {d.peuplement ? 'Remplacer le peuplement' : 'Peupler'}
          </Bouton>
          <Bouton discret onClick={onFini}>
            Annuler
          </Bouton>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- l'éditeur

const PINCEAUX: { c: Case; nom: string }[] = [
  { c: '#', nom: 'Mur' },
  { c: '.', nom: 'Couloir' },
  { c: 'C', nom: 'Coffre' },
  { c: 'T', nom: 'Piège' },
  { c: 'S', nom: 'Escalier' },
  { c: 'E', nom: 'Échelle' },
  { c: 'P', nom: 'Passage secret' },
  { c: 'D', nom: 'Entrée' },
];
const CLASSES_CASES: Record<Case, string> = { '#': 'mur', '.': 'sol', C: 'coffre', T: 'piege', S: 'escalier', D: 'depart', E: 'echelle', P: 'secret' };
const SIGNES_CASES: Partial<Record<Case, string>> = { C: '◈', T: '✕', S: '≡', D: '★', E: '⇅', P: '?' };
const deux = (n: number) => String(n).padStart(2, '0');

function Editeur({ initial, onFini }: { initial: Donjon; onFini: (d?: Donjon) => void }) {
  const [d, setD] = useState<Donjon>(initial);
  const [pinceau, setPinceau] = useState<Case | 'declencheur'>('#');
  const [z, setZ] = useState(0);
  const [pointee, setPointee] = useState<{ x: number; y: number }>();
  const [edite, setEdite] = useState<Declencheur>();
  /** 5.6 : les lieux du carnet, pour « sous quel lieu ? » ; 5.7 : un lieu par entrée. */
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const portes = portesDe(d);
  const ou = (i: number) => {
    const plan = d.largeur * d.hauteur;
    // Comme en jeu : « Pos 07/01 », colonne puis ligne.
    const deux = (k: number) => String(k).padStart(2, '0');
    const pos = `Pos ${deux((i % plan) % d.largeur)}/${deux(Math.floor((i % plan) / d.largeur))}`;
    return n > 1 ? `${pos} · Niv ${Math.floor(i / plan) + 1}` : pos;
  };
  /** Un lieu ne mène qu'à une entrée : le choisir ici le retire des autres. */
  const lierPorte = (i: number, lieuId: string) => {
    const p = Object.fromEntries(portes.flatMap((x) => (x.lieuId && x.i !== i && x.lieuId !== lieuId ? [[x.i, x.lieuId]] : [])));
    if (lieuId) p[i] = lieuId;
    const { lieuId: _, ...reste } = d;
    setD({ ...reste, portes: p });
  };
  useEffect(() => {
    void listerLieux(base).then((l) => setLieux([...l].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))));
  }, []);
  const peint = useRef(false);
  const n = nbNiveaux(d);
  const plan = d.largeur * d.hauteur;
  const decls = d.declencheurs ?? [];
  const c = Math.max(10, Math.min(24, Math.floor(340 / d.largeur)));
  const sous = (e: PointerEvent) => {
    const svg = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = Math.floor(((e.clientX - svg.left) / svg.width) * d.largeur);
    const y = Math.floor(((e.clientY - svg.top) / svg.height) * d.hauteur);
    if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur) return;
    setPointee({ x, y });
    if (pinceau !== 'declencheur') setD((v) => ({ ...v, cases: poserCase(v, x, y, pinceau, z) }));
  };
  const ici = pointee ? decls.filter((t) => t.x === pointee.x && t.y === pointee.y && t.z === z) : [];
  const ranger = (t: Declencheur) => setD((v) => ({ ...v, declencheurs: [...(v.declencheurs ?? []).filter((x) => x.id !== t.id), t] }));
  const enlever = (id: string) => setD((v) => ({ ...v, declencheurs: (v.declencheurs ?? []).filter((x) => x.id !== id) }));

  if (edite)
    return (
      <FormDeclencheur
        d={d}
        initial={edite}
        onFini={(t) => {
          if (t) ranger(t);
          setEdite(undefined);
        }}
        onEffacer={() => {
          enlever(edite.id);
          setEdite(undefined);
        }}
      />
    );

  return (
    <section class="ecran donjon">
      <h1>Dessiner un donjon</h1>
      <input class="saisie" value={d.nom} aria-label="Nom du donjon" onInput={(e) => setD({ ...d, nom: (e.target as HTMLInputElement).value })} />
      {initial.peuplement && <p class="contexte">Ce donjon est déjà peuplé : {textePeuplement(initial.peuplement)}. Le changer ici le remplace.</p>}
      <ChoixPeuplement
        valeur={d.peuplement}
        onChange={(p) => {
          const { peuplement: _, ...reste } = d;
          setD(p ? { ...reste, peuplement: p } : reste);
        }}
      />
      {lieux.length > 0 && (
        <div class="bloc">
          {portes.map((p) => (
            <label key={p.i} class="champ">
              {portes.length > 1 ? `Entrée ${p.n} (${ou(p.i)}) mène à` : 'Sous quel lieu ?'}
              <select class="saisie" value={p.lieuId ?? ''} onChange={(e) => lierPorte(p.i, (e.target as HTMLSelectElement).value)}>
                <option value="">{portes.length > 1 ? 'aucun lieu' : 'aucun (dans la liste des donjons)'}</option>
                {lieux.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nom}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <div class="univers-filtre niveaux-editeur">
        {Array.from({ length: n }, (_, k) => (
          <button key={k} class={z === k ? 'puce actif' : 'puce'} onClick={() => setZ(k)}>
            Niveau {k + 1}
          </button>
        ))}
        {n < 9 && (
          <button
            class="puce"
            onClick={() => {
              setD({ ...d, cases: ajouterNiveau(d) });
              setZ(n);
            }}
          >
            + Niveau
          </button>
        )}
        {n > 1 && (
          <button
            class="puce"
            onClick={() => {
              if (!confirm(`Retirer le niveau ${n} et tout ce qu’il contient ?`)) return;
              setD({ ...d, cases: retirerNiveau(d), declencheurs: decls.filter((t) => t.z < n - 1) });
              setZ(Math.min(z, n - 2));
            }}
          >
            − Niveau {n}
          </button>
        )}
      </div>
      <div class="univers-filtre">
        {PINCEAUX.map((p) => (
          <button key={p.c} class={pinceau === p.c ? 'puce actif' : 'puce'} onClick={() => setPinceau(p.c)}>
            {SIGNES_CASES[p.c] ? `${SIGNES_CASES[p.c]} ` : ''}
            {p.nom}
          </button>
        ))}
        <button class={pinceau === 'declencheur' ? 'puce actif' : 'puce'} onClick={() => setPinceau('declencheur')}>
          ! Déclencheur
        </button>
      </div>
      <p class="contexte">
        {pinceau === 'declencheur'
          ? 'Touche la case où le héros devra se tenir.'
          : 'Touche ou glisse sur les cases. Les bords restent des murs. Une ou plusieurs entrées, chacune peut mener à un lieu. Une échelle relie deux niveaux à la même place : pose-la sur les deux.'}
      </p>
      <svg
        class="editeur-donjon"
        viewBox={`0 0 ${d.largeur * c} ${d.hauteur * c}`}
        onPointerDown={(e) => {
          peint.current = pinceau !== 'declencheur';
          (e.currentTarget as SVGSVGElement).setPointerCapture?.(e.pointerId);
          sous(e);
        }}
        onPointerMove={(e) => peint.current && sous(e)}
        onPointerUp={() => (peint.current = false)}
      >
        {[...d.cases.slice(z * plan, (z + 1) * plan)].map((k, i) => {
          const x = i % d.largeur;
          const y = Math.floor(i / d.largeur);
          // Ce qui est au-dessus ou dessous, à la même place : pour aligner échelles et escaliers.
          const voisin = [z - 1, z + 1].some((zz) => zz >= 0 && zz < n && ['E', 'S'].includes(d.cases[zz * plan + i]!));
          const marque = decls.some((t) => t.x === x && t.y === y && t.z === z);
          return (
            <g key={i}>
              <rect x={x * c} y={y * c} width={c} height={c} class={`ed-${CLASSES_CASES[k as Case]}${pointee?.x === x && pointee.y === y ? ' ed-pointee' : ''}`} />
              {SIGNES_CASES[k as Case] ? (
                <text x={x * c + c / 2} y={y * c + c * 0.72} font-size={c * 0.6} text-anchor="middle">
                  {SIGNES_CASES[k as Case]}
                </text>
              ) : (
                voisin && (
                  <text x={x * c + c / 2} y={y * c + c * 0.72} font-size={c * 0.6} text-anchor="middle" class="ed-fantome">
                    ⇅
                  </text>
                )
              )}
              {marque && (
                <text x={x * c + c * 0.82} y={y * c + c * 0.38} font-size={c * 0.42} text-anchor="middle" class="ed-declencheur">
                  !
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {pointee && (
        <p class="hud-editeur">
          Pos {deux(pointee.x)}/{deux(pointee.y)}
          {n > 1 ? ` · Niv ${z + 1}` : ''}
        </p>
      )}

      {pinceau === 'declencheur' && pointee && (
        <div class="carte">
          <p class="meteo-titre">
            Déclencheurs en {deux(pointee.x)}/{deux(pointee.y)}
            {n > 1 ? `, niveau ${z + 1}` : ''}
          </p>
          {ici.length ? (
            <div class="bloc">
              {ici.map((t) => (
                <button key={t.id} class="ligne" onClick={() => setEdite(t)}>
                  <span class="ligne-texte">
                    <span class="ligne-resume">{resumeDeclencheur(t, { caps: NOMS_CAPS })}</span>
                    {t.reussite.texte && <span class="ligne-joueur">« {t.reussite.texte} »</span>}
                  </span>
                  <span class="ligne-heure">✎</span>
                </button>
              ))}
            </div>
          ) : (
            <p class="contexte">Aucun ici.</p>
          )}
          <Bouton icone="ajouter" onClick={() => setEdite(nouveauDeclencheur(pointee.x, pointee.y, z))}>
            Nouveau déclencheur
          </Bouton>
        </div>
      )}
      {decls.length > 0 && pinceau !== 'declencheur' && (
        <p class="contexte">
          {decls.length} déclencheur{decls.length > 1 ? 's' : ''} (marqués « ! » sur la grille).
        </p>
      )}

      <div class="rangee">
        <Bouton
          onClick={() => {
            if (!/[.D]/.test(d.cases)) return;
            const grille = { largeur: d.largeur, hauteur: d.hauteur, cases: d.cases };
            const x = nouveauDonjon(grille, d.nom.trim() || 'Donjon sans nom', d.origine === 'csv' ? 'csv' : 'dessin', {
              ...(d.universId ? { universId: d.universId } : {}),
              portes: Object.fromEntries(portes.flatMap((p) => (p.lieuId ? [[p.i, p.lieuId]] : []))),
              ...(decls.length ? { declencheurs: decls } : {}),
            });
            onFini({ ...x, id: initial.id, creeLe: initial.creeLe, ...(d.peuplement ? { peuplement: d.peuplement } : {}) });
          }}
        >
          Enregistrer
        </Bouton>
        <Bouton discret onClick={() => onFini()}>
          Annuler
        </Bouton>
      </div>
    </section>
  );
}

/** Une issue (réussite ou échec) : le texte, puis l'effet et son détail. */
function ChampIssue({ d, titre, issue, onChange }: { d: Donjon; titre: string; issue: Issue; onChange: (i: Issue) => void }) {
  const e = issue.effet;
  const secrets = passagesSecrets(d);
  const effet = (t: Effet['type']): Effet => (t === 'objet' ? { type: 'objet', nom: '' } : ({ type: t } as Effet));
  return (
    <fieldset class="issue-declencheur">
      <legend>{titre}</legend>
      <label class="champ-titre" for={`effet-${titre}`}>
        Ce qui arrive
      </label>
      <select id={`effet-${titre}`} class="saisie" value={e.type} onChange={(ev) => onChange({ ...issue, effet: effet((ev.target as HTMLSelectElement).value as Effet['type']) })}>
        {(Object.keys(NOMS_EFFETS) as Effet['type'][]).map((k) => (
          <option key={k} value={k}>
            {NOMS_EFFETS[k]}
          </option>
        ))}
      </select>
      {e.type === 'ouvrir' && (
        <select
          class="saisie"
          aria-label="Quel passage secret"
          value={e.cible === undefined ? '' : String(e.cible)}
          onChange={(ev) => {
            const v = (ev.target as HTMLSelectElement).value;
            onChange({ ...issue, effet: v ? { type: 'ouvrir', cible: Number(v) } : { type: 'ouvrir' } });
          }}
        >
          <option value="">Le passage secret le plus proche</option>
          {secrets.map((p) => (
            <option key={p.i} value={p.i}>
              Passage en {deux(p.x)}/{deux(p.y)}
              {nbNiveaux(d) > 1 ? `, niveau ${p.z + 1}` : ''}
            </option>
          ))}
        </select>
      )}
      {e.type === 'ouvrir' && !secrets.length && <p class="contexte">Pose d’abord un « ? Passage secret » sur la grille.</p>}
      {e.type === 'objet' && (
        <input class="saisie" placeholder="L’objet (une clé de fer, un parchemin…)" value={e.nom} onInput={(ev) => onChange({ ...issue, effet: { type: 'objet', nom: (ev.target as HTMLInputElement).value } })} />
      )}
      {e.type === 'rencontre' && (
        <input
          class="saisie"
          placeholder="La créature (vide : au hasard)"
          value={e.creature ?? ''}
          onInput={(ev) => {
            const v = (ev.target as HTMLInputElement).value;
            onChange({ ...issue, effet: v ? { type: 'rencontre', creature: v } : { type: 'rencontre' } });
          }}
        />
      )}
      <label class="champ-titre" for={`texte-${titre}`}>
        Le texte
      </label>
      <textarea
        id={`texte-${titre}`}
        class="saisie"
        rows={3}
        placeholder="Ce que le héros voit, entend, ressent…"
        value={issue.texte ?? ''}
        onInput={(ev) => {
          const v = (ev.target as HTMLTextAreaElement).value;
          const { texte: _, ...reste } = issue;
          onChange(v ? { ...reste, texte: v } : reste);
        }}
      />
    </fieldset>
  );
}

function FormDeclencheur({ d, initial, onFini, onEffacer }: { d: Donjon; initial: Declencheur; onFini: (t?: Declencheur) => void; onEffacer: () => void }) {
  const [t, setT] = useState(initial);
  const neuf = !(d.declencheurs ?? []).some((x) => x.id === initial.id);
  const set = (m: Partial<Declencheur>) => setT((v) => ({ ...v, ...m }));
  return (
    <section class="ecran donjon form-declencheur">
      <h1>Un déclencheur</h1>
      <p class="contexte">
        En {deux(t.x)}/{deux(t.y)}
        {nbNiveaux(d) > 1 ? `, niveau ${t.z + 1}` : ''} : si le héros est là, dit cette phrase et passe le test, alors…
      </p>

      <p class="champ-titre">Face à</p>
      <div class="univers-filtre">
        <button class={t.cap === undefined ? 'puce actif' : 'puce'} onClick={() => setT(({ cap: _, ...v }) => v)}>
          N’importe où
        </button>
        {NOMS_CAPS.map((nom, k) => (
          <button key={nom} class={t.cap === k ? 'puce actif' : 'puce'} onClick={() => set({ cap: k as 0 | 1 | 2 | 3 })}>
            {nom}
          </button>
        ))}
      </div>

      <p class="champ-titre">Le verbe</p>
      <div class="univers-filtre">
        {VERBES.map((v) => (
          <button
            key={v.v}
            class={t.verbe === v.v ? 'puce actif' : 'puce'}
            // Un jet suit la compétence du verbe (on peut la changer ensuite).
            onClick={() => set({ verbe: v.v, ...(t.test.type === 'jet' ? { test: { ...t.test, quoi: COMPETENCE_VERBE[v.v] } } : {}) })}
          >
            {v.nom}
          </button>
        ))}
      </div>

      <label class="champ-titre" for="complement">
        Le complément
      </label>
      <select id="complement" class="saisie" value={t.complement} onChange={(e) => set({ complement: (e.target as HTMLSelectElement).value as Complement })}>
        {(Object.keys(NOMS_COMPLEMENTS) as Complement[]).map((k) => (
          <option key={k} value={k}>
            {NOMS_COMPLEMENTS[k]}
          </option>
        ))}
      </select>
      {t.complement === 'objet' && (
        <input class="saisie" placeholder="Lequel (vide : n’importe lequel)" value={t.objet ?? ''} onInput={(e) => {
          const v = (e.target as HTMLInputElement).value;
          setT(({ objet: _, ...x }) => (v ? { ...x, objet: v } : x));
        }} />
      )}
      <p class="recit-phrase">
        &gt; {NOMS_VERBES[t.verbe].toUpperCase()} {(t.complement === 'objet' ? t.objet || 'un objet du sac' : NOMS_COMPLEMENTS[t.complement]).toUpperCase()}
      </p>

      <p class="champ-titre">Le test (le résultat 1 ou 0)</p>
      <div class="univers-filtre">
        {(
          [
            ['aucun', 'Aucun : ça marche'],
            ['jet', 'Un jet de dé'],
            ['objet', 'Un objet possédé'],
          ] as const
        ).map(([k, nom]) => (
          <button
            key={k}
            class={t.test.type === k ? 'puce actif' : 'puce'}
            onClick={() => set({ test: k === 'aucun' ? { type: 'aucun' } : k === 'jet' ? { type: 'jet', quoi: COMPETENCE_VERBE[t.verbe], dd: 13 } : { type: 'objet', nom: '' } })}
          >
            {nom}
          </button>
        ))}
      </div>
      {t.test.type === 'jet' && (
        <div class="rangee">
          <select class="saisie" aria-label="Le jet" value={t.test.quoi} onChange={(e) => t.test.type === 'jet' && set({ test: { ...t.test, quoi: (e.target as HTMLSelectElement).value } })}>
            {QUOI_JETS.map((q) => (
              <option key={q.quoi} value={q.quoi}>
                {q.nom}
              </option>
            ))}
          </select>
          <label class="dd-declencheur">
            DD
            <input
              class="saisie"
              type="number"
              min={5}
              max={30}
              value={t.test.dd}
              onInput={(e) => t.test.type === 'jet' && set({ test: { ...t.test, dd: Math.max(1, Math.min(40, Number((e.target as HTMLInputElement).value) || 10)) } })}
            />
          </label>
        </div>
      )}
      {t.test.type === 'objet' && (
        <input class="saisie" placeholder="L’objet à avoir dans le sac (une clé…)" value={t.test.nom} onInput={(e) => set({ test: { type: 'objet', nom: (e.target as HTMLInputElement).value } })} />
      )}

      <ChampIssue d={d} titre={t.test.type === 'aucun' ? 'Alors' : 'Si c’est réussi (1)'} issue={t.reussite} onChange={(i) => set({ reussite: i })} />
      {t.test.type !== 'aucun' && (
        <ChampIssue d={d} titre="Si c’est raté (0)" issue={t.echec ?? { effet: { type: 'rien' } }} onChange={(i) => set({ echec: i })} />
      )}

      <label class="case">
        <input type="checkbox" checked={t.unique} onChange={(e) => set({ unique: (e.target as HTMLInputElement).checked })} />
        Une seule fois (après une réussite)
      </label>

      <div class="rangee">
        <Bouton onClick={() => onFini(t.test.type === 'aucun' ? (({ echec: _, ...x }) => x)(t) : t)}>Valider</Bouton>
        <Bouton discret onClick={() => onFini()}>
          Annuler
        </Bouton>
        {!neuf && (
          <Bouton discret icone="effacer" onClick={onEffacer}>
            Effacer
          </Bouton>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- la liste

type Vue = { type: 'liste' } | { type: 'jeu'; d: Donjon } | { type: 'editeur'; d: Donjon } | { type: 'sous-lieu'; libres: ChoixEntree[] };

export function EcranDonjons({ onTermine, lieu }: { onTermine: () => void; lieu?: { id: string; nom: string } }) {
  const [vue, setVue] = useState<Vue>({ type: 'liste' });
  const [liste, setListe] = useState<Donjon[]>();
  const [univers, setUnivers] = useState<Univers[]>([SRD]);
  const [choixUnivers, setChoixUnivers] = useState(SRD.id);
  const [taille, setTaille] = useState(1);
  const [plus, setPlus] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const fichier = useRef<HTMLInputElement>(null);

  const [lieux, setLieux] = useState<Lieu[]>([]);
  /** 5.9 : le donjon qu'on peuple. */
  const [peupler, setPeupler] = useState<string>();
  const recharger = async () => {
    setListe(await listerDonjons(base));
    setLieux(await listerLieux(base));
  };
  useEffect(() => {
    void recharger();
    void chargerBestiaireComplet(base).then((b) => setUnivers([SRD, ...b.univers.filter((u) => u.id !== SRD.id)]));
  }, []);
  // Arrivé par le badge Lieu : le donjon lié à ce lieu ; sinon (5.6) un des donjons libres, ou un neuf au hasard.
  const sousLeLieu = async (l: { id: string; nom: string }, choisi?: ChoixEntree) => {
    if (choisi) {
      await lierDonjon(base, choisi.d.id, l.id, choisi.porte.i);
      const lie = await donjonDuLieu(base, l.id);
      if (!lie) return;
      const d = await enregistrerDonjon(base, entrerPar(lie, l.id));
      await noterDonjon(base, `Donjon « ${d.nom} » : on descend.`, 'lieu');
      setVue({ type: 'jeu', d });
      return;
    }
    const d = nouveauDonjon(avecCaveau(genererDonjon(1, Math.random), Math.random), `Sous ${l.nom}`, 'hasard', { lieuId: l.id });
    await enregistrerDonjon(base, d);
    await noterDonjon(base, `Donjon « ${d.nom} » : on descend.`, 'lieu');
    setVue({ type: 'jeu', d });
  };
  useEffect(() => {
    if (!lieu) return;
    void (async () => {
      const deja = await donjonDuLieu(base, lieu.id);
      // 5.7 : on entre par la porte de ce lieu.
      if (deja) return setVue({ type: 'jeu', d: await enregistrerDonjon(base, entrerPar(deja, lieu.id)) });
      const libres = await donjonsLiables(base);
      if (libres.length) setVue({ type: 'sous-lieu', libres });
      else await sousLeLieu(lieu);
    })();
  }, [lieu?.id]);

  if (vue.type === 'jeu')
    return (
      <Partie
        key={vue.d.id}
        initial={vue.d}
        onSortir={() => {
          void recharger();
          setVue({ type: 'liste' });
        }}
      />
    );
  if (vue.type === 'sous-lieu' && lieu)
    return (
      <section class="ecran donjon">
        <h1>
          <Ico n="donjon" /> Sous {lieu.nom}
        </h1>
        <p class="contexte">Ce lieu n’a pas encore de donjon. Choisis un de tes donjons : il restera lié à {lieu.nom} et tu le retrouveras à chaque visite.</p>
        <div class="bloc">
          {vue.libres.map((c) => (
            <button key={`${c.d.id}|${c.porte.i}`} class="ligne" onClick={() => void sousLeLieu(lieu, c)}>
              <span class="ligne-texte">
                <span class="ligne-resume">{nomChoixEntree(c)}</span>
                <span class="ligne-joueur">
                  {NOMS_ORIGINES[c.d.origine]} · {c.d.largeur} × {c.d.hauteur} · étage {c.d.etage}
                </span>
              </span>
              <span class="ligne-heure">▶</span>
            </button>
          ))}
        </div>
        <Bouton icone="donjon" onClick={() => void sousLeLieu(lieu)}>
          Un donjon au hasard
        </Bouton>
        <Bouton discret icone="retour" onClick={onTermine}>
          Retour
        </Bouton>
      </section>
    );
  if (vue.type === 'editeur')
    return (
      <Editeur
        initial={vue.d}
        onFini={async (d) => {
          if (d) {
            await enregistrerDonjon(base, d);
            // 5.7 : les lieux choisis pour ses entrées quittent les autres donjons.
            await reserverLieux(base, d);
          }
          await recharger();
          setVue({ type: 'liste' });
        }}
      />
    );

  const creer = async () => {
    const d = nouveauDonjon(avecCaveau(genererDonjon(1, Math.random, [15, 23, 31][taille]), Math.random), choisir(NOMS_DONJONS, Math.random), 'hasard', { universId: choixUnivers });
    await enregistrerDonjon(base, d);
    await noterDonjon(base, `Donjon « ${d.nom} » : on descend.`, 'lieu');
    setVue({ type: 'jeu', d });
  };
  const importer = async (f: File) => {
    try {
      const g = lireCsv(await f.text());
      const d = nouveauDonjon(g, f.name.replace(/\.[^.]+$/, ''), 'csv', { universId: choixUnivers });
      await enregistrerDonjon(base, d);
      setErreur(undefined);
      await recharger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    }
  };
  const exporter = (d: Donjon) => {
    const url = URL.createObjectURL(new Blob([versCsv(d)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${d.nom}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const nomUnivers = (id?: string) => univers.find((u) => u.id === (id ?? SRD.id));

  return (
    <section class="ecran donjon">
      <h1>
        <Ico n="donjon" /> Donjons
      </h1>
      <p class="contexte">En fil de fer, à l’ancienne : on avance case par case. Les monstres, les coffres et les pièges passent par le Bestiaire, le Combat et l’inventaire.</p>

      <p class="champ-titre">Les monstres viennent de</p>
      <div class="univers-filtre">
        {univers.map((u) => (
          <button key={u.id} class={choixUnivers === u.id ? 'puce actif' : 'puce'} onClick={() => setChoixUnivers(u.id)}>
            <Pastille couleur={u.couleur} /> {u.id === SRD.id ? 'les souterrains (SRD)' : u.nom}
          </button>
        ))}
      </div>

      <div class="compte-creatures">
        <span>{liste?.length ?? 0} donjon{(liste?.length ?? 0) > 1 ? 's' : ''}</span>
        <button class={plus ? 'bouton discret actif' : 'bouton'} aria-label="Nouveau donjon" onClick={() => setPlus(!plus)}>
          {plus ? '×' : '+'}
        </button>
      </div>
      {plus && (
        <div class="propositions">
          <div class="proposition">
            <span class="proposition-titre">Au hasard</span>
            <span class="proposition-texte">Un labyrinthe neuf, avec ses salles, ses coffres, ses pièges, un escalier vers l’étage suivant… et peut-être un passage secret.</span>
            <div class="univers-filtre">
              {['Petit', 'Moyen', 'Grand'].map((t, i) => (
                <button key={t} class={taille === i ? 'puce actif' : 'puce'} onClick={() => setTaille(i)}>
                  {t}
                </button>
              ))}
            </div>
            <Bouton onClick={() => void creer()}>Descendre</Bouton>
          </div>
          <button class="proposition" onClick={() => fichier.current?.click()}>
            <span class="proposition-titre">Un fichier CSV</span>
            <span class="proposition-texte">Le format du PicoCalc : 0 couloir, 1 mur ; en plus, 2 coffre, 3 piège, 4 escalier, 5 entrée (une ou plusieurs), 6 échelle, 7 passage secret. Une ligne « --- » entre deux niveaux. Jusqu’à 100 × 100.</span>
          </button>
          <button class="proposition" onClick={() => setVue({ type: 'editeur', d: { ...nouveauDonjon(grilleVide(15, 15), 'Mon donjon', 'dessin'), universId: choixUnivers } })}>
            <span class="proposition-titre">Le dessiner</span>
            <span class="proposition-texte">Une grille de 15 × 15, sur un ou plusieurs niveaux : murs, couloirs, coffres, pièges, escaliers, échelles, passages secrets, et des déclencheurs pour le bouton Action.</span>
          </button>
          <input ref={fichier} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) void importer(f);
            (e.target as HTMLInputElement).value = '';
          }} />
        </div>
      )}
      {erreur && <p class="carte info">{erreur}</p>}

      <div class="bloc">
        {liste?.map((d) => (
          <div key={d.id} class="ligne-donjon">
            <span class="ligne-photo">
              <PortraitDe famille="donjon" cibleId={d.id} nom={d.nom} petit />
            </span>
            <button class="ligne" onClick={() => setVue({ type: 'jeu', d })}>
              <Pastille couleur={nomUnivers(d.universId)?.couleur ?? SRD.couleur} />
              <span class="ligne-texte">
                <span class="ligne-resume">{d.nom}</span>
                <span class="ligne-joueur">
                  {NOMS_ORIGINES[d.origine]} · {d.largeur} × {d.hauteur}
                  {nbNiveaux(d) > 1 && d.origine !== 'hasard' ? ` × ${nbNiveaux(d)} niveaux` : ''} · étage {d.etage}
                  {d.declencheurs?.length ? ` · ${d.declencheurs.length} déclencheur${d.declencheurs.length > 1 ? 's' : ''}` : ''}
                  {d.peuplement ? ` · peuplé ${textePeuplement(d.peuplement)}` : ''}
                  {lieuxDuDonjon(d).length ? ` · sous ${lieuxDuDonjon(d).map((id) => lieux.find((l) => l.id === id)?.nom ?? 'un lieu').join(', ')}` : ''}
                </span>
              </span>
              <span class="ligne-heure">▶</span>
            </button>
            <div class="rangee">
              {d.origine !== 'hasard' && (
                <Bouton discret icone="modifier" onClick={() => setVue({ type: 'editeur', d })}>
                  Modifier
                </Bouton>
              )}
              <Bouton discret icone="partager" onClick={() => exporter(d)}>
                CSV
              </Bouton>
              <Bouton discret icone="combat" onClick={() => setPeupler(peupler === d.id ? undefined : d.id)}>
                Peupler
              </Bouton>
              <Bouton
                discret
                icone="effacer"
                onClick={async () => {
                  if (!confirm(`Effacer « ${d.nom} » ?`)) return;
                  await effacerDonjon(base, d.id);
                  await recharger();
                }}
              >
                Effacer
              </Bouton>
            </div>
            {peupler === d.id && (
              <Peupler
                d={d}
                onFini={() => {
                  setPeupler(undefined);
                  void recharger();
                }}
              />
            )}
          </div>
        ))}
      </div>
      {liste?.length === 0 && <p class="contexte">Aucun donjon pour l’instant : touche « + ».</p>}
      <Bouton discret icone="retour" onClick={onTermine}>
        Retour
      </Bouton>
    </section>
  );
}

/** Pour le badge Lieu : ce lieu a-t-il un dessous à explorer ? */
export const aUnDessous = (type: string) => (LIEUX_DONJON as readonly string[]).includes(type);
