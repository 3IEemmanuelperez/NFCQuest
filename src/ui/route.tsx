// Badge Route : départ (destination, distance, terrain, allure) ou halte (heures, distance, incidents).
import { aventureEnCours } from '../domaine/aventure';
import { joursPour, type VoyagePrepare } from '../domaine/voyagesEtoiles';
import { ligneTrajet } from './voyagesEtoiles';
import { useEffect, useState } from 'preact/hooks';
import { destinationsProposees, faireHalte, lireEtat, listerLieux, partir, type EtatJeu, type ResultatHalte } from '../domaine/jeu';
import type { Lieu } from '../domaine/lieux';
import { reglages } from '../domaine/reglages';
import { sceneDuVoyage } from '../domaine/paysage';
import { planeteNommee } from '../domaine/voyageSpatial';
import { listerVehicules, MOYEN_DE_FAMILLE, prendreVehiculeVoulu, vehiculeDuTrajet, type Vehicule } from '../domaine/vehicules';
import { preparerSonsVoyage, type SonsVoyage } from './voyageSpatial';
import { aUneCinematique, CineVehicule } from './cineVehicule';
import type { Scene } from '../domaine/paysage';
import { type Allure, ALLURES, distanceDepuisJours, dureeFloue, type Incident, tirerIncident, JOURS_PROPOSES, libelleHeure, libelleJours, type Moyen, MOYENS, nomAllure, nomMoyen, nomTerrain, regleMarcheForcee, reglesTrajet, resteKm, proposerIncidents, type Terrain, TERRAINS, type Trajet, peutEtreEnneige, libelleDureeReelle } from '../domaine/voyage';
import type { Id } from '../domaine/types';
import { NOMS_MOMENTS } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { EcranEntree } from './EcranEntree';
import { ouvrirCarte } from './carte';
import { t } from '../i18n';

type Ajout = { texte: string; n: number };

export function EcranRoute({
  entreeId,
  etape,
  onTermine,
}: {
  entreeId: Id;
  etape: 'depart' | 'halte';
  onTermine: () => void;
}) {
  const [ajout, setAjout] = useState<Ajout>();
  const [version, setVersion] = useState(0); // recharge l'entrée après départ ou halte
  const verser = (texte: string) => setAjout((a) => ({ texte, n: (a?.n ?? 0) + 1 }));

  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('route.invite')}
      avant={
        etape === 'depart' ? (
          <Depart entreeId={entreeId} onParti={() => setVersion((v) => v + 1)} />
        ) : (
          <Halte entreeId={entreeId} onHalte={() => setVersion((v) => v + 1)} onTexte={verser} />
        )
      }
      {...(ajout ? { ajout } : {})}
      onTermine={onTermine}
    />
  );
}

// ---------------------------------------------------------------- départ

