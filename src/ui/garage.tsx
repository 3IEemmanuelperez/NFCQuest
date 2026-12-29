// 6.69 : le Garage. Les véhicules d'origine (la Questaberge, le zeppelin, l'avion) et les siens, leur fiche,
// la création pas à pas (comme une créature), et « Voyager avec » : 6.111 : le vrai voyage (un terrain, une durée,
// et l'on part, sans donjon à créer).
import type { Donjon } from '../domaine/donjon';
import { PanneauVoyage } from './voyageLibre';
import { useReglages } from './reglages';
import { PanneauModele3D } from './modeles3d';
import { useEffect, useState } from 'preact/hooks';
import {
  aUnMoteur,
  chiffre,
  enregistrerVehicule,
  EPOQUES,
  FAMILLES_VEHICULE,
  PROPULSIONS,
  listerVehicules,
  nouveauVehicule,
  supprimerVehicule,
  type ArmeVehicule,
  type Vehicule,
} from '../domaine/vehicules';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { PortraitDe } from './portrait';
import { jeterAttaque, jeterDegats, Jet } from './des';
import { preparerSonsVoyage, sceneHorsQuete, type SonsVoyage } from './voyageSpatial';
import { aUneCinematique, CineVehicule, cleRevoir } from './cineVehicule';
import { t } from '../i18n';

const signe = (n: number) => (n >= 0 ? `+${n}` : String(n));

