// 6.85 : les vues en 3D en plein écran, comme le bandeau du voyage : un toucher sur ⤢ en bas à droite de la vue,
// et elle prend tout l'écran (l'appareil continue sa route, le doigt tourne toujours la caméra) ; ✕ ou Échap
// la rendent à sa place.
import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { Ico } from './icones';

/** Les quatre coins qui s'écartent : agrandir. */
const Agrandir = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

/**
 * Le plein écran d'une vue : `classe` s'ajoute à son cadre, `boutons` se place dedans. `fermerSi` : une
 * fenêtre qui s'ouvre sous la vue (une rencontre, « Se poser ? ») la ramène à sa place, pour qu'on la voie.
 */
export function usePleinEcran(fermerSi = false) {
  const [plein, setPlein] = useState(false);
  useEffect(() => {
    if (fermerSi) setPlein(false);
  }, [fermerSi]);
  useEffect(() => {
    if (!plein) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlein(false);
    };
    addEventListener('keydown', touche);
    document.documentElement.classList.add('vue-pleine');
    return () => {
      removeEventListener('keydown', touche);
      document.documentElement.classList.remove('vue-pleine');
    };
  }, [plein]);
  const arreter = (e: Event) => e.stopPropagation();
  // 6.91.1 : deux sorties : la croix en haut à droite, et un bouton en bas, toujours à portée du pouce (en portrait,
  // le haut de l'écran peut être difficile à atteindre, ou caché par les barres de Safari).
  const boutons = plein ? (
    <>
      <button class="paysage-fermer vue-fermer" onPointerDown={arreter} onClick={() => setPlein(false)} aria-label={t('vue.quitterPleinEcran')}>
        <Ico n="annuler" />
      </button>
      <button class="vue-quitter" onPointerDown={arreter} onClick={() => setPlein(false)}>
        ✕ {t('vue.quitterPleinEcran')}
      </button>
    </>
  ) : (
    <button class="vue-agrandir" onPointerDown={arreter} onClick={() => setPlein(true)} aria-label={t('vue.pleinEcran')}>
      <Agrandir />
    </button>
  );
  return { plein, classe: plein ? ' plein-ecran' : '', boutons };
}
