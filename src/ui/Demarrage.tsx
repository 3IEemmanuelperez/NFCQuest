// L'écran de démarrage : le nom de l'app, sa version, ses auteurs. Un toucher (ou quelques secondes)
// et l'on entre. Jamais quand un badge ouvre l'app : le badge doit répondre tout de suite.
import "@fontsource/cinzel/latin-600.css";
import { useEffect, useState } from "preact/hooks";
// Le logo (4.2) : « QUESTARIA™ » en Cinzel, dont le Q est une lune dans un soleil.
import logo from "../assets/questaria-logo.svg";
import { t } from "../i18n";

/** Le temps laissé à l'écran avant d'entrer tout seul. */
export const DUREE_DEMARRAGE = 3500;

export function Demarrage({ onEntrer }: { onEntrer: () => void }) {
  const [sortie, setSortie] = useState(false);
  const entrer = () => {
    if (sortie) return;
    setSortie(true);
    setTimeout(onEntrer, 450); // le temps du fondu
  };
  useEffect(() => {
    const t = setTimeout(entrer, DUREE_DEMARRAGE);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      class={sortie ? "demarrage sortie" : "demarrage"}
      role="button"
      tabIndex={0}
      aria-label={t("demarrage.entrer")}
      onClick={entrer}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && entrer()}
    >
      <div class="demarrage-centre">
        <div class="demarrage-filet" aria-hidden="true">
          <span />✦<span />
        </div>
        <h1 class="demarrage-nom">
          <img class="demarrage-logo" src={logo} alt="Questaria" />
        </h1>
        <p class="demarrage-devise">“Quest everywhere, your way”</p>
        <div class="demarrage-filet bas" aria-hidden="true">
          <span />❦<span />
        </div>
        <p class="demarrage-version">{t("demarrage.version", { version: __APP_VERSION__ })}</p>
        <p class="demarrage-auteurs">Emmanuel PEREZ - Claude AI</p>
      </div>
      <p class="demarrage-entrer">{t("demarrage.toucher")}</p>
    </div>
  );
}
