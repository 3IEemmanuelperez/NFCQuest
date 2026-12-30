// La météo du jour à l'Aube : affichée, modifiable, avec 3 propositions ou une Surprise.
import { useEffect, useState } from 'preact/hooks';
import { changerMeteo, lireEtat, meteoVeille, type EtatJeu } from '../domaine/jeu';
import {
  descriptionType,
  effetsRegles,
  libelleMeteo,
  NB_TEMPERATURES,
  nomClimat,
  NOMS_SAISONS,
  nomTemperature,
  nomType,
  plageTemperature,
  proposerMeteos,
  saisonDuJour,
  saisonReelle,
  surpriseMeteo,
  TYPES_METEO,
  type Meteo,
  type MeteoProposee,
} from '../domaine/meteo';
import { base } from '../donnees/base';
import { climatDe } from '../domaine/types';
import { Bouton } from './commun';
import { t } from '../i18n';
import { useMeteoLocale } from './meteoLocale';
import { useReglages } from './reglages';

/** Une ligne courte : « hiver · pluie, frais ». */
export function LigneMeteo({ etat }: { etat: EtatJeu }) {
  const { quete, journee } = etat;
  // 6.118 : la météo locale, si elle est choisie (le temps qu'il fait vraiment, là où l'on est).
  const loc = useMeteoLocale();
  const r = useReglages();
  if (r.meteoLocale && loc)
    return (
      <p class="meteo-ligne">
        📍 {NOMS_SAISONS[saisonReelle(new Date())]} · {libelleMeteo(loc.meteo)} · {loc.temperature} °C
      </p>
    );
  if (!quete || !journee?.meteo) return null;
  const saison = NOMS_SAISONS[saisonDuJour(quete.saison, journee.numero)];
  return (
    <p class="meteo-ligne">
      {saison} · {libelleMeteo(journee.meteo)}
    </p>
  );
}

export function Regles({ meteo, etat }: { meteo: Meteo; etat: EtatJeu }) {
  const effets = etat.quete ? effetsRegles(meteo, climatDe(etat.quete)) : [];
  if (effets.length === 0) return null;
  return (
    <ul class="regles">
      {effets.map((e) => (
        <li key={e}>{e}</li>
      ))}
    </ul>
  );
}

type Mode =
  | { type: 'vue' }
  | { type: 'choisir'; meteo: Meteo }
  | { type: 'propositions'; liste: MeteoProposee[] }
  | { type: 'surprise'; tirage: MeteoProposee; relancee: boolean };

/** Carte météo de l'écran d'Aube. onTexte : présage ou rêve à verser au texte du joueur. */
export function CarteMeteo({ onTexte }: { onTexte: (texte: string) => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [veille, setVeille] = useState<Meteo>();
  const [mode, setMode] = useState<Mode>({ type: 'vue' });

  const recharger = async () => {
    setEtat(await lireEtat(base));
    setVeille(await meteoVeille(base));
  };
  useEffect(() => {
    recharger();
  }, []);

  const { quete, journee } = etat ?? {};
  if (!etat || !quete || !journee?.ouverte) return null;

  const saison = saisonDuJour(quete.saison, journee.numero);
  const garder = async (m: Meteo, texte?: string) => {
    await changerMeteo(base, m);
    if (texte) onTexte(texte);
    setMode({ type: 'vue' });
    await recharger();
  };

  // ------------------------------------------------ je fixe moi-même
  if (mode.type === 'choisir') {
    const m = mode.meteo;
    return (
      <div class="carte meteo">
        <h2>{t('meteoU.temps')}</h2>
        <div class="grille-choix">
          {TYPES_METEO.map((x) => (
            <button
              key={x}
              class={x === m.type ? 'choix actif' : 'choix'}
              onClick={() => setMode({ type: 'choisir', meteo: { ...m, type: x } })}
            >
              {nomType(x)}
            </button>
          ))}
        </div>
        <h2>{t('meteoU.temperature')}</h2>
        <div class="grille-choix">
          {Array.from({ length: NB_TEMPERATURES }, (_, i) => (
            <button
              key={i}
              class={i === m.temperature ? 'choix actif' : 'choix'}
              onClick={() => setMode({ type: 'choisir', meteo: { ...m, temperature: i } })}
            >
              {nomTemperature(i)}
            </button>
          ))}
        </div>
        <p class="contexte">{plageTemperature(m.temperature)}</p>
        <Bouton icone="valider" onClick={() => garder(m)}>{t('meteoU.garder', { meteo: libelleMeteo(m) })}</Bouton>
        <Bouton discret onClick={() => setMode({ type: 'vue' })}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    );
  }

  // ------------------------------------------------ 3 propositions
  if (mode.type === 'propositions') {
    return (
      <div class="carte meteo">
        <h2>{t('meteoU.trois')}</h2>
        {mode.liste.map((p) => (
          <button key={p.meteo.type} class="proposition" onClick={() => garder(p.meteo, p.texte)}>
            <span class="proposition-titre">{libelleMeteo(p.meteo)}</span>
            <span class="proposition-texte">{p.texte}</span>
          </button>
        ))}
        <Bouton discret onClick={() => setMode({ type: 'vue' })}>
          {t('meteoU.aucune')}
        </Bouton>
      </div>
    );
  }

  // ------------------------------------------------ surprise
  if (mode.type === 'surprise') {
    const { tirage, relancee } = mode;
    return (
      <div class="carte meteo">
        <h2>{t('meteoU.surprise')}</h2>
        <p class="meteo-titre">{libelleMeteo(tirage.meteo)}</p>
        <p class="presage">{tirage.texte}</p>
        <Bouton onClick={() => garder(tirage.meteo, tirage.texte)}>{t('meteoU.garderCourt')}</Bouton>
        {!relancee && (
          <Bouton
            discret
            onClick={() =>
              setMode({
                type: 'surprise',
                tirage: surpriseMeteo(climatDe(quete), saison, veille, Math.random),
                relancee: true,
              })
            }
          >
            {t('meteoU.relancer')}
          </Bouton>
        )}
        <Bouton discret onClick={() => setMode({ type: 'vue' })}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    );
  }

  // ------------------------------------------------ vue
  const meteo = journee.meteo;
  return (
    <div class="carte meteo">
      <p class="contexte">
        {t('meteoU.climat', { saison: NOMS_SAISONS[saison], climat: nomClimat(climatDe(quete)) })}
      </p>
      {meteo ? (
        <>
          <p class="meteo-titre">{libelleMeteo(meteo)}</p>
          <p class="meteo-description">
            {descriptionType(meteo.type)} ({plageTemperature(meteo.temperature)})
          </p>
          <Regles meteo={meteo} etat={etat} />
        </>
      ) : (
        <p>{t('meteoU.pasEncore')}</p>
      )}
      <div class="rangee">
        <Bouton
          discret
          onClick={() => setMode({ type: 'choisir', meteo: meteo ?? { type: 'clair', temperature: 3 } })}
        >
          {t('meteoU.changer')}
        </Bouton>
        <Bouton
          discret
          onClick={() =>
            setMode({ type: 'propositions', liste: proposerMeteos(climatDe(quete), saison, veille, Math.random) })
          }
        >
          {t('meteoU.propositions')}
        </Bouton>
        <Bouton
          discret
          onClick={() =>
            setMode({
              type: 'surprise',
              tirage: surpriseMeteo(climatDe(quete), saison, veille, Math.random),
              relancee: false,
            })
          }
        >
          {t('meteoU.surprise')}
        </Bouton>
      </div>
    </div>
  );
}
