// 6.39 : la question des intitulés. À la création d'un héros, d'un antagoniste ou d'une créature : garder les
// noms habituels des caractéristiques et des compétences, ou les renommer (trois lettres affichées, et le nom
// en entier). Seuls les noms changent ; on peut y revenir à tout moment.
import { useState } from 'preact/hooks';
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS, type Carac } from '../domaine/bestiaire';
import { COMPETENCES, nomCompetence } from '../domaine/heros';
import { aDesIntitules, LETTRES_COURT, nettoyerIntitules, type Intitules } from '../domaine/intitules';
import { t } from '../i18n';

export function QuestionIntitules({ intitules, onChange }: { intitules?: Intitules; onChange: (i: Intitules | undefined) => void }) {
  // Ouvert dès qu'un nom a été changé, ou dès qu'on choisit de renommer.
  const [renommer, setRenommer] = useState(() => aDesIntitules(intitules));
  const [i, setI] = useState<Intitules>(() => intitules ?? {});
  const changer = (x: Intitules) => {
    setI(x);
    onChange(nettoyerIntitules(x));
  };
  const carac = (k: Carac, champ: 'court' | 'long', v: string) => changer({ ...i, caracs: { ...i.caracs, [k]: { ...i.caracs?.[k], [champ]: v } } });
  return (
    <div class="intitules">
      <p class="champ-titre">{t('intitules.question')}</p>
      <div class="grille-choix deux" role="radiogroup" aria-label={t('intitules.question')}>
        <button
          role="radio"
          aria-checked={!renommer}
          class={renommer ? 'choix' : 'choix actif'}
          onClick={() => {
            setRenommer(false);
            setI({});
            onChange(undefined);
          }}
        >
          {t('intitules.garder')}
        </button>
        <button role="radio" aria-checked={renommer} class={renommer ? 'choix actif' : 'choix'} onClick={() => setRenommer(true)}>
          {t('intitules.renommer')}
        </button>
      </div>
      {renommer && (
        <>
          <p class="contexte">{t('intitules.aide')}</p>
          <div class="intitules-caracs">
            {CARACS.map((k) => (
              <div key={k} class="intitules-carac">
                <input
                  class="saisie intitules-court"
                  maxLength={LETTRES_COURT}
                  aria-label={t('intitules.courtDe', { carac: NOMS_CARACS_LONGS[k] })}
                  placeholder={NOMS_CARACS[k]}
                  value={i.caracs?.[k]?.court ?? ''}
                  onInput={(e) => carac(k, 'court', (e.target as HTMLInputElement).value)}
                />
                <input
                  class="saisie"
                  aria-label={t('intitules.longDe', { carac: NOMS_CARACS_LONGS[k] })}
                  placeholder={NOMS_CARACS_LONGS[k]}
                  value={i.caracs?.[k]?.long ?? ''}
                  onInput={(e) => carac(k, 'long', (e.target as HTMLInputElement).value)}
                />
              </div>
            ))}
          </div>
          <details class="intitules-competences">
            <summary>{t('intitules.competences')}</summary>
            <div class="intitules-liste">
              {COMPETENCES.map(({ nom }) => (
                <input
                  key={nom}
                  class="saisie"
                  aria-label={t('intitules.competenceDe', { competence: nomCompetence(nom) })}
                  placeholder={nomCompetence(nom)}
                  value={i.competences?.[nom] ?? ''}
                  onInput={(e) => changer({ ...i, competences: { ...i.competences, [nom]: (e.target as HTMLInputElement).value } })}
                />
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}
