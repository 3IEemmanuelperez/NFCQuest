// 6.26 : la mélodie du générique, calculée. Aucun fichier de son : chaque note est une équation.
// - la flûte : une somme de sinus (les harmoniques), un vibrato qui s'installe, un souffle filtré ;
// - la harpe : l'algorithme de Karplus et Strong (un petit bruit qui tourne en rond et s'adoucit) ;
// - la clochette : deux sinus dont l'un fait trembler l'autre (synthèse FM) ;
// - le bourdon : une vielle lointaine, deux notes tenues ;
// - la salle : quatre échos et deux diffuseurs (la réverbération de Schroeder).
// Une seule boucle de seize mesures à trois temps, en ré dorien, qui se referme sans couture.

export const CADENCE = 32000;
const TEMPS = 60 / 84;
const MESURE = 3 * TEMPS;

/** Une note : son nom, et combien de temps elle dure (en temps). */
type Note = [string, number];

/** Le chant de la flûte : quatre phrases de quatre mesures. */
export const CHANT: Note[][] = [
  [['A4', 1], ['D5', 1.5], ['E5', 0.5]], [['E5', 2], ['C5', 1]], [['F5', 1], ['E5', 0.5], ['D5', 0.5], ['A4', 1]], [['B4', 0.5], ['C5', 0.5], ['A4', 2]],
  [['C5', 1], ['F5', 1.5], ['G5', 0.5]], [['E5', 2], ['G5', 1]], [['D5', 1], ['B4', 1], ['D5', 1]], [['E5', 3]],
  [['A5', 2], ['G5', 0.5], ['F5', 0.5]], [['G5', 2], ['E5', 1]], [['D5', 1], ['G5', 1.5], ['F5', 0.5]], [['E5', 0.5], ['F5', 0.5], ['D5', 2]],
  [['C5', 1], ['F5', 1], ['A5', 1]], [['G5', 1], ['E5', 1], ['C5', 1]], [['E5', 1.5], ['D5', 0.5], ['C5', 1]], [['D5', 3]],
];
/** Les accords, un par mesure : basse, quinte, octave, tierce au-dessus. */
const ACCORDS: Record<string, [string, string, string, string]> = {
  Dm: ['D3', 'A3', 'D4', 'F4'], C: ['C3', 'G3', 'C4', 'E4'], Am: ['A2', 'E3', 'A3', 'C4'], F: ['F3', 'C4', 'F4', 'A4'], G: ['G2', 'D3', 'G3', 'B3'],
};
export const SUITE = ['Dm', 'C', 'Dm', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Dm', 'F', 'C', 'Am', 'Dm'] as const;
/** La seconde flûte, plus grave, ne répond que dans la seconde moitié : une note par mesure. */
const REPONSE = ['', '', '', '', '', '', '', '', 'C5', 'C5', 'B4', 'A4', 'A4', 'G4', 'A4', 'A4'];
/** Quelques clochettes : [mesure, temps, note]. */
const CLOCHETTES: [number, number, string][] = [[0, 0, 'D6'], [3, 1, 'A5'], [7, 1, 'E6'], [7, 2, 'A5'], [11, 1, 'D6'], [15, 1, 'A5'], [15, 2, 'D6']];

export const DUREE_BOUCLE = CHANT.length * MESURE;

const DEMI_TONS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Le tempérament égal : chaque demi-ton multiplie la fréquence par la racine douzième de 2. */
export function frequence(nom: string): number {
  // 6.30 : les altérations (« F#4 », « Bb3 ») ; sans elles, comme avant.
  const alt = nom[1] === '#' ? 1 : nom[1] === 'b' ? -1 : 0;
  return 440 * 2 ** ((DEMI_TONS[nom[0]!]! + alt - 9) / 12 + Number(nom.slice(alt ? 2 : 1)) - 4);
}

export interface Son {
  gauche: Float32Array;
  droite: Float32Array;
}

function hasard(n: number) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return n / 2147483648;
  };
}

/** Écrit une voix dans la boucle ; ce qui dépasse la fin revient au début. */
type Poser = (debut: number, duree: number, volume: number, place: number, voix: (t: number) => number) => void;

function poseur(son: Son, tourne: boolean): Poser {
  const n = son.gauche.length;
  return (debut, duree, volume, place, voix) => {
    const g = volume * Math.cos(((place + 1) * Math.PI) / 4);
    const d = volume * Math.sin(((place + 1) * Math.PI) / 4);
    const i0 = Math.round(debut * CADENCE);
    const m = Math.floor(duree * CADENCE);
    for (let k = 0; k < m; k++) {
      let i = i0 + k;
      if (i >= n) {
        if (!tourne) return;
        i %= n;
      }
      const v = voix(k / CADENCE);
      son.gauche[i]! += v * g;
      son.droite[i]! += v * d;
    }
  };
}

const PI2 = 2 * Math.PI;

