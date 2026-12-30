// La page Réglages : tous les petits réglages de l'app au même endroit.
import { lieuDe } from '../domaine/cielReel';
import { libelleMeteo } from '../domaine/meteo';
import { rafraichirMeteoLocale, useMeteoLocale } from './meteoLocale';
import { useEffect, useState } from 'preact/hooks';
import { abonnerReglages, changerReglage, type CouleurDonjon, type FrequenceRencontres, FUITES, METEOS_DONJON, NOMS_COULEURS, NOMS_FREQUENCES, type Reglages, reglages, STYLES_PAYSAGE } from '../domaine/reglages';
import { LANGUES, t } from '../i18n';

const COULEURS = Object.keys(NOMS_COULEURS) as CouleurDonjon[];
const FREQUENCES = Object.keys(NOMS_FREQUENCES) as FrequenceRencontres[];
import { Bouton, Ecran } from './commun';
import { nomType } from '../domaine/meteo';
import { ChoixSetDefaut } from './setsMurs';
import { revoirBienvenue } from './bienvenue';
import { ReglagesFonds } from './fond';
import { basculerModule, CACHES_EPUREE, modeInterface, MODULES } from '../domaine/modules';
import { base } from '../donnees/base';
import { ecrireMusiquePerso, lireMusiquePerso } from './musiqueAmarrage';

/** Les réglages, tenus à jour quand on les change ailleurs. */
export function useReglages(): Reglages {
  const [r, setR] = useState(reglages());
  useEffect(() => abonnerReglages(setR), []);
  return r;
}

type CaseReglage = 'son' | 'journalOuvert' | 'paysage' | 'paysageSon' | 'generiqueSon' | 'paysageMusique' | 'paysageParallaxe' | 'veilleuse' | 'remerciementsFil' | 'paysageHeureReelle' | 'ficheRepliee' | 'donjonPosition' | 'carteHabillage' | 'rations' | 'marcheForcee' | 'grimoireOuvert' | 'relecteur' | 'beta' | 'donjonCouleurs' | 'groupeAnime' | 'scrollGarde' | 'voyageSpatial' | 'voyageSpatialSon' | 'cielReel' | 'cielNomsReels' | 'musiqueAmarrage' | 'voyageReel' | 'meteoLocale';

function Case({ k }: { k: CaseReglage }) {
  const r = useReglages();
  return (
    <label class="case">
      <input type="checkbox" checked={r[k]} onChange={(e) => changerReglage(k, (e.target as HTMLInputElement).checked)} />
      {t(`reglages.${k}`)}
    </label>
  );
}

/** 6.94 : la musique de l'amarrage : Le Printemps de Vivaldi, ou un fichier audio à soi (gardé sur l'appareil). */
function MusiqueAmarrage() {
  const [nom, setNom] = useState<string>();
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    void lireMusiquePerso(base).then((m) => setNom(m?.nom));
  }, []);
  const choisir = async (f?: File) => {
    if (!f) return;
    setErreur(false);
    try {
      await ecrireMusiquePerso(base, { nom: f.name, type: f.type, donnees: await f.arrayBuffer() });
      setNom(f.name);
    } catch {
      setErreur(true);
    }
  };
  return (
    <>
      <p class="contexte">{nom ? t('reglages.musiqueAmarrage.perso', { nom }) : t('reglages.musiqueAmarrage.printemps')}</p>
      <div class="rangee">
        <label class="choix mini">
          🎻 {t('reglages.musiqueAmarrage.choisir')}
          <input type="file" accept="audio/*" hidden onChange={(e) => void choisir((e.target as HTMLInputElement).files?.[0])} />
        </label>
        {nom && (
          <button
            class="choix mini"
            onClick={async () => {
              await ecrireMusiquePerso(base, undefined);
              setNom(undefined);
            }}
          >
            {t('reglages.musiqueAmarrage.oublier')}
          </button>
        )}
      </div>
      {erreur && <p class="contexte">{t('reglages.musiqueAmarrage.erreur')}</p>}
      <p class="contexte">{t('reglages.musiqueAmarrage.aide')}</p>
    </>
  );
}

/** 6.88 : d'où l'on regarde le ciel : la position du téléphone, ou une latitude et une longitude à la main. */
/** 6.118 : la météo locale relevée : le temps, la température, le vent, et quand. */
function EtatMeteoLocale() {
  const m = useMeteoLocale();
  const r = useReglages();
  useEffect(() => void rafraichirMeteoLocale(true), [r.cielLieu]);
  if (!m) return <p class="contexte">{t('reglages.meteoLocale.attente')}</p>;
  return (
    <p class="contexte">
      📍 {t('reglages.meteoLocale.etat', { meteo: libelleMeteo(m.meteo), c: m.temperature, vent: m.vent, heure: new Date(m.quand).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })}
    </p>
  );
}

