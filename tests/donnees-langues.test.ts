import { describe, expect, it } from 'vitest';
import bestiaireFr from '../data/bestiaire.json';
import bestiaireEn from '../data/en/bestiaire.json';
import bestiaireEs from '../data/es/bestiaire.json';
import sortsEn from '../data/en/sorts.json';
import sortsEs from '../data/es/sorts.json';
import sortsFr from '../data/sorts.json';
import reglesFr from '../data/regles.json';
import reglesEn from '../data/en/regles.json';
import reglesEs from '../data/es/regles.json';
import glossaireFr from '../data/glossaire.json';
import glossaireEn from '../data/en/glossaire.json';
import glossaireEs from '../data/es/glossaire.json';
import aptitudesFr from '../data/aptitudes.json';
import aptitudesEn from '../data/en/aptitudes.json';
import aptitudesEs from '../data/es/aptitudes.json';
import armesFr from '../data/armes.json';
import armuresFr from '../data/armures.json';
import equipementEn from '../data/en/equipement.json';
import equipementEs from '../data/es/equipement.json';
import profilsFr from '../data/sorts-profils.json';
import profilsEn from '../data/en/sorts-profils.json';
import profilsEs from '../data/es/sorts-profils.json';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FICHIERS: Record<string, any> = {
  'bestiaire.json': bestiaireFr,
  'en/bestiaire.json': bestiaireEn,
  'es/bestiaire.json': bestiaireEs,
  'sorts.json': sortsFr,
  'en/sorts.json': sortsEn,
  'es/sorts.json': sortsEs,
  'regles.json': reglesFr,
  'en/regles.json': reglesEn,
  'es/regles.json': reglesEs,
  'glossaire.json': glossaireFr,
  'en/glossaire.json': glossaireEn,
  'es/glossaire.json': glossaireEs,
  'aptitudes.json': aptitudesFr,
  'en/aptitudes.json': aptitudesEn,
  'es/aptitudes.json': aptitudesEs,
  'armes.json': armesFr,
  'armures.json': armuresFr,
  'en/equipement.json': equipementEn,
  'es/equipement.json': equipementEs,
  'sorts-profils.json': profilsFr,
  'en/sorts-profils.json': profilsEn,
  'es/sorts-profils.json': profilsEs,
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

    it(`règles ${langue} : chaque section et chaque objet magique ont leur traduction, rien de vide`, () => {
      const fr = lire('regles.json') as { chapitres: { id: string; sections: { id: string }[] }[]; objets: { id: string }[] };
      const d = lire(`${langue}/regles.json`);
      expect(d._attribution).toContain('SRD 5.2.1');
      expect(Object.keys(d.chapitres).sort()).toEqual(fr.chapitres.map((c) => c.id).sort());
      for (const c of fr.chapitres) {
        const x = d.chapitres[c.id];
        expect(x.titre.trim(), c.id).not.toBe('');
        for (const s of c.sections) {
          const t = x.sections[s.id];
          expect(t, s.id).toBeDefined();
          expect(t.titre.trim(), s.id).not.toBe('');
        }
      }
      expect(Object.keys(d.objets).sort()).toEqual(fr.objets.map((o) => o.id).sort());
      for (const o of fr.objets) {
        const x = d.objets[o.id];
        expect(x.nom.trim(), o.id).not.toBe('');
        expect(x.blocs.length, o.id).toBeGreaterThan(0);
      }
    });

    it(`glossaire ${langue} : chaque terme traduit, et ses motifs trouvent leur terme`, () => {
      const fr = lire('glossaire.json') as { id: string; terme: string; motif?: string }[];
      const d = lire(`${langue}/glossaire.json`);
      expect(Object.keys(d.termes).sort()).toEqual(fr.map((t) => t.id).sort());
      // Tous les textes des règles de cette langue : chaque terme touchable doit s'y trouver au moins une fois.
      const r = lire(`${langue}/regles.json`);
      const textes: string[] = [];
      for (const c of Object.values(r.chapitres) as { sections: Record<string, { blocs: { x?: string }[] }> }[])
        for (const s of Object.values(c.sections)) for (const b of s.blocs) if (b.x) textes.push(b.x);
      const tout = textes.join(' ');
      let touchables = 0;
      for (const t of fr) {
        const x = d.termes[t.id];
        expect(x.terme.trim(), t.id).not.toBe('');
        expect(x.blocs.length, t.id).toBeGreaterThan(0);
        if (!x.motif) continue;
        touchables++;
        expect(t.motif, `${t.id} est touchable en ${langue}, pas en français`).toBeTruthy();
        const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${x.motif})(?![\\p{L}\\p{N}])`, 'u');
        expect(re.test(tout), `${x.terme} : /${x.motif}/`).toBe(true);
      }
      // Les termes touchables en français le sont aussi ici (sauf « Fuego [peligro] » en espagnol, trop fréquent).
      expect(touchables).toBe(fr.filter((t) => t.motif).length - (langue === 'es' ? 1 : 0));
    });

    it(`aptitudes ${langue} : chaque classe, chaque aptitude au même niveau, rien de vide`, () => {
      type Apt = { niveau: number; nom: string; texte: string[] };
      type Classe = { aptitudes: Apt[]; sousClasse: { nom: string; aptitudes: Apt[] } };
      const fr = lire('aptitudes.json').classes as Record<string, Classe>;
      const d = lire(`${langue}/aptitudes.json`);
      expect(d._attribution).toContain('SRD 5.2.1');
      expect(Object.keys(d.classes).sort()).toEqual(Object.keys(fr).sort());
      for (const [id, c] of Object.entries(fr)) {
        const x = d.classes[id] as Classe & { nom: string };
        expect(x.nom.trim(), id).not.toBe('');
        expect(x.sousClasse.nom.trim(), id).not.toBe('');
        for (const [a, b] of [[c.aptitudes, x.aptitudes], [c.sousClasse.aptitudes, x.sousClasse.aptitudes]] as [Apt[], Apt[]][]) {
          // Même suite de niveaux : l'aptitude n traduite est bien celle du même niveau.
          expect(b.map((p) => p.niveau), id).toEqual(a.map((p) => p.niveau));
          for (const p of b) {
            expect(p.nom.trim(), `${id} ${p.niveau}`).not.toBe('');
            expect(p.texte.length, `${id} ${p.nom}`).toBeGreaterThan(0);
            for (const t of p.texte) expect(t.trim(), `${id} ${p.nom}`).not.toBe('');
          }
          // Autant d'options (Métamagie, Manifestations) d'une langue à l'autre.
          const options = (l: Apt[]) => l.map((p) => p.texte.filter((t) => t.startsWith('**')).length);
          expect(options(b), id).toEqual(options(a));
        }
      }
    });

    it(`armes et armures ${langue} : chaque nom traduit ; en espagnol, les mêmes portées en mètres`, () => {
      const d = lire(`${langue}/equipement.json`);
      expect(d._attribution).toContain('SRD 5.2.1');
      const armesFr = lire('armes.json').armes as { nom: string; proprietes: string }[];
      expect(Object.keys(d.armes).sort()).toEqual(armesFr.map((a) => a.nom).sort());
      const portees = (t: string) => [...t.matchAll(/(\d+(?:,\d+)?)\/(\d+)/g)].map((m) => [parseFloat(m[1]!.replace(',', '.')), Number(m[2])]);
      for (const a of armesFr) {
        const x = d.armes[a.nom];
        for (const k of ['nom', 'type', 'proprietes', 'botte']) expect(x[k]?.trim(), `${a.nom} ${k}`).toBeTruthy();
        if (langue === 'es') expect(portees(x.proprietes), a.nom).toEqual(portees(a.proprietes));
        // En anglais, en pieds : 6 m ↔ 20 ft.
        else expect(portees(x.proprietes).map(([c, l]) => [c * 0.3, l * 0.3]), a.nom).toEqual(portees(a.proprietes).map(([c, l]) => [expect.closeTo(c, 0), expect.closeTo(l, 0)]));
      }
      const armuresFr = lire('armures.json').armures as { nom: string }[];
      expect(Object.keys(d.armures).sort()).toEqual(armuresFr.map((a) => a.nom).sort());
      for (const a of armuresFr) expect(d.armures[a.nom].nom.trim(), a.nom).not.toBe('');
      expect(d.bouclier.nom).toBeTruthy();
    });

    it(`profils des créatures convoquées ${langue} : les mêmes, détachables du texte du sort`, () => {
      type Profil = { nom: string; debut: string; details: [string, string][]; sections: [string, [string, string][]][] };
      const fr = lire('sorts-profils.json').profils as Record<string, Profil>;
      const d = lire(`${langue}/sorts-profils.json`);
      const sorts = lire(`${langue}/sorts.json`).sorts;
      expect(Object.keys(d.profils).sort()).toEqual(Object.keys(fr).sort());
      for (const [id, p] of Object.entries(fr)) {
        const x = d.profils[id] as Profil;
        // Le profil commence là où le texte du sort traduit le colle (cf. avecProfil, src/domaine/sorts.ts).
        expect(sorts[id].superieur, id).toContain(x.debut);
        expect(x.details.length, id).toBe(p.details.length);
        expect(x.sections.map(([, e]) => e.length), id).toEqual(p.sections.map(([, e]) => e.length));
      }
    });
  }
});
