// 6.103 : le donjon Espace : l'espace infini, ses sauts en temps réel, sa carte.
import { describe, expect, it } from 'vitest';
import { arriveeInfini, departInfini, etatPlanete, lancerSautInfini, NOUVEAU, nouveauSystemeCarte, rayonSysteme, systemeCourant, systemeInfini } from '../src/domaine/espaceInfini';
import { genererMonde } from '../src/ui/monde';

describe('6.103 : l’espace infini', () => {
  it('part amarré à la première station d’un premier système', () => {
    const e = departInfini(123, 'questerprise', genererMonde);
    const sys = systemeInfini(systemeCourant(e.infini!), genererMonde);
    expect(e.amarre).toBe(sys.stations[0]!.id);
    expect(e.infini!.systemes).toHaveLength(1);
    expect(e.actif).toBe(true);
  });
  it('chaque système a de quatre à sept planètes', () => {
    const vus = new Set<number>();
    for (let g = 1; g < 80; g++) {
      const sys = systemeInfini(nouveauSystemeCarte(g * 7919, 0), genererMonde);
      const n = sys.corps.filter((c) => !c.parent).length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(7);
      vus.add(n);
    }
    expect(vus.size).toBe(4);
  });
  it('un saut vers l’inconnu ajoute un système relié ; un retour n’en ajoute pas', () => {
    let e = departInfini(9, 'questerprise', genererMonde);
    e = lancerSautInfini(e, NOUVEAU, 7, 1000);
    expect(e.amarre).toBeUndefined();
    expect(e.saut!.fin - e.saut!.debut).toBe(7 * 60000);
    const a = arriveeInfini(e, genererMonde);
    expect(a.nouveau).toBe(true);
    expect(a.etat.saut).toBeUndefined();
    expect(a.etat.infini!.systemes).toHaveLength(2);
    expect(a.etat.infini!.courant).toBe('s1');
    expect(a.systeme.depuis).toBe('s0');
    // Le même départ donne le même système suivant.
    expect(arriveeInfini(lancerSautInfini(departInfini(9, 'questerprise', genererMonde), NOUVEAU, 3, 0), genererMonde).systeme.graine).toBe(a.systeme.graine);
    const b = arriveeInfini(lancerSautInfini(a.etat, 's0', 3, 0), genererMonde);
    expect(b.nouveau).toBe(false);
    expect(b.etat.infini!.systemes).toHaveLength(2);
    expect(b.etat.infini!.courant).toBe('s0');
  });
  it('le bord du système est au-delà de toutes ses planètes ; les planètes inconnues, connues, posées', () => {
    const e = departInfini(5, 'questerprise', genererMonde);
    const sys = systemeInfini(systemeCourant(e.infini!), genererMonde);
    const r = rayonSysteme(sys);
    for (const c of sys.corps) expect(Math.hypot(c.pos[0], c.pos[2])).toBeLessThan(r);
    const autre = sys.corps.find((c) => !e.decouvertes.includes(c.id))!;
    expect(etatPlanete(e, autre.id)).toBe('inconnue');
    expect(etatPlanete(e, e.decouvertes[0]!)).toBe('connue');
    expect(etatPlanete({ ...e, infini: { ...e.infini!, posees: [autre.id] } }, autre.id)).toBe('posee');
  });
});
