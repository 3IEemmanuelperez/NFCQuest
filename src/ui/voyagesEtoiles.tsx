// 6.42 : les voyages étoilés : la liste à consulter, et le choix d'un voyage pour un chapitre d'aventure.
import { useEffect, useState } from 'preact/hooks';
import { NOMS_SAISONS, nomClimat, nomType } from '../domaine/meteo';
import { libelleHeure, nomTerrain } from '../domaine/voyage';
import { listerVoyagesEtoiles, retirerVoyageEtoile, voyagePrepare, type VoyageEtoile, type VoyagePrepare } from '../domaine/voyagesEtoiles';
import { base } from '../donnees/base';
import { locale, t } from '../i18n';
import { Bouton, Ecran } from './commun';

/** « Vers Eauprofonde · haute montagne · 120 km » */
export const ligneTrajet = (v: VoyagePrepare) => t('voyages.trajet', { destination: v.destination, terrain: nomTerrain(v.terrain), km: Math.round(v.distanceKm) });
/** « hiver · froid · neige · 10 h » */
export const lignePaysage = (v: VoyagePrepare) =>
  [NOMS_SAISONS[v.saison], nomClimat(v.climat), v.meteo ? nomType(v.meteo) : '', libelleHeure(v.heure)].filter(Boolean).join(' · ');

export function useVoyagesEtoiles(): VoyageEtoile[] | undefined {
  const [l, setL] = useState<VoyageEtoile[]>();
  useEffect(() => {
    void listerVoyagesEtoiles(base).then(setL);
  }, []);
  return l;
}

function Photo({ v }: { v: VoyageEtoile }) {
  const [u, setU] = useState<string>();
  useEffect(() => {
    if (!v.photo) return;
    const x = URL.createObjectURL(new Blob([v.photo.donnees], { type: v.photo.type }));
    setU(x);
    return () => URL.revokeObjectURL(x);
  }, [v.id]);
  return u ? <img class="voyage-photo" src={u} alt={ligneTrajet(v)} /> : <span class="voyage-photo vide" aria-hidden="true">☆</span>;
}

/** La liste des voyages étoilés. */
export function EcranVoyages({ onTermine }: { onTermine: () => void }) {
  const [l, setL] = useState<VoyageEtoile[]>();
  const relire = () => void listerVoyagesEtoiles(base).then(setL);
  useEffect(relire, []);
  return (
    <Ecran titre={t('voyages.titre')}>
      <p class="contexte">{t('voyages.intro')}</p>
      {l?.length === 0 && <p class="contexte">{t('voyages.aucun')}</p>}
      {l?.map((v) => (
        <div key={v.id} class="carte voyage-etoile">
          <Photo v={v} />
          <p class="voyage-titre">★ {ligneTrajet(v)}</p>
          <p class="contexte">{lignePaysage(v)}</p>
          <p class="contexte">
            {[v.queteTitre, v.jour ? t('voyages.jour', { n: v.jour }) : '', new Date(v.etoileLe).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Bouton
            discret
            icone="effacer"
            onClick={async () => {
              if (!confirm(t('voyages.retirerQ', { destination: v.destination }))) return;
              await retirerVoyageEtoile(base, v.id);
              relire();
            }}
          >
            {t('voyages.retirer')}
          </Bouton>
        </div>
      ))}
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

/** Dans l'Atelier : le voyage d'un chapitre, choisi parmi les voyages étoilés. */
export function ChoixVoyageChapitre({ valeur, onChange }: { valeur?: VoyagePrepare; onChange: (v: VoyagePrepare | undefined) => void }) {
  const l = useVoyagesEtoiles();
  const [choisir, setChoisir] = useState(false);
  return (
    <div class="voyage-chapitre">
      <h3>{t('voyages.duChapitre')}</h3>
      <p class="contexte">{t('voyages.duChapitreAide')}</p>
      {valeur ? (
        <div class="carte voyage-etoile petit">
          <p class="voyage-titre">★ {ligneTrajet(valeur)}</p>
          <p class="contexte">{lignePaysage(valeur)}</p>
          <div class="rangee">
            <button class="choix mini" onClick={() => setChoisir(true)}>
              {t('voyages.changer')}
            </button>
            <button class="choix mini" onClick={() => onChange(undefined)}>
              {t('voyages.sansVoyage')}
            </button>
          </div>
        </div>
      ) : (
        !choisir && (
          <button class="choix mini" onClick={() => setChoisir(true)} disabled={!l?.length}>
            {l?.length ? t('voyages.choisir') : t('voyages.aucunPourChapitre')}
          </button>
        )
      )}
      {choisir &&
        l?.map((v) => (
          <button
            key={v.id}
            class="proposition"
            onClick={() => {
              onChange(voyagePrepare(v));
              setChoisir(false);
            }}
          >
            <span class="proposition-titre">★ {ligneTrajet(v)}</span>
            <span class="proposition-texte">{lignePaysage(v)}</span>
          </button>
        ))}
    </div>
  );
}
