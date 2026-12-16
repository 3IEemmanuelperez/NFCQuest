import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { chargerBestiaire } from '../src/domaine/bestiaire';
import { creerHeros, enregistrerHeros, listerHeros, xpDesHeros } from '../src/domaine/compagnie';
import { exporterHeros, importerHeros, lireFichierHeros, nomFichierHeros } from '../src/domaine/echangeHeros';
import { dansPeuplement, rencontreDuDonjon, textePeuplement } from '../src/domaine/peuplement';
import { BaseQuete } from '../src/donnees/base';

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});
async function base() {
  const db = new BaseQuete(`echanges-${n++}`);
  await db.open();
  bases.push(db);
  return db;
}
const fiche = (nom: string, classe = 'paladin', niveau = 3) => ({ ...creerHeros(), nom, classe, niveau, xpDepart: 900 });

describe('exporter et importer des héros (5.9)', () => {
  it('la fiche part avec ses XP gagnés et son portrait, et revient au repos sous un nouvel identifiant', async () => {
    const db = await base();
    const aldric = await enregistrerHeros(db, fiche('Aldric'));
    const mira = await enregistrerHeros(db, fiche('Mira', 'magicien'));
    await enregistrerHeros(db, fiche('Resté ici'));
    await db.xpBonus.add({ id: 'b1', montant: 300, raison: 'la Moria', herosIds: [aldric.id, mira.id], creeLe: new Date().toISOString() } as never);
    await db.images.put({ id: `heros:${mira.id}`, famille: 'heros', cibleId: mira.id, type: 'image/png', donnees: new Uint8Array([1, 2, 3]).buffer, priseLe: '2026-12-16T09:00:00Z' });
    expect((await xpDesHeros(db)).get(mira.id)).toBe(1050);

    const f = await exporterHeros(db, [aldric.id, mira.id]);
    expect(f.heros.map((h) => h.fiche.nom)).toEqual(['Aldric', 'Mira']);
    expect(f.heros.map((h) => h.fiche.xpDepart)).toEqual([1050, 1050]);
    expect(f.heros[1]!.portrait).toEqual({ type: 'image/png', base64: 'AQID' });
    expect(nomFichierHeros(f)).toBe('Questaria - héros - Aldric, Mira.json');

    const ailleurs = await base();
    const faits = await importerHeros(ailleurs, lireFichierHeros(JSON.stringify(f)));
    expect(faits.map((h) => [h.nom, h.actif])).toEqual([['Aldric', false], ['Mira', false]]);
    expect(faits[0]!.id).not.toBe(aldric.id);
    expect((await xpDesHeros(ailleurs)).get(faits[1]!.id)).toBe(1050);
    const img = await ailleurs.images.get(`heros:${faits[1]!.id}`);
    expect([...new Uint8Array(img!.donnees)]).toEqual([1, 2, 3]);

    // Le même fichier deux fois : deux héros de plus, pas d'écrasement.
    await importerHeros(ailleurs, lireFichierHeros(JSON.stringify(f)));
    expect((await listerHeros(ailleurs)).length).toBe(4);
  });

  it('refuse ce qui n’est pas un fichier de héros', () => {
    expect(() => lireFichierHeros('pas du json')).toThrow('pas un fichier de héros');
    expect(() => lireFichierHeros(JSON.stringify({ format: 'nfcquest-univers', version: 1 }))).toThrow('pas un fichier de héros');
    expect(() => lireFichierHeros(JSON.stringify({ format: 'nfcquest-heros', version: 1, heros: [] }))).toThrow('aucun héros');
  });
});

describe('peupler un donjon (5.9)', () => {
  it('les monstres errants ne sortent que de la plage de FP', async () => {
    const b = await chargerBestiaire();
    const p = { fpMin: '1' as const, fpMax: '3' as const };
    expect(textePeuplement(p)).toBe('FP 1 à 3');
    expect(dansPeuplement(p, '1/2')).toBe(false);
    expect(dansPeuplement(p, '2')).toBe(true);
    let h = 0.123;
    const hasard = () => (h = (h * 9301 + 0.49297) % 1);
    for (let i = 0; i < 200; i++) {
      const r = rencontreDuDonjon(b, { peuplement: p }, [3, 3], hasard);
      expect(r).toBeDefined();
      expect(dansPeuplement(p, r!.creature.fp)).toBe(true);
    }
  });

  it('une plage au-dessus de la Compagnie : une seule créature, rencontre élevée', async () => {
    const b = await chargerBestiaire();
    const r = rencontreDuDonjon(b, { peuplement: { fpMin: '10', fpMax: '12' } }, [1], () => 0.5);
    expect(r?.nombre).toBe(1);
    expect(r?.difficulte).toBe('elevee');
    expect(dansPeuplement({ fpMin: '10', fpMax: '12' }, r!.creature.fp)).toBe(true);
  });
});
