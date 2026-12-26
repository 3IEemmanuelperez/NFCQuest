// Le Grimoire (onglet de gauche) : la Compagnie, le Bestiaire, le Questadex, l'Atlas, les Sorts, le Combat et les Règles.
import { useEffect, useState } from 'preact/hooks';
import type { Id } from '../domaine/types';
import { EcranBestiaire } from './bestiaire';
import { EcranCompagnie } from './compagnie';
import { FicheACote, OngletCombat, ouvrirFicheLaterale, useCombat, useFicheLaterale } from './melee';
import { useGrimoireOuvert } from './grimoireOuvert';
import { t, table } from '../i18n';
import { RecueilSorts } from './sorts';
import { EcranQuestadex } from './questadex';
import { OngletCiel } from './ongletCiel';
import { EcranAtlas } from './atlas';
import { OngletRegles } from './regles';
import { allerA, useNavigation, type OngletHaut } from './navigation';
import { useReglages } from './reglages';

const NOMS = table<OngletHaut>({
  compagnie: 'grimoire.compagnie',
  bestiaire: 'grimoire.bestiaire',
  questadex: 'grimoire.questadex',
  ciel: 'grimoire.ciel',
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
  ciel: '✶',
  atlas: '✥\uFE0E',
  sorts: '✧',
  combat: '⚔\uFE0E',
  regles: '§',
};

export function Grimoire({ onCombatNote }: { onCombatNote: (entreeId: Id) => void }) {
  const nav = useNavigation();
  const combat = useCombat();
  // 6.20 : en mode grimoire, le combat se joue au centre ; ses fiches s'ouvrent ici.
  const ouvert = useGrimoireOuvert();
  const aCote = useFicheLaterale();
  const combatAuCentre = ouvert && combat.length > 0;
  useEffect(() => {
    if (!combatAuCentre && aCote) ouvrirFicheLaterale(undefined);
  }, [combatAuCentre]);
  // Chaque onglet n'est monté qu'une fois visité, puis gardé : une saisie en cours survit aux allers-retours.
  const [visites, setVisites] = useState(new Set<OngletHaut>([nav.haut]));
  // 6.67 : un onglet caché (interface épurée) reste visible tant qu'on y est.
  const caches = useReglages().modulesCaches;
  const montre = (o: OngletHaut) => o === nav.haut || !(caches as string[]).includes(o);
  useEffect(() => {
    setVisites((v) => (v.has(nav.haut) ? v : new Set([...v, nav.haut])));
  }, [nav.haut]);

  return (
    <section class="ecran grimoire">
      <div class="onglets-haut" role="tablist">
        {/* 6.92 : le Ciel prend la place du Questadex (qu'on ouvre désormais en bas de l'onglet Quête). */}
        {(['compagnie', 'bestiaire', 'ciel', 'atlas', 'sorts', 'combat', 'regles'] as const).filter(montre).map((o) => (
          <button
            key={o}
            role="tab"
            aria-selected={nav.haut === o}
            aria-label={o === 'combat' && combat.length > 0 ? `${NOMS[o]} (${combat.length})` : NOMS[o]}
            title={NOMS[o]}
            class={nav.haut === o ? 'choix actif onglet-icone' : 'choix onglet-icone'}
            onClick={() => (ouvrirFicheLaterale(undefined), allerA({ haut: o }))}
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
      {combatAuCentre && aCote && <FicheACote f={aCote} />}
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'compagnie'}>{visites.has('compagnie') && <EcranCompagnie />}</div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'bestiaire'}>
        {visites.has('bestiaire') && <EcranBestiaire depart={nav.departBestiaire} jeton={nav.jeton} ficheId={nav.ficheCreature} antagonisteId={nav.ficheAntagoniste} />}
      </div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'questadex'}>{visites.has('questadex') && <EcranQuestadex />}</div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'ciel'}>{visites.has('ciel') && <OngletCiel />}</div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'atlas'}>{visites.has('atlas') && <EcranAtlas />}</div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'sorts'}>{visites.has('sorts') && <RecueilSorts />}</div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'combat'}>
        {combatAuCentre ? <p class="contexte">{t('melee.auCentre')}</p> : visites.has('combat') && <OngletCombat onCombatNote={onCombatNote} />}
      </div>
      <div hidden={Boolean(combatAuCentre && aCote) || nav.haut !== 'regles'}>{visites.has('regles') && <OngletRegles />}</div>
    </section>
  );
}
