// Écran d'accueil (sans badge) : la quête, le jour, le journal brut.
import { useEffect, useState } from 'preact/hooks';
import { BADGES, NOMS_BADGES } from '../badges';
import { lireEtat, toutesLesEntrees, type EtatJeu } from '../domaine/jeu';
import type { Entree, Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, LigneEntree } from './commun';
import { ResumeQuete } from './ecrans';
import { StatutApp } from './StatutApp';

interface GroupeJour {
  cle: string;
  titre: string;
  entrees: Entree[];
}

function grouperParJour(entrees: Entree[], titres: Map<Id, string>): GroupeJour[] {
  const groupes: GroupeJour[] = [];
  for (const e of entrees) {
    const cle = e.queteId ? `${e.queteId}-${e.contexte.jour}` : 'hors-quete';
    let g = groupes.at(-1);
    if (!g || g.cle !== cle) {
      const titre = e.queteId
        ? `Jour ${e.contexte.jour} — ${titres.get(e.queteId) ?? 'quête'}`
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
}: {
  onModifier: (id: Id) => void;
  onDeclarer: () => void;
}) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [entrees, setEntrees] = useState<Entree[]>([]);
  const [titres, setTitres] = useState(new Map<Id, string>());

  useEffect(() => {
    (async () => {
      setEtat(await lireEtat(base));
      setEntrees(await toutesLesEntrees(base));
      const quetes = await base.quetes.toArray();
      setTitres(new Map(quetes.map((q) => [q.id, q.titre])));
    })();
  }, []);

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

      <h2>Journal</h2>
      {entrees.length === 0 ? (
        <p class="contexte">Le journal est vide. Chaque badge touché y ajoute une ligne.</p>
      ) : (
        grouperParJour(entrees, titres).map((g) => (
          <div class="bloc" key={g.cle + g.entrees[0]!.id}>
            <h3>{g.titre}</h3>
            {g.entrees.map((e) => (
              <LigneEntree key={e.id} e={e} onClick={() => onModifier(e.id)} />
            ))}
          </div>
        ))
      )}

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