export function flute(f: number, duree: number, graine: number, douceur: number) {
  const r = hasard(graine);
  let phase = r() * 0.5;
  let s1 = 0, s2 = 0;
  // Le souffle : un bruit qui ne garde que ce qui entoure la note (un résonateur à deux pôles).
  const serre = 0.985;
  const a1 = 2 * serre * Math.cos((PI2 * f * 2) / CADENCE), a2 = -serre * serre;
  return (t: number) => {
    const vibrato = Math.min(1, Math.max(0, (t - 0.25) / 0.6));
    const onde = Math.sin(PI2 * 4.9 * t);
    phase += (PI2 * f * (1 + 0.0035 * vibrato * onde - 0.012 * Math.exp(-t * 45))) / CADENCE;
    const souffle = r() * 0.03 + a1 * s1 + a2 * s2;
    s2 = s1;
    s1 = souffle;
    const attaque = 1 - Math.exp(-t * 28);
    const reste = duree - t;
    const env = attaque * (reste < 0.14 ? Math.max(0, reste / 0.14) ** 1.5 : 1) * (1 + 0.07 * vibrato * onde) * (0.86 + 0.14 * Math.min(1, t * 2));
    const e = 1 - douceur;
    const corps = Math.sin(phase) + 0.3 * e * Math.sin(2 * phase + 0.4) + 0.13 * e * Math.sin(3 * phase + 1.1) + 0.04 * e * Math.sin(4 * phase);
    return env * (corps * 0.72 + souffle * (0.1 + 0.35 * Math.exp(-t * 16)));
  };
}

export function harpe(f: number, graine: number) {
  const r = hasard(graine);
  // La corde : une période exacte, retards entier et fractionnaire (passe-tout) pour rester juste.
  const periode = CADENCE / f - 0.5;
  const n = Math.floor(periode - 0.2);
  const frac = periode - n;
  const c = (1 - frac) / (1 + frac);
  const corde = new Float32Array(n);
  let lisse = 0, moyenne = 0;
  for (let i = 0; i < n; i++) {
    lisse += 0.42 * (r() - lisse);
    corde[i] = lisse;
    moyenne += lisse / n;
  }
  for (let i = 0; i < n; i++) corde[i]! -= moyenne;
  const garde = Math.min(0.9992, 0.001 ** (1 / (f * 3.2)));
  let i = 0, avant = 0, xp = 0, yp = 0;
  return (t: number) => {
    const y = corde[i]!;
    const x = garde * 0.5 * (y + avant);
    avant = y;
    const s = c * x + xp - c * yp;
    xp = x;
    yp = s;
    corde[i] = s;
    i = (i + 1) % n;
    return y * 2.2 * Math.min(1, t * 700);
  };
}

const clochette = (f: number) => (t: number) =>
  Math.exp(-t * 2.1) * Math.sin(PI2 * f * t + 1.3 * Math.exp(-t * 5) * Math.sin(PI2 * f * 3.5 * t)) * Math.min(1, t * 900);

/** Un bourdon qui respire : il entre et sort en douceur, d'une mesure à l'autre. */
const bourdon = (f: number, duree: number) => (t: number) => {
  const env = Math.sin(Math.PI * Math.min(1, t / duree)) ** 0.8;
  const w = PI2 * f * t;
  return env * (Math.sin(w) + 0.4 * Math.sin(2 * w + 0.15 * Math.sin(PI2 * 0.7 * t)) + 0.22 * Math.sin(3 * w) + 0.5 * Math.sin(w * 1.003));
};

/** La salle. Pour une boucle, on la parcourt deux fois : l'écho de la fin est déjà là au début. */
function salle(entree: Float32Array, decalage: number, tours: number): Float32Array {
  const peignes = [1116, 1277, 1422, 1617].map((x) => ({ m: new Float32Array(Math.round(((x + decalage) * CADENCE) / 44100)), i: 0, p: 0 }));
  const diffuseurs = [556, 225].map((x) => ({ m: new Float32Array(Math.round(((x + decalage) * CADENCE) / 44100)), i: 0 }));
  const sortie = new Float32Array(entree.length);
  for (let tour = 1; tour <= tours; tour++)
    for (let k = 0; k < entree.length; k++) {
      let s = 0;
      for (const c of peignes) {
        const y = c.m[c.i]!;
        c.p = y * 0.72 + c.p * 0.28;
        c.m[c.i] = entree[k]! + c.p * 0.82;
        c.i = (c.i + 1) % c.m.length;
        s += y;
      }
      s /= 4;
      for (const d of diffuseurs) {
        const y = d.m[d.i]!;
        d.m[d.i] = s + y * 0.5;
        d.i = (d.i + 1) % d.m.length;
        s = y - s * 0.5;
      }
      if (tour === tours) sortie[k] = s;
    }
  return sortie;
}

const vide = (duree: number): Son => ({ gauche: new Float32Array(Math.round(duree * CADENCE)), droite: new Float32Array(Math.round(duree * CADENCE)) });

/** La salle, puis le volume : la plus forte crête à 0,8, toujours. */
async function finir(son: Son, tours: number, pause: () => Promise<void>): Promise<Son> {
  const voies: Float32Array[] = [];
  for (const [voie, decalage] of [[son.gauche, 0], [son.droite, 23]] as const) {
    voies.push(salle(voie, decalage, tours));
    await pause();
  }
  let crete = 0;
  [son.gauche, son.droite].forEach((voie, n) => {
    const echo = voies[n]!;
    for (let k = 0; k < voie.length; k++) {
      voie[k]! += echo[k]! * 0.24;
      crete = Math.max(crete, Math.abs(voie[k]!));
    }
  });
  for (const voie of [son.gauche, son.droite]) for (let k = 0; k < voie.length; k++) voie[k]! *= 0.8 / (crete || 1);
  return son;
}

const suite = () => Promise.resolve();

