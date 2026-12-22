import type { ComponentChildren } from "preact";
import { NOMS_BADGES } from "../badges";
import { NOMS_MODES, NOMS_MOMENTS, type Entree } from "../domaine/types";
import { ICONES_AUTO, Ico, type NomIcone } from "./icones";
import { enFrancais, locale, t } from "../i18n";

export function Ecran({
  titre,
  photo,
  children,
}: {
  titre: string;
  /** Le cadre doré d'une fiche (4.0), en haut à droite du titre. */
  photo?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <section class="ecran">
      {photo ? (
        <div class="fiche-tete">
          <h1 class="fiche-tete-texte">
            <Separe texte={titre} />
          </h1>
          {photo}
        </div>
      ) : (
        <h1>
          <Separe texte={titre} />
        </h1>
      )}
      {children}
    </section>
  );
}

/** Un titre en plusieurs morceaux (« Smaug · Identité ») : les morceaux sont séparés par une barre orange. */
export function Separe({ texte }: { texte: string }) {
  const morceaux = texte.split(" · ");
  return (
    <>
      {morceaux.map((m, i) => (
        <>
          {i > 0 && (
            <span class="separe" aria-hidden="true">
              |
            </span>
          )}
          {m}
        </>
      ))}
    </>
  );
}

export function Bouton({
  children,
  onClick,
  discret = false,
  desactive = false,
  icone,
}: {
  children: ComponentChildren;
  onClick: () => void;
  discret?: boolean;
  desactive?: boolean;
  /** L'icône posée devant le libellé ; les libellés courants la reçoivent seuls. */
  icone?: NomIcone;
}) {
  const auto =
    typeof children === "string" ? ICONES_AUTO[enFrancais(children.trim())] : undefined;
  const n = icone ?? auto;
  return (
    <button
      class={discret ? "bouton discret" : "bouton"}
      onClick={onClick}
      disabled={desactive}
    >
      {n && <Ico n={n} />}
      {children}
    </button>
  );
}

/** « jour 2, matin, en route » */
export function texteContexte(e: Entree): string {
  const morceaux = [
    e.contexte.jour > 0 ? t("commun.jour", { n: e.contexte.jour }) : t("commun.horsQuete"),
    NOMS_MOMENTS[e.contexte.moment],
  ];
  const mode = NOMS_MODES[e.contexte.mode];
  if (mode) morceaux.push(mode);
  return morceaux.join(", ");
}

export function heure(iso: string): string {
  return new Date(iso).toLocaleTimeString(locale(), {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LigneEntree({
  e,
  onClick,
  vignette,
}: {
  e: Entree;
  onClick?: () => void;
  /** 6.31 : la photo ou la vidéo de l'entrée, en petit. */
  vignette?: ComponentChildren;
}) {
  const contenu = (
    <>
      <span class={`pastille b-${e.badge}`} aria-hidden="true" />
      <span class="ligne-texte">
        <span class="ligne-resume">
          {e.fort && (
            <span class="etoile" aria-label={t("commun.momentFort")}>
              ★{" "}
            </span>
          )}
          {e.resume}
        </span>
        {e.texteJoueur && <span class="ligne-joueur">{e.texteJoueur}</span>}
      </span>
      {vignette}
      <span class="ligne-heure">{heure(e.creeLe)}</span>
    </>
  );
  return onClick ? (
    <button
      class="ligne"
      onClick={onClick}
      aria-label={t("commun.modifier", { quoi: e.resume })}
    >
      {contenu}
    </button>
  ) : (
    <div class="ligne">{contenu}</div>
  );
}

export const LIENS_TEST = Object.entries(NOMS_BADGES);

/** Un texte du dictionnaire avec des passages **en gras** (jamais de HTML dans les dictionnaires). */
export function Gras({ texte }: { texte: string }) {
  return (
    <>
      {texte.split("**").map((m, i) => (i % 2 ? <strong key={i}>{m}</strong> : m))}
    </>
  );
}
