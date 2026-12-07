// L'Oracle, dans l'onglet Dés : une question au destin, une probabilité, le chaos de la quête.
// Et au Crépuscule, le chaos qui monte ou descend selon la journée.
import { useEffect, useState } from 'preact/hooks';
import {
  CHAOS_MAX,
  CHAOS_MIN,
  consulter,
  ecrireChaos,
  INSPIRATIONS,
  inspirer,
  lireCarnets,
  lireChaos,
  PROBABILITES,
  REPONSES,
  type Consultation,
  type Inspiration,
  type Probabilite,
} from '../domaine/oracle';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { Ico } from './icones';

/** Ce que dit un niveau de chaos, en mots. */
const humeur = (c: number) => (c <= 2 ? 'tout est calme' : c <= 4 ? 'sous contrôle' : c === 5 ? 'incertain' : c <= 7 ? 'agité' : 'le chaos règne');

// Les dernières consultations, le temps de la session.
let memoire: (Consultation | { inspiration: Inspiration; mots: string[] })[] = [];

/** La dernière réponse de l'Oracle (ou inspiration), en une ligne pour le journal. */
export function derniereReponseOracle(): string | undefined {
  const x = memoire[0];
  if (!x) return undefined;
  if ('inspiration' in x) return `Oracle, inspiration (${INSPIRATIONS[x.inspiration].nom}) : ${x.mots.join(', ')}`;
  const r = `${x.question ? `Oracle : «\u00a0${x.question}\u00a0» — ` : 'Oracle : '}${REPONSES[x.reponse].nom} (d100\u00a0${x.d100})`;
  return x.evenement ? `${r}. Coup du destin : ${x.evenement.theme}${x.evenement.cible ? ` (${x.evenement.cible})` : ''}, ${x.evenement.mots.join(', ')}` : r;
}

export function Oracle() {
  const [question, setQuestion] = useState('');
  const [proba, setProba] = useState<Probabilite>('egal');
  const [chaos, setChaos] = useState<number>();
  const [historique, setHistorique] = useState(memoire);
  useEffect(() => {
    lireChaos(base).then(setChaos);
  }, []);
  const garder = (x: (typeof memoire)[number]) => {
    memoire = [x, ...memoire].slice(0, 10);
    setHistorique(memoire);
  };
  const changerChaos = async (d: number) => setChaos(await ecrireChaos(base, (chaos ?? 5) + d));
  const derniere = historique[0];

  return (
    <>
      <input
        class="saisie"
        placeholder="Ta question (facultatif) : le passeur ment-il ?"
        value={question}
        onInput={(e) => setQuestion((e.target as HTMLInputElement).value)}
      />
      <p class="champ-titre">Probabilité</p>
      <div class="oracle-probas">
        {PROBABILITES.map((p) => (
          <button key={p.id} class={proba === p.id ? 'choix actif' : 'choix'} onClick={() => setProba(p.id)}>
            {p.nom}
          </button>
        ))}
      </div>
      {chaos !== undefined && (
        <div class="oracle-chaos">
          <span>
            Chaos <strong>{chaos}</strong> · <span class="contexte">{humeur(chaos)}</span>
          </span>
          <div class="compteur">
            <button class="choix" aria-label="Moins de chaos" disabled={chaos <= CHAOS_MIN} onClick={() => changerChaos(-1)}>
              −
            </button>
            <button class="choix" aria-label="Plus de chaos" disabled={chaos >= CHAOS_MAX} onClick={() => changerChaos(1)}>
              +
            </button>
          </div>
        </div>
      )}
      <Bouton
        icone="oracle"
        onClick={async () => {
          garder(consulter(question.trim(), proba, chaos ?? 5, await lireCarnets(base), Math.random));
        }}
      >
        Consulter l’Oracle
      </Bouton>

      {derniere && 'reponse' in derniere && <Reponse c={derniere} />}
      {derniere && 'inspiration' in derniere && <Mots i={derniere.inspiration} mots={derniere.mots} />}

      <p class="champ-titre">Inspiration</p>
      <div class="oracle-inspirations">
        {(Object.keys(INSPIRATIONS) as Inspiration[]).map((i) => (
          <button key={i} class="choix" onClick={() => garder({ inspiration: i, mots: inspirer(i, Math.random) })}>
            {INSPIRATIONS[i].nom}
          </button>
        ))}
      </div>

      {historique.length > 1 && (
        <details class="oracle-historique">
          <summary>Les dernières réponses</summary>
          {historique.slice(1).map((x, k) => (
            <p key={k} class="contexte">
              {'reponse' in x
                ? `${x.question ? `« ${x.question} » ` : ''}${REPONSES[x.reponse].nom} (d100 : ${x.d100})${x.evenement ? ` · ⚡ ${x.evenement.theme}` : ''}`
                : `${INSPIRATIONS[x.inspiration].nom} : ${x.mots.join(' · ')}`}
            </p>
          ))}
        </details>
      )}
    </>
  );
}

function Reponse({ c }: { c: Consultation }) {
  const r = REPONSES[c.reponse];
  return (
    <div class={`carte oracle-reponse ${c.reponse.startsWith('oui') ? 'oui' : 'non'}`}>
      {c.question && <p class="oracle-question">« {c.question} »</p>}
      <p class="oracle-mot">{r.nom}</p>
      <p class="contexte">{r.aide}</p>
      <p class="oracle-de">
        d100 : {c.d100} · chance {c.chance} % · chaos {c.chaos}
      </p>
      {c.evenement && (
        <div class="oracle-destin">
          <p class="oracle-destin-titre">⚡ Coup du destin : {c.evenement.theme}</p>
          {c.evenement.cible && <p class="oracle-cible">{c.evenement.cible}</p>}
          <p class="oracle-mots">{c.evenement.mots.join(' · ')}</p>
        </div>
      )}
    </div>
  );
}

function Mots({ i, mots }: { i: Inspiration; mots: string[] }) {
  return (
    <div class="carte oracle-reponse inspiration">
      <p class="contexte">
        {INSPIRATIONS[i].nom} · {INSPIRATIONS[i].question}
      </p>
      <p class="oracle-mots grand">{mots.join(' · ')}</p>
    </div>
  );
}

/** Au Crépuscule : la journée a-t-elle été sous contrôle ? Le chaos de l'Oracle suit. */
export function ChaosDuJour() {
  const [depart, setDepart] = useState<number>();
  const [choix, setChoix] = useState(0);
  useEffect(() => {
    lireChaos(base).then(setDepart);
  }, []);
  if (depart === undefined) return null;
  const choisir = async (d: number) => {
    setChoix(d);
    await ecrireChaos(base, depart + d);
  };
  const apres = Math.min(CHAOS_MAX, Math.max(CHAOS_MIN, depart + choix));
  return (
    <div class="carte chaos-du-jour">
      <p class="meteo-titre">
        <Ico n="oracle" />
        Le chaos de l’Oracle : {apres}
      </p>
      <p class="contexte">La journée a-t-elle été sous ton contrôle ?</p>
      <div class="grille-choix trois">
        <button class={choix === -1 ? 'choix actif' : 'choix'} onClick={() => choisir(-1)}>
          Sous contrôle · −1
        </button>
        <button class={choix === 0 ? 'choix actif' : 'choix'} onClick={() => choisir(0)}>
          Entre les deux
        </button>
        <button class={choix === 1 ? 'choix actif' : 'choix'} onClick={() => choisir(1)}>
          Hors de contrôle · +1
        </button>
      </div>
    </div>
  );
}
