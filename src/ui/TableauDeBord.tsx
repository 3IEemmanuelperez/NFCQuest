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
import { MesQuetes } from './quetes';
import { ICONES, type NomIcone } from './icones';
import { BandeauJour } from './photo';
import { CarteAventure } from './aventureJeu';

const CLE_JOURNAL = 'nfcquest.journal';

interface GroupeJour {
  cle: string;
  titre: string;
  entrees: Entree[];
  journeeId?: Id;
}

function grouperParJour(
  entrees: Entree[],
  titres: Map<Id, string>,
  meteos: Map<string, string>,
  journees: Map<string, Id>,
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
      const journeeId = e.journeeId ?? journees.get(cle);
      g = { cle, titre, entrees: [], ...(journeeId ? { journeeId } : {}) };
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
  onNotice,
  onCarte,
  onAventures,
}: {
  onModifier: (id: Id) => void;
  onDeclarer: () => void;
  onSauvegarde: () => void;
  onCarnet: () => void;
  onCarnetPnj: () => void;
  onInventaire: () => void;
  onFils: () => void;
  onNotice: () => void;
  onCarte: () => void;
  onAventures: (mj?: string) => void;
}) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [titres, setTitres] = useState(new Map<Id, string>());
  const [sauvegarde, setSauvegarde] = useState<Date>();
  const [meteos, setMeteos] = useState(new Map<string, string>());
  const [journeesParCle, setJourneesParCle] = useState(new Map<string, Id>());
  // Le journal se replie ; l'app se souvient du choix (ouvert par défaut).
  const [journalOuvert, setJournalOuvert] = useState(() => {
    try {
      return localStorage.getItem(CLE_JOURNAL) !== 'ferme';
    } catch {
      return true;
    }
  });
  const [rev, setRev] = useState(0);

  useEffect(() => {
    (async () => {
      setEtat(await lireEtat(base));
      setEntrees(await toutesLesEntrees(base));
      const quetes = await base.quetes.toArray();
      setTitres(new Map(quetes.map((q) => [q.id, q.titre])));
      setSauvegarde(await derniereSauvegarde(base));
      const journees = await base.journees.toArray();
      setJourneesParCle(new Map(journees.map((j) => [`${j.queteId}-${j.numero}`, j.id] as const)));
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
          <Bouton discret icone="quete" onClick={onDeclarer}>
            Quête sans badge
          </Bouton>
        </div>
      ) : (
        <>
          <BandeauJour journeeId={etat.journee?.id} />
          <ResumeQuete etat={etat} />
          <CarteAventure onLireMj={(id) => onAventures(id)} />
        </>
      )}
      <MesQuetes etat={etat} onNouvelle={onDeclarer} onChange={() => setRev((r) => r + 1)} />

      <CarteHeros onChange={() => setRev((r) => r + 1)} />

      <details
        class="journal"
        open={journalOuvert}
        onToggle={(e) => {
          const ouvert = (e.currentTarget as HTMLDetailsElement).open;
          setJournalOuvert(ouvert);
          try {
            localStorage.setItem(CLE_JOURNAL, ouvert ? 'ouvert' : 'ferme');
          } catch {
            /* rien */
          }
        }}
      >
        <summary>
          <h2>Journal</h2>
        </summary>
        {entrees.length === 0 ? (
          <p class="contexte">Le journal est vide. Chaque badge touché y ajoute une ligne.</p>
        ) : (
          <Journal groupes={grouperParJour(entrees, titres, meteos, journeesParCle)} onModifier={onModifier} />
        )}
      </details>

      <div class="tuiles">
        <Tuile icone="aventure" nom="Aventures" large onClick={() => onAventures()} />
        <Tuile icone="carte" nom="Carte du monde" large onClick={onCarte} />
        <Tuile icone="inventaire" nom="Inventaire" onClick={onInventaire} />
        <Tuile icone="fil" nom="Fils" onClick={onFils} />
        <Tuile icone="lieu" nom="Lieux" onClick={onCarnet} />
        <Tuile icone="pnj" nom="PNJ" onClick={onCarnetPnj} />
        <Tuile icone="sauvegarde" nom="Sauvegarde" detail={depuis(sauvegarde)} onClick={onSauvegarde} />
        <Tuile icone="notice" nom="Notice" onClick={onNotice} />
      </div>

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

      <StatutApp onNotice={onNotice} />
    </section>
  );
}

/** Les 3 derniers jours en détail ; les plus anciens dans un bloc repliable. */
const JOURS_VISIBLES = 3;

function Journal({ groupes, onModifier }: { groupes: GroupeJour[]; onModifier: (id: Id) => void }) {
  const bloc = (g: GroupeJour) => (
    <div class="bloc" key={g.cle + g.entrees[0]!.id}>
      {g.journeeId && <BandeauJour journeeId={g.journeeId} petit />}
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

/** Une tuile de l'accueil : une grande icône, un mot. */
function Tuile({
  icone,
  nom,
  detail,
  large = false,
  onClick,
}: {
  icone: NomIcone;
  nom: string;
  detail?: string;
  large?: boolean;
  onClick: () => void;
}) {
  return (
    <button class={large ? 'tuile large' : 'tuile'} onClick={onClick}>
      <span class="tuile-icone" aria-hidden="true">
        {ICONES[icone]}
      </span>
      <span class="tuile-nom">{nom}</span>
      {detail && <span class="tuile-detail">{detail}</span>}
    </button>
  );
}
