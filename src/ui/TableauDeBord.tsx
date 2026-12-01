// Écran d'accueil (sans badge) : la quête, le jour, le journal brut.
import { useEffect, useState } from 'preact/hooks';
import { BADGES, NOMS_BADGES } from '../badges';
import { lireEtat, toutesLesEntrees, type EtatJeu } from '../domaine/jeu';
import type { Entree, Id } from '../domaine/types';
import { base } from '../donnees/base';
import { derniereSauvegarde } from '../donnees/sauvegarde';
import { libelleMeteo } from '../domaine/meteo';
import { Bouton, LigneEntree } from './commun';
import { ResumeQuete } from './ecrans';
import { depuis } from './EcranSauvegarde';
import { StatutApp } from './StatutApp';
import { CarteHeros } from './combat';
import { ouvrirPlateau } from './des';

interface GroupeJour {
  cle: string;
  titre: string;
  entrees: Entree[];
}

function grouperParJour(
  entrees: Entree[],
  titres: Map<Id, string>,
  meteos: Map<string, string>,
): GroupeJour[] {
  const groupes: GroupeJour[] = [];
  for (const e of entrees) {
    const cle = e.queteId ? `${e.queteId}-${e.contexte.jour}` : 'hors-quete';
    let g = groupes.at(-1);
    if (!g || g.cle !== cle) {
      const meteo = meteos.get(cle);
      const titre = e.queteId
        ? `Jour ${e.contexte.jour} — ${titres.get(e.queteId) ?? 'quête'}${meteo ? ` · ${meteo}` : ''}`
        : 'Hors quête';
      g = { cle, titre, entrees: [] };
      groupes.push(g);
    }
    g.entrees.push(e);
  }
  return groupes;
}

export function TableauDeBord({
  onModifier,
  onDeclarer,
  onSauvegarde,
  onCarnet,
  onCarnetPnj,
  onInventaire,
  onFils,
  onBestiaire,
  onCompagnie,
}: {
  onModifier: (id: Id) => void;
  onDeclarer: () => void;
  onSauvegarde: () => void;
  onCarnet: () => void;
  onCarnetPnj: () => void;
  onInventaire: () => void;
  onFils: () => void;
  onBestiaire: () => void;
  onCompagnie: () => void;
}) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [titres, setTitres] = useState(new Map<Id, string>());
  const [sauvegarde, setSauvegarde] = useState<Date>();
  const [meteos, setMeteos] = useState(new Map<string, string>());
  const [rev, setRev] = useState(0);

  useEffect(() => {
    (async () => {
      setEtat(await lireEtat(base));
      setEntrees(await toutesLesEntrees(base));
      const quetes = await base.quetes.toArray();
      setTitres(new Map(quetes.map((q) => [q.id, q.titre])));
      setSauvegarde(await derniereSauvegarde(base));
      const journees = await base.journees.toArray();
      setMeteos(
        new Map(
          journees.flatMap((j) => (j.meteo ? [[`${j.queteId}-${j.numero}`, libelleMeteo(j.meteo)] as const] : [])),
        ),
      );
    })();
  }, [rev]);

  if (!etat) return null;

  return (
    <section class="ecran">
      {etat.etat === 'E0' ? (
        <div class="carte">
          <p>Aucune quête en cours. Touche le badge Aube pour en commencer une.</p>
          <Bouton discret onClick={onDeclarer}>
            Déclarer une quête sans badge
          </Bouton>
        </div>
      ) : (
        <ResumeQuete etat={etat} />
      )}

      <CarteHeros onChange={() => setRev((r) => r + 1)} />

      <h2>Journal</h2>
      {entrees.length === 0 ? (
        <p class="contexte">Le journal est vide. Chaque badge touché y ajoute une ligne.</p>
      ) : (
        <Journal groupes={grouperParJour(entrees, titres, meteos)} onModifier={onModifier} />
      )}

      <div class="rangee">
        <Bouton onClick={onCompagnie}>Compagnie</Bouton>
        <Bouton onClick={onBestiaire}>Bestiaire</Bouton>
      </div>
      <Bouton discret onClick={ouvrirPlateau}>
        Dés
      </Bouton>
      <div class="rangee">
        <Bouton discret onClick={onInventaire}>
          Inventaire
        </Bouton>
        <Bouton discret onClick={onFils}>
          Fils
        </Bouton>
      </div>
      <div class="rangee">
        <Bouton discret onClick={onCarnet}>
          Carnet de lieux
        </Bouton>
        <Bouton discret onClick={onCarnetPnj}>
          Carnet de PNJ
        </Bouton>
      </div>
      <Bouton discret onClick={onSauvegarde}>
        Sauvegarde · dernière : {depuis(sauvegarde)}
      </Bouton>

      <details class="test">
        <summary>Simuler un badge (essais sans NFC)</summary>
        <div class="liens-test">
          {BADGES.map((b) => (
            <a key={b} class={`lien-test b-${b}`} href={`?b=${b}&v=1`}>
              {NOMS_BADGES[b]}
            </a>
          ))}
        </div>
      </details>

      <StatutApp />
    </section>
  );
}

/** Les 3 derniers jours en détail ; les plus anciens dans un bloc repliable. */
const JOURS_VISIBLES = 3;

function Journal({ groupes, onModifier }: { groupes: GroupeJour[]; onModifier: (id: Id) => void }) {
  const bloc = (g: GroupeJour) => (
    <div class="bloc" key={g.cle + g.entrees[0]!.id}>
      <h3>{g.titre}</h3>
      {g.entrees.map((e) => (
        <LigneEntree key={e.id} e={e} onClick={() => onModifier(e.id)} />
      ))}
    </div>
  );
  const recents = groupes.slice(0, JOURS_VISIBLES);
  const anciens = groupes.slice(JOURS_VISIBLES);
  return (
    <>
      {recents.map(bloc)}
      {anciens.length > 0 && (
        <details class="anciens">
          <summary>
            Jours plus anciens ({anciens.length})
          </summary>
          {anciens.map(bloc)}
        </details>
      )}
    </>
  );
}
