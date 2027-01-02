import { describe, expect, it } from 'vitest';
import { choixOrdinateur, hasardDuel, jouerTour, nouveauDuel, type Duel } from '../src/domaine/duel';
import { debutTour, DUREE_FIN, DUREE_MANOEUVRE, dureeReplay, instant, nomFichierReplay, planAuto, planDe, sujetDe, type DonneesReplay } from '../src/domaine/replayDuel';

function unDuel(): DonneesReplay {
  let d: Duel = nouveauDuel('intercepteur', 'intercepteur');
  const h = hasardDuel(42);
  for (let k = 0; k < 30 && !d.fin && !d.perdus; k++) d = jouerTour(d, choixOrdinateur(d, 0, 'as', h), choixOrdinateur(d, 1, 'as', h));
  return { version: 1, decor: 'ciel', styles: ['biplan', 'triplan'], profils: ['intercepteur', 'intercepteur'], noms: ['A', 'B'], historique: d.historique, ...(d.fin ? { fin: d.fin } : {}), date: '2027-01-02T18:50:00.000Z' };
}

describe('le replay du duel (6.134)', () => {
  const d = unDuel();
  it('la frise : chaque tour, sa manœuvre puis ses tirs, et la fin', () => {
    expect(d.historique.length).toBeGreaterThan(0);
    expect(instant(d, 0)).toMatchObject({ tour: 0, phase: 'manoeuvre', f: 0 });
    expect(instant(d, DUREE_MANOEUVRE / 2).f).toBeCloseTo(0.5);
    expect(instant(d, DUREE_MANOEUVRE + 100).phase).toBe(d.historique[0]!.tirs.length ? 'tirs' : 'tirs');
    const n = d.historique.length;
    expect(instant(d, debutTour(d, n - 1) + 10).tour).toBe(n - 1);
    expect(instant(d, dureeReplay(d) - 10).phase).toBe('fin');
    expect(dureeReplay(d) - debutTour(d, n)).toBe(DUREE_FIN);
  });
  it('le réalisateur coupe sur le tireur au moment des tirs, et varie ses plans', () => {
    const k = d.historique.findIndex((t) => t.tirs.length);
    expect(k).toBeGreaterThanOrEqual(0);
    const it0 = instant(d, debutTour(d, k) + DUREE_MANOEUVRE + 200);
    const p = planAuto(d, it0, 200);
    expect(p.startsWith('epaule')).toBe(true);
    const plans = new Set(Array.from({ length: 8 }, (_, t) => planAuto({ ...d, historique: Array.from({ length: 8 }, () => ({ ...d.historique[0]!, tirs: [] })) }, { tour: t, phase: 'manoeuvre', f: 0.5, s: 0 }, 150)));
    expect(plans.size).toBeGreaterThanOrEqual(5);
    // De loin, pas de plan fixe ni de cockpit : de côté.
    expect(planAuto({ ...d, historique: [{ ...d.historique[0]!, tirs: [] }, { ...d.historique[0]!, tirs: [] }, { ...d.historique[0]!, tirs: [] }] }, { tour: 2, phase: 'manoeuvre', f: 0.5, s: 0 }, 600)).toBe('cote');
  });
  it('la caméra choisie passe avant le réalisateur ; le zoom suit le bon appareil', () => {
    const it0 = instant(d, 100);
    expect(planDe('poursuite1', d, it0, 100)).toBe('poursuite1');
    expect(sujetDe('poursuite1', d, it0)).toBe(1);
    expect(sujetDe('cockpit0', d, it0)).toBe(1);
  });
  it('le nom du fichier', () => {
    expect(nomFichierReplay(d, 'mp4')).toBe('questaria-duel-2027-01-02-18-50.mp4');
  });
});
