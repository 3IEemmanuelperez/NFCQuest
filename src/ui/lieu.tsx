// Badge Lieu : arrivée (destination ou étape, lieu connu ou nouveau), puis vie sur place.
import { useEffect, useState } from 'preact/hooks';
import { arriver, laisserPasserTemps, lieuActuel, lireEtat, listerLieux, type EtatJeu } from '../domaine/jeu';
import {
  cleNom,
  nomTypeLieu,
  proposerAmbiance,
  regleReposCourt,
  surpriseAmbiance,
  texteAmbiance,
  TYPES_LIEU,
  ASPECTS_PLANETE,
  type AspectPlanete,
  type MondePlanete,
  type DetailAmbiance,
  type Lieu,
  type TypeLieu,
} from '../domaine/lieux';
import { CLIMATS, nomClimat, type Climat } from '../domaine/meteo';
import { NOMS_MOMENTS, type Id } from '../domaine/types';
import { libelleHeure, momentDeLHeure } from '../domaine/voyage';
import { base } from '../donnees/base';
import { reglages } from '../domaine/reglages';
import { sceneDuVoyage, type Scene } from '../domaine/paysage';
import { lieuNomme } from '../domaine/voyageSpatial';
import { trajetSpatial } from '../domaine/vehicules';
import { preparerSonsVoyage, type SonsVoyage } from './voyageSpatial';
import { aUneCinematique, CineVehicule } from './cineVehicule';
import { Bouton } from './commun';
import { aUnDessous } from './donjon';
import { donjonDuLieu, donjonsLiables, lierDonjon, nomChoixEntree, type ChoixEntree, type Donjon } from '../domaine/donjon';
import { EcranEntree } from './EcranEntree';
import { ouvrirCarte } from './carte';
import { LieuxDeLAventure } from './aventureJeu';
import { PortraitDe } from './portrait';
import { TAILLES_ILE, type TailleIle } from '../domaine/navigation';
import { GenerateurPlanete, PetitGlobe } from './generateurPlanete';
import { t } from '../i18n';

export function EcranLieu({
  entreeId,
  etapeLieu,
  onTermine,
  onDonjon,
}: {
  entreeId: Id;
  etapeLieu: 'arrivee' | 'present';
  onTermine: () => void;
  /** 3.0 : descendre dans le dessous du lieu, en fil de fer. */
  onDonjon?: (lieu: { id: Id; nom: string }) => void;
}) {
  const [arrive, setArrive] = useState(etapeLieu === 'present');
  const [version, setVersion] = useState(0);
  const [ajout, setAjout] = useState<{ texte: string; n: number }>();
  const verser = (texte: string) => setAjout((a) => ({ texte, n: (a?.n ?? 0) + 1 }));

  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('lieu.invite')}
      avant={
        arrive ? (
          <SurPlace onTexte={verser} {...(onDonjon ? { onDonjon } : {})} />
        ) : (
          <Arrivee
            entreeId={entreeId}
            onArrive={() => {
              setArrive(true);
              setVersion((v) => v + 1);
            }}
          />
        )
      }
      {...(ajout ? { ajout } : {})}
      onTermine={onTermine}
    />
  );
}

// ---------------------------------------------------------------- arrivée

