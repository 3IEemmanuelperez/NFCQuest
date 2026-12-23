// 6.25 : ce qui attend celui qui reste jusqu'au bout du générique. (Un secret : pas dans la notice.)
// 26 secondes de ciel vide, la Nef qui passe au-dessus de nous et s'éloigne vers la planète, une
// phrase 73 secondes après son arrivée, puis « Fin », 9 secondes, et ça coupe.
import { useEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n";
import { parcours } from "./generique";
import { armerNef, couleurPhosphore, peindrePlanete, peindrePlaneteFil, PLANETE, type Nef } from "./nef";
import { lireReglages } from "../domaine/reglages";
import type { Musique } from "./musique";

export const SILENCE = 26;
export const AVANT_PHRASE = 73;
export const DUREE_FIN = 9;
/** La Nef survit un peu à la phrase, pour qu'on la regarde disparaître. */
const DERNIER_REGARD = 7;

/** Les moments du final, en secondes depuis la fin du texte. */
export function chronologie(dureePhrase: number) {
  const nef = SILENCE;
  const phrase = nef + AVANT_PHRASE;
  const finPhrase = phrase + dureePhrase;
  const fin = finPhrase + DERNIER_REGARD;
  return { nef, phrase, finPhrase, fin, coupe: fin + DUREE_FIN };
}

export function Finale({ musique, onCoupe }: { musique?: Musique | undefined; onCoupe: () => void }) {
  const toileNef = useRef<HTMLCanvasElement>(null);
  const toilePlanete = useRef<HTMLCanvasElement>(null);
  const phrase = useRef<HTMLDivElement>(null);
  const [fin, setFin] = useState(false);
  const coupe = useRef(onCoupe);
  coupe.current = onCoupe;

  useEffect(() => {
    const texte = phrase.current!;
    const planete = toilePlanete.current!;
    const mesurer = () =>
      parcours(texte.offsetHeight, texte.closest(".generique")!.clientHeight, parseFloat(getComputedStyle(texte).lineHeight) || 40);
    let mesure = mesurer();
    // Les durées sont fixées une fois pour toutes ; seul le chemin suit l'écran si on le tourne.
    const dureePhrase = mesure.duree;
    const quand = chronologie(dureePhrase);
    const surTaille = () => (mesure = mesurer());
    window.addEventListener("resize", surTaille);

    let nef: Nef | undefined;
    let debut = performance.now();
    // Si on quitte l'app un instant, le film attend.
    let cache: number | undefined;
    const visibilite = () => {
      if (document.visibilityState === "hidden") cache = performance.now();
      else if (cache !== undefined) {
        debut += performance.now() - cache;
        cache = undefined;
      }
    };
    document.addEventListener("visibilitychange", visibilite);
    // Pendant le silence, tout se prépare.
    // 6.44 : en fil de fer, la planète et la Questaberge prennent la couleur du Donjon.
    const fil = lireReglages().remerciementsFil ? couleurPhosphore() : undefined;
    const preparer = window.setTimeout(() => {
      if (fil) peindrePlaneteFil(planete, fil);
      else peindrePlanete(planete);
      if (toileNef.current) nef = armerNef(toileNef.current, fil);
    }, 1500);

    // Le silence, puis la mélodie revient avec la Nef.
    musique?.taire(5);
    let arrivee = false;
    let image = 0;
    let finie = false;
    const avancer = () => {
      const s = (performance.now() - debut) / 1000;
      if (s >= quand.coupe) {
        coupe.current();
        return;
      }
      image = requestAnimationFrame(avancer);
      if (s >= quand.nef && !arrivee) {
        arrivee = true;
        musique?.jouer();
      }
      if (s >= quand.nef && !finie) {
        planete.style.opacity = String(Math.min(1, (s - quand.nef) / 9));
        nef?.dessiner(s - quand.nef, AVANT_PHRASE, quand.fin - quand.nef);
      }
      const p = (s - quand.phrase) / dureePhrase;
      texte.style.visibility = p >= 0 && p < 1 ? "visible" : "hidden";
      if (p >= 0 && p < 1) {
        texte.style.transform = `translateY(${-mesure.course * p}px)`;
        texte.style.opacity = String(Math.min(1, (1 - p) / 0.06));
      }
      if (s >= quand.fin && !finie) {
        finie = true;
        setFin(true);
        musique?.adieu();
      }
    };
    image = requestAnimationFrame(avancer);
    return () => {
      cancelAnimationFrame(image);
      window.clearTimeout(preparer);
      window.removeEventListener("resize", surTaille);
      document.removeEventListener("visibilitychange", visibilite);
      nef?.detruire();
    };
  }, []);

  return (
    <div class="finale">
      <canvas
        ref={toilePlanete}
        class="finale-planete"
        style={{ left: `${50 + PLANETE.x * 50}%`, top: `${50 - PLANETE.y * 50}%` }}
        aria-hidden="true"
      />
      <canvas ref={toileNef} class="finale-nef" aria-hidden="true" />
      <div class="gen-horizon">
        <div class="gen-scene">
          <div class="gen-sol">
            <div ref={phrase} class="gen-texte finale-phrase">
              {t("notice.finalePhrase")}
            </div>
          </div>
        </div>
      </div>
      {fin && <p class="finale-fin">{t("notice.finaleFin")}</p>}
    </div>
  );
}
