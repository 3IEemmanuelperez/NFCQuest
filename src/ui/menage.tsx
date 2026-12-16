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
import { Bouton, Ecran, Gras } from "./commun";
import { signalerHeros } from "./compagnie";
import { statutLisible } from "./quetes";
import { t, tp } from "../i18n";

export type Effacement = { sorte: "quete"; quete: Quete } | { sorte: "tout" };

const COMPTES = ["journees", "entrees", "combats", "fils", "pnjs", "lieux", "indices", "objets", "photos"] as const;

function lignesBilan(b: Bilan): string[] {
  return COMPTES.filter((k) => b[k]).map((k) => tp(`menage.n.${k}`, b[k]));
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
      <h2>{t("menage.titre")}</h2>
      {quetes.length === 0 ? (
        <p class="contexte">{t("menage.aucune")}</p>
      ) : (
        <>
          <p>{t("menage.intro")}</p>
          {quetes.map((q) => (
            <div key={q.id} class="quete-ligne">
              <p>
                <strong>{q.titre}</strong>{" "}
                <span class="contexte">
                  {t("menage.jour", { n: q.jourCourant, statut: statutLisible(q) })}
                </span>
              </p>
              <button
                class="choix"
                onClick={() => onEffacer({ sorte: "quete", quete: q })}
              >
                {t("menage.effacer")}
              </button>
            </div>
          ))}
          <Bouton
            discret
            icone="effacer"
            onClick={() => onEffacer({ sorte: "tout" })}
          >
            {t("menage.repartir")}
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
        ? t("menage.effacee", { titre: e.quete.titre })
        : t("menage.toutPret"),
    );
  };
  const lignes = bilan ? lignesBilan(bilan) : [];
  return (
    <Ecran
      titre={
        e.sorte === "quete"
          ? t("menage.effacerTitre", { titre: e.quete.titre })
          : t("menage.repartirTitre")
      }
    >
      <div class="carte">
        <p class="meteo-titre">{t("menage.partQuoi")}</p>
        {e.sorte === "quete" ? (
          <>
            <p>{lignes.length ? t("menage.queteEtTout") : t("menage.queteEtToutSeul")}</p>
            {lignes.length > 0 && (
              <ul>
                {lignes.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
            <p class="contexte">{t("menage.croise")}</p>
          </>
        ) : (
          <p>{t("menage.toutPart")}</p>
        )}
      </div>
      <div class="carte">
        <p class="meteo-titre">{t("menage.resteQuoi")}</p>
        <p>{e.sorte === "tout" ? t("menage.resteTout") : t("menage.resteQuete")}</p>
      </div>
      <p>
        <Gras texte={t("menage.definitif")} />
      </p>
      <Bouton icone="effacer" desactive={envoi} onClick={effacer}>
        {e.sorte === "quete" ? t("menage.effacerQuete") : t("menage.toutEffacer")}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        {t("menage.annuler")}
      </Bouton>
    </Ecran>
  );
}
