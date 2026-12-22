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
