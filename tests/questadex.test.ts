import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { avecImage, cleObjet, enregistrerImage, estMoment, lireImage, retirerImage, toutesLesImages } from '../src/domaine/images';
import { compter, numero, numeroter } from '../src/domaine/questadex';
import { BaseQuete } from '../src/donnees/base';
import { exporterSauvegarde, lireSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

const image = (n: number) => ({ type: 'image/jpeg', donnees: new Uint8Array([n, n, n]).buffer });

describe('les photos de toutes les familles', () => {
  it('se posent, se lisent, se retirent ; les créatures gardent leurs portraits', async () => {
    const db = new BaseQuete(`img-${Math.random()}`);
    await enregistrerImage(db, 'heros', 'h1', image(1));
    await enregistrerImage(db, 'lieu', 'l1', image(2));
    await enregistrerImage(db, 'creature', 'gobelin', image(3));
    await enregistrerImage(db, 'objet', cleObjet('Le Carnet de Questaria'), image(4));
    expect(await avecImage(db, 'heros')).toEqual(new Set(['h1']));
    expect(await db.portraits.get('gobelin')).toBeDefined();
    const t = await toutesLesImages(db);
    expect([...t.creature, ...t.heros, ...t.lieu, ...t.objet]).toEqual(['gobelin', 'h1', 'l1', 'le carnet de questaria']);
    expect(new Uint8Array((await lireImage(db, 'lieu', 'l1'))!.donnees)[0]).toBe(2);
    await retirerImage(db, 'heros', 'h1');
    expect(await avecImage(db, 'heros')).toEqual(new Set());
  });

  it('un même objet magique garde la même photo, quelle que soit sa graphie', () => {
    expect(cleObjet('Épée longue +1')).toBe(cleObjet('epee longue +1'));
  });

  it('les haltes de la Route et les événements ont droit à leur photo', () => {
    expect(estMoment({ badge: 'evenement', resume: 'Un orage' })).toBe(true);
    expect(estMoment({ badge: 'route', resume: 'Halte sur la route de Bryn Shander' })).toBe(true);
    expect(estMoment({ badge: 'route', resume: 'Départ vers Bryn Shander' })).toBe(false);
    expect(estMoment({ badge: 'combat', resume: 'Combat' })).toBe(false);
  });

  it('partent dans la sauvegarde et en reviennent', async () => {
    const db = new BaseQuete(`img-${Math.random()}`);
    await enregistrerImage(db, 'pnj', 'p1', image(7));
    const texte = JSON.stringify(await exporterSauvegarde(db, 'test'));
    const s = lireSauvegarde(texte, db.verno);
    expect(s.images?.[0]).toMatchObject({ id: 'pnj:p1', famille: 'pnj', cibleId: 'p1' });
    const autre = new BaseQuete(`img-${Math.random()}`);
    await importerSauvegarde(autre, s);
    expect(new Uint8Array((await lireImage(autre, 'pnj', 'p1'))!.donnees)[0]).toBe(7);
  });
});

describe('le Questadex', () => {
  const c = (id: string, nom: string, fp: string, universId?: string) => ({ id, nom, fp, sections: [], ...(universId ? { universId, saisie: {} } : {}) }) as never;
  const b = { creatures: [c('z', 'Zombi', '1/4'), c('a', 'Aboleth', '10'), c('d', 'Dragon rouge adulte', '17'), c('y', 'Yéti', '3', 'iwd')] };

  it('numérote univers par univers, par ordre alphabétique', () => {
    const n = numeroter(b, new Set(['a', 'y']));
    expect(n.get('srd')!.map((e) => [numero(e.n), e.nom, e.vue])).toEqual([
      ['N° 001', 'Aboleth', true],
      ['N° 002', 'Dragon rouge adulte', false],
      ['N° 003', 'Zombi', false],
    ]);
    expect(n.get('iwd')![0]).toMatchObject({ n: 1, nom: 'Yéti', vue: true, categorie: 'peu-commun' });
  });

  it('compte les vues, en tout et par catégorie', () => {
    const k = compter(numeroter(b, new Set(['a', 'd'])).get('srd')!);
    expect([k.vues, k.total]).toEqual([2, 3]);
    expect(k.parCategorie.legendaire).toEqual({ vues: 1, total: 1 });
    expect(k.parCategorie.rare).toEqual({ vues: 1, total: 1 });
    expect(k.parCategorie.commun).toEqual({ vues: 0, total: 1 });
  });
});
