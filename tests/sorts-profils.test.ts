import { describe, expect, it } from 'vitest';
import { chargerSorts } from '../src/domaine/sorts';

describe('les profils de jeu des sorts', () => {
  it('Appel de destrier : la monture d’outre-monde quitte le paragraphe « niveau supérieur » et devient un profil', async () => {
    const g = await chargerSorts();
    const s = g.parId.get('appel-de-destrier')!;
    expect(s.superieur).toMatch(/^Emplacement de niveau supérieur\..*profil de jeu y fait référence\.$/);
    expect(s.profil!.nom).toBe('Monture d’outre-monde');
    expect(s.profil!.caracs.for).toEqual([18, 4, 4]);
    expect(s.texte.join(' ').toLowerCase()).toContain(s.profil!.lien);
  });

  it('les quatre sorts concernés n’ont plus de profil collé à leur texte', async () => {
    const g = await chargerSorts();
    for (const id of ['appel-de-destrier', 'animation-des-objets', 'convocation-de-dragon', 'insecte-geant']) {
      const s = g.parId.get(id)!;
      expect(s.profil, id).toBeDefined();
      expect(s.superieur, id).not.toMatch(/MODJS|FP aucun/);
      expect(s.texte.join(' ').toLowerCase(), id).toContain(s.profil!.lien);
    }
    expect(g.sorts.filter((s) => `${s.texte.join(' ')} ${s.superieur ?? ''}`.includes('MODJS'))).toEqual([]);
  });
});
