// 6.1 : choisir le genre d'un héros ou d'un PNJ. Trois boutons : Féminin, Masculin, Non précisé.
import { GENRES, nomGenre, type Genre } from '../domaine/genre';
import { t } from '../i18n';

export function ChoixGenre({ valeur, onChoix, aide = false }: { valeur: Genre | undefined; onChoix: (g: Genre | undefined) => void; aide?: boolean }) {
  const choix: (Genre | undefined)[] = [...GENRES, undefined];
  return (
    <>
      <p class="champ-titre">{t('genre.titre')}</p>
      <div class="grille-choix trois">
        {choix.map((g) => (
          <button key={g ?? 'aucun'} class={valeur === g ? 'choix actif' : 'choix'} aria-pressed={valeur === g} onClick={() => onChoix(g)}>
            {nomGenre(g)}
          </button>
        ))}
      </div>
      {aide && <p class="contexte">{t('genre.aide')}</p>}
    </>
  );
}