export function EcranGarage({ onTermine, onVoyager, onRoute }: { onTermine: () => void; onVoyager: (d: Donjon) => void; onRoute: (vehiculeId: string) => void }) {
  const [liste, setListe] = useState<Vehicule[]>();
  const [ouvert, setOuvert] = useState<Vehicule>();
  const [edition, setEdition] = useState<{ v: Vehicule; nouveau: boolean }>();
  const charger = async () => setListe(await listerVehicules(base));
  useEffect(() => {
    void charger();
  }, []);
  if (!liste) return null;

  if (edition) {
    return (
      <EditionVehicule
        initial={edition.v}
        nouveau={edition.nouveau}
        onFini={async (v) => {
          setEdition(undefined);
          await charger();
          if (v) setOuvert(v);
        }}
      />
    );
  }
  if (ouvert) {
    return (
      <FicheVehicule
        v={ouvert}
        onFermer={() => setOuvert(undefined)}
        onModifier={() => setEdition({ v: ouvert, nouveau: false })}
        onCopier={() => setEdition({ v: nouveauVehicule(ouvert), nouveau: true })}
        onSupprimer={async () => {
          await supprimerVehicule(base, ouvert.id);
          setOuvert(undefined);
          await charger();
        }}
        onVoyager={onVoyager}
        onRoute={() => onRoute(ouvert.id)}
        onChange={(x) => {
          setOuvert(x);
          void charger();
        }}
      />
    );
  }
  return (
    <Ecran titre={t('garage.titre')}>
      <p class="contexte">{t('garage.intro')}</p>
      <Bouton discret icone="ajouter" onClick={() => setEdition({ v: nouveauVehicule(), nouveau: true })}>
        {t('garage.nouveau')}
      </Bouton>
      <div class="bloc">
        {liste.map((v) => (
          <button key={v.id} class="ligne" onClick={() => setOuvert(v)}>
            <span class="garage-signe" aria-hidden="true">
              {SIGNES[v.famille]}
            </span>
            <span class="ligne-texte">
              <span class="ligne-resume">{v.nom}</span>
              <span class="ligne-joueur">
                {t(`vehicule.famille.${v.famille}`)} · {t(`vehicule.epoque.${v.epoque}`)} · {t('vehicule.kmh', { n: chiffre(v.vitesse) })}
                {v.integre ? ` · ${t('garage.dOrigine')}` : ''}
              </span>
            </span>
          </button>
        ))}
      </div>
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

const SIGNES: Record<Vehicule['famille'], string> = {
  spatial: '✧',
  avion: '✈\uFE0E',
  dirigeable: '☁\uFE0E',
  navire: '⚓\uFE0E',
  terrestre: '⚙\uFE0E',
};

// ------------------------------------------------------------------ la fiche

function Ligne({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <>
      <dt>{libelle}</dt>
      <dd>{valeur}</dd>
    </>
  );
}

/** Le corps de la fiche (aussi l'aperçu de la création). */
export function CorpsVehicule({ v }: { v: Vehicule }) {
  return (
    <>
      {v.description && <p class="vehicule-description">{v.description}</p>}
      <dl class="vehicule-stats">
        <Ligne libelle={t('vehicule.familleLib')} valeur={t(`vehicule.famille.${v.famille}`)} />
        {v.famille === 'avion' && <Ligne libelle={t('vehicule.propulsion')} valeur={t(`vehicule.propulsion.${v.propulsion ?? 'helice'}` as 'vehicule.propulsion.helice')} />}
        <Ligne libelle={t('vehicule.epoqueLib')} valeur={t(`vehicule.epoque.${v.epoque}`)} />
        <Ligne libelle={t('vehicule.vitesse')} valeur={t('vehicule.kmh', { n: chiffre(v.vitesse) })} />
        <Ligne libelle={t('vehicule.equipage')} valeur={chiffre(v.equipage)} />
        <Ligne libelle={t('vehicule.passagers')} valeur={chiffre(v.passagers)} />
        <Ligne libelle={t('vehicule.cargaison')} valeur={t('vehicule.tonnes', { n: chiffre(v.cargaison) })} />
        <Ligne libelle={t('vehicule.ca')} valeur={chiffre(v.ca)} />
        <Ligne libelle={t('vehicule.pv')} valeur={chiffre(v.pv)} />
        <Ligne libelle={t('vehicule.seuil')} valeur={v.seuil ? chiffre(v.seuil) : '—'} />
        <Ligne libelle={t('vehicule.cout')} valeur={v.cout || '—'} />
        {aUnMoteur(v.epoque) && (
          <>
            <Ligne libelle={t('vehicule.motorisation')} valeur={v.motorisation || '—'} />
            <Ligne libelle={t('vehicule.carburant')} valeur={v.carburant || '—'} />
            <Ligne libelle={t('vehicule.autonomie')} valeur={v.autonomie ? t('vehicule.km', { n: chiffre(v.autonomie) }) : t('vehicule.sansLimite')} />
            <Ligne libelle={t('vehicule.plafond')} valeur={v.plafond ? t('vehicule.metres', { n: chiffre(v.plafond) }) : '—'} />
          </>
        )}
      </dl>
      {v.armes.length > 0 && (
        <div class="bloc">
          <h3>{t('vehicule.armement')}</h3>
          {v.armes.map((a, k) => (
            <p key={k} class="vehicule-arme">
              <strong>{a.nom}.</strong> {a.portee && `${a.portee}. `}
              <Jet titre={t('vehicule.jetAttaque', { nom: a.nom })} onJet={() => jeterAttaque(a.nom, a.attaque, a.degats ? [{ formule: a.degats, type: a.typeDegats }] : [])}>
                {signe(a.attaque)}
              </Jet>{' '}
              {a.degats && (
                <Jet titre={t('vehicule.jetDegats', { nom: a.nom })} onJet={() => jeterDegats(a.nom, [{ formule: a.degats, type: a.typeDegats }])}>
                  {a.degats}
                </Jet>
              )}{' '}
              {a.typeDegats}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

function FicheVehicule({
  v,
  onFermer,
  onModifier,
  onCopier,
  onSupprimer,
  onVoyager,
  onRoute,
  onChange,
}: {
  v: Vehicule;
  /** 6.80 : la fiche a changé (un modèle 3D importé ou retiré). */
  onChange: (v: Vehicule) => void;
  onFermer: () => void;
  onModifier: () => void;
  onCopier: () => void;
  onSupprimer: () => void;
  onVoyager: (d: Donjon) => void;
  onRoute: () => void;
}) {
  const [effacer, setEffacer] = useState(false);
  const beta = useReglages().beta;
  const [revoir, setRevoir] = useState<SonsVoyage>();
  return (
    <Ecran titre={v.nom} photo={<PortraitDe famille="vehicule" cibleId={v.id} nom={v.nom} />}>
      <CorpsVehicule v={v} />
      <PanneauModele3D v={v} onChange={onChange} />
      {/* 6.111 : le vrai voyage (en Bêta, comme la Nature) ; sans la Bêta, le badge Route, comme avant. */}
      {beta ? (
        <PanneauVoyage v={v} onPartir={onVoyager} />
      ) : (
        <>
          <Bouton icone="route" onClick={onRoute}>
            {t('garage.voyager')}
          </Bouton>
          <p class="contexte">{t('garage.voyagerAide')}</p>
        </>
      )}
      {aUneCinematique(v) && (
        <Bouton discret onClick={() => setRevoir(preparerSonsVoyage(false))}>
          {t(cleRevoir(v))}
        </Bouton>
      )}
      {revoir && <CineVehicule sens="depart" vehicule={v} titre={false} nom={v.nom} scene={sceneHorsQuete(v.nom)} sons={revoir} onFin={() => setRevoir(undefined)} />}
      {v.integre ? (
        <Bouton discret onClick={onCopier}>
          {t('garage.aPartir')}
        </Bouton>
      ) : (
        <>
          <Bouton discret icone="modifier" onClick={onModifier}>
            {t('garage.modifier')}
          </Bouton>
          <Bouton discret onClick={onCopier}>
            {t('garage.aPartir')}
          </Bouton>
          <Bouton discret icone="effacer" onClick={() => (effacer ? onSupprimer() : setEffacer(true))}>
            {effacer ? t('garage.supprimerVraiment') : t('garage.supprimer')}
          </Bouton>
        </>
      )}
      <Bouton discret onClick={onFermer}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

// ------------------------------------------------------------------ la création pas à pas

const ETAPES = ['identite', 'profil', 'moteur', 'armement', 'apercu'] as const;
type Etape = (typeof ETAPES)[number];

function Nombre({ libelle, valeur, onChange, pas = 1, aide }: { libelle: string; valeur: number; onChange: (n: number) => void; pas?: number; aide?: string }) {
  return (
    <label class="champ">
      {libelle}
      <input
        class="saisie"
        type="number"
        inputMode="decimal"
        min={0}
        step={pas}
        value={Number.isFinite(valeur) ? valeur : ''}
        onInput={(e) => onChange(Number((e.target as HTMLInputElement).value.replace(',', '.')))}
      />
      {aide && <span class="contexte">{aide}</span>}
    </label>
  );
}

function Texte({ libelle, valeur, onChange, exemple }: { libelle: string; valeur: string; onChange: (s: string) => void; exemple?: string }) {
  return (
    <label class="champ">
      {libelle}
      <input class="saisie" value={valeur} placeholder={exemple} onInput={(e) => onChange((e.target as HTMLInputElement).value)} />
    </label>
  );
}

export function EditionVehicule({ initial, nouveau, onFini }: { initial: Vehicule; nouveau: boolean; onFini: (v?: Vehicule) => void }) {
  const [v, setV] = useState<Vehicule>(initial);
  const [etape, setEtape] = useState<Etape>('identite');
  const [erreur, setErreur] = useState<string>();
  const etapes = ETAPES.filter((e) => e !== 'moteur' || aUnMoteur(v.epoque));
  const i = Math.max(0, etapes.indexOf(etape));
  const pret = Boolean(v.nom.trim());
  const maj = (x: Partial<Vehicule>) => setV({ ...v, ...x });
  const enregistrer = async () => {
    try {
      onFini(await enregistrerVehicule(base, v));
    } catch (e) {
      setErreur(String(e instanceof Error ? e.message : e));
    }
  };
  const titres: Record<Etape, string> = {
    identite: t('vehicule.etape.identite'),
    profil: t('vehicule.etape.profil'),
    moteur: t('vehicule.etape.moteur'),
    armement: t('vehicule.etape.armement'),
    apercu: t('vehicule.etape.apercu'),
  };
  const arme = (k: number, x: Partial<ArmeVehicule>) => maj({ armes: v.armes.map((a, j) => (j === k ? { ...a, ...x } : a)) });

  return (
    <Ecran titre={t('edition.titre', { nom: v.nom.trim() || t('garage.nouveau'), etape: titres[etapes[i]!] })}>
      <p class="contexte">{t('edition.etapeSur', { i: i + 1, n: etapes.length })}</p>

      {etape === 'identite' && (
        <>
          <Texte libelle={t('vehicule.nom')} valeur={v.nom} onChange={(nom) => maj({ nom })} exemple={t('vehicule.exempleNom')} />
          <p class="contexte">{t('vehicule.familleAide')}</p>
          <div class="grille-choix">
            {FAMILLES_VEHICULE.map((f) => (
              <button key={f} class={f === v.famille ? 'choix actif' : 'choix'} onClick={() => maj({ famille: f })}>
                {SIGNES[f]} {t(`vehicule.famille.${f}`)}
              </button>
            ))}
          </div>
          {v.famille === 'avion' && (
            <>
              {/* 6.107 : la propulsion d'un avion, qui lui donne ses bruits (en vol et en duel). */}
              <p class="contexte">{t('vehicule.propulsionAide')}</p>
              <div class="univers-filtre" role="group" aria-label={t('vehicule.propulsion')}>
                {PROPULSIONS.map((p) => (
                  <button key={p} class={(v.propulsion ?? 'helice') === p ? 'puce actif' : 'puce'} onClick={() => maj({ propulsion: p })}>
                    {t(`vehicule.propulsion.${p}` as 'vehicule.propulsion.helice')}
                  </button>
                ))}
              </div>
            </>
          )}
          <p class="contexte">{t('vehicule.epoqueAide')}</p>
          <div class="univers-filtre" role="group" aria-label={t('vehicule.epoqueLib')}>
            {EPOQUES.map((e) => (
              <button key={e} class={e === v.epoque ? 'puce actif' : 'puce'} onClick={() => maj({ epoque: e })}>
                {t(`vehicule.epoque.${e}`)}
              </button>
            ))}
          </div>
          <textarea class="saisie" rows={3} placeholder={t('vehicule.exempleDescription')} value={v.description} onInput={(e) => maj({ description: (e.target as HTMLTextAreaElement).value })} />
          {!pret && <p class="contexte">{t('vehicule.ilFautNom')}</p>}
        </>
      )}

      {etape === 'profil' && (
        <>
          <p class="contexte">{t('vehicule.profilAide')}</p>
          <Nombre libelle={t('vehicule.vitesseKmh')} valeur={v.vitesse} onChange={(vitesse) => maj({ vitesse })} />
          <div class="vehicule-deux">
            <Nombre libelle={t('vehicule.equipage')} valeur={v.equipage} onChange={(equipage) => maj({ equipage })} />
            <Nombre libelle={t('vehicule.passagers')} valeur={v.passagers} onChange={(passagers) => maj({ passagers })} />
          </div>
          <Nombre libelle={t('vehicule.cargaisonT')} valeur={v.cargaison} pas={0.1} onChange={(cargaison) => maj({ cargaison })} />
          <div class="vehicule-deux">
            <Nombre libelle={t('vehicule.ca')} valeur={v.ca} onChange={(ca) => maj({ ca })} />
            <Nombre libelle={t('vehicule.pv')} valeur={v.pv} onChange={(pv) => maj({ pv })} />
          </div>
          <Nombre libelle={t('vehicule.seuil')} valeur={v.seuil} onChange={(seuil) => maj({ seuil })} aide={t('vehicule.seuilAide')} />
          <Texte libelle={t('vehicule.cout')} valeur={v.cout} onChange={(cout) => maj({ cout })} exemple={t('vehicule.po', { n: '10 000' })} />
        </>
      )}

      {etape === 'moteur' && (
        <>
          <p class="contexte">{t('vehicule.moteurAide')}</p>
          <Texte libelle={t('vehicule.motorisation')} valeur={v.motorisation} onChange={(motorisation) => maj({ motorisation })} exemple={t('vehicule.exempleMoteur')} />
          <Texte libelle={t('vehicule.carburant')} valeur={v.carburant} onChange={(carburant) => maj({ carburant })} exemple={t('vehicule.exempleCarburant')} />
          <Nombre libelle={t('vehicule.autonomieKm')} valeur={v.autonomie} onChange={(autonomie) => maj({ autonomie })} aide={t('vehicule.autonomieAide')} />
          <Nombre libelle={t('vehicule.plafondM')} valeur={v.plafond} onChange={(plafond) => maj({ plafond })} aide={t('vehicule.plafondAide')} />
        </>
      )}

      {etape === 'armement' && (
        <>
          <p class="contexte">{t('vehicule.armementAide')}</p>
          {v.armes.map((a, k) => (
            <div key={k} class="carte vehicule-edition-arme">
              <Texte libelle={t('vehicule.arme')} valeur={a.nom} onChange={(nom) => arme(k, { nom })} exemple={t('vehicule.exempleArme')} />
              <div class="vehicule-deux">
                <Nombre libelle={t('vehicule.bonusAttaque')} valeur={a.attaque} onChange={(attaque) => arme(k, { attaque: Math.round(attaque) })} />
                <Texte libelle={t('vehicule.degats')} valeur={a.degats} onChange={(degats) => arme(k, { degats })} exemple="4d10" />
              </div>
              <div class="vehicule-deux">
                <Texte libelle={t('vehicule.typeDegats')} valeur={a.typeDegats} onChange={(typeDegats) => arme(k, { typeDegats })} exemple={t('vehicule.exempleType')} />
                <Texte libelle={t('vehicule.portee')} valeur={a.portee} onChange={(portee) => arme(k, { portee })} exemple={t('vehicule.exemplePortee')} />
              </div>
              <Bouton discret icone="effacer" onClick={() => maj({ armes: v.armes.filter((_, j) => j !== k) })}>
                {t('vehicule.retirerArme')}
              </Bouton>
            </div>
          ))}
          <Bouton discret icone="ajouter" onClick={() => maj({ armes: [...v.armes, { nom: '', attaque: 5, degats: '', typeDegats: '', portee: '' }] })}>
            {t('vehicule.ajouterArme')}
          </Bouton>
        </>
      )}

      {etape === 'apercu' && (
        <div class="carte">
          <h2>{v.nom}</h2>
          <CorpsVehicule v={v} />
        </div>
      )}

      {erreur && <p class="contexte">{erreur}</p>}
      {i < etapes.length - 1 ? (
        <Bouton desactive={!pret} onClick={() => setEtape(etapes[i + 1]!)}>
          {t('edition.suivant')}
        </Bouton>
      ) : (
        <Bouton desactive={!pret} icone="valider" onClick={enregistrer}>
          {nouveau ? t('garage.ajouter') : t('edition.enregistrer')}
        </Bouton>
      )}
      {!nouveau && i < etapes.length - 1 && (
        <Bouton desactive={!pret} onClick={enregistrer}>
          {t('crea.enregistrerMaintenant')}
        </Bouton>
      )}
      {i > 0 ? (
        <Bouton discret onClick={() => setEtape(etapes[i - 1]!)}>
          {t('edition.precedent')}
        </Bouton>
      ) : (
        <Bouton discret onClick={() => onFini()}>
          {t('edition.abandonner')}
        </Bouton>
      )}
    </Ecran>
  );
}
