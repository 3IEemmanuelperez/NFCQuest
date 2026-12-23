// La notice : le mode d'emploi de l'app, lisible sur téléphone, disponible hors ligne
// (elle fait partie de l'app elle-même). Ouverte depuis l'accueil, sous le numéro de version.
// 5.34 : une notice par langue (notices/fr.tsx, en.tsx, es.tsx), mêmes chapitres, mêmes identifiants.
import { useEffect, useState } from "preact/hooks";
import { langue, t } from "../i18n";
import { Bouton } from "./commun";
import { Generique, mouvementReduit } from "./generique";
import { preparerMusique, type Musique } from "./musique";
import { ICONES } from "./icones";
import { CHAPITRES as CHAPITRES_FR } from "./notices/fr";
import { CHAPITRES as CHAPITRES_EN } from "./notices/en";
import { CHAPITRES as CHAPITRES_ES } from "./notices/es";
import type { Chapitre } from "./notices/outils";
import { defilerA } from "./grimoireOuvert";

// 6.48 : la notice japonaise viendra ; en attendant, le japonais lit l'anglaise.
const NOTICES: Record<string, Chapitre[]> = { fr: CHAPITRES_FR, en: CHAPITRES_EN, es: CHAPITRES_ES, ja: CHAPITRES_EN };

export function EcranNotice({ onTermine }: { onTermine: () => void }) {
  // 6.24 : les remerciements ne se déplient pas, ils partent en générique.
  const [generique, setGenerique] = useState<{ chapitre: Chapitre; musique: Musique | undefined }>();
  useEffect(() => {
    defilerA("quete", 0);
  }, []);
  return (
    <section class="ecran notice">
      <h1>{t("notice.titre")}</h1>
      <p class="contexte">{t("notice.version", { v: __APP_VERSION__ })}</p>
      {(NOTICES[langue()] ?? CHAPITRES_FR).map((c) => (
        <details key={c.id} id={`notice-${c.id}`} class="notice-chapitre">
          <summary
            onClick={(e) => {
              if (c.id !== "merci" || mouvementReduit()) return;
              e.preventDefault();
              setGenerique({ chapitre: c, musique: preparerMusique() });
            }}
          >
            <span class="ico" aria-hidden="true">
              {ICONES[c.icone]}
            </span>
            {c.titre}
          </summary>
          <div class="notice-corps">{c.contenu}</div>
        </details>
      ))}
      <Bouton onClick={onTermine}>{t("commun.termine")}</Bouton>
      {generique && (
        <Generique titre={generique.chapitre.titre} musique={generique.musique} onSortir={() => setGenerique(undefined)}>
          {generique.chapitre.contenu}
        </Generique>
      )}
    </section>
  );
}
