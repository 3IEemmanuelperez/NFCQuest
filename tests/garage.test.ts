// 6.69 : le Garage, les fiches de véhicules, et le voyage avec un véhicule.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { declarerQuete, partir, traiterTap } from '../src/domaine/jeu';
import {
  enregistrerVehicule,
  listerVehicules,
  MOYEN_DE_FAMILLE,
  nettoyerVehicule,
  nouveauVehicule,
  prendreVehiculeVoulu,
  supprimerVehicule,
  trajetSpatial,
  vehiculeDuTrajet,
  vehiculesIntegres,
  vouloirVehicule,
} from '../src/domaine/vehicules';
import { exporterSauvegarde, importerSauvegarde } from '../src/donnees/sauvegarde';
import { MOYENS } from '../src/domaine/voyage';

const nouvelleBase = () => new BaseQuete(`garage-${crypto.randomUUID()}`);

describe('6.69 · le Garage', () => {
  it('le Garage d’origine : la Questaberge, l’USS Questerprise, les zeppelins, l’avion, le Questanilus, le Quest of the Seas', async () => {
    const vs = await listerVehicules(nouvelleBase());
    expect(vs.map((v) => v.id)).toEqual(['questaberge', 'questerprise', 'quest-of-the-stars', 'quest-of-shadows', 'zeppelin', 'zeppelin-vapeur', 'avion', 'questagolfiere', 'questanilus', 'questacorsaire']);
    expect(vs.every((v) => v.integre)).toBe(true);
    expect(vs.map((v) => v.famille)).toEqual(['spatial', 'spatial', 'spatial', 'spatial', 'dirigeable', 'dirigeable', 'avion', 'dirigeable', 'navire', 'navire']);
  });

  it('chaque famille a son moyen de voyage', () => {
    for (const m of Object.values(MOYEN_DE_FAMILLE)) expect(MOYENS).toContain(m);
  });

  it('créer, modifier, retirer un véhicule à soi ; ceux d’origine restent', async () => {
    const db = nouvelleBase();
    const v = nouveauVehicule();
    await expect(enregistrerVehicule(db, v)).rejects.toThrow();
    const a = await enregistrerVehicule(db, { ...v, nom: '  L’Aurore ', famille: 'spatial', armes: [{ nom: 'Canon', attaque: 7, degats: '4d10', typeDegats: 'force', portee: '' }, { nom: ' ', attaque: 0, degats: '', typeDegats: '', portee: '' }] });
    expect(a.nom).toBe('L’Aurore');
    expect(a.armes).toHaveLength(1);
    expect((await listerVehicules(db)).map((x) => x.nom)).toContain('L’Aurore');
    await enregistrerVehicule(db, { ...a, pv: -5, ca: 0 });
    const relu = (await db.vehicules.get(a.id))!;
    expect(relu.pv).toBe(1);
    expect(relu.ca).toBe(1);
    await supprimerVehicule(db, 'questaberge');
    await supprimerVehicule(db, a.id);
    expect((await listerVehicules(db)).map((x) => x.id)).toEqual(['questaberge', 'questerprise', 'quest-of-the-stars', 'quest-of-shadows', 'zeppelin', 'zeppelin-vapeur', 'avion', 'questagolfiere', 'questanilus', 'questacorsaire']);
    await expect(enregistrerVehicule(db, vehiculesIntegres()[0]!)).rejects.toThrow();
  });

  it('créer à partir d’un véhicule d’origine : une copie à soi', () => {
    const q = vehiculesIntegres()[0]!;
    const c = nouveauVehicule(q);
    expect(c.id).not.toBe(q.id);
    expect(c.integre).toBeUndefined();
    expect(c.famille).toBe('spatial');
    expect(nettoyerVehicule(c).nom).toContain('Questaberge');
  });

  it('du Garage au badge Route : le véhicule voulu se prend une fois', () => {
    vouloirVehicule('avion');
    expect(prendreVehiculeVoulu()).toBe('avion');
    expect(prendreVehiculeVoulu()).toBeUndefined();
  });

  it('partir avec un véhicule : le trajet le garde, le journal le dit', async () => {
    const db = nouvelleBase();
    await declarerQuete(db, 'Essai', '');
    await traiterTap(db, 'aube');
    const r = await traiterTap(db, 'route');
    const v = vehiculesIntegres()[0]!;
    const tr = await partir(db, r.entreeId!, { destination: 'Ondine', distanceKm: 1000, terrain: 'chemin', allure: 'normale', eau: false, moyen: MOYEN_DE_FAMILLE[v.famille], vehicule: vehiculeDuTrajet(v) });
    expect(tr.vehicule).toEqual({ id: 'questaberge', nom: 'Questaberge', famille: 'spatial' });
    expect(trajetSpatial(tr)).toBe(true);
    expect((await db.entrees.get(r.entreeId!))!.resume).toContain('Questaberge');
    expect(trajetSpatial({ moyen: 'questaberge' })).toBe(true);
    expect(trajetSpatial({ moyen: 'avion' })).toBe(false);
  });

  it('les véhicules voyagent dans la sauvegarde', async () => {
    const db = nouvelleBase();
    await enregistrerVehicule(db, { ...nouveauVehicule(), nom: 'Le Goéland' });
    const s = await exporterSauvegarde(db, 'test');
    const autre = nouvelleBase();
    await importerSauvegarde(autre, s);
    expect((await autre.vehicules.toArray()).map((v) => v.nom)).toEqual(['Le Goéland']);
  });
});
