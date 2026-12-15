// La page Réglages : tous les petits réglages de l'app au même endroit.
import { useEffect, useState } from 'preact/hooks';
import { BADGES, NOMS_BADGES } from '../badges';
import {
  abonnerReglages,
  changerReglage,
  NOMS_COULEURS,
  NOMS_FREQUENCES,
  reglages,
  type CouleurDonjon,
  type FrequenceRencontres,
  type Reglages,
} from '../domaine/reglages';
import { Bouton, Ecran } from './commun';

/** Les réglages, tenus à jour quand on les change ailleurs. */
export function useReglages(): Reglages {
  const [r, setR] = useState(reglages());
  useEffect(() => abonnerReglages(setR), []);
  return r;
}

function Case({ k, children }: { k: 'son' | 'journalOuvert' | 'ficheRepliee' | 'donjonPosition' | 'carteHabillage' | 'rations' | 'marcheForcee'; children: string }) {
  const r = useReglages();
  return (
    <label class="case">
      <input type="checkbox" checked={r[k]} onChange={(e) => changerReglage(k, (e.target as HTMLInputElement).checked)} />
      {children}
    </label>
  );
}

export function EcranReglages({ onTermine }: { onTermine: () => void }) {
  const r = useReglages();
  return (
    <Ecran titre="Réglages">
      <div class="reglages">
        <h2>Les dés</h2>
        <Case k="son">Bruit des dés</Case>

        <h2>Quête</h2>
        <Case k="journalOuvert">Journal ouvert à l'arrivée</Case>

        <h2>Voyage</h2>
        <Case k="rations">Rations : une ration mangée à chaque nuit au camp</Case>
        <Case k="marcheForcee">Marche forcée : un jet de Constitution par heure au-delà de 8 h de route</Case>

        <h2>Bestiaire</h2>
        <Case k="ficheRepliee">Fiches repliées : Traits, Actions et la suite fermés au départ</Case>

        <h2>Cartes</h2>
        <Case k="carteHabillage">Habillage : rose des vents, cartouche et échelle</Case>

        <h2>Donjon</h2>
        <Case k="donjonPosition">Afficher la position et la direction (Pos 12/07 · Dir Nord)</Case>
        <p class="contexte">Couleur du fil de fer</p>
        <div class="rangee">
          {(Object.keys(NOMS_COULEURS) as CouleurDonjon[]).map((c) => (
            <button
              key={c}
              class={r.donjonCouleur === c ? `choix actif apercu-${c}` : `choix apercu-${c}`}
              onClick={() => changerReglage('donjonCouleur', c)}
            >
              {NOMS_COULEURS[c]}
            </button>
          ))}
        </div>
        <p class="contexte">Monstres qui surgissent en marchant</p>
        <div class="rangee">
          {(Object.keys(NOMS_FREQUENCES) as FrequenceRencontres[]).map((f) => (
            <button
              key={f}
              class={r.donjonRencontres === f ? 'choix actif' : 'choix'}
              onClick={() => changerReglage('donjonRencontres', f)}
            >
              {NOMS_FREQUENCES[f]}
            </button>
          ))}
        </div>

        <h2>Essais sans NFC</h2>
        <details class="test">
          <summary>Simuler un badge</summary>
          <div class="liens-test">
            {BADGES.map((b) => (
              <a key={b} class={`lien-test b-${b}`} href={`?b=${b}&v=1`}>
                {NOMS_BADGES[b]}
              </a>
            ))}
          </div>
        </details>
      </div>
      <Bouton onClick={onTermine}>Terminé</Bouton>
    </Ecran>
  );
}

/** La couleur du Donjon suit le réglage : `data-phosphore` sur la page, les couleurs en variables CSS. */
function appliquerPhosphore(r: Reglages) {
  try {
    document.documentElement.dataset.phosphore = r.donjonCouleur;
  } catch {
    /* hors navigateur (tests) : rien à peindre */
  }
}
appliquerPhosphore(reglages());
abonnerReglages(appliquerPhosphore);
