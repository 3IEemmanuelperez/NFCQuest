// 6.17 : l'accueil du premier lancement. Cinq écrans, une idée et une phrase chacun, sur le paysage
// d'HorizonEngine dont le ciel avance de l'aube au feu de camp. Le dernier ouvre les livres. On le
// passe quand on veut, et on le revoit depuis les Réglages.
import { useEffect, useState } from 'preact/hooks';
import type { Scene } from '../domaine/paysage';
import { t } from '../i18n';
import logo from '../assets/questaria-logo.svg';
import { Paysage } from './paysage';
import { useReglages } from './reglages';

const CLE_VU = 'nfcquest.bienvenueVue';

/** Vrai tant que l'accueil n'a jamais été vu (ou passé) sur cet appareil. */
export function bienvenueAVoir(): boolean {
  try {
    return globalThis.localStorage?.getItem(CLE_VU) === null;
  } catch {
    return false;
  }
}
// Revoir l'accueil depuis les Réglages : l'app l'écoute.
const abonnes = new Set<() => void>();
export function revoirBienvenue() {
  abonnes.forEach((f) => f());
}
export function useRevoirBienvenue(f: () => void) {
  useEffect(() => {
    abonnes.add(f);
    return () => void abonnes.delete(f);
  }, []);
}
export function bienvenueVue() {
  try {
    globalThis.localStorage?.setItem(CLE_VU, 'oui');
  } catch {
    /* rien */
  }
}

/** Le ciel de chaque écran : l'aube, le jour, la route, le soir au bord de l'eau, le camp. */
const SCENES: Scene[] = [
  { graine: 2071, terrain: 'colline', climat: 'tempere', saison: 'ete', heure: 6.2, eau: false, camp: false },
  { graine: 3301, terrain: 'foret', climat: 'tempere', saison: 'ete', heure: 10.5, eau: false, camp: false },
  { graine: 5153, terrain: 'montagne', climat: 'tempere', saison: 'ete', heure: 15, eau: false, camp: false },
  { graine: 7919, terrain: 'colline', climat: 'tempere', saison: 'ete', heure: 19.6, eau: true, camp: false },
  { graine: 1201, terrain: 'plaine', climat: 'tempere', saison: 'ete', heure: 23, eau: false, camp: true },
];

export function Bienvenue({ onFin, onNotice, onLivres }: { onFin: () => void; onNotice: () => void; onLivres: () => void }) {
  const reg = useReglages();
  const [i, setI] = useState(0);
  const dernier = i === SCENES.length - 1;
  const fermer = (ensuite?: () => void) => {
    bienvenueVue();
    onFin();
    ensuite?.();
  };
  return (
    <div class="bienvenue" role="dialog" aria-modal="true" aria-label={t('bienvenue.titre')}>
      <div class="bienvenue-ciel">
        <Paysage key={i} scene={SCENES[i]!} style={reg.paysageStyle} />
      </div>
      <div class="bienvenue-texte" aria-live="polite">
        {i === 0 ? (
          <>
            <img class="bienvenue-logo" src={logo} alt="Questaria" />
            <h1 class="bienvenue-phrase">{t('bienvenue.1.phrase')}</h1>
            <p class="bienvenue-devise">Quest everywhere, your way</p>
          </>
        ) : (
          <>
            <h1 class="bienvenue-phrase">{t(`bienvenue.${i + 1}.phrase` as 'bienvenue.2.phrase')}</h1>
            <p>{t(`bienvenue.${i + 1}.texte` as 'bienvenue.2.texte')}</p>
          </>
        )}
      </div>
      <div class="bienvenue-pied">
        <div class="bienvenue-points" aria-hidden="true">
          {SCENES.map((_, k) => (
            <span key={k} class={k === i ? 'actif' : ''} />
          ))}
        </div>
        {/* 6.67 : l'interface démarre épurée ; tout se déverrouille dans les Réglages. */}
        {dernier && reg.modulesCaches.length > 0 && <p class="bienvenue-modules">{t('bienvenue.modules')}</p>}
        {dernier ? (
          <div class="bienvenue-boutons">
            <button class="bouton" onClick={() => fermer(onNotice)}>
              {t('bienvenue.notice')}
            </button>
            <button class="bouton discret" onClick={() => fermer(onLivres)}>
              {t('bienvenue.livres')}
            </button>
            <button class="lien" onClick={() => fermer()}>
              {t('bienvenue.commencer')}
            </button>
            <button class="lien" onClick={() => setI(i - 1)}>
              {t('bienvenue.precedent')}
            </button>
          </div>
        ) : (
          <div class="bienvenue-boutons rangee">
            <button class="bouton discret" onClick={() => fermer()}>
              {t('bienvenue.passer')}
            </button>
            <button class="bouton" onClick={() => setI(i + 1)}>
              {t('bienvenue.suivant')}
            </button>
          </div>
        )}
        {/* La place du retour est gardée sur le premier écran : les boutons ne sautent pas. */}
        {!dernier && (
          <button class="lien bienvenue-retour" style={i === 0 ? { visibility: 'hidden' } : undefined} onClick={() => setI(i - 1)}>
            {t('bienvenue.precedent')}
          </button>
        )}
      </div>
    </div>
  );
}
