import { describe, expect, it } from 'vitest';
import bestiaireFr from '../data/bestiaire.json';
import bestiaireEn from '../data/en/bestiaire.json';
import bestiaireEs from '../data/es/bestiaire.json';
import sortsEn from '../data/en/sorts.json';
import sortsEs from '../data/es/sorts.json';
import sortsFr from '../data/sorts.json';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FICHIERS: Record<string, any> = {
  'bestiaire.json': bestiaireFr,
  'en/bestiaire.json': bestiaireEn,
  'es/bestiaire.json': bestiaireEs,
  'sorts.json': sortsFr,
  'en/sorts.json': sortsEn,
  'es/sorts.json': sortsEs,
};
const lire = (f: string) => FICHIERS[f];
const TITRES = ['Traits', 'Actions', 'Actions Bonus', 'Réactions', 'Actions Légendaires'];

describe('les données du SRD en anglais et en espagnol (5.10)', () => {
  const fr = lire('bestiaire.json').creatures as { id: string; sections: { titre: string; entrees: unknown[] }[] }[];
  for (const langue of ['en', 'es']) {
    it(`bestiaire ${langue} : une traduction pour chaque créature, rien de vide`, () => {
      const d = lire(`${langue}/bestiaire.json`);
      expect(d._attribution).toContain('SRD 5.2.1');
      const ids = Object.keys(d.creatures);
      expect(ids.sort()).toEqual(fr.map((c) => c.id).sort());
      for (const c of fr) {
        const x = d.creatures[c.id];
        expect(x.nom.trim(), c.id).not.toBe('');
        for (const s of x.sections) {
          expect(TITRES).toContain(s.titre);
          for (const e of s.entrees) expect(e.texte.trim(), `${c.id} ${e.nom}`).not.toBe('');
        }
        // Les mêmes sections, avec autant d'entrées : les fiches se répondent d'une langue à l'autre.
        expect(x.sections.map((s: { titre: string; entrees: unknown[] }) => [s.titre, s.entrees.length]), c.id).toEqual(c.sections.map((s) => [s.titre, s.entrees.length]));
      }
    });

    it(`sorts ${langue} : une traduction pour chaque sort, rien de vide`, () => {
      const d = lire(`${langue}/sorts.json`);
      expect(d._attribution).toContain('SRD 5.2.1');
      const frs = lire('sorts.json').sorts as { id: string; superieur?: string }[];
      expect(Object.keys(d.sorts).sort()).toEqual(frs.map((s) => s.id).sort());
      for (const s of frs) {
        const x = d.sorts[s.id];
        for (const k of ['nom', 'ecole', 'incantation', 'portee', 'composantes', 'duree']) expect(x[k]?.trim(), `${s.id} ${k}`).toBeTruthy();
        expect(x.texte.length, s.id).toBeGreaterThan(0);
        // Les deux ont un paragraphe « niveau supérieur », ou aucun des deux.
        expect(!!x.superieur, s.id).toBe(!!s.superieur);
      }
    });
  }
});