function Arrivee({ entreeId, onArrive }: { entreeId: Id; onArrive: () => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [carnet, setCarnet] = useState<Lieu[]>([]);
  const [fin, setFin] = useState<boolean>(); // fin du voyage, ou étape
  const [nom, setNom] = useState('');
  const [type, setType] = useState<TypeLieu>('village');
  const [taille, setTaille] = useState<TailleIle>('moyenne');
  const [eau, setEau] = useState(false);
  const [achetable, setAchetable] = useState(false);
  const [aspect, setAspect] = useState<AspectPlanete>('tellurique');
  /** 6.68 : l'atterrissage de la Questaberge, avant d'arriver. */
  const [cine, setCine] = useState<{ nom: string; aspect: AspectPlanete; monde?: MondePlanete; connu?: Lieu; sons: SonsVoyage; scene: Scene; avion?: boolean }>();
  /** 6.79 : la planète sur mesure (sortie du générateur), si on en a fait une. */
  const [monde, setMonde] = useState<MondePlanete>();
  const [climat, setClimat] = useState<Climat | ''>('');
  /** 5.6 : un donjon déjà créé, à mettre sous le nouveau lieu. */
  const [donjons, setDonjons] = useState<ChoixEntree[]>([]);
  /** « id|indice de l'entrée ». */
  const [donjonId, setDonjonId] = useState('');

  useEffect(() => {
    (async () => {
      const e = await lireEtat(base);
      setEtat(e);
      setCarnet(await listerLieux(base));
      setDonjons(await donjonsLiables(base));
      if (!e.quete?.trajet) setFin(false); // pas de voyage en cours : simple lieu
    })();
  }, []);

  if (!etat) return null;
  const trajet = etat.quete?.trajet;

  if (cine) {
    const fin = async () => {
      const c = cine;
      setCine(undefined);
      setFin(true);
      setNom(trajet?.destination ?? c.nom);
      if (c.connu) {
        await arriver(base, entreeId, { lieuId: c.connu.id }, true);
        onArrive();
      } else if (!c.avion) {
        // Un monde encore inconnu : on le crée, planète d'office.
        setType('planete');
      }
    };
    return <CineVehicule sens="arrivee" vehicule={trajet?.vehicule} nom={cine.nom} aspect={cine.aspect} monde={cine.monde} scene={cine.scene} sons={cine.sons} onFin={fin} />;
  }

  // 1. Destination atteinte, ou étape en chemin ?
  if (trajet && fin === undefined) {
    return (
      <div class="carte lieu">
        <h2>{t('lieu.jArrive')}</h2>
        <Bouton
          onClick={() => {
            // 6.68 : en Questaberge, l'atterrissage d'abord (les sons s'accordent pendant ce toucher).
            // 6.70 : l'avion ; 6.74 : le dirigeable, le Questanilus (sans planète à créer).
            const enAvion = !!trajet.vehicule && trajet.vehicule.famille !== 'spatial' && aUneCinematique(trajet.vehicule);
            if ((trajetSpatial(trajet) || enAvion) && reglages().voyageSpatial && etat.quete) {
              const connu = lieuNomme(carnet, trajet.destination);
              setCine({
                ...(enAvion ? { avion: true } : {}),
                nom: connu?.nom ?? trajet.destination,
                aspect: connu?.planete ?? 'tellurique',
                ...(connu?.monde ? { monde: connu.monde } : {}),
                ...(connu ? { connu } : {}),
                sons: preparerSonsVoyage(true),
                scene: sceneDuVoyage(etat.quete, etat.journee, undefined),
              });
              return;
            }
            setFin(true);
            setNom(trajet.destination);
          }}
        >
          {t('lieu.maDestination', { destination: trajet.destination })}
        </Bouton>
        <Bouton discret onClick={() => setFin(false)}>
          {t('lieu.etape')}
        </Bouton>
      </div>
    );
  }

  const valider = async (choix: { lieuId: Id } | 'nouveau') => {
    // 5.6 : un lieu a toujours un nom.
    if (choix === 'nouveau' && !nom.trim()) return;
    const lieu = await arriver(
      base,
      entreeId,
      choix === 'nouveau' ? { nouveau: { nom, type, eau, ...(climat ? { climat } : {}), ...(type === 'ile' ? { taille } : {}), ...(achetable ? { achetable } : {}), ...(type === 'planete' ? { planete: aspect, ...(monde ? { monde } : {}) } : {}) } } : choix,
      !!fin,
    );
    if (choix === 'nouveau' && donjonId) {
      const [id, i] = donjonId.split('|');
      await lierDonjon(base, id!, lieu.id, Number(i));
    }
    onArrive();
  };

  // 2. Un lieu connu ? (proposé dès qu'un nom correspond, et en liste)
  const cle = cleNom(nom);
  const connu = cle ? carnet.find((l) => cleNom(l.nom) === cle) : undefined;
  const suggestions = carnet.filter((l) => !cle || cleNom(l.nom).includes(cle)).slice(0, 6);

  return (
    <div class="carte lieu">
      <h2>{fin ? t('lieu.arriveeA', { destination: trajet?.destination ?? '' }) : t('lieu.jArrive')}</h2>
      <LieuxDeLAventure onChoisir={(lieuId) => valider({ lieuId })} />
      <input
        class="saisie"
        placeholder={t('lieu.nom')}
        value={nom}
        onInput={(e) => setNom((e.target as HTMLInputElement).value)}
      />
      {connu ? (
        <Bouton onClick={() => valider({ lieuId: connu.id })}>
          {t(connu.visites.length === 0 ? 'lieu.premiere' : 'lieu.retour', { nom: connu.nom, type: nomTypeLieu(connu.type) })}
        </Bouton>
      ) : (
        suggestions.length > 0 && (
          <>
            <p class="contexte">{t('lieu.dejaVisite')}</p>
            <div class="grille-choix">
              {suggestions.map((l) => (
                <button key={l.id} class="choix" onClick={() => valider({ lieuId: l.id })}>
                  {l.nom}
                </button>
              ))}
            </div>
          </>
        )
      )}
      {!connu && (
        <>
          <h2>{t('lieu.nouveau')}</h2>
          <div class="grille-choix">
            {TYPES_LIEU.map((x) => (
              <button key={x} class={x === type ? 'choix actif' : 'choix'} onClick={() => setType(x)}>
                {nomTypeLieu(x)}
              </button>
            ))}
          </div>
          {type === 'ile' && <ChoixTailleIle valeur={taille} onChange={setTaille} />}
          {type === 'planete' && <ChoixAspectPlanete valeur={aspect} onChange={setAspect} monde={monde} onMonde={setMonde} nom={nom} />}
          <label class="case">
            <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
            {t('lieu.eau')}
          </label>
          <label class="case">
            <input type="checkbox" checked={achetable} onChange={(e) => setAchetable((e.target as HTMLInputElement).checked)} />
            {t('lieu.achetable')}
          </label>
          <label class="champ">
            {t('lieu.climat')}
            <select
              class="saisie"
              value={climat}
              onChange={(e) => setClimat((e.target as HTMLSelectElement).value as Climat | '')}
            >
              <option value="">{t('lieu.commeIci')}</option>
              {CLIMATS.map((c) => (
                <option key={c} value={c}>
                  {nomClimat(c)}
                </option>
              ))}
            </select>
          </label>
          {donjons.length > 0 && (
            <label class="champ">
              {t('lieu.sonDonjon')}
              <select class="saisie" value={donjonId} onChange={(e) => setDonjonId((e.target as HTMLSelectElement).value)}>
                <option value="">{t('lieu.aucunDonjon')}</option>
                {donjons.map((c) => (
                  <option key={`${c.d.id}|${c.porte.i}`} value={`${c.d.id}|${c.porte.i}`}>
                    {nomChoixEntree(c)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!nom.trim() && <p class="contexte">{t('lieu.donneNom')}</p>}
          <Bouton desactive={!nom.trim()} onClick={() => valider('nouveau')}>
            {t('lieu.jySuis')}
          </Bouton>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- sur place

type Ambiance = { type: 'aucune' } | { type: 'propositions'; liste: DetailAmbiance[] } | { type: 'surprise'; detail: DetailAmbiance };

function SurPlace({ onTexte, onDonjon }: { onTexte: (texte: string) => void; onDonjon?: (lieu: { id: Id; nom: string }) => void }) {
  const [lieu, setLieu] = useState<Lieu>();
  const [etat, setEtat] = useState<EtatJeu>();
  const [ambiance, setAmbiance] = useState<Ambiance>({ type: 'aucune' });
  const [repos, setRepos] = useState(false);
  /** 5.6 : le donjon lié au lieu, quel que soit son type. */
  const [sonDonjon, setSonDonjon] = useState<Donjon>();

  const recharger = async () => {
    const l = await lieuActuel(base);
    setLieu(l);
    setSonDonjon(l ? await donjonDuLieu(base, l.id) : undefined);
    setEtat(await lireEtat(base));
  };
  useEffect(() => {
    recharger();
  }, []);

  if (!lieu || !etat?.journee) return null;
  const heure = etat.journee.heure ?? 6;

  const passer = async (h: number, reposCourt = false) => {
    const nouvelle = await laisserPasserTemps(base, h);
    onTexte(
      reposCourt
        ? t('lieu.reposCourtJusqua', { heure: libelleHeure(nouvelle) })
        : t('lieu.tempsPasse', { h, heure: libelleHeure(nouvelle), moment: NOMS_MOMENTS[momentDeLHeure(nouvelle)] }),
    );
    setRepos(reposCourt);
    await recharger();
  };
  const garder = (d: DetailAmbiance) => {
    onTexte(texteAmbiance(d));
    setAmbiance({ type: 'aucune' });
  };

  const visites = lieu.visites.length;
  return (
    <div class="carte lieu">
      <div class="fiche-tete">
        <div class="fiche-tete-texte">
          <p class="meteo-titre">{lieu.nom}</p>
          <p class="contexte">
            {nomTypeLieu(lieu.type)}
            {lieu.eau ? t('lieu.presEau') : ''}
            {lieu.climat ? t('lieu.climatDe', { climat: nomClimat(lieu.climat) }) : ''}
            {visites > 1 ? t('lieu.visite', { n: visites }) : ''}
          </p>
        </div>
        <PortraitDe famille="lieu" cibleId={lieu.id} nom={lieu.nom} />
      </div>
      {lieu.notes && <p class="presage">{lieu.notes}</p>}
      <div class="rangee">
        <Bouton discret icone="carte" onClick={() => ouvrirCarte({ lieuId: lieu.id })}>
          {t('lieu.surCarte')}
        </Bouton>
        {onDonjon && (sonDonjon || aUnDessous(lieu.type)) && (
          <Bouton icone="donjon" onClick={() => onDonjon({ id: lieu.id, nom: lieu.nom })}>
            {sonDonjon ? t('lieu.descendre', { nom: sonDonjon.nom }) : t('lieu.profondeurs')}
          </Bouton>
        )}
      </div>

      {ambiance.type === 'aucune' && (
        <div class="rangee">
          <Bouton discret onClick={() => setAmbiance({ type: 'propositions', liste: proposerAmbiance(lieu.type, Math.random) })}>
            {t('commun.trois')}
          </Bouton>
          <Bouton discret onClick={() => setAmbiance({ type: 'surprise', detail: surpriseAmbiance(lieu.type, Math.random) })}>
            {t('commun.surprise')}
          </Bouton>
        </div>
      )}
      {ambiance.type === 'propositions' && (
        <>
          {ambiance.liste.map((d) => (
            <button key={d.texte} class="proposition" onClick={() => garder(d)}>
              <span class="proposition-titre">{d.sorte === 'odeur' ? t('lieu.odeur') : d.sorte === 'son' ? t('lieu.son') : t('lieu.etrange')}</span>
              <span class="proposition-texte">{d.texte}</span>
            </button>
          ))}
          <Bouton discret onClick={() => setAmbiance({ type: 'aucune' })}>
            {t('commun.aucune')}
          </Bouton>
        </>
      )}
      {ambiance.type === 'surprise' && (
        <>
          <p class="presage">{texteAmbiance(ambiance.detail)}</p>
          <div class="rangee">
            <Bouton onClick={() => garder(ambiance.detail)}>{t('commun.garder')}</Bouton>
            <Bouton discret onClick={() => setAmbiance({ type: 'aucune' })}>
              {t('commun.non')}
            </Bouton>
          </div>
        </>
      )}

      <h2>
        {t('lieu.lePasse', { heure: libelleHeure(heure), moment: NOMS_MOMENTS[etat.journee.moment] })}
      </h2>
      <div class="grille-choix quatre">
        {[1, 2, 4].map((h) => (
          <button key={h} class="choix" onClick={() => passer(h)}>
            {t('lieu.nH', { h })}
          </button>
        ))}
        <button class="choix" onClick={() => passer(1, true)}>
          {t('lieu.reposCourt')}
        </button>
      </div>
      {repos && (
        <ul class="regles">
          <li>{regleReposCourt()}</li>
        </ul>
      )}
    </div>
  );
}

/** 6.60 : la taille d'une île : petite, moyenne ou grande. */
export function ChoixTailleIle({ valeur, onChange }: { valeur: TailleIle; onChange: (t: TailleIle) => void }) {
  return (
    <div class="univers-filtre" role="group" aria-label={t('lieu.tailleIle')}>
      {TAILLES_ILE.map((x) => (
        <button key={x} class={x === valeur ? 'puce actif' : 'puce'} onClick={() => onChange(x)}>
          {t(`ile.taille.${x}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * 6.68 : l'aspect d'une planète (il peint son globe et le paysage où l'on se pose). 6.79 : « Sur mesure » ouvre le
 * générateur de planètes ; la planète gardée vaut pour le lieu (choisir un aspect la retire).
 */
export function ChoixAspectPlanete({
  valeur,
  onChange,
  monde,
  onMonde,
  nom = '',
}: {
  valeur: AspectPlanete;
  onChange: (a: AspectPlanete) => void;
  monde?: MondePlanete | undefined;
  onMonde?: (m: MondePlanete | undefined) => void;
  nom?: string;
}) {
  const [generateur, setGenerateur] = useState(false);
  return (
    <>
      <div class="univers-filtre" role="group" aria-label={t('planete.aspect')}>
        {ASPECTS_PLANETE.map((x) => (
          <button
            key={x}
            class={x === valeur && !monde ? 'puce actif' : 'puce'}
            onClick={() => {
              onChange(x);
              onMonde?.(undefined);
            }}
          >
            {t(`planete.${x}`)}
          </button>
        ))}
        {onMonde && (
          <button class={monde ? 'puce actif' : 'puce'} onClick={() => setGenerateur(true)}>
            ✨ {t('planete.surMesure')}
          </button>
        )}
      </div>
      {monde && (
        <div class="planete-sur-mesure">
          <PetitGlobe monde={monde} nom={nom} />
          <span class="contexte">{t('planete.paysage', { aspect: t(`planete.${monde.base}`) })}</span>
          <button class="choix mini" onClick={() => setGenerateur(true)}>
            {t('planete.retoucher')}
          </button>
        </div>
      )}
      {generateur && onMonde && (
        <GenerateurPlanete
          nom={nom}
          depart={monde}
          aspectDepart={valeur}
          onFermer={() => setGenerateur(false)}
          onGarder={(m) => {
            onChange(m.base);
            onMonde(m);
            setGenerateur(false);
          }}
        />
      )}
    </>
  );
}
