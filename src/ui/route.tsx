// Badge Route : départ (destination, distance, terrain, allure) ou halte (heures, distance, incidents).
import { useEffect, useState } from 'preact/hooks';
import { faireHalte, lireEtat, partir, type EtatJeu, type ResultatHalte } from '../domaine/jeu';
import {
  ALLURES,
  km as km_,
  KM_PAR_JOUR_NORMAL,
  libelleHeure,
  nomAllure,
  nomTerrain,
  proposerIncidents,
  REGLE_MARCHE_FORCEE,
  reglesTrajet,
  resteKm,
  TERRAINS,
  tirerIncident,
  type Allure,
  type Incident,
  type Terrain,
  type Trajet,
} from '../domaine/voyage';
import type { Id } from '../domaine/types';
import { NOMS_MOMENTS } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { EcranEntree } from './EcranEntree';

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
      invite="Ce que tu vois en chemin (facultatif)"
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
  const [distance, setDistance] = useState('');
  const [unite, setUnite] = useState<'km' | 'jours'>('km');
  const [terrain, setTerrain] = useState<Terrain>('chemin');
  const [allure, setAllure] = useState<Allure>('normale');
  const [eau, setEau] = useState(false);
  const [trajet, setTrajet] = useState<Trajet>();

  useEffect(() => {
    lireEtat(base).then((e) => {
      setEtat(e);
      const t = e.quete?.trajet;
      if (t && resteKm(t) > 0) {
        // Voyage en cours : on propose de le reprendre tel quel.
        setDestination(t.destination);
        setDistance(String(t.distanceKm));
        setTerrain(t.terrain);
        setAllure(t.allure);
        setEau(t.eau);
      }
    });
  }, []);

  if (!etat) return null;

  if (trajet) {
    return (
      <div class="carte route">
        <p class="meteo-titre">En route vers {trajet.destination}</p>
        <p class="contexte">
          {trajet.parcouruKm > 0 ? `${km_(trajet.parcouruKm)} déjà parcourus · ` : ''}reste {km_(resteKm(trajet))}
        </p>
        <ul class="regles">
          {reglesTrajet(trajet).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p class="contexte">À chaque halte, touche à nouveau le badge Route.</p>
      </div>
    );
  }

  const enCours = etat.quete?.trajet && resteKm(etat.quete.trajet) > 0 ? etat.quete.trajet : undefined;
  const km = Number(distance.replace(',', '.')) * (unite === 'jours' ? KM_PAR_JOUR_NORMAL : 1);

  const valider = async () => {
    setTrajet(
      await partir(base, entreeId, {
        destination,
        distanceKm: Number.isFinite(km) ? km : 0,
        terrain,
        allure,
        eau,
      }),
    );
    onParti();
  };

  return (
    <div class="carte route">
      <h2>{enCours ? `Reprendre la route vers ${enCours.destination} ?` : 'Je pars vers…'}</h2>
      {enCours && (
        <p class="contexte">
          {km_(enCours.parcouruKm)} parcourus, reste {km_(resteKm(enCours))}. Change ce qui doit l'être.
        </p>
      )}
      <input
        class="saisie"
        placeholder="Destination"
        value={destination}
        onInput={(e) => setDestination((e.target as HTMLInputElement).value)}
      />
      <div class="rangee">
        <input
          class="saisie"
          inputMode="decimal"
          placeholder="Distance estimée"
          value={distance}
          onInput={(e) => setDistance((e.target as HTMLInputElement).value)}
        />
        <select
          class="saisie"
          value={unite}
          onChange={(e) => setUnite((e.target as HTMLSelectElement).value as 'km' | 'jours')}
        >
          <option value="km">km</option>
          <option value="jours">jours de marche</option>
        </select>
      </div>
      <h2>Terrain</h2>
      <div class="grille-choix">
        {TERRAINS.map((t) => (
          <button key={t} class={t === terrain ? 'choix actif' : 'choix'} onClick={() => setTerrain(t)}>
            {nomTerrain(t)}
          </button>
        ))}
      </div>
      <h2>Allure</h2>
      <div class="grille-choix trois">
        {ALLURES.map((a) => (
          <button key={a} class={a === allure ? 'choix actif' : 'choix'} onClick={() => setAllure(a)}>
            {nomAllure(a)}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
        Près de l'eau (rivière, lac, côte)
      </label>
      <Bouton onClick={valider}>En route !</Bouton>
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
        <h2>Halte sur la route de {trajet.destination}</h2>
        <p class="contexte">
          {libelleHeure(journee.heure ?? 6)} · {journee.heuresMarche ?? 0} h de marche aujourd'hui · reste{' '}
          {km_(resteKm(trajet))}
        </p>
        <p>Combien d'heures as-tu marché depuis ta dernière halte ?</p>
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
              {n} h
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
    const suite = { engager: i.amorce, eviter: 'tu l’évites.', passer: 'tu passes ton chemin.' }[choix];
    onTexte(`${i.signe} → ${suite}`);
    setIncidents({ type: 'fait' });
  };

  return (
    <div class="carte route">
      <p class="meteo-titre">
        {resultat.arrive ? `En vue de ${trajet.destination} !` : `${km_(resultat.km)} parcourus`}
      </p>
      <p class="contexte">
        {libelleHeure(resultat.heure)} · {NOMS_MOMENTS[moment]} ·{' '}
        {resultat.arrive ? 'touche le badge Lieu en arrivant' : `reste ${km_(resultat.reste)}`}
      </p>
      {resultat.marcheForcee.length > 0 && (
        <ul class="regles alerte-regles">
          <li>
            {REGLE_MARCHE_FORCEE} Cette fois : DD {resultat.marcheForcee.join(', puis DD ')}.
          </li>
        </ul>
      )}

      {incidents.type === 'aucun' && (
        <div class="rangee">
          <Bouton discret onClick={surprise}>
            Que se passe-t-il ?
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
            3 propositions
          </Bouton>
        </div>
      )}

      {incidents.type === 'rien' && <p class="presage">La route est calme. Rien ne se passe.</p>}

      {incidents.type === 'signe' && (
        <>
          <p class="presage">{incidents.incident.signe}</p>
          <div class="rangee">
            <Bouton discret onClick={() => decider(incidents.incident, 'engager')}>
              S'approcher
            </Bouton>
            <Bouton discret onClick={() => decider(incidents.incident, 'eviter')}>
              Éviter
            </Bouton>
            <Bouton discret onClick={() => decider(incidents.incident, 'passer')}>
              Passer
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
            Aucun
          </Bouton>
        </>
      )}
    </div>
  );
}
