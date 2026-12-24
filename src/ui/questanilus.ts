// 6.74 : le Questanilus, sous-marin d'après le Nautilus de Jules Verne (1870) : un long fuseau de tôles rivées,
// sa plate-forme, la cage du timonier aux verres lenticulaires, le fanal, l'éperon d'acier, les grandes baies du
// salon, l'hélice et le gouvernail. Et à nous : l'anneau-soleil de Questaria, porté par quatre bras, qui tourne
// autour de la coque.
// Au format du galion (sommet : position, normale, couleur et lueur, quatre réglages) : x à tribord, y en haut,
// z vers la proue ; en mètres. Il flotte la plate-forme hors de l'eau.
type V3 = [number, number, number];
type C4 = [number, number, number, number];

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

class Faces {
  s: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3 | C4) {
    const n = unite(croix(moins(b, a), moins(c, a)));
    const cc: C4 = col.length === 3 ? [col[0], col[1], col[2], 0] : col;
    for (const p of [a, b, c]) this.s.push(...p, ...n, ...cc, 0, 0, 0, 0);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3 | C4) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
  }
  boite(min: V3, max: V3, col: V3 | C4) {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], col);
    this.quad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], col);
    this.quad([x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], col);
    this.quad([x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0], col);
    this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], col);
  }
}

/** Le fuseau : sa demi-longueur, son rayon au maître-couple, la hauteur de son axe sur l'eau. */
const L = 24;
const R = 3.6;
export const AXE_QUESTANILUS = 0.6;
export const rayonQuestanilus = (z: number) => {
  const u = z / L;
  return Math.abs(u) >= 1 ? 0 : R * Math.pow(1 - u * u, 0.6) * (1 + 0.05 * u);
};
/** Où tourne l'anneau, le long de la coque. */
export const ANNEAU_QUESTANILUS = -13;
const RA = 6;

const TOLE: V3 = [0.31, 0.35, 0.39];
const TOLE2: V3 = [0.36, 0.4, 0.44];
const RIVETS: V3 = [0.42, 0.4, 0.35];
const CARENE: V3 = [0.4, 0.17, 0.11];
const PONT: V3 = [0.36, 0.31, 0.26];
const ACIER: V3 = [0.55, 0.57, 0.6];
const LAITON: V3 = [0.84, 0.64, 0.26];
const CUIVRE: V3 = [0.72, 0.38, 0.2];
const FER: V3 = [0.2, 0.2, 0.23];
const VERRE: C4 = [1, 0.86, 0.56, 0.75];
const FANAL: C4 = [1, 0.95, 0.8, 1];