function LieuDuCiel() {
  const r = useReglages();
  const l = lieuDe(r.cielLieu);
  const [lat, setLat] = useState(String(l.lat));
  const [lon, setLon] = useState(String(l.lon));
  const [etat, setEtat] = useState<string>();
  const garder = (a: string, b: string) => {
    const v = `${Number(a.replace(',', '.'))},${Number(b.replace(',', '.'))}`;
    if (lieuDe(v).lat === Number(a.replace(',', '.'))) changerReglage('cielLieu', `${lieuDe(v).lat},${lieuDe(v).lon}`);
  };
  const ici = () => {
    if (!navigator.geolocation) return setEtat(t('reglages.cielLieu.impossible'));
    setEtat(t('reglages.cielLieu.recherche'));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // Au dixième de degré (une dizaine de kilomètres) : assez pour le ciel, et rien de plus précis n'est gardé.
        const a = Math.round(p.coords.latitude * 10) / 10;
        const b = Math.round(p.coords.longitude * 10) / 10;
        setLat(String(a));
        setLon(String(b));
        changerReglage('cielLieu', `${a},${b}`);
        setEtat(t('reglages.cielLieu.trouve'));
      },
      () => setEtat(t('reglages.cielLieu.impossible')),
      { maximumAge: 3600000, timeout: 15000 },
    );
  };
  return (
    <>
      <p class="contexte">{t('reglages.cielLieu', { lat: Math.abs(l.lat), ns: l.lat >= 0 ? 'N' : 'S', lon: Math.abs(l.lon), eo: l.lon >= 0 ? 'E' : 'O' })}</p>
      <div class="rangee">
        <label class="champ-court">
          {t('reglages.cielLieu.lat')}
          <input inputMode="decimal" value={lat} onInput={(e) => setLat((e.target as HTMLInputElement).value)} onChange={() => garder(lat, lon)} />
        </label>
        <label class="champ-court">
          {t('reglages.cielLieu.lon')}
          <input inputMode="decimal" value={lon} onInput={(e) => setLon((e.target as HTMLInputElement).value)} onChange={() => garder(lat, lon)} />
        </label>
      </div>
      <Bouton discret onClick={ici}>
        📍 {t('reglages.cielLieu.ici')}
      </Bouton>
      {etat && <p class="contexte">{etat}</p>}
    </>
  );
}

