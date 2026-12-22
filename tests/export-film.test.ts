import { describe, expect, it } from 'vitest';
import { alphaCarton, alphaLigne, choisirFormat, chronologie, FONDUS, nomDuFichier } from '../src/domaine/exportFilm';
import { dureeDansMontage, dureeGenerique, dureeMontage, GENERIQUE, lignesDuGenerique, nouveauMontage, nouveauPlan, montageVersSauvegarde, montageDepuisSauvegarde } from '../src/domaine/montage';

const plan = (n: string, duree = 3) => ({ ...nouveauPlan({ famille: 'creature', cibleId: n, nom: n } as any, false), duree });

describe('6.34 · le carton du début', () => {
  it('ne garde que les lignes qui ont un nom, rognées', () => {
    expect(lignesDuGenerique({ generique: [{ role: ' Présenté par ', nom: ' Emmanuel ' }, { role: 'Réalisé par', nom: '  ' }] })).toEqual([{ role: 'Présenté par', nom: 'Emmanuel' }]);
    expect(lignesDuGenerique({})).toEqual([]);
  });
  it('le premier plan tient le temps de lire le carton, les autres gardent leur durée', () => {
    const m = { ...nouveauMontage('Film'), plans: [plan('a', 2), plan('b', 4)], generique: [{ role: 'Présenté par', nom: 'E' }, { role: 'Réalisé par', nom: 'C' }] };
    const d = dureeGenerique(2);
    expect(d).toBeCloseTo(GENERIQUE.entree + 2 * GENERIQUE.parLigne + GENERIQUE.lecture);
    expect(dureeDansMontage(m, 0)).toBeCloseTo(d);
    expect(dureeDansMontage(m, 1)).toBe(4);
    expect(dureeMontage(m, new Map())).toBeCloseTo(d + 4);
    // Un premier plan plus long que le carton garde sa durée.
    expect(dureeDansMontage({ ...m, plans: [plan('a', 20)] }, 0)).toBe(20);
    expect(dureeGenerique(0)).toBe(0);
  });
  it('les lignes apparaissent l’une après l’autre, puis le carton s’efface', () => {
    expect(alphaLigne(0, 0)).toBe(0);
    expect(alphaLigne(GENERIQUE.entree + 2, 0)).toBe(1);
    expect(alphaLigne(GENERIQUE.entree + 2, 1)).toBe(0);
    expect(alphaCarton(0.5, 2)).toBe(1);
    expect(alphaCarton(dureeGenerique(2), 2)).toBe(0);
    expect(alphaCarton(1, 0)).toBe(0);
  });
  it('le carton part dans la sauvegarde', () => {
    const m = { ...nouveauMontage('Film'), generique: [{ role: 'Présenté par', nom: 'E' }] };
    expect(montageDepuisSauvegarde(JSON.parse(JSON.stringify(montageVersSauvegarde(m)))).generique).toEqual(m.generique);
  });
});

describe('6.34 · l’export en film', () => {
  it('préfère le MP4, sinon le WebM, sinon rien', () => {
    expect(choisirFormat((f) => f.startsWith('video/mp4'))).toMatch(/^video\/mp4/);
    expect(choisirFormat((f) => f === 'video/webm')).toBe('video/webm');
    expect(choisirFormat(() => false)).toBeUndefined();
    expect(choisirFormat(() => { throw new Error('x'); })).toBeUndefined();
  });
  it('donne un nom de fichier sage', () => {
    expect(nomDuFichier('Le Songe de Questaria !', 'video/mp4;codecs=avc1')).toBe('le-songe-de-questaria.mp4');
    expect(nomDuFichier('Été', 'video/webm')).toBe('ete.webm');
    expect(nomDuFichier('✦✦', 'video/mp4')).toBe('montage.mp4');
  });
  it('déroule les plans bout à bout, puis « Fin »', () => {
    const c = chronologie([3, 2.5, 4]);
    expect(c.plans.map((p) => [p.debut, p.fin])).toEqual([[0, 3], [3, 5.5], [5.5, 9.5]]);
    expect(c.finImages).toBe(9.5);
    expect(c.total).toBe(9.5 + FONDUS.fin);
  });
});
