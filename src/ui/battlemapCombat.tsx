// 6.21 : la battlemap du combat, à droite avec les Dés, en mode grimoire (tablette en paysage).
// Le combat lui confie ses combattants (à poser, à terre) et son round ; elle garde ses pions après.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { campDe } from '../domaine/arene';
import type { Bestiaire } from '../domaine/bestiaire';
import { type Camp, TAILLES_PION, type TaillePion } from '../domaine/cartes';
import type { Heros } from '../domaine/heros';
import { chargerBestiaireComplet } from '../domaine/univers';
import { base } from '../donnees/base';
import { surModifBestiaire } from './bestiaire';
import { FenetreCarte, type LienCombat } from './carte';
import { surModifHeros } from './compagnie';
import { choisirBattlemapCombat, type Combattant, ecrireTour, fichesEnLice, useBattlemapCombat, useCombat, useTour } from './melee';

/** La taille d'un pion d'après celle de la créature (« M ou P » → M) ; un héros est Moyen. */
export function tailleDuPion(taille: string | undefined): TaillePion {
  const premiere = (taille ?? '').split(/\s+/)[0] ?? '';
  return TAILLES_PION.some((x) => x.id === premiere) ? (premiere as TaillePion) : 'M';
}

/** Le camp d'un pion : la Compagnie en bleu, les alliés en vert, le reste en rouge. */
export function campDuPion(c: Pick<Combattant, 'sorte' | 'camp'>): Camp {
  if (campDe(c) === 'eux') return 'ennemi';
  return c.sorte === 'heros' ? 'heros' : 'allie';
}

export function BattlemapDuCombat() {
  const bm = useBattlemapCombat();
  const cs = useCombat();
  const tour = useTour();
  const [b, setB] = useState<Bestiaire>();
  const [fiches, setFiches] = useState<Heros[]>([]);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const lire = () => chargerBestiaireComplet(base).then(setB);
    lire();
    return surModifBestiaire(lire);
  }, []);
  useEffect(() => surModifHeros(() => setRev((r) => r + 1)), []);
  useEffect(() => {
    fichesEnLice().then(setFiches);
  }, [rev, cs.length]);

  // Une même demande tant que la battlemap ne change pas : la carte ne se relit pas à chaque coup.
  const d = useMemo(() => (bm === 'nouvelle' ? { nouvelle: 'battlemaps', jeton: Date.now() } : { ...(bm ? { carteId: bm } : {}), jeton: Date.now() }), [bm]);
  if (!bm) return null;

  const parId = new Map(fiches.map((h) => [h.id, h]));
  const lien: LienCombat = {
    combattants: cs.map((c) => {
      const h = c.herosId ? parId.get(c.herosId) : undefined;
      return {
        cle: c.cle,
        nom: c.nom,
        camp: campDuPion(c),
        taille: h ? 'M' : tailleDuPion(c.creatureId ? b?.parId.get(c.creatureId)?.taille : undefined),
        aTerre: c.herosId ? (h?.pv.actuels ?? 1) <= 0 : c.pv <= 0,
      };
    }),
    ...(tour ? { round: tour.round } : {}),
    onRound: (n) => tour && ecrireTour(Math.max(1, n), tour.cle),
    onCarte: (id) => choisirBattlemapCombat(id),
  };
  return <FenetreCarte key={bm} d={d} incruste={lien} />;
}
