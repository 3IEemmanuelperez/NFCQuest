import { describe, expect, it } from 'vitest';
import { aerienVersNef, construireAnneauQuestafiere, nefVersAerien, zeppelinPourNef, ANNEAU_QUESTAFIERE } from '../src/ui/aerien';
import { construireQuesterprise, modeleQuesterprise, SORTIES_QUESTERPRISE } from '../src/ui/questerprise';
import { construireAnneauQuestanilus, construireQuestanilus, rayonQuestanilus } from '../src/ui/questanilus';
import { etendueDe } from '../src/ui/nef';
import { DUREE_PLONGEE, plongeeQuestanilus } from '../src/ui/aLaBarre';
import { trajetQuestanilus, DUREE_DEPART_QUESTANILUS } from '../src/ui/voyageQuestanilus';
import { arriveeZep, departZep, TOUCHER_ZEP } from '../src/ui/voyageDirigeable';
import { aUneCinematique } from '../src/ui/cineVehicule';
import { POSE } from '../src/ui/zeppelin';

describe('6.74 · les trois vaisseaux', () => {
  it('l’USS Questerprise : une soucoupe devant, quatre réacteurs derrière, sans anneau', () => {
    const f = construireQuesterprise();
    expect(f.length % 11).toBe(0);
    const e = etendueDe(f);
    // Aussi long que la Questaberge, à peu près ; la soucoupe à la proue.
    expect(e.max[2] - e.min[2]).toBeGreaterThan(60);
    expect(e.max[2]).toBeGreaterThan(40);
    expect(SORTIES_QUESTERPRISE).toHaveLength(4);
    // Deux réacteurs en haut, deux en bas.
    expect(SORTIES_QUESTERPRISE.filter((s) => s[1] > 0)).toHaveLength(2);
    // Rien ne tourne : pas d'anneau.
    for (let i = 10; i < f.length; i += 11) expect(f[i]).toBe(0);
    expect(modeleQuesterprise().metal).toBe(1);
    // Converti pour le pays, il ne touche pas le sol quand il est posé.
    const a = nefVersAerien(f, 1.25);
    let bas = Infinity;
    for (let i = 1; i < a.length; i += 10) bas = Math.min(bas, a[i]!);
    expect(-bas).toBeLessThan(POSE);
  });

  it('le Questafière : son anneau tourne autour de l’enveloppe, au-dessus du sol une fois posé', () => {
    const anneau = construireAnneauQuestafiere();
    let rayon = 0;
    for (let i = 0; i < anneau.length; i += 10) rayon = Math.max(rayon, Math.hypot(anneau[i + 1]!, anneau[i + 2]!));
    expect(rayon).toBeLessThan(POSE);
    const nef = zeppelinPourNef('steampunk');
    const tournants = [];
    for (let i = 0; i < nef.length; i += 11) if (nef[i + 10] === 1) tournants.push(nef[i + 2]!);
    expect(tournants.length).toBe(anneau.length / 10);
    expect(Math.min(...tournants)).toBeGreaterThan(ANNEAU_QUESTAFIERE - 2);
    expect(zeppelinPourNef('moderne').length).toBeLessThan(nef.length);
    // Aller-retour d'un repère à l'autre.
    const r = nefVersAerien(aerienVersNef(anneau));
    expect(r[0]).toBeCloseTo(anneau[0]!);
    expect(r[2]).toBeCloseTo(anneau[2]!);
  });

  it('le Questanilus : un fuseau, son anneau autour de la coque', () => {
    expect(construireQuestanilus().length % 14).toBe(0);
    expect(construireAnneauQuestanilus().length % 14).toBe(0);
    expect(rayonQuestanilus(0)).toBeGreaterThan(3);
    expect(rayonQuestanilus(24)).toBe(0);
  });

  it('la plongée, la remontée', () => {
    expect(plongeeQuestanilus(0)).toBe(0);
    expect(plongeeQuestanilus(DUREE_PLONGEE)).toBe(1);
    expect(plongeeQuestanilus(0, true)).toBe(1);
    expect(plongeeQuestanilus(DUREE_PLONGEE, true)).toBe(0);
    expect(trajetQuestanilus('depart', 0).enfonce).toBe(0);
    expect(trajetQuestanilus('depart', DUREE_DEPART_QUESTANILUS).enfonce).toBe(1);
    expect(trajetQuestanilus('arrivee', 0).enfonce).toBe(1);
    expect(trajetQuestanilus('arrivee', 12).enfonce).toBe(0);
  });

  it('le dirigeable s’élève, puis se pose', () => {
    expect(departZep(0).h).toBe(0);
    expect(departZep(12).h).toBeGreaterThan(1);
    expect(arriveeZep(TOUCHER_ZEP).h).toBe(0);
    expect(arriveeZep(0).h).toBe(1);
  });

  it('les cinématiques du Garage', () => {
    expect(aUneCinematique(undefined)).toBe(true);
    expect(aUneCinematique({ id: 'questerprise', nom: '', famille: 'spatial' })).toBe(true);
    expect(aUneCinematique({ id: 'zeppelin-vapeur', nom: '', famille: 'dirigeable' })).toBe(true);
    expect(aUneCinematique({ id: 'questanilus', nom: '', famille: 'navire' })).toBe(true);
    expect(aUneCinematique({ id: 'x', nom: '', famille: 'navire' })).toBe(false);
    expect(aUneCinematique({ id: 'x', nom: '', famille: 'terrestre' })).toBe(false);
  });
});
