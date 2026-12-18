import { afterEach, describe, expect, it } from 'vitest';
import { choisirLangue } from '../src/i18n';
import { chargerGlossaire, chargerRegles, chercherRegles, liensGlossaire, trouver } from '../src/domaine/regles';

// 5.32 : les règles, les objets magiques et le glossaire du SRD dans la langue de l'app.
// Les identifiants, l'ordre et les niveaux des sections restent ceux du français.

const A_TERRE = 'glossaire-de-regles--a-terre-etat';

describe('les règles dans chaque langue (5.32)', () => {
  afterEach(() => choisirLangue('fr'));

  it('en français : rien ne change', async () => {
    const r = await chargerRegles();
    expect(r.chapitres[0]!.titre).toBe('Comment jouer');
    const o = r.objets.find((x) => x.id === 'amulette-d-antidetection')!;
    expect(o.nom).toBe('Amulette d’antidétection');
    expect(o.nomFr).toBeUndefined();
    const g = await chargerGlossaire();
    expect(liensGlossaire('Le loup la met À terre.', g).map((l) => l.id)).toEqual([A_TERRE]);
  });

  it('en anglais : chapitres, sections, objets et glossaire du SRD anglais, mêmes identifiants', async () => {
    const fr = await chargerRegles();
    choisirLangue('en');
    const r = await chargerRegles();
    expect(r.chapitres.map((c) => c.id)).toEqual(fr.chapitres.map((c) => c.id));
    expect(r.chapitres[0]!.titre).toBe('Playing the Game');
    for (const [i, c] of r.chapitres.entries())
      expect(c.sections.map((s) => [s.id, s.niveau])).toEqual(fr.chapitres[i]!.sections.map((s) => [s.id, s.niveau]));
    const o = r.objets.find((x) => x.id === 'amulette-d-antidetection')!;
    expect(o.nom).toBe('Amulet of Proof against Detection and Location');
    expect(o.nomFr).toBe('Amulette d’antidétection');
    expect(r.objets).toHaveLength(fr.objets.length);
    expect(r.objets.find((x) => x.id === 'le-carnet-de-questaria')!.nom).toBe('The Questaria Journal');
    expect(trouver(r, 'comment-jouer--rythme-de-jeu')).toBeDefined();
    expect(chercherRegles(r, 'grappled').length).toBeGreaterThan(0);
    const g = await chargerGlossaire();
    expect(g.find((x) => x.id === A_TERRE)!.terme).toBe('Prone [Condition]');
    expect(liensGlossaire('The wolf knocks it Prone.', g).map((l) => l.id)).toEqual([A_TERRE]);
    // Le motif suit le glossaire : celui du français est toujours là pour le français.
    expect(liensGlossaire('Le loup la met À terre.', g)).toEqual([]);
  });

  it('en espagnol : le glossaire touchable en espagnol', async () => {
    choisirLangue('es');
    const r = await chargerRegles();
    expect(r.objets.find((x) => x.id === 'le-carnet-de-questaria')!.nom).toBe('El cuaderno de Questaria');
    const g = await chargerGlossaire();
    expect(liensGlossaire('El lobo la deja derribada.', g).map((l) => l.id)).toEqual([A_TERRE]);
    const fr = (await import('../data/glossaire.json')).default as { id: string; motif?: string }[];
    // Tous les termes touchables en français le sont ici, sauf « Fuego [peligro] », trop fréquent.
    expect(g.filter((t) => t.motif).length).toBe(fr.filter((t) => t.motif).length - 1);
  });
});
