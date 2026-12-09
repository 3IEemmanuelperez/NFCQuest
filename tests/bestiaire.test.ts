import { beforeAll, describe, expect, it } from 'vitest';
import { categorieCreature as cat } from '../src/domaine/bestiaire';
import habitats from '../data/habitats.json';
import {
  budget,
  candidates,
  chargerBestiaire,
  chercher,
  proposerRencontres,
  surpriseRencontre,
  typesPresents,
  valeurFp,
  type Bestiaire,
} from '../src/domaine/bestiaire';
import { segmenter } from '../src/domaine/des';
import { hasardAGraine } from '../src/domaine/hasard';
import progression from '../data/progression.json';

let b: Bestiaire;
beforeAll(async () => {
  b = await chargerBestiaire();
});

describe('les données du SRD 5.2.1', () => {
  it('330 créatures, identifiants uniques, profils complets', () => {
    expect(b.creatures).toHaveLength(330);
    expect(new Set(b.creatures.map((c) => c.id)).size).toBe(330);
    for (const c of b.creatures) {
      expect(Object.keys(c.carac)).toHaveLength(6);
      expect(c.pv.moyenne).toBeGreaterThan(0);
      expect(Object.keys(progression.xpParFp)).toContain(c.fp);
      expect(c.ca).toMatch(/^\d+/);
    }
    expect(b.attribution).toMatch(/Creative Commons Attribution 4\.0/);
  });
  it('le texte des profils est propre (pas de coupure de mot, pas d’en-tête de page)', () => {
    const tout = JSON.stringify(b.creatures);
    expect(tout).not.toMatch(/Document de Référence/);
    expect(tout).not.toMatch(/\w- \w/);
  });
  it('quelques profils vérifiés à la main contre le PDF', () => {
    const loup = b.creatures.find((c) => c.nom === 'Loup')!;
    expect(loup.ca).toBe('12');
    expect(loup.pv).toEqual({ moyenne: 11, formule: '2d8 + 2' });
    expect(loup.fp).toBe('1/4');
    const aboleth = b.creatures.find((c) => c.nom === 'Aboleth')!;
    expect(aboleth.carac.int).toEqual({ valeur: 18, mod: 4, js: 8 });
    expect(aboleth.xpAntre).toBe(7200);
    const tentacule = aboleth.sections[1]!.entrees.find((e) => e.nom === 'Tentacule')!;
    expect(segmenter(tentacule.texte).filter((s) => s.type !== 'texte').map((s) => s.type)).toEqual(['toucher', 'degats']);
  });
  it('chaque attaque du bestiaire a un bonus au toucher lisible', () => {
    let attaques = 0;
    for (const c of b.creatures)
      for (const s of c.sections)
        for (const e of s.entrees)
          if (/^(Corps à corps|À distance)/.test(e.texte)) {
            attaques++;
            expect(segmenter(e.texte).some((x) => x.type === 'toucher')).toBe(true);
          }
    expect(attaques).toBeGreaterThan(300);
  });
  it('tous les noms des habitats existent dans le bestiaire', () => {
    const noms = new Set(b.creatures.map((c) => c.nom));
    const tous = [
      ...Object.values(habitats.terrains).flat(),
      ...Object.values(habitats.lieux).flat(),
      ...habitats.nuit,
    ];
    expect(tous.filter((n) => !noms.has(n))).toEqual([]);
  });
});

describe('recherche', () => {
  it('sans accents, par FP, type et taille', () => {
    expect(chercher(b.creatures, { texte: 'ame en peine' }).map((c) => c.nom)).toContain('Âme-en-peine');
    expect(chercher(b.creatures, { fpMin: 20 }).every((c) => valeurFp(c.fp) >= 20)).toBe(true);
    expect(chercher(b.creatures, { type: 'Mort-vivant' }).length).toBeGreaterThan(10);
    expect(chercher(b.creatures, { taille: 'Gig' }).every((c) => c.taille.includes('Gig'))).toBe(true);
    expect(typesPresents(b.creatures)).toContain('Dragon');
  });
});

describe('générateur de rencontres', () => {
  it('budget de PX 2024', () => {
    expect(budget(1, 'faible')).toBe(50);
    expect(budget(3, 'moderee')).toBe(225);
    expect(budget(20, 'elevee')).toBe(22000);
  });
  it('les créatures viennent du lieu ou du terrain, la nuit en ajoute', () => {
    const ruines = candidates(b, { typeLieu: 'ruines', niveaux: [1] }).map((c) => c.nom);
    expect(ruines).toContain('Squelette');
    expect(ruines).not.toContain('Requin géant');
    const jour = candidates(b, { terrain: 'plaine', niveaux: [1] }).length;
    expect(candidates(b, { terrain: 'plaine', moment: 'nuit', niveaux: [1] }).length).toBeGreaterThan(jour);
  });
  it('3 propositions calibrées : le total de PX tient dans le budget', () => {
    for (const niveau of [1, 3, 5, 10, 15]) {
      const h = hasardAGraine(niveau);
      const p = proposerRencontres(b, { terrain: 'foret', niveaux: [niveau] }, h);
      expect(p.length).toBeGreaterThan(0);
      for (const r of p) {
        expect(r.xp).toBeLessThanOrEqual(budget(niveau, r.difficulte));
        expect(r.nombre).toBeGreaterThanOrEqual(1);
        expect(r.signe.length).toBeGreaterThan(5);
      }
    }
  });
  it('le budget d’une Compagnie est la somme des budgets de chacun', async () => {
    const { budgetCompagnie } = await import('../src/domaine/bestiaire');
    expect(budgetCompagnie([5, 5, 3], 'moderee')).toBe(750 + 750 + 225);
    expect(budgetCompagnie([], 'faible')).toBe(50);
  });
  it('la surprise trouve toujours quelqu’un au niveau 1 en forêt', () => {
    const h = hasardAGraine(9);
    for (let i = 0; i < 50; i++) expect(surpriseRencontre(b, { terrain: 'foret', niveaux: [1] }, h)).toBeDefined();
  });
});

describe('les catégories des monstres', () => {
  const sans = { sections: [{ titre: 'Actions', entrees: [] }] };
  it('du gris à l’or selon le FP', () => {
    expect(cat({ fp: '1/2', ...sans })).toBe('commun');
    expect(cat({ fp: '1', ...sans })).toBe('commun');
    expect(cat({ fp: '2', ...sans })).toBe('peu-commun');
    expect(cat({ fp: '5', ...sans })).toBe('rare');
    expect(cat({ fp: '11', ...sans })).toBe('tres-rare');
    expect(cat({ fp: '17', ...sans })).toBe('legendaire');
  });
  it('des actions légendaires font un légendaire, même à faible FP', () => {
    expect(cat({ fp: '9', sections: [{ titre: 'Actions Légendaires', entrees: [] }] })).toBe('legendaire');
  });
});