/** Compose la boucle. `pause` rend la main entre deux mesures, pour que l'image ne saccade pas. */
export async function composer(pause: () => Promise<void> = suite): Promise<Son> {
  const son = vide(DUREE_BOUCLE);
  const poser = poseur(son, true);
  for (let m = 0; m < CHANT.length; m++) {
    const debut = m * MESURE;
    let temps = 0;
    CHANT[m]!.forEach(([nom, duree], i) => {
      // Chaque note déborde un peu sur la suivante (on lie), sauf en fin de phrase : on respire.
      const respire = m % 4 === 3 && i === CHANT[m]!.length - 1;
      const s = respire ? (duree - 0.5) * TEMPS : duree * TEMPS + 0.05;
      poser(debut + temps * TEMPS, s, 0.34, -0.12, flute(frequence(nom), s, m * 17 + i + 1, 0));
      temps += duree;
    });
    if (REPONSE[m]) poser(debut, MESURE, 0.13, 0.45, flute(frequence(REPONSE[m]!), MESURE, m + 900, 0.5));
    const accord = ACCORDS[SUITE[m]!]!;
    // La harpe monte et redescend, une note par demi-temps.
    [0, 1, 2, 3, 2, 1].forEach((n, i) => {
      poser(debut + (i * TEMPS) / 2 + (i % 2) * 0.012, 2.6, i ? 0.24 : 0.36, 0.3 - n * 0.2, harpe(frequence(accord[n]!), m * 31 + i + 7));
    });
    poser(debut, MESURE * 1.25, 0.03, -0.4, bourdon(frequence(accord[0]), MESURE * 1.25));
    poser(debut, MESURE * 1.25, 0.02, 0.4, bourdon(frequence(accord[1]), MESURE * 1.25));
    await pause();
  }
  for (const [m, t, nom] of CLOCHETTES) poser(m * MESURE + t * TEMPS, 2.2, 0.06, 0.6, clochette(frequence(nom)));
  return finir(son, 2, pause);
}

/** L'accord de « Fin » : une harpe égrenée, la flûte qui rentre chez elle, une clochette. */
export async function composerAdieu(duree = 9, pause: () => Promise<void> = suite): Promise<Son> {
  const son = vide(duree);
  const poser = poseur(son, false);
  ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'].forEach((nom, i) => poser(0.05 + i * 0.16, 7, 0.32, 0.5 - i * 0.2, harpe(frequence(nom), 70 + i)));
  poser(1.1, 4.6, 0.26, -0.12, flute(frequence('D5'), 4.6, 5, 0));
  poser(1.1, 4.2, 0.12, 0.45, flute(frequence('A4'), 4.2, 6, 0.5));
  poser(0.05, 7.5, 0.05, 0, bourdon(frequence('D3'), 7.5));
  poser(3.4, 3, 0.07, 0.6, clochette(frequence('D6')));
  return finir(son, 1, pause);
}

// ---------------------------------------------------------------- 6.30 : le chant du voyage

// Une seconde pièce, pour le paysage du voyage qu'on regarde sans rien toucher : un appel au départ.
// Ré mixolydien (le do bécarre des musiques de route), une marche à 6/8, la flûte qui s'élance par
// quintes et par octaves vers l'horizon, la harpe qui chemine, un tambour sur cadre qui marque le pas,
// le bourdon des vielles. Vingt-quatre mesures qui reviennent sur elles-mêmes, sans couture.

const CROCHE = 60 / 200;
const MESURE_VOYAGE = 6 * CROCHE;

/** Le chant, en croches (six par mesure) : trois phrases de huit mesures, la dernière qui s'envole. */
export const CHANT_VOYAGE: Note[][] = [
  [['A4', 1], ['D5', 2], ['E5', 1], ['F#5', 2]], [['G5', 3], ['E5', 2], ['C5', 1]], [['D5', 2], ['B4', 1], ['G4', 3]], [['A4', 6]],
  [['A4', 1], ['D5', 2], ['F#5', 1], ['A5', 2]], [['G5', 2], ['E5', 1], ['C5', 2], ['E5', 1]], [['B4', 3], ['E5', 2], ['G5', 1]], [['A5', 3], ['G5', 1], ['E5', 2]],
  [['D5', 2], ['B4', 1], ['D5', 2], ['G5', 1]], [['F#5', 3], ['A5', 3]], [['G5', 2], ['E5', 1], ['C5', 2], ['E5', 1]], [['D5', 6]],
  [['B4', 1], ['D5', 2], ['G5', 1], ['B5', 2]], [['A5', 3], ['F#5', 2], ['D5', 1]], [['E5', 2], ['C#5', 1], ['E5', 2], ['A5', 1]], [['F#5', 3], ['E5', 3]],
  [['D5', 2], ['F#5', 1], ['B5', 3]], [['A5', 2], ['G5', 1], ['D5', 3]], [['F#5', 2], ['A5', 1], ['D6', 3]], [['C#6', 2], ['B5', 1], ['A5', 3]],
  [['B5', 2], ['A5', 1], ['G5', 2], ['D5', 1]], [['E5', 2], ['G5', 1], ['C6', 3]], [['A5', 2], ['G5', 1], ['E5', 2], ['C#5', 1]], [['D5', 6]],
];
const ACCORDS_VOYAGE: Record<string, [string, string, string, string]> = {
  D: ['D3', 'A3', 'D4', 'F#4'], C: ['C3', 'G3', 'C4', 'E4'], G: ['G2', 'D3', 'G3', 'B3'], Em: ['E3', 'B3', 'E4', 'G4'], A: ['A2', 'E3', 'A3', 'C#4'], Bm: ['B2', 'F#3', 'B3', 'D4'],
};
export const SUITE_VOYAGE = ['D', 'C', 'G', 'D', 'D', 'C', 'Em', 'A', 'G', 'D', 'C', 'D', 'G', 'D', 'A', 'D', 'Bm', 'G', 'D', 'A', 'G', 'C', 'A', 'D'] as const;
/** La seconde flûte entre pour l'envol : une ligne qui monte, une note par mesure. */
const REPONSE_VOYAGE = [...Array(16).fill(''), 'F#4', 'G4', 'A4', 'A4', 'B4', 'C5', 'C#5', 'D5'];
const CLOCHETTES_VOYAGE: [number, number, string][] = [[0, 0, 'D6'], [7, 3, 'A5'], [11, 0, 'D6'], [15, 3, 'F#6'], [18, 3, 'D6'], [18, 4, 'A6'], [23, 0, 'D6']];

