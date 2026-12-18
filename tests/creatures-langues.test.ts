import { afterEach, describe, expect, it } from 'vitest';
import { choisirLangue } from '../src/i18n';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import { fabriquerCreature, nouvelleSaisie, saisieDepuisCreature, texteAttaque, type SaisieCreature } from '../src/domaine/univers';
import { codeDuLibelle, distanceAffichee, distanceCode, libelleCode } from '../src/domaine/vocabulaire';
import { degatsDuTexte, segmenter } from '../src/domaine/des';
import { barreEchelle } from '../src/domaine/cartes';
import { nouveauHeros } from '../src/domaine/heros';

// 5.33 : les créatures du joueur s'écrivent dans la langue de l'app, comme le SRD de cette langue.
// La saisie garde des codes français : une créature écrite dans une langue se lit dans les autres.

// Aux espaces près : le SRD anglais et espagnol colle parfois le bonus aux deux-points (« Roll:+6 »), la fiche refabriquée les sépare.
const net = (t: string) => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').replace(/\s*:\s*/g, ': ').trim();

function drake(): SaisieCreature {
  return {
    ...nouvelleSaisie('u'),
    nom: 'Drake',
    fp: '2',
    carac: { for: 16, dex: 12, con: 14, int: 6, sag: 12, cha: 8 },
    competences: [{ nom: 'Discrétion', bonus: 3 }],
    resistances: ['feu'],
    immunites: ['contondants', 'Charmé'],
    sens: [{ nom: 'Vision dans le noir', distance: '18 m' }],
    langues: ['draconique', 'télépathie 18 m'],
    actions: [
      {
        id: 'a',
        nom: 'Morsure',
        sorte: 'cac',
        carac: 'for',
        allonge: '1,50 m',
        portee: '',
        degats: [
          { nombre: 1, faces: 10, bonus: 0, type: 'perforant', plusMod: true },
          { nombre: 1, faces: 6, bonus: 0, type: 'feu', plusMod: false },
        ],
        texte: '',
      },
    ],
  };
}

describe('les créatures du joueur dans chaque langue (5.33)', () => {
  afterEach(() => choisirLangue('fr'));

  it('les distances et le vocabulaire', () => {
    expect(distanceAffichee('1,50 m', 'en')).toBe('5 ft.');
    expect(distanceAffichee('24/96 m', 'en')).toBe('80/320 ft.');
    expect(distanceAffichee('18 m', 'en')).toBe('60 ft.');
    expect(distanceAffichee('1,50 m', 'es')).toBe('1,5 m');
    expect(distanceAffichee('1,50 m', 'fr')).toBe('1,50 m');
    expect(distanceAffichee('9 m, vol 18 m', 'en')).toBe('9 m, vol 18 m');
    expect(distanceCode('5 ft', ['1,50 m', '3 m'])).toBe('1,50 m');
    expect(codeDuLibelle('Darkvision')).toBe('Vision dans le noir');
    expect(codeDuLibelle('Bludgeoning')).toBe('contondants');
    expect(codeDuLibelle('telepathy 120 ft.')).toBe('télépathie 36 m');
    choisirLangue('en');
    expect(libelleCode('Charmé')).toBe('Charmed');
  });

  it('en français : la fiche est celle d’avant', () => {
    const f = fabriquerCreature('x', drake());
    expect(f.sections[0]!.entrees[0]!.texte).toBe('Corps à corps : +5, allonge 1,50 m. Touché : 8 (1d10 + 3) dégâts perforants plus 3 (1d6) dégâts de feu.');
    expect(f.sens).toBe('Vision dans le noir 18 m ; Perception passive 11');
    expect(f.langues).toBe('draconique, télépathie 18 m');
    expect(f.vitesse).toBe('9 m');
  });

  it('en anglais : la même créature, écrite comme le SRD anglais, et ses dés se lancent', () => {
    choisirLangue('en');
    const s = { ...drake(), vitesse: '' };
    const f = fabriquerCreature('x', s);
    const texte = f.sections[0]!.entrees[0]!.texte;
    expect(texte).toBe('Melee Attack Roll: +5, reach 5 ft. Hit: 8 (1d10 + 3) Piercing damage plus 3 (1d6) Fire damage.');
    expect(degatsDuTexte(segmenter(texte))).toEqual([
      { formule: '1d10 + 3', type: 'Piercing' },
      { formule: '1d6', type: 'Fire' },
    ]);
    expect(f.competences).toBe('Stealth +3');
    expect(f.resistances).toBe('fire');
    expect(f.immunites).toBe('bludgeoning; Charmed');
    expect(f.sens).toBe('Darkvision 60 ft.; Passive Perception 11');
    expect(f.langues).toBe('Draconic, telepathy 60 ft.');
    expect(f.vitesse).toBe('30 ft.');
    expect(f.fpTexte).toBe('2 (XP 450; PB +2)');
    expect(nouvelleSaisie('u').vitesse).toBe('30 ft.');
  });

  it('en espagnol : la morsure s’écrit comme le SRD espagnol', () => {
    choisirLangue('es');
    const a = drake().actions[0]!;
    expect(texteAttaque({ ...a, sorte: 'cac-dist', portee: '6/18 m' }, drake())).toBe(
      'Tirada de ataque cuerpo a cuerpo o a distancia: +5, alcance 1,5 m o 6/18 m a distancia. Acierto: 8 (1d10 + 3) de daño perforante más 3 (1d6) de daño de fuego.',
    );
  });

  for (const l of ['en', 'es'] as const) {
    it(`${l} : « À partir de… » sur tout le SRD — la fiche refabriquée garde le texte de ses attaques`, async () => {
      choisirLangue(l);
      const b = await chargerBestiaire();
      let decoupees = 0;
      for (const c of b.creatures) {
        const s = saisieDepuisCreature(c, 'u');
        const f = fabriquerCreature('x', s);
        expect(f.pv.moyenne, c.nom).toBe(c.pv.moyenne);
        const avant = c.sections.find((x) => x.titre === 'Actions')?.entrees ?? [];
        const apres = f.sections.find((x) => x.titre === 'Actions')?.entrees ?? [];
        expect(apres.map((e) => net(e.texte)), c.nom).toEqual(avant.map((e) => net(e.texte)));
        for (const a of s.actions) if (a.sorte !== 'autre') decoupees++;
        // La Perception passive n'est jamais recopiée dans les sens.
        expect(s.sens.map((x) => x.nom).join(' '), c.nom).not.toMatch(/Passive|pasiva/i);
      }
      console.log(`${l} : attaques découpées en champs : ${decoupees}`);
      expect(decoupees).toBeGreaterThan(250);
    });
  }

  it('en anglais : la barre d’échelle en miles et en pieds, la vitesse d’un nouveau héros en pieds', () => {
    choisirLangue('en');
    expect(barreEchelle(1).texte).toBe('50 mi');
    expect(barreEchelle(0.0005).texte).toBe('100 ft.');
    expect(barreEchelle(1).km).toBeCloseTo(50 * 1.609344);
    expect(nouveauHeros('h', new Date()).vitesse).toBe('30 ft.');
    choisirLangue('es');
    expect(barreEchelle(1).texte).toBe('50 km');
    expect(nouveauHeros('h', new Date()).vitesse).toBe('9 m');
  });
});
