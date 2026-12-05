// Le dessin des dés : chaque dé a sa silhouette, ses arêtes et sa couleur.
// d4 triangle vert, d6 cube ivoire, d8 losange bleu, d10 cerf-volant violet,
// d12 pentagone rouge, d20 hexagone orange, d100 cerf-volant turquoise.
// Les couleurs passent par --c1 / --c2 (CSS), pour que les critiques puissent les changer.
import { useId } from "preact/hooks";

type Pt = [number, number];

/** Les points d'un polygone régulier : n sommets, rayon r, centre (cx, cy), premier sommet en haut. */
const regulier = (
  n: number,
  r: number,
  cx: number,
  cy: number,
  decalage = -90,
): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((decalage + (360 / n) * i) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });

const chemin = (pts: Pt[]) =>
  pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

interface Forme {
  /** La silhouette du dé. */
  contour: Pt[] | "carre";
  /** La face du dessus, plus claire. */
  face?: Pt[] | "carre";
  /** Les arêtes : de la face vers la silhouette. */
  aretes?: [Pt, Pt][];
  /** Hauteur du chiffre et taille. */
  y: number;
  taille: number;
}

const relier = (a: Pt[], b: Pt[]): [Pt, Pt][] => a.map((p, i) => [p, b[i]!]);

const HEX = regulier(6, 47, 50, 50, -90);
const TRI20: Pt[] = [
  [50, 13],
  [85, 72],
  [15, 72],
];
const TRI4: Pt[] = [
  [50, 3],
  [97, 91],
  [3, 91],
];
const TRI4_IN: Pt[] = [
  [50, 30],
  [76, 79],
  [24, 79],
];
const PENTA = regulier(5, 47, 50, 53);
const PENTA_IN = regulier(5, 31, 50, 53);
const KITE: Pt[] = [
  [50, 3],
  [96, 44],
  [50, 97],
  [4, 44],
];
const KITE_IN: Pt[] = [
  [50, 16],
  [75, 46],
  [50, 80],
  [25, 46],
];

const FORMES: Record<number, Forme> = {
  4: {
    contour: TRI4,
    face: TRI4_IN,
    aretes: relier(TRI4_IN, TRI4),
    y: 63,
    taille: 28,
  },
  6: { contour: "carre", face: "carre", y: 52, taille: 40 },
  8: {
    contour: [
      [50, 2],
      [96, 56],
      [50, 98],
      [4, 56],
    ],
    face: [
      [50, 16],
      [82, 68],
      [18, 68],
    ],
    aretes: [
      [
        [18, 68],
        [4, 56],
      ],
      [
        [82, 68],
        [96, 56],
      ],
      [
        [18, 68],
        [50, 98],
      ],
      [
        [82, 68],
        [50, 98],
      ],
    ],
    y: 52,
    taille: 34,
  },
  10: {
    contour: KITE,
    face: KITE_IN,
    aretes: relier(KITE_IN, KITE),
    y: 49,
    taille: 34,
  },
  12: {
    contour: PENTA,
    face: PENTA_IN,
    aretes: relier(PENTA_IN, PENTA),
    y: 55,
    taille: 34,
  },
  20: {
    contour: HEX,
    face: TRI20,
    aretes: [
      [TRI20[0]!, HEX[0]!],
      [TRI20[0]!, HEX[1]!],
      [TRI20[0]!, HEX[5]!],
      [TRI20[1]!, HEX[1]!],
      [TRI20[1]!, HEX[2]!],
      [TRI20[1]!, HEX[3]!],
      [TRI20[2]!, HEX[3]!],
      [TRI20[2]!, HEX[4]!],
      [TRI20[2]!, HEX[5]!],
    ],
    y: 54,
    taille: 29,
  },
  100: {
    contour: KITE,
    face: KITE_IN,
    aretes: relier(KITE_IN, KITE),
    y: 49,
    taille: 28,
  },
};

/** La couleur d'un dé (classe CSS). */
export const classeCouleur = (faces: number) =>
  `de-d${FORMES[faces] ? faces : 20}`;

function Polygone({
  p,
  ...rest
}: { p: Pt[] | "carre" } & Record<string, unknown>) {
  return p === "carre" ? null : <polygon points={chemin(p)} {...rest} />;
}

/** Un dé dessiné, avec sa valeur. */
export function DessinDe({ faces, valeur }: { faces: number; valeur: number }) {
  const f = FORMES[faces] ?? FORMES[20]!;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const remplir = `url(#de-${id})`;
  const longueur = String(valeur).length;
  const taille = longueur >= 3 ? f.taille * 0.78 : f.taille;
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id={`de-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--c1)" }} />
          <stop offset="1" style={{ stopColor: "var(--c2)" }} />
        </linearGradient>
      </defs>
      {f.contour === "carre" ? (
        <>
          <rect x="5" y="5" width="90" height="90" rx="16" fill={remplir} />
          <rect
            x="15"
            y="15"
            width="70"
            height="70"
            rx="10"
            class="de-face-haut"
          />
        </>
      ) : (
        <>
          <Polygone p={f.contour} fill={remplir} stroke-linejoin="round" />
          {f.face && (
            <Polygone p={f.face} class="de-face-haut" stroke-linejoin="round" />
          )}
          {f.aretes?.map(([a, b], i) => (
            <line
              key={i}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              class="de-arete"
            />
          ))}
        </>
      )}
      <text
        x="50"
        y={f.y}
        text-anchor="middle"
        dominant-baseline="central"
        font-size={taille}
        class="de-chiffre"
      >
        {valeur}
      </text>
    </svg>
  );
}
