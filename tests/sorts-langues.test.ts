import { afterEach, describe, expect, it } from 'vitest';
import { choisirLangue } from '../src/i18n';
import { chargerSorts, demandeAttaque, effetDuSort, nomDegats, nomEcole, sauvegardeDemandee } from '../src/domaine/sorts';

// 5.29 : les sorts du SRD dans la langue de l'app. Le texte change ; les codes lus par le moteur restent.
describe('les sorts dans chaque langue (5.29)', () => {
  afterEach(() => choisirLangue('fr'));

  it('en anglais : le texte du SRD anglais, les codes du français', async () => {
    choisirLangue('en');
    const g = await chargerSorts();
    const s = g.parId.get('boule-de-feu')!;
    expect(s.nom).toBe('Fireball');
    expect(s.portee).toBe('150 feet');
    expect(s.niveau).toBe(3);
    expect(s.ecole).toBe('Évocation');
    expect(nomEcole(s.ecole)).toBe('Evocation');
    expect(s.classes).toEqual(['ensorceleur', 'magicien']);
    expect(sauvegardeDemandee(s)).toBe('dex');
    expect(effetDuSort(s, 4, 5, 3)?.libelle).toBe('9d6 fire');
    expect(g.attribution).toContain('SRD 5.2.1');
    expect(g.sorts).toHaveLength(339);
  });

  it('en espagnol : le profil de jeu se détache du texte espagnol', async () => {
    choisirLangue('es');
    const g = await chargerSorts();
    const s = g.parId.get('appel-de-destrier')!;
    expect(s.nom).not.toBe('Appel de destrier');
    expect(s.profil?.nom).toBeTruthy();
    expect(s.superieur ?? '').not.toContain('Corcel sobrenatural Celestial');
    expect(demandeAttaque(g.parId.get('trait-de-feu')!)).toBe(true);
    expect(nomDegats('foudre')).toBe('relámpago');
  });

  it('en français : rien ne change', async () => {
    const g = await chargerSorts();
    const s = g.parId.get('boule-de-feu')!;
    expect(s.nom).toBe('Boule de feu');
    expect(sauvegardeDemandee(s)).toBe('dex');
    expect(effetDuSort(s, 3, 5, 3)?.libelle).toBe('8d6 feu');
    expect(nomEcole(s.ecole)).toBe('Évocation');
  });
});
