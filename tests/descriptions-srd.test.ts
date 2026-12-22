// 6.14 : les descriptions des créatures du SRD, textes originaux de Questaria, dans les trois langues.
import { describe, expect, it } from 'vitest';
import fr from '../data/descriptions-srd.json';
import en from '../data/en/descriptions-srd.json';
import es from '../data/es/descriptions-srd.json';
import srd from '../data/bestiaire.json';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import { saisieDepuisCreature } from '../src/domaine/univers';

const ids = (srd as unknown as { creatures: { id: string }[] }).creatures.map((c) => c.id);

describe('descriptions du SRD (6.14)', () => {
  it('chaque créature a sa description, dans chaque langue', () => {
    for (const d of [fr, en, es] as unknown as { descriptions: Record<string, string> }[]) {
      expect(Object.keys(d.descriptions).sort()).toEqual([...ids].sort());
      for (const id of ids) expect(d.descriptions[id]!.length).toBeGreaterThan(40);
    }
  });

  it('les fiches du bestiaire la portent, et « Partir d’une créature » la garde', async () => {
    const b = await chargerBestiaire();
    const ogre = b.parId.get('ogre')!;
    expect(ogre.description).toBeTruthy();
    expect(saisieDepuisCreature(ogre, 'u-x').description).toBe(ogre.description);
  });
});