export const DUREE_VOYAGE = CHANT_VOYAGE.length * MESURE_VOYAGE;

/** Le tambour sur cadre : une peau grave qui tombe d'un ton et s'éteint vite, un frôlement de bruit. */
function tambour(graine: number, fort: number) {
  const r = hasard(graine);
  let phase = 0;
  return (t: number) => {
    const f = 62 + 46 * Math.exp(-t * 28);
    phase += (PI2 * f) / CADENCE;
    return fort * (Math.exp(-t * 11) * Math.sin(phase) + 0.25 * Math.exp(-t * 60) * (r() * 2 - 1)) * Math.min(1, t * 1500);
  };
}

export async function composerVoyage(pause: () => Promise<void> = suite): Promise<Son> {
  const son = vide(DUREE_VOYAGE);
  const poser = poseur(son, true);
  for (let m = 0; m < CHANT_VOYAGE.length; m++) {
    const debut = m * MESURE_VOYAGE;
    let croches = 0;
    CHANT_VOYAGE[m]!.forEach(([nom, duree], i) => {
      const respire = m % 4 === 3 && i === CHANT_VOYAGE[m]!.length - 1;
      const s = respire ? (duree - 1) * CROCHE : duree * CROCHE + 0.05;
      poser(debut + croches * CROCHE, s, 0.32, -0.15, flute(frequence(nom), s, m * 23 + i + 3, 0));
      croches += duree;
    });
    if (REPONSE_VOYAGE[m]) poser(debut, MESURE_VOYAGE, 0.14, 0.45, flute(frequence(REPONSE_VOYAGE[m]!), MESURE_VOYAGE, m + 700, 0.5));
    const accord = ACCORDS_VOYAGE[SUITE_VOYAGE[m]!]!;
    // La harpe chemine : six croches, qui montent et redescendent.
    [0, 1, 2, 3, 2, 1].forEach((n, i) => {
      poser(debut + i * CROCHE + (i % 2) * 0.01, 2.4, i ? 0.22 : 0.34, 0.3 - n * 0.2, harpe(frequence(accord[n]!), m * 37 + i + 11));
    });
    // Le pas : fort sur le premier temps, plus doux sur le second (et rien les quatre premières mesures).
    if (m >= 4) {
      poser(debut, 0.6, 0.2, -0.05, tambour(m * 3 + 1, 1));
      poser(debut + 3 * CROCHE, 0.5, 0.12, 0.05, tambour(m * 3 + 2, 1));
    }
    poser(debut, MESURE_VOYAGE * 1.25, 0.03, -0.4, bourdon(frequence(accord[0]), MESURE_VOYAGE * 1.25));
    poser(debut, MESURE_VOYAGE * 1.25, 0.02, 0.4, bourdon(frequence(accord[1]), MESURE_VOYAGE * 1.25));
    await pause();
  }
  for (const [m, c, nom] of CLOCHETTES_VOYAGE) poser(m * MESURE_VOYAGE + c * CROCHE, 2.2, 0.06, 0.6, clochette(frequence(nom)));
  return finir(son, 2, pause);
}

// ---------------------------------------------------------------- 6.94 : Le Printemps, pour l'amarrage

// Vivaldi, Le Quattro Stagioni, « La Primavera », premier mouvement (1725, domaine public) : le ritornello
// d'ouverture, en mi majeur. Énoncé tutti, puis repris piano en écho, comme chez Vivaldi, et un accord final.
// Un petit orchestre de chambre calculé : les premiers violons (trois pupitres légèrement désaccordés), les
// seconds à la tierce, les altos qui tiennent l'harmonie, les violoncelles en croches battues, et le clavecin
// du continuo. Environ vingt secondes : l'approche de la station tient dans la phrase, l'accord tombe à quai.

const NOIRE_P = 60 / 100;