export function construireQuestanilus(): Float32Array {
  const m = new Faces();
  const yc = AXE_QUESTANILUS;
  const SEG = 24;
  const TR = 40;
  const pt = (i: number, k: number): V3 => {
    const z = L - (i / TR) * 2 * L;
    const r = rayonQuestanilus(z);
    const a = (k / SEG) * Math.PI * 2;
    return [Math.cos(a) * r, yc + Math.sin(a) * r, z];
  };
  // La coque : des tôles, une ceinture de rivets toutes les quatre rangées, la carène rouge sous la flottaison.
  for (let i = 0; i < TR; i++)
    for (let k = 0; k < SEG; k++) {
      const dessous = Math.sin(((k + 0.5) / SEG) * Math.PI * 2) < -0.3;
      const col = i % 4 === 0 ? RIVETS : dessous ? CARENE : (i + k) % 2 ? TOLE : TOLE2;
      m.quad(pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k), col);
    }
  const dessus = (z: number) => yc + rayonQuestanilus(z);
  // La plate-forme : un pont plat, à peine hors du dos du fuseau.
  for (let z = -15; z < 13; z += 1) {
    const y = Math.min(dessus(z), dessus(z + 1)) + 0.05;
    m.boite([-1.6, y - 0.4, z], [1.6, y + 0.12, z + 1.02], z % 2 ? PONT : [0.32, 0.27, 0.22]);
  }
  // Les garde-corps, de fer.
  for (const c of [1, -1]) for (let z = -14; z <= 12; z += 2) m.boite([c * 1.55 - 0.04, dessus(z) + 0.15, z - 0.04], [c * 1.55 + 0.04, dessus(z) + 1, z + 0.04], FER);
  for (const c of [1, -1]) m.boite([c * 1.55 - 0.05, dessus(0) + 0.96, -14], [c * 1.55 + 0.05, dessus(0) + 1.04, 12], FER);
  // La cage du timonier, à l'avant de la plate-forme : ses verres lenticulaires, qui luisent.
  const yt = dessus(9) + 0.1;
  m.boite([-0.95, yt, 7.4], [0.95, yt + 1.7, 9.8], TOLE2);
  m.boite([-1.05, yt + 1.7, 7.3], [1.05, yt + 1.9, 9.9], RIVETS);
  for (const c of [1, -1]) for (const z of [7.9, 8.9]) m.boite([c * 0.96 - 0.03, yt + 0.8, z], [c * 0.96 + 0.03, yt + 1.35, z + 0.6], VERRE);
  m.boite([-0.6, yt + 0.8, 9.79], [0.6, yt + 1.35, 9.84], VERRE);
  // Le fanal, à l'arrière : sa cage de fer, son verre qui éclaire la mer.
  const yf = dessus(-7) + 0.1;
  m.boite([-0.7, yf, -7.6], [0.7, yf + 0.25, -6.2], FER);
  m.boite([-0.55, yf + 0.25, -7.45], [0.55, yf + 1.15, -6.35], FANAL);
  m.boite([-0.7, yf + 1.15, -7.6], [0.7, yf + 1.35, -6.2], FER);
  // Les grandes baies du salon, sur les deux flancs : cerclées de laiton, éclairées du dedans.
  for (const c of [1, -1])
    for (const z0 of [-3, 1.6]) {
      const r = rayonQuestanilus(z0 + 1.2) + 0.03;
      m.boite([c * r - 0.05, yc - 0.25, z0 - 0.12], [c * r + 0.05, yc + 1.35, z0 + 2.52], LAITON);
      m.boite([c * (r + 0.04) - 0.03, yc - 0.1, z0], [c * (r + 0.04) + 0.03, yc + 1.2, z0 + 2.4], VERRE);
    }
  // L'éperon : une pointe d'acier qui prolonge l'étrave.
  const e0 = L - 1.4;
  const r0 = rayonQuestanilus(e0) * 0.9;
  const pointe: V3 = [0, yc - 0.2, L + 4.2];
  const base: V3[] = [[r0, yc, e0], [0, yc + r0, e0], [-r0, yc, e0], [0, yc - r0, e0]];
  for (let k = 0; k < 4; k++) m.tri(base[k]!, base[(k + 1) % 4]!, pointe, ACIER);
  // Le gouvernail (en haut, en bas) et les barres de plongée, à la poupe.
  m.boite([-0.08, yc + 0.3, -L - 0.6], [0.08, yc + 2.6, -L + 2.2], FER);
  m.boite([-0.08, yc - 2.6, -L - 0.6], [0.08, yc - 0.3, -L + 2.2], FER);
  for (const c of [1, -1]) m.boite([c * 0.2, yc - 0.06, -L + 0.6], [c * 2.6, yc + 0.06, -L + 2.4], FER);
  return new Float32Array(m.s);
}