function Depart({ entreeId, onParti }: { entreeId: Id; onParti: () => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [destination, setDestination] = useState('');
  const [jours, setJours] = useState<number>(1);
  const [moyen, setMoyen] = useState<Moyen>('pied');
  const [terrain, setTerrain] = useState<Terrain>('chemin');
  const [allure, setAllure] = useState<Allure>('normale');
  const [eau, setEau] = useState(false);
  /** 6.10 : le terrain enneigé. */
  const [enneige, setEnneige] = useState(false);
  const [trajet, setTrajet] = useState<Trajet>();
  /** 6.42 : le voyage que prévoit le chapitre de l'aventure en cours. */
  const [prevu, setPrevu] = useState<VoyagePrepare>();
  /** 6.65 : les lieux du carnet (préparés ou visités), proposés comme destination. */
  const [lieux, setLieux] = useState<Lieu[]>([]);
  /** 6.68 : le décollage de la Questaberge, une fois le départ noté. */
  const [cine, setCine] = useState<{ trajet: Trajet; scene: Scene; aspect?: Lieu['planete']; monde?: Lieu['monde']; sons: SonsVoyage }>();
  /** 6.69 : les véhicules du Garage, et celui qu'on a pris (s'il y en a un). */
  const [vehicules, setVehicules] = useState<Vehicule[]>([]);
  const [vehiculeId, setVehiculeId] = useState<string>();
  // 6.101 : la durée réelle du voyage (heures, minutes), si le voyage en temps réel est activé.
  const [heuresReel, setHeuresReel] = useState(1);
  const [minutesReel, setMinutesReel] = useState(0);
  const vehicule = vehicules.find((v) => v.id === vehiculeId);
  const prendre = (v: Vehicule | undefined) => {
    setVehiculeId(v?.id);
    if (v) setMoyen(MOYEN_DE_FAMILLE[v.famille]);
  };
  useEffect(() => {
    const voulu = prendreVehiculeVoulu();
    void listerVehicules(base).then((vs) => {
      setVehicules(vs);
      const v = vs.find((x) => x.id === voulu);
      if (v) prendre(v);
    });
  }, []);
  // 6.68 : vers une planète, c'est la Questaberge, d'office (ou un vaisseau spatial à soi déjà choisi).
  useEffect(() => {
    if (!planeteNommee(lieux, destination) || vehicule?.famille === 'spatial') return;
    prendre(vehicules.find((v) => v.id === 'questaberge'));
  }, [destination, lieux, vehicules]);

  useEffect(() => {
    lireEtat(base).then(async (e) => {
      setEtat(e);
      setLieux(await listerLieux(base));
      const t = e.quete?.trajet;
      const v = t && resteKm(t) > 0 ? undefined : (await aventureEnCours(base))?.chapitre.voyage;
      if (v) {
        setPrevu(v);
        setDestination(v.destination);
        setMoyen(v.moyen ?? 'pied');
        if (v.terrain !== 'eau') setTerrain(v.terrain);
        setEau(v.eau);
        setEnneige(!!v.enneige);
        setJours(joursPour(v.distanceKm, v.moyen));
      }
      if (t && resteKm(t) > 0) {
        // Voyage en cours : on propose de le reprendre tel quel.
        setDestination(t.destination);
        setMoyen(t.moyen ?? 'pied');
        if (t.vehicule) setVehiculeId(t.vehicule.id);
        if (t.terrain !== 'eau') setTerrain(t.terrain);
        setAllure(t.allure);
        setEau(t.eau);
        setEnneige(!!t.enneige);
      }
    });
  }, []);

  if (!etat) return null;

  if (trajet) {
    return (
      <div class="carte route">
        <p class="meteo-titre">{t('route.enRouteVers', { destination: trajet.destination })}</p>
        <p class="contexte">
          {trajet.vehicule ? t('vehicule.aBord', { nom: trajet.vehicule.nom }) : nomMoyen(trajet.moyen ?? 'pied')} · {dureeFloue(resteKm(trajet), trajet.moyen)}
        </p>
        <ul class="regles">
          {reglesTrajet(trajet).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        {trajet.reel && <p class="contexte">{t('reel.depart', { duree: libelleDureeReelle(trajet.reel.dureeMin) })}</p>}
        <p class="contexte">{t('route.chaqueHalte')}</p>
      </div>
    );
  }

  const enCours = etat.quete?.trajet && resteKm(etat.quete.trajet) > 0 ? etat.quete.trajet : undefined;
  // Un voyage repris garde sa distance ; sinon elle vient des jours choisis.
  const reprise = enCours && enCours.destination === destination.trim();

  const valider = async () => {
    // 6.68 : les sons du décollage s'accordent pendant le toucher.
    const spatial = (vehicule ? vehicule.famille === 'spatial' : moyen === 'questaberge') && reglages().voyageSpatial && !!etat.quete;
    // 6.70 : un avion du Garage décolle, lui aussi ; 6.74 : et le dirigeable, et le Questanilus.
    const avion = !!vehicule && vehicule.famille !== 'spatial' && aUneCinematique(vehicule) && reglages().voyageSpatial && !!etat.quete;
    const sons = spatial || avion ? preparerSonsVoyage(false) : undefined;
    const ici = lieux.find((l) => l.id === etat.journee?.lieuId);
    const tr = await partir(base, entreeId, {
      destination,
      distanceKm: reprise ? enCours.distanceKm : distanceDepuisJours(jours, moyen),
      terrain,
      allure,
      eau,
      moyen,
      enneige,
      ...(vehicule ? { vehicule: vehiculeDuTrajet(vehicule) } : {}),
      ...(reglages().voyageReel && heuresReel * 60 + minutesReel > 0 ? { dureeReelleMin: heuresReel * 60 + minutesReel } : {}),
    });
    if ((spatial || avion) && sons) {
      const scene = sceneDuVoyage(etat.quete!, etat.journee, ici ? { type: ici.type, eau: ici.eau, ...(ici.climat ? { climat: ici.climat } : {}) } : undefined);
      setCine({ trajet: tr, scene, sons, ...(ici?.planete ? { aspect: ici.planete } : {}), ...(ici?.monde ? { monde: ici.monde } : {}) });
      return;
    }
    setTrajet(tr);
    onParti();
  };

  if (cine) {
    return (
      <CineVehicule
        sens="depart"
        vehicule={cine.trajet.vehicule}
        nom={cine.trajet.destination}
        aspect={cine.aspect}
        monde={cine.monde}
        scene={cine.scene}
        sons={cine.sons}
        onFin={() => {
          setTrajet(cine.trajet);
          setCine(undefined);
          onParti();
        }}
      />
    );
  }

  return (
    <div class="carte route">
      <h2>{enCours ? t('route.reprendre', { destination: enCours.destination }) : t('route.jePars')}</h2>
      {prevu && <p class="contexte">{t('voyages.prevu', { trajet: ligneTrajet(prevu) })}</p>}
      {enCours && (
        <p class="contexte">
          {t('route.changer', {
            duree:
              dureeFloue(resteKm(enCours), enCours.moyen)[0]!.toUpperCase() +
              dureeFloue(resteKm(enCours), enCours.moyen).slice(1),
          })}
        </p>
      )}
      {/* 6.69 : le véhicule d'abord (les moyens d'antan, puis le Garage), ensuite « pour où ? ». */}
      <h2>{t('route.comment')}</h2>
      <div class="grille-choix">
        {MOYENS.filter((m) => m !== 'questaberge' && m !== 'dirigeable').map((m) => (
          <button key={m} class={m === moyen && !vehicule ? 'choix actif' : 'choix'} onClick={() => (setMoyen(m), setVehiculeId(undefined))}>
            {nomMoyen(m)}
          </button>
        ))}
      </div>
      <p class="contexte">{t('route.garage')}</p>
      <div class="grille-choix">
        {vehicules.map((v) => (
          <button key={v.id} class={v.id === vehiculeId ? 'choix actif' : 'choix'} onClick={() => prendre(v)}>
            {v.nom}
          </button>
        ))}
      </div>
      <h2>{t('route.pourOu')}</h2>
      <input
        class="saisie"
        placeholder={t('route.destination')}
        value={destination}
        onInput={(e) => setDestination((e.target as HTMLInputElement).value)}
      />
      {(() => {
        const ici = etat.journee?.lieuId;
        const proposes = destinationsProposees(lieux, destination, ici);
        return (
          proposes.length > 0 && (
            <>
              <p class="contexte">{t('route.lieuxConnus')}</p>
              <div class="grille-choix">
                {proposes.map((l) => (
                  <button key={l.id} class="choix" onClick={() => setDestination(l.nom)}>
                    {l.nom}
                    {l.visites.length === 0 ? '\u00a0✦' : ''}
                  </button>
                ))}
              </div>
            </>
          )
        );
      })()}
      <Bouton discret icone="carte" onClick={() => ouvrirCarte()}>
        {t('route.voirCarte')}
      </Bouton>
      {!reprise && (
        <>
          <h2>{t('route.combienJours')}</h2>
          <div class="grille-choix quatre">
            {JOURS_PROPOSES.map((j) => (
              <button key={j} class={j === jours ? 'choix actif' : 'choix'} onClick={() => setJours(j)}>
                {libelleJours(j)}
              </button>
            ))}
          </div>
        </>
      )}
      {(vehicule ? vehicule.famille === 'spatial' : moyen === 'questaberge') && <p class="contexte">{t('route.versPlanete')}</p>}
      {moyen !== 'bateau' && moyen !== 'questaberge' && moyen !== 'dirigeable' && (
        <>
          <h2>{t('route.terrain')}</h2>
          <div class="grille-choix">
            {TERRAINS.map((x) => (
              <button key={x} class={x === terrain ? 'choix actif' : 'choix'} onClick={() => setTerrain(x)}>
                {nomTerrain(x)}
              </button>
            ))}
          </div>
        </>
      )}
      {moyen !== 'questaberge' && moyen !== 'dirigeable' && (
        <>
          <h2>{t('route.allure')}</h2>
          <div class="grille-choix trois">
            {ALLURES.map((a) => (
              <button key={a} class={a === allure ? 'choix actif' : 'choix'} onClick={() => setAllure(a)}>
                {nomAllure(a)}
              </button>
            ))}
          </div>
        </>
      )}
      {moyen !== 'bateau' && moyen !== 'questaberge' && moyen !== 'dirigeable' && (
        <label class="case">
          <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
          {t('route.eau')}
        </label>
      )}
      {moyen !== 'bateau' && moyen !== 'questaberge' && moyen !== 'dirigeable' && peutEtreEnneige(terrain) && (
        <label class="case">
          <input type="checkbox" checked={enneige} onChange={(e) => setEnneige((e.target as HTMLInputElement).checked)} />
          {t('route.enneige')}
        </label>
      )}
      {reglages().voyageReel && (
        <>
          <h2>{t('reel.titre')}</h2>
          <div class="reel-duree">
            <label>
              <input type="number" class="saisie" min={0} max={999} inputMode="numeric" value={heuresReel} onInput={(e) => setHeuresReel(Math.max(0, Math.min(999, Math.floor(Number((e.target as HTMLInputElement).value) || 0))))} />
              {t('reel.heures')}
            </label>
            <label>
              <input type="number" class="saisie" min={0} max={59} step={5} inputMode="numeric" value={minutesReel} onInput={(e) => setMinutesReel(Math.max(0, Math.min(59, Math.floor(Number((e.target as HTMLInputElement).value) || 0))))} />
              {t('reel.minutes')}
            </label>
          </div>
          <p class="contexte">{t('reel.aide')}</p>
        </>
      )}
      <Bouton onClick={valider}>{t('route.enRoute')}</Bouton>
    </div>
  );
}

// ---------------------------------------------------------------- halte

type Incidents =
  | { type: 'aucun' }
  | { type: 'rien' }
  | { type: 'signe'; incident: Incident }
  | { type: 'propositions'; liste: Incident[] }
  | { type: 'fait' };

function Halte({
  entreeId,
  onHalte,
  onTexte,
}: {
  entreeId: Id;
  onHalte: () => void;
  onTexte: (t: string) => void;
}) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [resultat, setResultat] = useState<ResultatHalte>();
  const [incidents, setIncidents] = useState<Incidents>({ type: 'aucun' });

  useEffect(() => {
    lireEtat(base).then(setEtat);
  }, []);

  const trajet = etat?.quete?.trajet;
  const journee = etat?.journee;
  if (!etat || !trajet || !journee) return null;

  if (!resultat) {
    return (
      <div class="carte route">
        <h2>{t('route.halteSur', { destination: trajet.destination })}</h2>
        <p class="contexte">
          {libelleHeure(journee.heure ?? 6)} · {t('route.heuresAujourdhui', { h: journee.heuresMarche ?? 0 })} ·{' '}
          {dureeFloue(resteKm(trajet), trajet.moyen)}
        </p>
        <p>{t('route.combienHeures')}</p>
        <div class="grille-choix quatre">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              class="choix"
              onClick={async () => {
                setResultat(await faireHalte(base, entreeId, n));
                setEtat(await lireEtat(base));
                onHalte();
              }}
            >
              {t('route.nHeures', { n })}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const moment = journee.moment;
  const surprise = () => {
    const i = tirerIncident(trajet.terrain, journee.meteo, moment, Math.random);
    setIncidents(i ? { type: 'signe', incident: i } : { type: 'rien' });
  };
  const decider = (i: Incident, choix: 'engager' | 'eviter' | 'passer') => {
    const suite = { engager: i.amorce, eviter: t('route.eviter.suite'), passer: t('route.passer.suite') }[choix];
    onTexte(`${i.signe} → ${suite}`);
    setIncidents({ type: 'fait' });
  };

  return (
    <div class="carte route">
      <p class="meteo-titre">
        {resultat.arrive
          ? t('route.enVue', { destination: trajet.destination })
          : dureeFloue(resultat.reste, trajet.moyen)[0]!.toUpperCase() + dureeFloue(resultat.reste, trajet.moyen).slice(1)}
      </p>
      <p class="contexte">
        {libelleHeure(resultat.heure)} · {NOMS_MOMENTS[moment]} ·{' '}
        {resultat.arrive ? t('route.toucheLieu') : t('route.jusqua', { destination: trajet.destination })}
      </p>
      {resultat.marcheForcee.length > 0 && (
        <ul class="regles alerte-regles">
          <li>
            {regleMarcheForcee()} {t('route.cetteFois', { dd: resultat.marcheForcee.join(t('route.puisDd')) })}
          </li>
        </ul>
      )}

      {incidents.type === 'aucun' && (
        <div class="rangee">
          <Bouton discret icone="surprise" onClick={surprise}>
            {t('route.queSePasse')}
          </Bouton>
          <Bouton
            discret
            onClick={() =>
              setIncidents({
                type: 'propositions',
                liste: proposerIncidents(trajet.terrain, journee.meteo, moment, Math.random),
              })
            }
          >
            {t('commun.trois')}
          </Bouton>
        </div>
      )}

      {incidents.type === 'rien' && <p class="presage">{t('route.calme')}</p>}

      {incidents.type === 'signe' && (
        <>
          <p class="presage">{incidents.incident.signe}</p>
          <div class="rangee">
            <Bouton discret onClick={() => decider(incidents.incident, 'engager')}>
              {t('route.approcher')}
            </Bouton>
            <Bouton discret onClick={() => decider(incidents.incident, 'eviter')}>
              {t('route.eviter')}
            </Bouton>
            <Bouton discret onClick={() => decider(incidents.incident, 'passer')}>
              {t('route.passer')}
            </Bouton>
          </div>
        </>
      )}

      {incidents.type === 'propositions' && (
        <>
          {incidents.liste.map((i) => (
            <button key={i.signe} class="proposition" onClick={() => decider(i, 'engager')}>
              <span class="proposition-titre">{i.signe}</span>
              <span class="proposition-texte">{i.amorce}</span>
            </button>
          ))}
          <Bouton discret onClick={() => setIncidents({ type: 'fait' })}>
            {t('route.aucun')}
          </Bouton>
        </>
      )}
    </div>
  );
}
