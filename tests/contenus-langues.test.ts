import { describe, expect, it } from 'vitest';

// Les contenus propres à Questaria (lieux, nuits, fils…) traduits en anglais et en espagnol : chaque fichier
// data/<langue>/<nom>.json est une copie de data/<nom>.json où seuls les textes affichés changent.
// Les clés, les nombres, les booléens et les codes lus par le moteur restent les mêmes.

const FICHIERS = import.meta.glob('../data/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const TRADUITS = import.meta.glob('../data/{en,es}/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

// Les fichiers de contenu, et ce qui y est un code (jamais traduit) : un nom de champ (« id »),
// ou toute une partie du fichier (« lieux.* » : tout ce qui est sous « lieux »).
const CONTENUS: Record<string, string[]> = {
  fils: [],
  nuits: [],
  oracle: ['id', 'cible', 'tables'],
  'objets-questaria': ['id', 't'],
  meteo: [],
  lieux: [],
  pnj: [],
  voyage: ['allureMax', 'terrain'],
  trouvailles: ['sorte'],
  habitats: ['lieux.*', 'terrains.*', 'nuit*'],
  evenements: [],
  'aventure-exemple': ['format', 'id', 'vers', 'sorte', 'type', 'chapitreId', 'genre', 'peuple', 'attitude', 'lieuId', 'nature', 'creatureId', 'creeLe', 'modifieLe'],
};

type Ecart = string;

function comparer(fr: unknown, x: unknown, codes: string[], chemin: string, ecarts: Ecart[]) {
  if (Array.isArray(fr)) {
    if (!Array.isArray(x) || x.length !== fr.length) return void ecarts.push(`${chemin} : ${fr.length} éléments en français`);
    fr.forEach((v, i) => comparer(v, x[i], codes, `${chemin}[${i}]`, ecarts));
  } else if (fr && typeof fr === 'object') {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return void ecarts.push(`${chemin} : un objet en français`);
    const a = Object.keys(fr).filter((k) => k !== '_note');
    const b = Object.keys(x).filter((k) => k !== '_note');
    if (a.join() !== b.join()) return void ecarts.push(`${chemin} : clés ${a.join(',')} en français`);
    for (const k of a) comparer((fr as Record<string, unknown>)[k], (x as Record<string, unknown>)[k], codes, `${chemin}.${k}`, ecarts);
  } else if (typeof fr === 'string') {
    const champ = chemin.replace(/\[\d+\]$/, '').split('.').pop()!;
    const relatif = chemin.split('.').slice(1).join('.');
    const estCode = codes.includes(champ) || codes.some((c) => c.endsWith('*') && relatif.startsWith(c.slice(0, -1)));
    if (fr === '') return void (x !== '' && ecarts.push(`${chemin} : vide en français, pas ici`));
    if (typeof x !== 'string' || !x.trim()) return void ecarts.push(`${chemin} : vide`);
    if (estCode && x !== fr) ecarts.push(`${chemin} : code « ${fr} » changé en « ${x} »`);
    const trous = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join();
    if (trous(fr) !== trous(x)) ecarts.push(`${chemin} : ${trous(fr) || 'aucun trou'} en français, ${trous(x) || 'aucun'} ici`);
  } else if (fr !== x) ecarts.push(`${chemin} : ${String(fr)} en français, ${String(x)} ici`);
}

describe('les contenus de Questaria en anglais et en espagnol', () => {
  for (const [nom, codes] of Object.entries(CONTENUS)) {
    for (const langue of ['en', 'es']) {
      it(`${langue}/${nom}.json a la forme exacte de ${nom}.json`, () => {
        const fr = FICHIERS[`../data/${nom}.json`];
        const x = TRADUITS[`../data/${langue}/${nom}.json`];
        expect(x, `data/${langue}/${nom}.json manque`).toBeDefined();
        const ecarts: Ecart[] = [];
        comparer(fr, x, codes, nom, ecarts);
        expect(ecarts).toEqual([]);
      });
    }
  }
});