/** La mélodie, en temps (une levée, puis sept mesures à quatre temps et l'accord final). [note, durée, nuance] */
const PHRASE: [string, number][] = [
  ['G#5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['F#5', 0.25], ['E5', 0.25], ['B5', 1.5], ['B5', 0.25], ['A5', 0.25],
  ['G#5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['F#5', 0.25], ['E5', 0.25], ['B5', 1.5], ['B5', 0.25], ['A5', 0.25],
  ['G#5', 0.5], ['A5', 0.25], ['B5', 0.25], ['A5', 0.5], ['G#5', 0.5], ['F#5', 1], ['D#5', 0.5], ['B4', 0.5],
];
export const MELODIE_PRINTEMPS: [string, number, number][] = [
  ['E5', 1, 1],
  ...PHRASE.map(([n, d]) => [n, d, 1] as [string, number, number]),
  ['E5', 2, 1],
  ['', 1, 0],
  ['E5', 1, 0.42],
  ...PHRASE.map(([n, d]) => [n, d, 0.42] as [string, number, number]),
  ['E5', 4, 0.8],
];
export const DUREE_PRINTEMPS = MELODIE_PRINTEMPS.reduce((s, [, d]) => s + d, 0) * NOIRE_P;

const GAMME_MI = ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'];
/** La tierce au-dessous, dans la gamme de mi majeur (les seconds violons). */
export function tierceDessous(nom: string): string {
  const oct = Number(nom.slice(-1));
  const i = GAMME_MI.indexOf(nom.slice(0, -1));
  const j = i - 2;
  // L'octave change en passant sous do : les notes de la gamme de mi au-dessus de do restent dans l'octave.
  const nouvelle = GAMME_MI[(j + 7) % 7]!;
  const ordre = (n: string) => DEMI_TONS[n[0]!]! + (n[1] === '#' ? 1 : 0);
  return nouvelle + (ordre(nouvelle) > ordre(nom.slice(0, -1)) ? oct - 1 : oct);
}

/** Une forme d'onde en dents de scie, aux harmoniques comptées (pour ne pas replier au-dessus de Nyquist). */
const tables = new Map<number, Float32Array>();
function tableScie(harmoniques: number): Float32Array {
  const deja = tables.get(harmoniques);
  if (deja) return deja;
  const n = 2048;
  const t = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    let s = 0;
    for (let k = 1; k <= harmoniques; k++) s += Math.sin((PI2 * k * i) / n) / k ** 1.15;
    t[i] = s * 0.55;
  }
  tables.set(harmoniques, t);
  return t;
}

/** Un pupitre de cordes : trois archets un peu désaccordés, un vibrato qui s'installe, l'attaque de l'archet. */
export function cordes(f: number, duree: number, graine: number, detache = false) {
  const r = hasard(graine);
  const table = tableScie(Math.max(3, Math.min(16, Math.floor(13000 / f))));
  // (le hasard va de -1 à 1 : la phase part d'un point de la table, toujours positif)
  const voix = [0, 1, 2].map((k) => ({ phase: Math.abs(r()) * 2047, ecart: 1 + (k - 1) * 0.0032 + r() * 0.001, vib: 5.4 + r() * 0.5, dec: r() * 6 }));
  const tenue = detache ? duree * 0.82 : duree;
  return (t: number) => {
    const attaque = 1 - Math.exp(-t * 26);
    const reste = tenue - t;
    const env = attaque * (reste < 0.06 ? Math.max(0, reste / 0.06) : 1) * (1 + 0.12 * Math.exp(-t * 12));
    if (env <= 0) return 0;
    const vib = Math.min(1, Math.max(0, (t - 0.18) / 0.4));
    let s = 0;
    for (const v of voix) {
      v.phase += (2048 * f * v.ecart * (1 + 0.004 * vib * Math.sin(PI2 * v.vib * t + v.dec))) / CADENCE;
      v.phase %= 2048;
      const i = Math.floor(v.phase);
      const fr = v.phase - i;
      s += table[i]! * (1 - fr) + table[i + 1]! * fr;
    }
    return (env * s) / 3;
  };
}

/** Le clavecin : une corde pincée (Karplus et Strong), plus brillante et plus brève que la harpe. */
function clavecin(f: number, graine: number) {
  const h = harpe(f, graine);
  return (t: number) => h(t) * Math.exp(-t * 2.2) * (1 + 0.6 * Math.exp(-t * 40));
}

/** L'harmonie, par demi-mesure (à partir de la première mesure pleine) : I, I, I, I, I, V, I. */
const HARMONIE_PRINTEMPS: string[] = ['E', 'E', 'E', 'E', 'E', 'B', 'E', 'E'];
const ACCORDS_PRINTEMPS: Record<string, { basse: string; alto: [string, string]; clavecin: string[] }> = {
  E: { basse: 'E3', alto: ['G#4', 'B4'], clavecin: ['E3', 'B3', 'E4', 'G#4'] },
  B: { basse: 'B2', alto: ['F#4', 'A4'], clavecin: ['B2', 'F#3', 'A3', 'D#4'] },
};

export async function composerPrintemps(pause: () => Promise<void> = suite): Promise<Son> {
  const son = vide(DUREE_PRINTEMPS + 3.5);
  const poser = poseur(son, false);
  // Les premiers violons, et les seconds à la tierce.
  let temps = 0;
  MELODIE_PRINTEMPS.forEach(([nom, duree, force], i) => {
    if (nom) {
      const s = duree * NOIRE_P;
      const suivante = MELODIE_PRINTEMPS[i + 1]?.[0];
      const detache = suivante === nom || duree <= 0.5;
      const fin = i === MELODIE_PRINTEMPS.length - 1;
      poser(temps * NOIRE_P, fin ? s + 1.2 : s + 0.02, 0.3 * force, -0.25, cordes(frequence(nom), fin ? s + 1.2 : s, i * 13 + 5, detache && !fin));
      poser(temps * NOIRE_P + 0.004, fin ? s + 1.2 : s + 0.02, 0.17 * force, 0.2, cordes(frequence(tierceDessous(nom)), fin ? s + 1.2 : s, i * 13 + 6, detache && !fin));
    }
    temps += duree;
  });
  await pause();
  // Les mesures pleines commencent après la levée ; deux énoncés de trois mesures (et la mesure qui les relie),
  // puis l'accord final.
  const mesures = (MELODIE_PRINTEMPS.reduce((s, [, d]) => s + d, 0) - 1) / 4;
  for (let m = 0; m < mesures; m++) {
    const debut = (1 + m * 4) * NOIRE_P;
    const piano = m >= 4 && m < 7 ? 0.45 : 1;
    const derniere = m === mesures - 1;
    for (let demi = 0; demi < 2; demi++) {
      // Le schéma de la phrase (mesures 1 à 3, puis 5 à 7) : I I | I I | I V ; entre deux, I.
      const dansPhrase = m % 4 < 3 ? m % 4 : -1;
      const nomAcc = derniere ? 'E' : dansPhrase === 2 && demi === 1 ? 'B' : (HARMONIE_PRINTEMPS[0] ?? 'E');
      const acc = ACCORDS_PRINTEMPS[nomAcc]!;
      const d0 = debut + demi * 2 * NOIRE_P;
      if (derniere) {
        if (demi === 0) {
          poser(d0, 4 * NOIRE_P + 1.5, 0.2, 0.55, cordes(frequence('E2'), 4 * NOIRE_P + 1.5, 900 + m));
          poser(d0, 4 * NOIRE_P + 1.5, 0.16, 0.55, cordes(frequence('E3'), 4 * NOIRE_P + 1.5, 901 + m));
          for (const n of acc.alto) poser(d0, 4 * NOIRE_P + 1.5, 0.1, 0.4, cordes(frequence(n), 4 * NOIRE_P + 1.5, 910 + m + n.length));
          acc.clavecin.forEach((n, k) => poser(d0 + k * 0.045, 3, 0.2, 0.1 - k * 0.1, clavecin(frequence(n), 950 + k)));
        }
        continue;
      }
      // Les violoncelles : des croches battues sur la basse.
      for (let c = 0; c < 4; c++) poser(d0 + c * (NOIRE_P / 2), NOIRE_P / 2, 0.19 * piano, 0.55, cordes(frequence(acc.basse), NOIRE_P / 2, m * 40 + demi * 8 + c, true));
      // Les altos tiennent l'accord.
      for (const n of acc.alto) poser(d0, 2 * NOIRE_P + 0.02, 0.085 * piano, 0.4, cordes(frequence(n), 2 * NOIRE_P, m * 50 + demi * 9 + n.length));
      // Le clavecin plaque l'accord à chaque temps, un peu égrené.
      for (let b = 0; b < 2; b++) acc.clavecin.forEach((n, k) => poser(d0 + b * NOIRE_P + k * 0.012, 1.4, 0.1 * piano, 0.1 - k * 0.1, clavecin(frequence(n), m * 60 + demi * 7 + b * 3 + k)));
    }
    await pause();
  }
  return finir(son, 1, pause);
}

// ---------------------------------------------------------------- 6.95 : les quatre saisons, selon la planète

// L'Hiver pour les planètes glacées, l'Été pour les chaudes (désertiques, luxuriantes), l'Automne pour les mondes de
// roche et de feu, le Printemps pour les autres. Les mêmes instruments que le Printemps ; chaque pièce est écrite
// partie par partie : une suite de notes (ou d'accords), leur durée en temps, leur nuance.

export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';

/** Une note, un accord (« F3+C4 ») ou un silence (« »), sa durée en temps, sa nuance (1 : forte). */
type Evt = [string, number, number?];
interface Partie {
  instrument: 'cordes' | 'clavecin';
  volume: number;
  place: number;
  /** Les notes détachées (raccourcies), comme des croches battues. */
  detache?: boolean;
  notes: Evt[];
}

/** Répète une figure n fois. */
const fois = (n: number, figure: Evt[]): Evt[] => Array.from({ length: n }, () => figure).flat();
/** n notes égales (des croches battues, des doubles de trémolo). */
const battu = (note: string, n: number, valeur: number, force = 1): Evt[] => Array.from({ length: n }, () => [note, valeur, force] as Evt);
/** Une gamme qui descend (ou monte), note à note, sur les degrés donnés. */
function gamme(degres: string[], depuis: string, n: number, valeur: number, sens: -1 | 1, force = 1): Evt[] {
  const oct0 = Number(depuis.slice(-1));
  let i = degres.indexOf(depuis.slice(0, -1));
  let oct = oct0;
  const ordre = (x: string) => DEMI_TONS[x[0]!]! + (x[1] === '#' ? 1 : x[1] === 'b' ? -1 : 0);
  const sortie: Evt[] = [];
  for (let k = 0; k < n; k++) {
    sortie.push([degres[i]! + oct, valeur, force]);
    const j = (i + sens + degres.length) % degres.length;
    if (sens < 0 && ordre(degres[j]!) > ordre(degres[i]!)) oct--;
    if (sens > 0 && ordre(degres[j]!) < ordre(degres[i]!)) oct++;
    i = j;
  }
  return sortie;
}

export const dureePartie = (p: { notes: Evt[] }) => p.notes.reduce((s, [, d]) => s + d, 0);

async function jouerParties(parties: Partie[], noire: number, pause: () => Promise<void>): Promise<Son> {
  const duree = Math.max(...parties.map(dureePartie)) * noire;
  const son = vide(duree + 3.5);
  const poser = poseur(son, false);
  let graine = 1;
  for (const p of parties) {
    let temps = 0;
    p.notes.forEach(([quoi, d, force = 1], i) => {
      const fin = i === p.notes.length - 1;
      const s = d * noire + (fin ? 1.2 : 0);
      if (quoi)
        for (const nom of quoi.split('+')) {
          const f = frequence(nom);
          if (p.instrument === 'clavecin') poser(temps * noire, 2, p.volume * force, p.place, clavecin(f, graine++));
          else poser(temps * noire, s + 0.02, p.volume * force, p.place, cordes(f, s, graine++, Boolean(p.detache) && !fin));
        }
      temps += d;
    });
    await pause();
  }
  return finir(son, 1, pause);
}

// L'Hiver (fa mineur, Allegro non molto) : on grelotte. Des croches battues qui s'empilent une partie après
// l'autre, en dissonances qui frissonnent ; le premier violon tremble sur ses notes tenues ; puis la cadence, et
// une grande descente glacée.
const NOIRE_HIVER = 60 / 84;
export const PIECE_HIVER: Partie[] = [
  {
    instrument: 'cordes', volume: 0.2, place: 0.55, detache: true,
    notes: [...battu('F2+F3', 16, 0.5, 0.55), ...battu('F2+F3', 8, 0.5, 0.75), ...battu('Db3', 8, 0.5, 0.85), ...battu('C3', 8, 0.5, 0.95), ...battu('F2+F3', 8, 0.5, 1), ...battu('C2+C3', 8, 0.5, 1), ['F2+F3', 4, 0.9]],
  },
  {
    instrument: 'cordes', volume: 0.11, place: 0.4, detache: true,
    notes: [['', 2], ...battu('Ab3', 12, 0.5, 0.6), ...battu('Ab3', 8, 0.5, 0.8), ...battu('F3+Bb3', 8, 0.5, 0.9), ...battu('E3+Bb3', 8, 0.5, 1), ...battu('Ab3+C4', 8, 0.5, 1), ...battu('E3+Bb3', 8, 0.5, 1), ['Ab3+C4', 4, 0.9]],
  },
  {
    instrument: 'cordes', volume: 0.13, place: 0.2, detache: true,
    notes: [['', 4], ...battu('C4', 4, 0.5, 0.65), ...battu('Db4', 4, 0.5, 0.75), ...battu('C4', 8, 0.5, 0.85), ...battu('Db4+F4', 8, 0.5, 0.95), ...battu('C4+G4', 8, 0.5, 1), ...battu('C4+F4', 8, 0.5, 1), ...battu('C4+G4', 8, 0.5, 1), ['C4+F4', 4, 0.9]],
  },
  {
    // Le premier violon : il entre en tremblant (des doubles rapides sur deux notes voisines), puis la descente.
    instrument: 'cordes', volume: 0.24, place: -0.25,
    notes: [
      ['', 8],
      ...fois(16, [['E5', 0.125, 0.7], ['F5', 0.125, 0.7]]),
      ...fois(16, [['Ab5', 0.125, 0.85], ['Bb5', 0.125, 0.85]]),
      ...fois(16, [['E5', 0.125, 0.95], ['F5', 0.125, 0.95]]),
      ...fois(16, [['C6', 0.125, 1], ['Db6', 0.125, 1]]),
      ...gamme(['F', 'G', 'Ab', 'Bb', 'C', 'Db', 'E'], 'F6', 15, 0.25, -1),
      ['F4', 0.25],
      ['F4+Ab4+C5', 4, 0.9],
    ],
  },
  { instrument: 'clavecin', volume: 0.1, place: 0.1, notes: [['', 8], ['F3+Ab3+C4', 4], ['Db3+F3+Bb3', 4], ['C3+E3+G3+Bb3', 4], ['F3+Ab3+C4', 4], ['C3+E3+G3+Bb3', 4], ['F2+F3+Ab3+C4', 4]] },
];

// L'Été (sol mineur, Presto, l'orage) : tout l'orchestre en trémolo sur un sol, puis les gammes qui dévalent,
// les éclairs en arpèges, et l'accord final. Trois temps par mesure.
const NOIRE_ETE = 60 / 150;
const GAMME_SOL = ['G', 'A', 'Bb', 'C', 'D', 'Eb', 'F#'];
export const PIECE_ETE: Partie[] = [
  {
    instrument: 'cordes', volume: 0.26, place: -0.25, detache: true,
    notes: [
      ...battu('G4', 12, 0.25, 0.75), ...battu('G4', 12, 0.25, 1),
      ...gamme(GAMME_SOL, 'G6', 22, 0.25, -1), ['A4', 0.25], ['G4', 0.25],
      ...battu('D5', 12, 0.25, 0.8), ...battu('D5', 12, 0.25, 1),
      ...gamme(GAMME_SOL, 'D6', 22, 0.25, -1), ['F#4', 0.25], ['G4', 0.25],
      ...fois(2, [['G5', 0.25], ['D5', 0.25], ['Bb4', 0.25], ['G4', 0.25], ['Bb4', 0.25], ['D5', 0.25]]),
      ...fois(2, [['F#5', 0.25], ['D5', 0.25], ['A4', 0.25], ['F#4', 0.25], ['A4', 0.25], ['D5', 0.25]]),
      ...gamme(GAMME_SOL, 'G6', 12, 0.25, -1), ...gamme(GAMME_SOL, 'G5', 11, 0.25, -1), ['F#4', 0.25],
      ['G4', 3, 0.95],
    ],
  },
  {
    instrument: 'cordes', volume: 0.15, place: 0.2, detache: true,
    notes: [
      ...battu('G3+D4', 24, 0.25, 0.85), ...battu('Bb3+D4', 24, 0.25, 0.9),
      ...battu('A3+D4', 24, 0.25, 0.9), ...battu('A3+C4', 24, 0.25, 0.95),
      ...battu('G3+Bb3', 12, 0.25), ...battu('F#3+A3', 12, 0.25),
      ...battu('G3+Bb3', 12, 0.25), ...battu('F#3+C4', 12, 0.25),
      ['G3+Bb3+D4', 3, 0.95],
    ],
  },
  {
    instrument: 'cordes', volume: 0.2, place: 0.55, detache: true,
    notes: [...battu('G2+G3', 24, 0.25, 0.9), ...battu('G2+G3', 24, 0.25), ...battu('F#2+D3', 24, 0.25), ...battu('D2+D3', 24, 0.25), ...battu('G2', 12, 0.25), ...battu('D2', 12, 0.25), ...battu('Eb2', 12, 0.25), ...battu('D2', 12, 0.25), ['G1+G2', 3, 0.95]],
  },
  { instrument: 'clavecin', volume: 0.09, place: 0.1, notes: [...fois(4, [['G3+Bb3+D4', 3]]), ...fois(4, [['D3+F#3+A3', 3]]), ['G3+Bb3+D4', 3], ['D3+F#3+A3', 3], ['C3+Eb3+G3', 3], ['D3+F#3+C4', 3], ['G2+G3+Bb3+D4', 3]] },
];

// L'Automne (fa majeur, Allegro) : la danse des paysans aux vendanges. Une phrase de trois mesures, tonique et
// dominante en croches, énoncée forte puis reprise piano en écho, et la cadence.
const NOIRE_AUTOMNE = 60 / 112;
const PHRASE_AUTOMNE = (f: number): Evt[] => [
  ['A5', 0.5, f], ['A5', 0.5, f], ['A5', 0.5, f], ['G5', 0.25, f], ['F5', 0.25, f], ['C6', 1, f], ['C6', 0.5, f], ['A5', 0.5, f],
  ['G5', 0.5, f], ['G5', 0.5, f], ['G5', 0.5, f], ['F5', 0.25, f], ['E5', 0.25, f], ['Bb5', 1, f], ['Bb5', 0.5, f], ['G5', 0.5, f],
  ['A5', 0.5, f], ['C6', 0.5, f], ['Bb5', 0.5, f], ['A5', 0.5, f], ['G5', 0.5, f], ['E5', 0.5, f], ['F5', 1, f],
];
const BASSE_AUTOMNE = (f: number): Evt[] => [...battu('F3', 8, 0.5, f), ...battu('C3', 8, 0.5, f), ...battu('F3', 4, 0.5, f), ...battu('C3', 2, 0.5, f), ['F2+F3', 1, f]];
export const PIECE_AUTOMNE: Partie[] = [
  { instrument: 'cordes', volume: 0.3, place: -0.25, detache: true, notes: [...PHRASE_AUTOMNE(1), ...PHRASE_AUTOMNE(0.42), ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['E5', 0.5], ['F5', 4, 0.85]] },
  { instrument: 'cordes', volume: 0.16, place: 0.2, detache: true, notes: [...PHRASE_AUTOMNE(1).map(([n, d, f]) => [n ? tierceDessousFa(n) : n, d, f] as Evt), ...PHRASE_AUTOMNE(0.42).map(([n, d, f]) => [n ? tierceDessousFa(n) : n, d, f] as Evt), ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['A4+C5', 4, 0.85]] },
  { instrument: 'cordes', volume: 0.19, place: 0.55, detache: true, notes: [...BASSE_AUTOMNE(1), ...BASSE_AUTOMNE(0.45), ...battu('C3', 4, 0.5), ['F2+F3', 4, 0.85]] },
  { instrument: 'cordes', volume: 0.08, place: 0.4, notes: [['A4+C5', 4], ['G4+Bb4', 4], ['A4+C5', 2], ['G4+C5', 1], ['A4', 1, 1], ['A4+C5', 4, 0.45], ['G4+Bb4', 4, 0.45], ['A4+C5', 2, 0.45], ['G4+C5', 1, 0.45], ['A4', 1, 0.45], ['G4+Bb4', 2], ['A4+C5', 4, 0.85]] },
  { instrument: 'clavecin', volume: 0.1, place: 0.1, notes: [...fois(2, [['F3+A3+C4', 2], ['F3+A3+C4', 2], ['C3+E3+G3+Bb3', 2], ['C3+E3+G3+Bb3', 2], ['F3+A3+C4', 2], ['C3+E3+G3', 1], ['F3+A3+C4', 1]]), ['C3+E3+G3+Bb3', 2], ['F2+F3+A3+C4', 4]] },
];
/** La tierce au-dessous, dans la gamme de fa majeur. */
function tierceDessousFa(nom: string): string {
  const g = ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'];
  const oct = Number(nom.slice(-1));
  const i = g.indexOf(nom.slice(0, -1));
  const n = g[(i + 5) % 7]!;
  const ordre = (x: string) => DEMI_TONS[x[0]!]! + (x[1] === 'b' ? -1 : 0);
  return n + (ordre(n) > ordre(nom.slice(0, -1)) ? oct - 1 : oct);
}

/** La saison d'un monde, selon son aspect. */
export function saisonDe(sorte: string | undefined): Saison {
  if (sorte === 'glacee') return 'hiver';
  if (sorte === 'desertique' || sorte === 'luxuriante') return 'ete';
  if (sorte === 'volcanique' || sorte === 'lune') return 'automne';
  return 'printemps';
}

/** Compose la saison voulue. */
export function composerSaison(s: Saison, pause: () => Promise<void> = suite): Promise<Son> {
  if (s === 'hiver') return jouerParties(PIECE_HIVER, NOIRE_HIVER, pause);
  if (s === 'ete') return jouerParties(PIECE_ETE, NOIRE_ETE, pause);
  if (s === 'automne') return jouerParties(PIECE_AUTOMNE, NOIRE_AUTOMNE, pause);
  return composerPrintemps(pause);
}
export const NOIRES_SAISONS = { hiver: NOIRE_HIVER, ete: NOIRE_ETE, automne: NOIRE_AUTOMNE } as const;