/** L'hélice : quatre pales de bronze, dans le plan (x, y), centrée sur l'axe ; on la fait tourner. */
export function construireHeliceQuestanilus(): Float32Array {
  const m = new Faces();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = (r: number, l: number, z: number): V3 => [c * r - s * l, s * r + c * l, z];
    m.quad(p(0.3, -0.25, 0.15), p(1.9, -0.5, -0.1), p(1.9, 0.5, 0.1), p(0.3, 0.25, -0.15), CUIVRE);
    m.quad(p(0.3, 0.25, -0.15), p(1.9, 0.5, 0.1), p(1.9, -0.5, -0.1), p(0.3, -0.25, 0.15), CUIVRE);
  }
  m.boite([-0.35, -0.35, -0.3], [0.35, 0.35, 0.3], LAITON);
  return new Float32Array(m.s);
}
export const HELICE_QUESTANILUS: V3 = [0, AXE_QUESTANILUS, -L - 1.2];

/** L'anneau-soleil et ses quatre bras, centrés sur l'axe (z) : on le place, puis on le fait tourner. */
export function construireAnneauQuestanilus(): Float32Array {
  const m = new Faces();
  const N = 64;
  const pt = (i: number, r: number, z: number): V3 => [Math.cos((i / N) * 2 * Math.PI) * r, Math.sin((i / N) * 2 * Math.PI) * r, z];
  const bord: [number, number][] = [[RA - 0.35, -0.6], [RA + 0.25, -0.6], [RA + 0.45, 0], [RA + 0.25, 0.6], [RA - 0.35, 0.6]];
  for (let i = 0; i < N; i++) {
    bord.forEach(([a, z], n) => {
      const [b, y] = bord[(n + 1) % bord.length]!;
      m.quad(pt(i, a, z), pt(i + 1, a, z), pt(i + 1, b, y), pt(i, b, y), n === 4 ? FER : i % 4 === 0 ? CUIVRE : LAITON);
    });
    if (i % 2) {
      const e = (g: number, z: number) => pt(i + 0.5 + g * 0.17, RA - 0.37, z);
      m.quad(e(-1, -0.25), e(1, -0.25), e(1, 0.25), e(-1, 0.25), [1, 0.78, 0.45, 0.9]);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    const o: V3 = [Math.cos(a), Math.sin(a), 0];
    const t: V3 = [-Math.sin(a), Math.cos(a), 0];
    const long = i % 2 ? 0.9 : 1.6;
    const p = (k: number, z: number): V3 => [o[0] * (RA + 0.3) + t[0] * k, o[1] * (RA + 0.3) + t[1] * k, z];
    const q: V3 = [o[0] * (RA + 0.3 + long), o[1] * (RA + 0.3 + long), 0];
    m.tri(p(-0.5, -0.3), p(0.5, -0.3), q, CUIVRE);
    m.tri(p(0.5, 0.3), p(-0.5, 0.3), q, CUIVRE);
    m.tri(p(-0.5, 0.3), p(-0.5, -0.3), q, CUIVRE);
    m.tri(p(0.5, -0.3), p(0.5, 0.3), q, CUIVRE);
  }
  const r0 = rayonQuestanilus(ANNEAU_QUESTANILUS) - 0.2;
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * 2 * Math.PI;
    const o: V3 = [Math.cos(a), Math.sin(a), 0];
    const t: V3 = [-Math.sin(a), Math.cos(a), 0];
    const p = (r: number, k: number, z: number): V3 => [o[0] * r + t[0] * k, o[1] * r + t[1] * k, z];
    const a0 = r0, a1 = RA - 0.3;
    m.quad(p(a0, -0.25, -0.35), p(a1, -0.25, -0.35), p(a1, 0.25, -0.35), p(a0, 0.25, -0.35), FER);
    m.quad(p(a0, 0.25, 0.35), p(a1, 0.25, 0.35), p(a1, -0.25, 0.35), p(a0, -0.25, 0.35), FER);
    m.quad(p(a0, -0.25, 0.35), p(a1, -0.25, 0.35), p(a1, -0.25, -0.35), p(a0, -0.25, -0.35), FER);
    m.quad(p(a0, 0.25, -0.35), p(a1, 0.25, -0.35), p(a1, 0.25, 0.35), p(a0, 0.25, 0.35), FER);
  }
  return new Float32Array(m.s);
}
