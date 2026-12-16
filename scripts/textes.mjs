// 5.10 : le compteur du chantier des langues. `npm run textes` liste, fichier par fichier,
// les textes français encore écrits en dur dans le code (ceux qui n'ont pas de clé t('…')).
// C'est une estimation : un texte de plusieurs mots, entre guillemets ou entre balises.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const racine = new URL('../src/', import.meta.url).pathname;
const fichiers = [];
const parcourir = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) {
      if (f !== 'i18n') parcourir(p);
    } else if (/\.(tsx?)$/.test(f)) fichiers.push(p);
  }
};
parcourir(racine);

const MOT = "[A-Za-zÀ-ÿ’']";
const phrase = new RegExp(`${MOT}{2,}[\\s\\u00a0]+${MOT}{2,}`);
const motifs = [/'([^'\n\\]|\\.)*'/g, /"([^"\n\\]|\\.)*"/g, /`([^`\\]|\\.)*`/g, />([^<>{}\n]+)</g];

const sansCommentaires = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
// `npm run textes -- ui/menage.tsx` : le détail d'un fichier, ligne par ligne.
const detail = process.argv[2];
let total = 0;
const lignes = [];
for (const f of fichiers) {
  const s = sansCommentaires(readFileSync(f, 'utf8'));
  let n = 0;
  const vus = [];
  for (const m of motifs) for (const x of s.matchAll(m)) {
    const v = x[0];
    // Ni les imports, ni les classes CSS, ni les clés de dictionnaire.
    if (/^['"`](\.\.?\/|[a-z-]+(\s[a-z-]+)*['"`]$)/.test(v) || /^['"`][\w.-]+['"`]$/.test(v)) continue;
    // Du français : un accent, une majuscule au début, ou un petit mot de la langue.
    const francais = /[À-ÿ’]/.test(v) || /^['"`>]\s*[A-ZÀ-Ý]/.test(v) || /\b(le|la|les|des|du|un|une|de|et|ou|en|pour|sur|dans|au|aux|est|pas)\b/.test(v);
    if (phrase.test(v) && francais && !/^['"`]\s*[|&,;)]/.test(v)) {
      n++;
      vus.push([s.slice(0, x.index).split('\n').length, v.replace(/\s+/g, ' ').slice(0, 110)]);
    }
  }
  if (detail && f.endsWith(detail)) for (const [l, v] of vus.sort((a, b) => a[0] - b[0])) console.log(String(l).padStart(5), v);
  if (n) lignes.push([n, f.slice(racine.length)]);
  total += n;
}
lignes.sort((a, b) => b[0] - a[0]);
for (const [n, f] of lignes) console.log(String(n).padStart(5), f);
console.log(String(total).padStart(5), 'au total');
