import { describe, expect, it } from 'vitest';
import { statistiquesBestiaire } from '../src/domaine/statistiques';

const paliers = ['0', '1/8', '1/4', '1/2', '1', '2'];

describe('6.54 · le Bestiaire en chiffres', () => {
  const s = statistiquesBestiaire({
    creatures: [
      { id: 'srd-loup', nom: 'Loup', fp: '1/4', universId: 'srd', antagoniste: false },
      { id: 'srd-goule', nom: 'Goule', fp: '1', universId: 'srd', antagoniste: false },
      { id: 'qndk-zoog', nom: 'Zoog', fp: '1/4', universId: 'u-qndarkness', antagoniste: false },
      { id: 'qndk-ubb', nom: 'Ubb', fp: '2', universId: 'u-qndarkness', antagoniste: true },
    ],
    heros: [{ id: 'h1', nom: 'Abigail', fp: '1/4', universId: 'u-qndarkness' }],
    univers: [
      { id: 'srd', nom: 'SRD', couleur: '#aaa' },
      { id: 'u-vide', nom: 'Vide', couleur: '#000' },
      { id: 'u-qndarkness', nom: 'Quest and Darkness', couleur: '#5fb0a8' },
    ],
    combats: [
      { issue: 'victoire', adversaires: [{ nom: 'Loup', fp: '1/4', nombre: 3, creatureId: 'srd-loup' }] },
      { issue: 'fuite-ennemis', adversaires: [{ nom: 'Abigail', fp: '1/4', nombre: 1, antagonisteId: 'h1' }] },
      { issue: 'fuite-heros', adversaires: [{ nom: 'Loup', fp: '1/4', nombre: 1, creatureId: 'srd-loup' }] },
      { issue: 'defaite', adversaires: [{ nom: 'Brigand', fp: '1/8', nombre: 2 }] },
    ],
    paliers,
  });

  it('les totaux : monstres et antagonistes (héros et créatures)', () => {
    expect(s.total).toBe(5);
    expect(s.monstres).toBe(3);
    expect(s.antagonistes).toEqual({ creatures: 1, heros: 1 });
    expect(s.parUnivers.map((u) => [u.nom, u.nombre])).toEqual([
      ['SRD', 2],
      ['Quest and Darkness', 3],
    ]);
  });

  it('par FP, de A à Z, tous les paliers présents', () => {
    expect(s.parFp.map((p) => p.fp)).toEqual(paliers);
    expect(s.parFp[2]!.fiches.map((f) => f.nom)).toEqual(['Abigail', 'Loup', 'Zoog']);
    expect(s.parFp[0]!.fiches).toEqual([]);
  });

  it('les rencontrées : seulement les fiches du Bestiaire, les plus affrontées d’abord', () => {
    expect(s.rencontrees.map((r) => [r.nom, r.fois])).toEqual([
      ['Loup', 4],
      ['Abigail', 1],
    ]);
  });

  it('le bilan des combats : victoires (ennemis en fuite compris), fuites, défaites', () => {
    expect(s.combats).toEqual({ total: 4, victoires: 2, fuites: 1, defaites: 1 });
  });
});
