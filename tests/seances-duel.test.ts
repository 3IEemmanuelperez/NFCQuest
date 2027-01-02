import { describe, expect, it } from 'vitest';
import { analyser, preparerSeance, situationAuHasard, SITUATIONS, tableau } from '../src/domaine/seancesDuel';
import { hasardDuel } from '../src/domaine/duel';

const seance = (cle: string) => preparerSeance(SITUATIONS.find((s) => s.cle === cle)!, ['intercepteur', 'intercepteur'], [false, false]);
const meilleure = (cle: string) => seance(cle).classement[0]!.mn.cle;

describe('les séances pratiques de l’école (6.132)', () => {
  it('chaque situation part du bon tableau', () => {
    const t = (cle: string) => tableau(seance(cle).duel.pilotes[0].repere, seance(cle).duel.pilotes[1].repere);
    expect(t('queue').jeSuisDansSaQueue).toBe(true);
    expect(t('sixHeures').ilEstDansMaQueue).toBe(true);
    expect(t('faceAFace').vue).toBe('avant');
    expect(t('croiseDroite').vue).toBe('avantDroite');
    expect(t('flancGauche').vue).toBe('gauche');
    expect(t('dessus').vue).toBe('haut');
  });
  it('les meilleures manœuvres suivent les principes enseignés', () => {
    expect(meilleure('queue')).toBe('toutDroit');
    expect(meilleure('fuyard')).toBe('pleinGaz');
    expect(['volteGauche', 'volteDroite', 'plongeeRetournee']).toContain(meilleure('sixHeures'));
    expect(['volteGauche', 'volteDroite']).toContain(meilleure('colle'));
    expect(['pleinGaz', 'toutDroit']).toContain(meilleure('faceAFace'));
    expect(['virageDroite', 'freinDroite']).toContain(meilleure('croiseDroite'));
    expect(['virageGauche', 'virageSerreGauche']).toContain(meilleure('flancGauche'));
    expect(meilleure('dessus')).toBe('cabreLent');
  });
  it('la notation : la meilleure est excellente, un coup de frein avec un ennemi dans la queue est à revoir', () => {
    const se = seance('sixHeures');
    expect(analyser(se, se.classement[0]!.mn.lettre).note).toBe('excellent');
    const frein = analyser(se, 'D');
    expect(frein.note).toBe('aRevoir');
    expect(frein.ilTireSur).toBeGreaterThan(0);
  });
  it('dans la queue, tout droit : on peut souvent tirer, il ne tire pas', () => {
    const a = analyser(seance('queue'), 'M');
    expect(a.jeTireSur).toBeGreaterThan(a.ilTireSur);
    expect(a.recus).toBe(0);
    expect(a.reponses).toBeGreaterThan(10);
  });
  it('une situation au hasard reste à portée', () => {
    const h = hasardDuel(7);
    for (let k = 0; k < 20; k++) {
      const s = situationAuHasard(h);
      const d = Math.hypot(...s.lui.pos);
      expect(d).toBeLessThan(460);
      expect(s.cle).toBe('hasard');
    }
  });
});
