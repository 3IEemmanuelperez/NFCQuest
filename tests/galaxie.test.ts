// 6.127 : une seule galaxie pour tous les voyages dans l'espace.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { departInfini } from '../src/domaine/espaceInfini';
import { genererMonde } from '../src/ui/monde';
import { arriveeGalactique, departDansLaGalaxie, GALAXIE_NOUVELLE, lireGalaxie, lireGalaxies, memoriserGalaxie, nomDeGalaxie } from '../src/domaine/galaxie';

describe('6.127 · la galaxie des voyages', () => {
  it("un second voyage repart dans la même galaxie, avec la carte et les découvertes du premier", async () => {
    const db = new BaseQuete(`galaxie-${Math.random()}`);
    const e1 = departInfini(1234, 'questerprise', genererMonde);
    const appris = { ...e1, decouvertes: [...e1.decouvertes, 'astre-x'], infini: { ...e1.infini!, systemes: [...e1.infini!.systemes, { ...e1.infini!.systemes[0]!, id: 'sys-2' }], posees: ['astre-x'] }, lieux: { 'astre-x': 'lieu-1' } };
    await memoriserGalaxie(db, appris);
    const g = await lireGalaxie(db);
    expect(g?.graine).toBe(1234);
    const e2 = departDansLaGalaxie(departInfini(g!.graine, 'faucon', genererMonde), g);
    expect(e2.infini!.systemes.map((s) => s.id)).toContain('sys-2');
    expect(e2.decouvertes).toContain('astre-x');
    expect(e2.infini!.posees).toContain('astre-x');
    expect(e2.lieux['astre-x']).toBe('lieu-1');
  });
  it("le saut galactique : une galaxie neuve (carte vierge), puis le retour dans la première, intacte", async () => {
    const db = new BaseQuete(`galaxie-${Math.random()}`);
    const e1 = { ...departInfini(1234, 'x', genererMonde), decouvertes: ['astre-x'] };
    await memoriserGalaxie(db, e1);
    const vers1 = arriveeGalactique({ ...e1, saut: { vers: GALAXIE_NOUVELLE, debut: 0, fin: 1 } }, await lireGalaxies(db), genererMonde, () => 0.5);
    expect(vers1.nouvelle).toBe(true);
    expect(vers1.graine).not.toBe(1234);
    expect(vers1.etat.decouvertes).not.toContain('astre-x');
    expect(vers1.etat.infini!.systemes).toHaveLength(1);
    await memoriserGalaxie(db, vers1.etat);
    const gs = await lireGalaxies(db);
    expect(gs!.connues).toHaveLength(2);
    expect(gs!.courante).toBe(vers1.graine);
    const retour = arriveeGalactique({ ...vers1.etat, saut: { vers: `galaxie:1234`, debut: 0, fin: 1 } }, gs, genererMonde);
    expect(retour.nouvelle).toBe(false);
    expect(retour.etat.graine).toBe(1234);
    expect(retour.etat.decouvertes).toContain('astre-x');
    expect(nomDeGalaxie(1234)).toBe(nomDeGalaxie(1234));
  });
});
