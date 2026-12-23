import { afterEach, describe, expect, it } from 'vitest';
import { fr } from '../src/i18n/fr';
import { choisirLangue, enFrancais, LANGUES, langueDuTelephone, locale, manquantes, orphelines, t, table, tp } from '../src/i18n';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';
import { ja } from '../src/i18n/ja';

afterEach(() => choisirLangue('fr'));

describe('les langues (5.10)', () => {
  it('une clé donne son texte, et remplit ses variables', () => {
    expect(t('reglages.titre')).toBe('Réglages');
    expect(t('onglet.des')).toBe('Dés');
  });

  it('une clé traduite suit la langue ; une clé absente retombe sur le français, jamais sur un écran vide', () => {
    choisirLangue('en');
    expect(t('reglages.titre')).toBe('Settings');
    choisirLangue('es');
    expect(t('reglages.titre')).toBe('Ajustes');
    expect(t('inconnue.de.tous' as never)).toBe('inconnue.de.tous');
  });

  it('chaque écran passé au dictionnaire est traduit en anglais et en espagnol, mêmes variables', () => {
    const trous = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(manquantes('en')).toEqual([]);
    expect(manquantes('es')).toEqual([]);
    expect(manquantes('ja')).toEqual([]);
    for (const [k, v] of Object.entries(fr)) {
      for (const d of [en, es, ja] as Record<string, string>[]) {
        expect(d[k]?.trim(), k).toBeTruthy();
        expect(trous(d[k]!), k).toBe(trous(v));
      }
    }
  });

  it('la typographie française : espace insécable devant « : ; ! ? » et dans les guillemets', () => {
    for (const [k, v] of Object.entries(fr)) expect(v, k).not.toMatch(/ [:;!?»]|« /);
  });

  it('les tables se traduisent à la lecture ; un libellé traduit retrouve son libellé français', () => {
    const noms = table({ a: 'reglages.titre' });
    expect(noms.a).toBe('Réglages');
    choisirLangue('en');
    expect(noms.a).toBe('Settings');
    expect(enFrancais('Settings')).toBe('Réglages');
    expect(enFrancais('Pas une clé')).toBe('Pas une clé');
    expect(locale()).toBe('en-US');
  });

  it('la langue du téléphone, si elle est prête ; le français sinon', () => {
    expect(langueDuTelephone(['fr-FR'])).toBe('fr');
    expect(langueDuTelephone(['de-DE', 'it-IT'])).toBe('fr');
    // 6.48 : le japonais est prêt.
    expect(langueDuTelephone(['ja-JP', 'de-DE'])).toBe('ja');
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
