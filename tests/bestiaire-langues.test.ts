import { afterEach, describe, expect, it } from 'vitest';
import { choisirLangue } from '../src/i18n';
import {
  candidates,
  chargerBestiaire,
  chercher,
  nomAlignement,
  nomSection,
  nomTypeCreature,
  tailleCourte,
  typesPresents,
  type Bestiaire,
} from '../src/domaine/bestiaire';
import { degatsDuTexte, segmenter } from '../src/domaine/des';
import { saisieDepuisCreature } from '../src/domaine/univers';

// 5.30 : le bestiaire du SRD dans la langue de l'app. Le texte change ; les codes lus par le moteur restent.

/**
 * Pour chaque section : ce que le moteur lit dans chacune de ses entrées (jets d'attaque, dégâts, types nommés).
 * Les entrées ne sont pas toujours dans le même ordre d'un livre à l'autre : on compare des listes triées.
 */
function lecture(b: Bestiaire) {
  const r = new Map<string, string>();
  for (const c of b.creatures)
    c.sections.forEach((s, i) => {
      const l = s.entrees.map((e) => {
        const segs = segmenter(e.texte);
        const d = degatsDuTexte(segs);
        return `${segs.filter((x) => x.type === 'toucher').length}/${d.length}/${d.filter((x) => x.type).length}`;
      });
      r.set(`${c.id}|${i}`, l.sort().join(' '));
    });
  return r;
}

describe('le bestiaire dans chaque langue (5.30)', () => {
  afterEach(() => choisirLangue('fr'));

  it('en français : rien ne change', async () => {
    const b = await chargerBestiaire();
    const loup = b.parId.get('loup')!;
    expect(loup.nom).toBe('Loup');
    expect(loup.nomFr).toBeUndefined();
    expect(loup.typeTexte).toBeUndefined();
    expect(nomTypeCreature('Fiélon (Diable)')).toBe('Fiélon (Diable)');
    expect(nomAlignement('non alignée')).toBe('non alignée');
    expect(tailleCourte('M ou P')).toBe('M ou P');
    expect(nomSection('Actions Légendaires')).toBe('Actions Légendaires');
  });

  it('en anglais : le texte du SRD anglais, les codes du français', async () => {
    choisirLangue('en');
    const b = await chargerBestiaire();
    expect(b.creatures).toHaveLength(330);
    expect(b.attribution).toContain('SRD 5.2.1');
    // Le texte est propre : pas de mot coupé en fin de ligne du PDF (« 30- foot »).
    expect(JSON.stringify(b.creatures)).not.toMatch(/\w- \w/);
    const loup = b.parId.get('loup')!;
    expect(loup.nom).toBe('Wolf');
    expect(loup.nomFr).toBe('Loup');
    expect(loup.type).toBe('Bête');
    expect(loup.taille).toBe('M');
    expect(loup.typeTexte).toBe('Medium Beast, Unaligned');
    expect(loup.carac.dex.mod).toBe(2);
    expect(loup.sections.map((s) => s.titre)).toEqual(['Traits', 'Actions']);
    expect(loup.sections[1]!.entrees[0]!.nom).toBe('Bite');
    expect(nomTypeCreature('Fiélon (Diable)')).toBe('Fiend (Devil)');
    expect(nomTypeCreature('Nuée de Bêtes (TP)')).toBe('Swarm of Tiny Beasts');
    expect(nomAlignement('Chaotique Mauvaise')).toBe('Chaotic Evil');
    expect(tailleCourte('M ou P')).toBe('M or S');
    expect(nomSection('Actions Bonus')).toBe('Bonus Actions');
    // La morsure du loup : le toucher et ses dégâts se lancent d'un toucher.
    const segs = segmenter(loup.sections[1]!.entrees[0]!.texte);
    expect(segs.find((s) => s.type === 'toucher')).toMatchObject({ mod: 4 });
    expect(degatsDuTexte(segs)).toEqual([{ formule: '1d6 + 2', type: 'Piercing' }]);
    // La recherche trouve le nom anglais et le type traduit ; les types restent des codes.
    expect(chercher(b.creatures, { texte: 'wolf' }).map((c) => c.id)).toContain('loup');
    expect(chercher(b.creatures, { texte: 'fiend' }).length).toBeGreaterThan(20);
    expect(typesPresents(b.creatures)).toContain('Bête');
    // Les habitats nomment les créatures en français : on les retrouve quand même.
    const ici = candidates(b, { typeLieu: 'village', niveaux: [1] });
    expect(ici.length).toBeLessThan(b.creatures.length);
    expect(ici.map((c) => c.id)).toContain('roturier');
  });

  it('en espagnol : la morsure du loup, et « À partir de… » ne recopie pas la Perception passive', async () => {
    choisirLangue('es');
    const b = await chargerBestiaire();
    const loup = b.parId.get('loup')!;
    expect(loup.nom).toBe('Lobo');
    expect(JSON.stringify(b.creatures)).not.toMatch(/\w- \w/);
    expect(degatsDuTexte(segmenter(loup.sections[1]!.entrees[0]!.texte))).toEqual([{ formule: '1d6 + 2', type: 'perforante' }]);
    const s = saisieDepuisCreature(loup, 'u');
    expect(s.sens.map((x) => x.nom).join(' ')).not.toMatch(/Percepción pasiva/);
    expect(s.type).toBe('Bête');
  });

  it('chaque attaque se lit dans les trois langues comme en français', async () => {
    const fr = lecture(await chargerBestiaire());
    const tous: string[] = [];
    for (const l of ['en', 'es'] as const) {
      choisirLangue(l);
      const x = lecture(await chargerBestiaire());
      const ecarts: string[] = [];
      for (const [k, v] of fr) if (x.get(k) !== v) ecarts.push(`${l} ${k} : ${v} → ${x.get(k)}`);
      tous.push(...ecarts);
    }
    expect(tous).toEqual([]);
  });
});
