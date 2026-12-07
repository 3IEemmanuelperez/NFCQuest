import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import { fabriquerCreature, saisieDepuisCreature } from '../src/domaine/univers';

const net = (t: string) => t.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

describe('« À partir de… » : une créature du SRD devient un formulaire', () => {
  it('le dragon rouge vénérable, à l’identique', async () => {
    const b = await chargerBestiaire();
    const d = b.parId.get('dragon-rouge-venerable')!;
    const s = saisieDepuisCreature(d, 'u-moi');
    expect(s).toMatchObject({ nom: 'Dragon rouge vénérable', taille: 'Gig', type: 'Dragon', ca: 22, fp: '24', universId: 'u-moi' });
    expect(s.pv).toEqual({ nombre: 26, faces: 20, bonus: 234 });
    expect(s.jsMaitrise.sort()).toEqual(['dex', 'sag']);
    const saignee = s.actions.find((a) => a.nom === 'Saignée')!;
    expect(saignee.sorte).toBe('cac');
    expect(saignee.degats.map((l) => l.type)).toEqual(['tranchant', 'feu']);
    const f = fabriquerCreature('smaug', { ...s, nom: 'Smaug' });
    expect(f.pv).toEqual({ moyenne: 507, formule: '26d20 + 234' });
  });

  it('toutes les créatures du SRD : fiche refabriquée identique (PV, CA, caracs, textes des actions)', async () => {
    const b = await chargerBestiaire();
    let decoupees = 0;
    let libres = 0;
    const jsAPart: string[] = [];
    for (const c of b.creatures) {
      const s = saisieDepuisCreature(c, 'u');
      const f = fabriquerCreature('x', s);
      expect(f.pv.moyenne, c.nom).toBe(c.pv.moyenne);
      expect(net(f.ca), c.nom).toBe(net(c.ca));
      for (const k of ['for', 'dex', 'con', 'int', 'sag', 'cha'] as const) {
        expect([f.carac[k].valeur, f.carac[k].mod], `${c.nom} ${k}`).toEqual([c.carac[k].valeur, c.carac[k].mod]);
        if (f.carac[k].js !== c.carac[k].js) jsAPart.push(`${c.nom} ${k}`);
      }
      const avant = c.sections.find((x) => x.titre === 'Actions')?.entrees ?? [];
      const apres = f.sections.find((x) => x.titre === 'Actions')?.entrees ?? [];
      expect(apres.map((e) => net(e.texte)), c.nom).toEqual(avant.map((e) => net(e.texte)));
      for (const a of s.actions) a.sorte === 'autre' ? libres++ : decoupees++;
    }
    // La plupart des attaques sont découpées en champs ; les autres restent en texte, intactes.
    expect(decoupees).toBeGreaterThan(350);
    console.log(`attaques découpées : ${decoupees}, en texte libre : ${libres} ; JS hors règle : ${jsAPart.length}`, jsAPart.slice(0, 8));
    expect(jsAPart.length).toBeLessThan(20);
  });
});
