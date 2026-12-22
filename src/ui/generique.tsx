// 6.24 : le générique. La page des remerciements part vers l'horizon, en perspective, sur un ciel
// étoilé. Un passage est une suite : le logo s'éloigne, le texte monte, tout s'efface, et on
// recommence. Un toucher n'importe où (ou Échap) en sort.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import logo from "../assets/questaria-logo.svg";
import { t } from "../i18n";

/** Lignes de texte par seconde : lent, on a le temps de lire. */
const LIGNES_PAR_SECONDE = 0.75;
/** Le chemin que fait encore la dernière ligne avant la boucle, en hauteurs d'écran. */
const ELOIGNEMENT = 1.5;

/** Combien de temps dure un passage, et quel chemin il parcourt (en pixels). */
export function parcours(hauteurTexte: number, hauteurEcran: number, hauteurLigne: number) {
  const course = hauteurTexte + hauteurEcran * ELOIGNEMENT;
  return { course, duree: course / (hauteurLigne * LIGNES_PAR_SECONDE) };
}

/** Qui a demandé moins d'animations à son téléphone lit la page, immobile. */
export const mouvementReduit = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function etoiles(n: number): string {
  const l: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = (Math.random() * 100).toFixed(2);
    const y = (Math.random() * 100).toFixed(2);
    const a = (0.25 + Math.random() * 0.65).toFixed(2);
    l.push(`${x}vw ${y}vh 0 ${Math.random() < 0.12 ? 0.6 : 0}px rgba(255, 244, 228, ${a})`);
  }
  return l.join(",");
}

export function Generique({ titre, children, onSortir }: {
  titre: string;
  children: ComponentChildren;
  onSortir: () => void;
}) {
  const [passage, setPassage] = useState(0);
  const [mesure, setMesure] = useState<{ course: number; duree: number }>();
  const racine = useRef<HTMLDivElement>(null);
  const texte = useRef<HTMLDivElement>(null);
  const ciel = useMemo(() => etoiles(170), []);
  const sortir = useRef(onSortir);
  sortir.current = onSortir;

  // La durée suit la longueur du texte : même vitesse dans les trois langues, sur tous les écrans.
  useLayoutEffect(() => {
    const mesurer = () => {
      const e = texte.current;
      if (!e || !racine.current) return;
      const ligne = parseFloat(getComputedStyle(e).lineHeight) || 40;
      setMesure(parcours(e.offsetHeight, racine.current.clientHeight, ligne));
    };
    mesurer();
    window.addEventListener("resize", mesurer);
    return () => window.removeEventListener("resize", mesurer);
  }, [passage]);

  useEffect(() => {
    racine.current?.focus({ preventScroll: true });
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        sortir.current();
      }
    };
    window.addEventListener("keydown", touche);

    // L'écran reste allumé pendant le générique.
    type Verrou = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Verrou> } };
    let verrou: Verrou | undefined;
    let fini = false;
    const prendre = () => {
      if (document.visibilityState !== "visible") return;
      void nav.wakeLock
        ?.request("screen")
        .then((v) => {
          if (fini) void v.release().catch(() => undefined);
          else verrou = v;
        })
        .catch(() => undefined);
    };
    prendre();
    document.addEventListener("visibilitychange", prendre);
    return () => {
      fini = true;
      window.removeEventListener("keydown", touche);
      document.removeEventListener("visibilitychange", prendre);
      void verrou?.release().catch(() => undefined);
    };
  }, []);

  return (
    <div ref={racine} class="generique" role="dialog" aria-modal="true" aria-label={titre} tabIndex={-1} onClick={onSortir}>
      <span class="gen-etoiles" style={{ boxShadow: ciel }} aria-hidden="true" />
      <div key={passage} class="gen-passage">
        <img class="gen-logo" src={logo} alt="" />
        <div class="gen-horizon">
          <div class="gen-scene">
            <div class="gen-sol">
              <div
                ref={texte}
                class="gen-texte"
                style={mesure && { "--course": `${-mesure.course}px`, "--duree": `${mesure.duree}s` }}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget && e.animationName === "gen-monte") setPassage((n) => n + 1);
                }}
              >
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
      <p class="gen-sortie">{t("notice.sortirGenerique")}</p>
    </div>
  );
}
