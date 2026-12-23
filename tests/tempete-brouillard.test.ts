import { describe, expect, it } from 'vitest';
import { coherente, effetsRegles, nomType, REGLES, TYPES_METEO, tirerMeteo } from '../src/domaine/meteo';
import { neigeAccumulee, NEIGE_PAR_JOUR, voile } from '../src/domaine/paysage';
import { meteoDuDonjon, METEOS_DONJON } from '../src/domaine/intemperies';
import { planNuages } from '../src/domaine/ciel';
import fr from '../data/meteo.json';
import en from '../data/en/meteo.json';
import es from '../data/es/meteo.json';

describe('6.40 · la tempête de neige', () => {
  it('existe dans les trois langues, avec ses présages', () => {
    expect(TYPES_METEO).toContain('tempete');
    for (const d of [fr, en, es]) {
      expect((d.types as Record<string, { nom: string }>).tempete!.nom).toBeTruthy();
      expect((d.presages as Record<string, string[]>).tempete!.length).toBeGreaterThanOrEqual(5);
    }
    expect(nomType('tempete')).toBeTruthy();
  });
  it('ne souffle qu’au froid, l’hiver ou dans les pays froids', () => {
    expect(coherente({ type: 'tempete', temperature: 3 }, 'tempere', 'hiver').type).not.toBe('tempete');
    expect(coherente({ type: 'tempete', temperature: 0 }, 'froid', 'hiver').type).toBe('tempete');
    expect(fr.climats.aride.saisons.hiver.poids.tempete).toBe(0);
    let vue = false;
    let s = 1;
    const h = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 400 && !vue; k++) vue = tirerMeteo('froid', 'hiver', undefined, h).type === 'tempete';
    expect(vue).toBe(true);
  });
  it('rappelle les règles de la neige et du vent', () => {
    expect(effetsRegles({ type: 'tempete', temperature: 0 }, 'froid')).toEqual(expect.arrayContaining([REGLES.neige, REGLES.vent]));
  });
  it('dépose plus de neige qu’une journée de neige, voile le ciel et se dessine comme la neige', () => {
    expect(neigeAccumulee(['tempete'], 0.1)).toBeCloseTo(NEIGE_PAR_JOUR * 1.5);
    expect(neigeAccumulee(['tempete'], 0.1)).toBeGreaterThan(neigeAccumulee(['neige'], 0.1));
    expect(voile('tempete')).toBeGreaterThanOrEqual(voile('neige'));
    expect(planNuages('tempete').vitesse).toBeGreaterThan(planNuages('neige').vitesse);
    expect(meteoDuDonjon('tempete', METEOS_DONJON)).toBe('neige');
    expect(meteoDuDonjon('tempete', ['pluie'])).toBeUndefined();
  });
});
