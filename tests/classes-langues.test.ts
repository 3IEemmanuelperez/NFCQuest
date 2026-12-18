import { afterEach, describe, expect, it } from 'vitest';
import armes from '../data/armes.json';
import armures from '../data/armures.json';
import { choisirLangue } from '../src/i18n';
import {
  aptitudesDuHeros,
  chargerAptitudes,
  desDeClasse,
  LIBELLES_RECUP,
  ressourcesDuHeros,
  sousClasseConnue,
} from '../src/domaine/aptitudes';
import {
  armeDepuisSrd,
  CLASSES,
  nomClasse,
  nomEspece,
  nouveauHeros,
  possessionArmure,
  possessionBouclier,
  type ArmeSrd,
  type ArmureSrd,
  type Heros,
} from '../src/domaine/heros';

// 5.31 : classes, sous-classes, aptitudes, ressources et équipement dans la langue de l'app.
// La fiche garde ses codes : la classe (« clerc »), la sous-classe telle qu'elle a été choisie.

const dague = (armes as { armes: ArmeSrd[] }).armes.find((a) => a.nom === 'Dague')!;
const cuir = (armures as { armures: ArmureSrd[] }).armures.find((a) => a.nom === 'Armure de cuir')!;

function clerc(): Heros {
  const h = nouveauHeros('h', new Date('2026-12-18T10:00:00Z'));
  return { ...h, nom: 'Aria', classe: 'clerc', niveau: 3, sousClasse: 'Domaine de la Vie', espece: 'Halfelin', carac: { ...h.carac, dex: 16, for: 8 } };
}

describe('classes et équipement dans chaque langue (5.31)', () => {
  afterEach(() => choisirLangue('fr'));

  it('en français : rien ne change', async () => {
    const h = clerc();
    expect(nomClasse(h)).toBe('Clerc (Domaine de la Vie)');
    expect(nomEspece(h.espece)).toBe('Halfelin');
    const a = await chargerAptitudes();
    expect(sousClasseConnue(h, a)).toBe(true);
    expect(ressourcesDuHeros(h, a).map((r) => r.nom)).toEqual(['Conduit divin']);
    const x = armeDepuisSrd(dague, h, 'a');
    expect(x.nom).toBe('Dague');
    expect(x.carac).toBe('dex');
    expect(x.notes).toMatch(/botte\u00a0?: Coup double$/);
    expect(possessionArmure(cuir, 'p').nom).toBe('Armure de cuir');
  });

  it('en anglais : un clerc français garde sa sous-classe, tout se lit en anglais', async () => {
    choisirLangue('en');
    const h = clerc();
    expect(CLASSES.clerc!.nom).toBe('Cleric');
    expect(nomClasse(h)).toBe('Cleric (Life Domain)');
    expect(nomEspece('Halfelin')).toBe('Halfling');
    const a = await chargerAptitudes();
    expect(sousClasseConnue(h, a)).toBe(true);
    expect(sousClasseConnue({ ...h, sousClasse: 'Life Domain' }, a)).toBe(true);
    const noms = aptitudesDuHeros(h, a).map((x) => x.nom);
    expect(noms).toContain('Channel Divinity');
    expect(noms).toContain('Disciple of Life');
    const r = ressourcesDuHeros(h, a);
    expect(r.map((x) => x.nom)).toEqual(['Channel Divinity']);
    expect(LIBELLES_RECUP[r[0]!.recup]).toBe('1 on a Short Rest, all on a Long Rest');
    expect(desDeClasse({ ...h, classe: 'roublard' }, a)[0]!.nom).toBe('Sneak Attack');
    expect(a.attribution).toContain('SRD 5.2.1');
    // La dague : nom et propriétés anglais, mais la Finesse se lit toujours sur la table française.
    const x = armeDepuisSrd(dague, h, 'a');
    expect(x.nom).toBe('Dagger');
    expect(x.carac).toBe('dex');
    expect(x.degats[0]!.type).toBe('perforant');
    expect(x.notes).toContain('mastery: Nick');
    expect(possessionArmure(cuir, 'p').nom).toBe('Leather Armor');
    expect(possessionBouclier('b').nom).toBe('Shield');
  });

  it('en espagnol : les mêmes aptitudes, aux mêmes niveaux', async () => {
    const fr = await chargerAptitudes();
    choisirLangue('es');
    const es = await chargerAptitudes();
    for (const k of Object.keys(fr.classes)) {
      expect(es.classes[k]!.aptitudes.map((x) => x.niveau), k).toEqual(fr.classes[k]!.aptitudes.map((x) => x.niveau));
      expect(es.classes[k]!.aptitudes[0]!.nom, k).not.toBe(fr.classes[k]!.aptitudes[0]!.texte[0]);
      expect(es.classes[k]!.colonnes, k).toEqual(fr.classes[k]!.colonnes);
    }
    expect(nomClasse(clerc())).toBe('Clérigo (Dominio de la vida)');
    expect(ressourcesDuHeros({ ...clerc(), classe: 'barbare' }, es)[0]!.nom).toBe('Furia');
  });
});
