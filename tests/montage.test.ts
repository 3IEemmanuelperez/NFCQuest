import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { deplacer, dureeMontage, dureePlan, dureeTour, enregistrerMontage, listerMontages, nouveauMontage, nouveauPlan } from '../src/domaine/montage';
import { retenues, SONGE_QUESTARIA, type Figure } from '../src/domaine/songe';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';

const creatures = (n: number, univers: string): Figure[] =>
  Array.from({ length: n }, (_, i) => ({ famille: 'creature' as const, cibleId: `${univers}-${i}`, nom: `M${i}`, universId: univers }));
const autres: Figure[] = [{ famille: 'heros', cibleId: 'safa', nom: 'Safa' }, { famille: 'lieu', cibleId: 'col', nom: 'Le col' }];

describe('6.32 · le Songe et ses univers', () => {
  const tout = [...creatures(5, 'srd'), ...creatures(3, 'iwd'), ...autres];
  it('exclut un univers, garde le reste (les autres familles comprises)', () => {
    const r = retenues({ ...SONGE_QUESTARIA, universExclus: ['iwd'] }, tout);
    expect(r).toHaveLength(5 + 2);
    expect(r.some((f) => f.universId === 'iwd')).toBe(false);
  });
  it('un seul univers : ses créatures, et rien d’autre', () => {
    const r = retenues({ ...SONGE_QUESTARIA, universSeul: 'iwd' }, tout);
    expect(r).toHaveLength(3);
    expect(r.every((f) => f.famille === 'creature' && f.universId === 'iwd')).toBe(true);
  });
});

describe('6.32 · le banc de montage', () => {
  const v = (boucle: 'non' | 'simple' | 'fondue', fondu = 0.5) => ({ images: Array.from({ length: 40 }, () => new ArrayBuffer(1)), fps: 20, boucle, fondu });
  it('compte la durée des plans : une photo, ses secondes ; une vidéo, ses tours', () => {
    expect(dureeTour(v('simple'))).toBe(2);
    expect(dureeTour(v('fondue'))).toBe(1.5); // 40 images − 10 de fondu, à 20 par seconde
    const photo = nouveauPlan({ famille: 'lieu', cibleId: 'col', nom: 'Le col' }, false);
    const film = { ...nouveauPlan({ famille: 'heros', cibleId: 'safa', nom: 'Safa' }, true), fois: 3 };
    expect(dureePlan(photo)).toBe(5);
    expect(dureePlan(film, v('fondue'))).toBe(4.5);
    const m = { ...nouveauMontage('Essai'), plans: [photo, film] };
    expect(dureeMontage(m, new Map([['heros:safa', { ...v('simple'), id: 'heros:safa' } as never]]))).toBe(5 + 6);
  });
  it('réordonne les plans', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((x) => nouveauPlan({ famille: 'lieu', cibleId: x, nom: x }, false));
    const l = deplacer([a!, b!, c!], b!.id, -1);
    expect(l.map((p) => p.cibleId)).toEqual(['b', 'a', 'c']);
    expect(deplacer(l, l[0]!.id, -1)).toBe(l);
  });
  it('garde les montages, et ils partent dans la sauvegarde', async () => {
    const db = new BaseQuete(`montage-${Math.random()}`);
    await db.open();
    const m = { ...nouveauMontage('Le col'), plans: [nouveauPlan({ famille: 'lieu', cibleId: 'col', nom: 'Le col' }, false, 'brume')] };
    await enregistrerMontage(db, m);
    expect((await listerMontages(db))[0]?.plans[0]?.tableau).toBe('brume');
    const s = await exporterSauvegarde(db, 'x');
    const db2 = new BaseQuete(`montage-${Math.random()}`);
    await db2.open();
    await importerSauvegarde(db2, JSON.parse(JSON.stringify(s)));
    expect((await listerMontages(db2))[0]?.nom).toBe('Le col');
  });
});

describe('6.33 · plans doubles, HUB effect, musique', () => {
  it('les quatre découpes se partagent le carré', async () => {
    const { masques, DECOUPES } = await import('../src/domaine/montage');
    expect(DECOUPES).toEqual(['diagonale', 'antidiagonale', 'verticale', 'horizontale']);
    expect(masques('verticale').ligne).toEqual([50, 0, 50, 100]);
    expect(masques('horizontale').ligne).toEqual([0, 50, 100, 50]);
    expect(masques('diagonale').ligne).toEqual([0, 0, 100, 100]);
    expect(masques('antidiagonale').ligne).toEqual([100, 0, 0, 100]);
    for (const d of DECOUPES) expect(masques(d).a).not.toBe(masques(d).b);
  });

  it('le filtre ne garde que l’encre, la couleur (et sa trame), le clair', async () => {
    const { neonComics, PALETTE_NEON } = await import('../src/domaine/filtres');
    const w = 64, h = 64;
    const d = new Uint8ClampedArray(w * h * 4);
    // Un dégradé doux, du noir au blanc, de gauche à droite.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (x / (w - 1)) * 255; d.set([v, v, v, 255], (y * w + x) * 4); }
    const c = PALETTE_NEON[1]!;
    neonComics(d, w, h, c);
    const couleurs = new Set<string>();
    for (let k = 0; k < w * h; k++) couleurs.add(`${d[k * 4]},${d[k * 4 + 1]},${d[k * 4 + 2]}`);
    expect(couleurs.size).toBeLessThanOrEqual(4);
    expect(couleurs.has('17,14,20')).toBe(true); // l'encre, à gauche
    expect(couleurs.has('250,240,214')).toBe(true); // le clair, à droite
    expect(couleurs.has(c.join(','))).toBe(true); // la couleur franche, au milieu
  });

  it('la musique part et revient avec la sauvegarde', async () => {
    const { montageDepuisSauvegarde, montageVersSauvegarde, nouveauMontage } = await import('../src/domaine/montage');
    const m = { ...nouveauMontage('Générique'), musique: { nom: 'thème', type: 'audio/mpeg', donnees: new Uint8Array([1, 2, 3, 250]).buffer } };
    const r = montageDepuisSauvegarde(JSON.parse(JSON.stringify(montageVersSauvegarde(m))));
    expect(r.musique?.nom).toBe('thème');
    expect([...new Uint8Array(r.musique!.donnees)]).toEqual([1, 2, 3, 250]);
  });
});
