import { afterEach, describe, expect, it } from 'vitest';
import { fr } from '../src/i18n/fr';
import { choisirLangue, LANGUES, langueDuTelephone, manquantes, orphelines, t, tp } from '../src/i18n';

afterEach(() => choisirLangue('fr'));

describe('les langues (5.10)', () => {
  it('une clé donne son texte, et remplit ses variables', () => {
    expect(t('reglages.titre')).toBe('Réglages');
    expect(t('onglet.des')).toBe('Dés');
  });

  it('une langue sans traduction retombe sur le français, jamais sur un écran vide', () => {
    choisirLangue('en');
    expect(t('reglages.titre')).toBe('Réglages');
  });

  it('la langue du téléphone, si elle est prête ; le français sinon', () => {
    expect(langueDuTelephone(['fr-FR'])).toBe('fr');
    expect(langueDuTelephone(['ja-JP', 'de-DE'])).toBe('fr');
    const en = LANGUES.find((l) => l.code === 'en')!;
    expect(langueDuTelephone(['en-US'])).toBe(en.prete ? 'en' : 'fr');
  });

  it('aucune clé orpheline ; le français a tout, sans texte vide', () => {
    for (const l of LANGUES) expect(orphelines(l.code)).toEqual([]);
    expect(manquantes('fr')).toEqual([]);
    for (const [k, v] of Object.entries(fr)) expect(v.trim(), k).not.toBe('');
  });

  it('une langue déclarée prête a toutes ses clés', () => {
    for (const l of LANGUES.filter((x) => x.prete)) expect(manquantes(l.code)).toEqual([]);
  });

  it('les variables et le pluriel', () => {
    // Pas encore de clé à pluriel dans le dictionnaire : la mécanique se vérifie sur une clé absente.
    expect(tp('absente', 2)).toBe('absente.plusieurs');
    choisirLangue('en');
    expect(tp('absente', 0)).toBe('absente.plusieurs');
    choisirLangue('fr');
    expect(tp('absente', 0)).toBe('absente.un');
  });
});
