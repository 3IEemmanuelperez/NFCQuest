// Faire le ménage (écran Sauvegarde) : effacer une quête, ou repartir à neuf.
import { useEffect, useState } from "preact/hooks";
import { toutesLesQuetes } from "../domaine/jeu";
import {
  bilanEffacement,
  effacerQuete,
  repartirANeuf,
  type Bilan,
} from "../domaine/menage";
import type { Quete } from "../domaine/types";
import { base } from "../donnees/base";
import { Bouton, Ecran } from "./commun";
import { signalerHeros } from "./compagnie";
import { statutLisible } from "./quetes";

export type Effacement = { sorte: "quete"; quete: Quete } | { sorte: "tout" };

const pluriel = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

function lignesBilan(b: Bilan): string[] {
  return [
    b.journees && pluriel(b.journees, "journée", "journées"),
    b.entrees && pluriel(b.entrees, "entrée de journal", "entrées de journal"),
    b.combats && pluriel(b.combats, "combat", "combats"),
    b.fils && pluriel(b.fils, "fil", "fils"),
    b.pnjs && pluriel(b.pnjs, "PNJ", "PNJ"),
    b.lieux && pluriel(b.lieux, "lieu", "lieux"),
    b.indices && pluriel(b.indices, "indice", "indices"),
    b.objets && pluriel(b.objets, "objet", "objets"),
    b.photos && pluriel(b.photos, "photo", "photos"),
  ].filter((x): x is string => !!x);
}

/** La partie « Faire le ménage » de l'écran Sauvegarde. */
export function Menage({ onEffacer }: { onEffacer: (e: Effacement) => void }) {
  const [quetes, setQuetes] = useState<Quete[]>();
  useEffect(() => {
    toutesLesQuetes(base).then((q) => setQuetes(q.reverse()));
  }, []);
  if (!quetes) return null;
  return (
    <>
      <h2>Faire le ménage</h2>
      {quetes.length === 0 ? (
        <p class="contexte">Aucune quête pour l’instant.</p>
      ) : (
        <>
          <p>
            Effacer une quête de test, ou une aventure que tu ne veux plus
            garder. Pense à sauvegarder avant : un effacement est définitif.
          </p>
          {quetes.map((q) => (
            <div key={q.id} class="quete-ligne">
              <p>
                <strong>{q.titre}</strong>{" "}
                <span class="contexte">
                  · jour {q.jourCourant} · {statutLisible(q)}
                </span>
              </p>
              <button
                class="choix"
                onClick={() => onEffacer({ sorte: "quete", quete: q })}
              >
                Effacer…
              </button>
            </div>
          ))}
          <Bouton
            discret
            icone="effacer"
            onClick={() => onEffacer({ sorte: "tout" })}
          >
            Repartir à neuf…
          </Bouton>
        </>
      )}
    </>
  );
}

/** La page de confirmation : ce qui part, ce qui reste. */
export function ConfirmerEffacement({
  e,
  onFait,
  onAnnuler,
}: {
  e: Effacement;
  onFait: (message: string) => void;
  onAnnuler: () => void;
}) {
  const [bilan, setBilan] = useState<Bilan>();
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    if (e.sorte === "quete") bilanEffacement(base, e.quete.id).then(setBilan);
  }, []);
  const effacer = async () => {
    setEnvoi(true);
    if (e.sorte === "quete") await effacerQuete(base, e.quete.id);
    else await repartirANeuf(base);
    signalerHeros();
    onFait(
      e.sorte === "quete"
        ? `«\u00a0${e.quete.titre}\u00a0» est effacée.`
        : "Tout est prêt pour une nouvelle aventure. Ta Compagnie t’attend.",
    );
  };
  const lignes = bilan ? lignesBilan(bilan) : [];
  return (
    <Ecran
      titre={
        e.sorte === "quete"
          ? `Effacer\u00a0«\u00a0${e.quete.titre}\u00a0»\u00a0?`
          : "Repartir à neuf\u00a0?"
      }
    >
      <div class="carte">
        <p class="meteo-titre">Ce qui part</p>
        {e.sorte === "quete" ? (
          <>
            <p>
              La quête et tout ce qu’elle a créé{lignes.length ? " :" : "."}
            </p>
            {lignes.length > 0 && (
              <ul>
                {lignes.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
            <p class="contexte">
              Un lieu ou un PNJ croisé aussi dans une autre quête reste, sans
              les passages de celle-ci.
            </p>
          </>
        ) : (
          <p>
            Toutes les quêtes, leur journal, leurs combats et leurs photos ; les
            carnets de lieux, de PNJ, de fils, d’indices et l’inventaire ; la
            bourse.
          </p>
        )}
      </div>
      <div class="carte">
        <p class="meteo-titre">Ce qui reste</p>
        <p>
          Tes héros, tels quels : même fiche, même niveau, même XP.
          {e.sorte === "tout"
            ? " Tes univers, tes créatures et tes cartes."
            : " Les autres quêtes et la bourse."}
        </p>
      </div>
      <p>
        C’est <strong>définitif</strong>. Seule une sauvegarde faite avant
        permet de revenir en arrière.
      </p>
      <Bouton icone="effacer" desactive={envoi} onClick={effacer}>
        {e.sorte === "quete"
          ? "Effacer cette quête"
          : "Tout effacer et repartir à neuf"}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        Annuler
      </Bouton>
    </Ecran>
  );
}
