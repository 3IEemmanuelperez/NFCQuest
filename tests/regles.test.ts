import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  basculerMarquePage,
  chargerGlossaire,
  chargerRegles,
  chercherRegles,
  liensGlossaire,
  lireMarquePages,
  sousSections,
  trouver,
} from '../src/domaine/regles';

describe('les règles du SRD', () => {
  it('neuf chapitres, sans ce que l’app a déjà', async () => {
    const r = await chargerRegles();
    expect(r.chapitres.map((c) => c.titre)).toEqual([
      'Comment jouer',
      'Création de personnage',
      'Origines des personnages',
      'Dons',
      'Équipement',
      'Sorts',
      'Glossaire de règles',
      'Boîte à outils ludique',
      'Objets magiques',
    ]);
    // Les tables d'armes et d'armures de l'Équipement sont déjà dans l'app (les catégories d'objets magiques restent).
    const equipement = r.chapitres.find((c) => c.titre === 'Équipement')!.sections.map((s) => s.titre);
    expect(equipement).not.toContain('Armes');
    expect(equipement).not.toContain('Armures');
    expect(r.chapitres.flatMap((c) => c.sections.map((s) => s.titre))).not.toContain('Description des sorts');
    expect(r.objets.length).toBeGreaterThan(250);
  });

  it('les tableaux gardent leurs colonnes (voyage, matériel)', async () => {
    const r = await chargerRegles();
    const tableaux = r.chapitres.flatMap((c) => c.sections.flatMap((s) => s.blocs.filter((b) => b.t === 'tab')));
    const voyage = tableaux.find((t) => t.t === 'tab' && t.l[0]![0] === 'Environnement');
    expect(voyage && voyage.t === 'tab' && voyage.l[0]).toContain('DD d’orientation');
    const materiel = tableaux.find((t) => t.t === 'tab' && t.l.some((l) => l[0] === 'Acide'));
    expect(materiel && materiel.t === 'tab' && materiel.l.find((l) => l[0] === 'Acide')).toEqual(['Acide', '0,5 kg', '25 po']);
  });

  it('la recherche trouve « agrippé » sans accent, le titre d’abord', async () => {
    const r = await chargerRegles();
    const t = chercherRegles(r, 'agrippe');
    expect(t[0]!.titre).toBe('Agrippé [État]');
    expect(chercherRegles(r, 'anneau invisibilite')[0]!.titre).toBe('Anneau d’invisibilité');
    expect(chercherRegles(r, 'x')).toEqual([]);
  });

  it('une section et ses sous-sections ; un objet se retrouve par son id', async () => {
    const r = await chargerRegles();
    const c = r.chapitres.find((x) => x.titre === 'Comment jouer')!;
    const combat = c.sections.find((s) => s.titre === 'Combat')!;
    expect(sousSections(c, combat.id).length).toBeGreaterThan(5);
    const o = r.objets.find((x) => x.nom === 'Sac sans fond')!;
    expect(trouver(r, o.id)).toEqual({ objet: o });
  });
});

describe('les termes du glossaire, touchables', () => {
  it('reconnaît les états, accords compris, et les termes courants', async () => {
    const g = await chargerGlossaire();
    const texte = 'La cible est Agrippée et Neutralisés, puis prend un Repos long. Elle a l’Avantage. Elle est à terre.';
    const ids = liensGlossaire(texte, g).map((l) => texte.slice(l.debut, l.fin));
    expect(ids).toEqual(['Agrippée', 'Neutralisés', 'Repos long', 'Avantage']);
  });
  it('les actions seulement précédées de « action »', async () => {
    const g = await chargerGlossaire();
    expect(liensGlossaire('Attaque de sort. Elle prend l’action Esquive.', g).map((l) => l.id)).toHaveLength(1);
  });
  it('pas de lien au milieu d’un mot', async () => {
    const g = await chargerGlossaire();
    expect(liensGlossaire('Désavantageux', g)).toEqual([]);
  });
});

describe('les marque-pages', () => {
  let db: BaseQuete;
  beforeEach(async () => {
    db = new BaseQuete('marque-pages');
    await db.open();
  });
  afterEach(async () => {
    await db.delete();
  });
  it('se posent et s’enlèvent', async () => {
    expect(await lireMarquePages(db)).toEqual([]);
    await basculerMarquePage(db, 'a');
    await basculerMarquePage(db, 'b');
    expect(await basculerMarquePage(db, 'a')).toEqual(['b']);
    expect(await lireMarquePages(db)).toEqual(['b']);
  });
});
