// Le Grimoire (onglet de gauche) : la Compagnie, le Bestiaire, le Questadex, l'Atlas, les Sorts, le Combat et les Règles.
import { useEffect, useState } from 'preact/hooks';
import type { Id } from '../domaine/types';
import { EcranBestiaire } from './bestiaire';
import { EcranCompagnie } from './compagnie';
import { OngletCombat, useCombat } from './melee';
import { RecueilSorts } from './sorts';
import { EcranQuestadex } from './questadex';
import { EcranAtlas } from './atlas';
import { OngletRegles } from './regles';
import { allerA, useNavigation, type OngletHaut } from './navigation';
import { table } from '../i18n';

const NOMS = table<OngletHaut>({
  compagnie: 'grimoire.compagnie',
  bestiaire: 'grimoire.bestiaire',
  questadex: 'grimoire.questadex',
  atlas: 'grimoire.atlas',
  sorts: 'grimoire.sorts',
  combat: 'grimoire.combat',
  regles: 'grimoire.regles',
});

/** Les onglets du haut n'affichent qu'une icône ; le nom reste pour la lecture vocale. */
const SIGNES: Record<OngletHaut, string> = {
  compagnie: '⚜\uFE0E',
  bestiaire: '♞\uFE0E',
  questadex: '❖\uFE0E',
  atlas: '✥\uFE0E',
  sorts: '✧',
  combat: '⚔\uFE0E',
  regles: '§',
};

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
        {(['compagnie', 'bestiaire', 'questadex', 'atlas', 'sorts', 'combat', 'regles'] as const).map((o) => (
          <button
            key={o}
            role="tab"
            aria-selected={nav.haut === o}
            aria-label={o === 'combat' && combat.length > 0 ? `${NOMS[o]} (${combat.length})` : NOMS[o]}
            title={NOMS[o]}
            class={nav.haut === o ? 'choix actif onglet-icone' : 'choix onglet-icone'}
            onClick={() => allerA({ haut: o })}
          >
            <span aria-hidden="true">{SIGNES[o]}</span>
            {o === 'combat' && combat.length > 0 && (
              <span class="onglet-compte" aria-hidden="true">
                {combat.length}
              </span>
            )}
          </button>
        ))}
      </div>
      <div hidden={nav.haut !== 'compagnie'}>{visites.has('compagnie') && <EcranCompagnie />}</div>
      <div hidden={nav.haut !== 'bestiaire'}>
        {visites.has('bestiaire') && <EcranBestiaire depart={nav.departBestiaire} jeton={nav.jeton} />}
      </div>
      <div hidden={nav.haut !== 'questadex'}>{visites.has('questadex') && <EcranQuestadex />}</div>
      <div hidden={nav.haut !== 'atlas'}>{visites.has('atlas') && <EcranAtlas />}</div>
      <div hidden={nav.haut !== 'sorts'}>{visites.has('sorts') && <RecueilSorts />}</div>
      <div hidden={nav.haut !== 'combat'}>{visites.has('combat') && <OngletCombat onCombatNote={onCombatNote} />}</div>
      <div hidden={nav.haut !== 'regles'}>{visites.has('regles') && <OngletRegles />}</div>
    </section>
  );
}