/** 6.67 : l'interface, épurée ou complète ; à la carte, chaque module se coche. */
function ChoixInterface() {
  const r = useReglages();
  const mode = modeInterface(r.modulesCaches);
  const [carte, setCarte] = useState(mode === 'carte');
  return (
    <>
      <h2>{t('reglages.interface')}</h2>
      <div class="rangee">
        <button class={mode === 'epuree' && !carte ? 'choix actif' : 'choix'} onClick={() => (setCarte(false), changerReglage('modulesCaches', [...CACHES_EPUREE]))}>
          {t('reglages.interface.epuree')}
        </button>
        <button class={mode === 'complete' && !carte ? 'choix actif' : 'choix'} onClick={() => (setCarte(false), changerReglage('modulesCaches', []))}>
          {t('reglages.interface.complete')}
        </button>
        <button class={carte || mode === 'carte' ? 'choix actif' : 'choix'} onClick={() => setCarte(true)}>
          {t('reglages.interface.carte')}
        </button>
      </div>
      <p class="contexte">{t('reglages.interface.aide')}</p>
      {(carte || mode === 'carte') && (
        <div class="grille-choix">
          {MODULES.map((m) => (
            <label key={m} class="case-option">
              <input type="checkbox" checked={!r.modulesCaches.includes(m)} onChange={() => changerReglage('modulesCaches', basculerModule(r.modulesCaches, m))} />
              <span>{t(`module.${m}`)}</span>
            </label>
          ))}
        </div>
      )}
    </>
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

        {/* 6.67 : l'interface épurée, complète, ou à la carte. */}
        <ChoixInterface />

        {/* 6.12 : le mode grimoire, sur les grands écrans tenus à l'horizontale. */}
        <h2>{t('reglages.ecran')}</h2>
        <Case k="grimoireOuvert" />
        <p class="contexte">{t('reglages.grimoireOuvert.aide')}</p>
        {/* 6.13 : corriger soi-même les phrases de l'app et du glossaire. */}
        <Case k="relecteur" />
        {/* 6.36 : les fonds d'écran. */}
        <ReglagesFonds />
        <p class="contexte">{t('reglages.relecteur.aide')}</p>
        {/* 6.17 : l'accueil du premier lancement, à revoir quand on veut. */}
        <Bouton discret onClick={revoirBienvenue}>
          {t('reglages.revoirBienvenue')}
        </Bouton>

        <h2>{t('reglages.des')}</h2>
        <Case k="son" />
        <Case k="generiqueSon" />
        {/* 6.44 : les remerciements en fil de fer. */}
        <Case k="remerciementsFil" />

        <h2>{t('reglages.quete')}</h2>
        <Case k="journalOuvert" />
        {/* 6.7 : le paysage du voyage, et son dessin. */}
        <Case k="paysage" />
        {r.paysage && (
          <>
            <Case k="paysageSon" />
            {/* 6.30 : le chant du voyage. */}
            <Case k="paysageMusique" />
            {/* 6.41 : le parallaxe. */}
            <Case k="paysageParallaxe" />
            {/* 6.62 : la Compagnie qui marche, en sprites. */}
            <Case k="groupeAnime" />
            {/* 6.63 : le scroll de la page de garde. */}
            <Case k="scrollGarde" />
            <p class="contexte">{t('reglages.scrollGarde.aide')}</p>
            <p class="contexte">{t('reglages.groupeAnime.aide')}</p>
            {/* 6.43 : le mode veilleuse. */}
            <Case k="veilleuse" />
            <p class="contexte">{t('reglages.veilleuse.aide')}</p>
            {/* 6.10 : le ciel en temps réel, enfin proposé. */}
            <Case k="paysageHeureReelle" />
            <p class="contexte">{t('reglages.paysageStyle')}</p>
            <div class="rangee">
              {STYLES_PAYSAGE.map((s) => (
                <button key={s} class={r.paysageStyle === s ? 'choix actif' : 'choix'} onClick={() => changerReglage('paysageStyle', s)}>
                  {t(`reglages.paysageStyle.${s}`)}
                </button>
              ))}
            </div>
            <p class="contexte">{t('reglages.paysage.aide')}</p>
          </>
        )}

        <h2>{t('reglages.voyage')}</h2>
        <Case k="rations" />
        <Case k="marcheForcee" />
        {/* 6.68 : les voyages en Questaberge. */}
        <Case k="voyageSpatial" />
        {r.voyageSpatial && <Case k="voyageSpatialSon" />}
        <p class="contexte">{t('reglages.voyageSpatial.aide')}</p>
        {/* 6.94 : la musique classique de l'amarrage. */}
        <Case k="musiqueAmarrage" />
        {r.musiqueAmarrage && <MusiqueAmarrage />}
        {/* 6.101 : le voyage en temps réel (Bêta). */}
        {r.beta && (
          <>
            <Case k="voyageReel" />
            <p class="contexte">{t('reglages.voyageReel.aide')}</p>
          </>
        )}

        {/* 6.118 : la météo : celle de la quête, ou la locale (le temps qu'il fait vraiment, au lieu du ciel). */}
        <h2>{t('reglages.meteo')}</h2>
        <Case k="meteoLocale" />
        <p class="contexte">{t('reglages.meteoLocale.aide')}</p>
        {r.meteoLocale && <EtatMeteoLocale />}
        {r.meteoLocale && !r.cielReel && <LieuDuCiel />}

        {/* 6.88 : le vrai ciel. */}
        <h2>{t('reglages.ciel')}</h2>
        <Case k="cielReel" />
        <p class="contexte">{t('reglages.cielReel.aide')}</p>
        {r.cielReel && <LieuDuCiel />}

        <h2>{t('reglages.bestiaire')}</h2>
        <Case k="ficheRepliee" />

        <h2>{t('reglages.cartes')}</h2>
        <Case k="carteHabillage" />

        <h2>{t('reglages.donjon')}</h2>
        <Case k="donjonPosition" />
        {/* 6.58 : la couleur, plutôt que le fil de fer. */}
        <Case k="donjonCouleurs" />
        <p class="contexte">{t('reglages.donjonCouleurs.aide')}</p>
        {/* 6.8 : les murs dessinés. */}
        <ChoixSetDefaut />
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
        <p class="contexte">{t('reglages.meteos')}</p>
        <div class="grille-choix trois">
          {METEOS_DONJON.map((m) => {
            const coche = r.donjonMeteos.includes(m);
            return (
              <label key={m} class="case-option">
                <input
                  type="checkbox"
                  checked={coche}
                  onChange={() => changerReglage('donjonMeteos', coche ? r.donjonMeteos.filter((x) => x !== m) : METEOS_DONJON.filter((x) => x === m || r.donjonMeteos.includes(x)))}
                />
                <span>{nomType(m).charAt(0).toUpperCase() + nomType(m).slice(1)}</span>
              </label>
            );
          })}
        </div>
        <label class="case-option">
          <input type="checkbox" checked={r.donjonMeteoSon} onChange={() => changerReglage('donjonMeteoSon', !r.donjonMeteoSon)} />
          <span>{t('reglages.meteoSon')}</span>
        </label>

        {/* 6.56 : la Bêta, pour les essais. */}
        <h2>{t('reglages.betaTitre')}</h2>
        <Case k="beta" />
        <p class="contexte">{t('reglages.beta.aide')}</p>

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
