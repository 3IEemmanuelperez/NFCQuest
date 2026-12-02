// Le Grimoire (onglet de gauche) : la Compagnie, le Bestiaire et le Combat, réunis pour les dés.
import { useEffect, useState } from 'preact/hooks';
import type { Id } from '../domaine/types';
import { EcranBestiaire } from './bestiaire';
import { EcranCompagnie } from './compagnie';
import { OngletCombat, useCombat } from './melee';
import { RecueilSorts } from './sorts';
import { allerA, useNavigation, type OngletHaut } from './navigation';

const NOMS: Record<OngletHaut, string> = { compagnie: 'Compagnie', bestiaire: 'Bestiaire', sorts: 'Sorts', combat: 'Combat' };

export function Grimoire({ onCombatNote }: { onCombatNote: (entreeId: Id) => void }) {
  const nav = useNavigation();
  const combat = useCombat();
  // Chaque onglet n'est monté qu'une fois visité, puis gardé : une saisie en cours survit aux allers-retours.
  const [visites, setVisites] = useState(new Set<OngletHaut>([nav.haut]));
  useEffect(() => {
    setVisites((v) => (v.has(nav.haut) ? v : new Set([...v, nav.haut])));
  }, [nav.haut]);

  return (
    <section class="ecran grimoire">
      <div class="onglets-haut" role="tablist">
        {(['compagnie', 'bestiaire', 'sorts', 'combat'] as const).map((o) => (
          <button key={o} role="tab" aria-selected={nav.haut === o} class={nav.haut === o ? 'choix actif' : 'choix'} onClick={() => allerA({ haut: o })}>
            {NOMS[o]}
            {o === 'combat' && combat.length > 0 ? ` (${combat.length})` : ''}
          </button>
        ))}
      </div>
      <div hidden={nav.haut !== 'compagnie'}>{visites.has('compagnie') && <EcranCompagnie />}</div>
      <div hidden={nav.haut !== 'bestiaire'}>
        {visites.has('bestiaire') && <EcranBestiaire depart={nav.departBestiaire} jeton={nav.jeton} />}
      </div>
      <div hidden={nav.haut !== 'sorts'}>{visites.has('sorts') && <RecueilSorts />}</div>
      <div hidden={nav.haut !== 'combat'}>{visites.has('combat') && <OngletCombat onCombatNote={onCombatNote} />}</div>
    </section>
  );
}
