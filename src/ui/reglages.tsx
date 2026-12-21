// La page Réglages : tous les petits réglages de l'app au même endroit.
import { useEffect, useState } from 'preact/hooks';
import { BADGES, NOMS_BADGES } from '../badges';
import { abonnerReglages, changerReglage, FUITES, NOMS_COULEURS, NOMS_FREQUENCES, reglages, type CouleurDonjon, type FrequenceRencontres, type Reglages } from '../domaine/reglages';
import { LANGUES, t } from '../i18n';

const COULEURS = Object.keys(NOMS_COULEURS) as CouleurDonjon[];
const FREQUENCES = Object.keys(NOMS_FREQUENCES) as FrequenceRencontres[];
import { Bouton, Ecran } from './commun';

/** Les réglages, tenus à jour quand on les change ailleurs. */
export function useReglages(): Reglages {
  const [r, setR] = useState(reglages());
  useEffect(() => abonnerReglages(setR), []);
  return r;
}

type CaseReglage = 'son' | 'journalOuvert' | 'ficheRepliee' | 'donjonPosition' | 'carteHabillage' | 'rations' | 'marcheForcee';

function Case({ k }: { k: CaseReglage }) {
  const r = useReglages();
  return (
    <label class="case">
      <input type="checkbox" checked={r[k]} onChange={(e) => changerReglage(k, (e.target as HTMLInputElement).checked)} />
      {t(`reglages.${k}`)}
    </label>
  );
}

export function EcranReglages({ onTermine }: { onTermine: () => void }) {
  const r = useReglages();
  const langues = LANGUES.filter((l) => l.prete);
  return (
    <Ecran titre={t('reglages.titre')}>
      <div class="reglages">
        {/* 5.10 : la langue, dès qu'une deuxième est prête. */}
        {langues.length > 1 && (
          <>
            <h2>{t('reglages.langue')}</h2>
            <div class="rangee">
              {langues.map((l) => (
                <button
                  key={l.code}
                  class={r.langue === l.code ? 'choix actif' : 'choix'}
                  lang={l.code}
                  onClick={() => {
                    if (l.code === r.langue) return;
                    changerReglage('langue', l.code);
                    location.reload();
                  }}
                >
                  {l.nom}
                </button>
              ))}
            </div>
            <p class="contexte">{t('reglages.langue.aide')}</p>
          </>
        )}

        <h2>{t('reglages.des')}</h2>
        <Case k="son" />

        <h2>{t('reglages.quete')}</h2>
        <Case k="journalOuvert" />

        <h2>{t('reglages.voyage')}</h2>
        <Case k="rations" />
        <Case k="marcheForcee" />

        <h2>{t('reglages.bestiaire')}</h2>
        <Case k="ficheRepliee" />

        <h2>{t('reglages.cartes')}</h2>
        <Case k="carteHabillage" />

        <h2>{t('reglages.donjon')}</h2>
        <Case k="donjonPosition" />
        <p class="contexte">{t('reglages.couleur')}</p>
        <div class="rangee">
          {COULEURS.map((c) => (
            <button
              key={c}
              class={r.donjonCouleur === c ? `choix actif apercu-${c}` : `choix apercu-${c}`}
              onClick={() => changerReglage('donjonCouleur', c)}
            >
              {t(`reglages.couleur.${c}`)}
            </button>
          ))}
        </div>
        <p class="contexte">{t('reglages.rencontres')}</p>
        <div class="rangee">
          {FREQUENCES.map((f) => (
            <button key={f} class={r.donjonRencontres === f ? 'choix actif' : 'choix'} onClick={() => changerReglage('donjonRencontres', f)}>
              {t(`reglages.rencontres.${f}`)}
            </button>
          ))}
        </div>
        <p class="contexte">{t('reglages.fuites')}</p>
        <div class="rangee">
          {FUITES.map((f) => (
            <button key={f} class={r.donjonFuites === f ? 'choix actif' : 'choix'} onClick={() => changerReglage('donjonFuites', f)}>
              {f ? String(f) : t('reglages.fuites.libre')}
            </button>
          ))}
        </div>

        <h2>{t('reglages.essais')}</h2>
        <details class="test">
          <summary>{t('reglages.simuler')}</summary>
          <div class="liens-test">
            {BADGES.map((b) => (
              <a key={b} class={`lien-test b-${b}`} href={`?b=${b}&v=1`}>
                {NOMS_BADGES[b]}
              </a>
            ))}
          </div>
        </details>
      </div>
      <Bouton onClick={onTermine}>{t('commun.termine')}</Bouton>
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
