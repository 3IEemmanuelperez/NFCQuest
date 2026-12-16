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
import { t } from '../i18n';

/** Ce que dit un niveau de chaos, en mots. */
const humeur = (c: number) =>
  t(c <= 2 ? 'oracle.humeur.calme' : c <= 4 ? 'oracle.humeur.controle' : c === 5 ? 'oracle.humeur.incertain' : c <= 7 ? 'oracle.humeur.agite' : 'oracle.humeur.chaos');

// Les dernières consultations, le temps de la session.
let memoire: (Consultation | { inspiration: Inspiration; mots: string[] })[] = [];

/** La dernière réponse de l'Oracle (ou inspiration), en une ligne pour le journal. */
export function derniereReponseOracle(): string | undefined {
  const x = memoire[0];
  if (!x) return undefined;
  if ('inspiration' in x) return t('oracle.journalInspiration', { nom: INSPIRATIONS[x.inspiration].nom, mots: x.mots.join(', ') });
  const r = `${x.question ? t('oracle.journalQuestion', { question: x.question }) : t('oracle.journal')}${REPONSES[x.reponse].nom} ${t('oracle.deCourt', { d: x.d100 })}`;
  return x.evenement
    ? `${t('oracle.coupDuDestin', { r, theme: x.evenement.theme })}${x.evenement.cible ? ` (${x.evenement.cible})` : ''}, ${x.evenement.mots.join(', ')}`
    : r;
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
        placeholder={t('oracle.question')}
        value={question}
        onInput={(e) => setQuestion((e.target as HTMLInputElement).value)}
      />
      <p class="champ-titre">{t('oracle.probabilite')}</p>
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
            {t('oracle.chaos')} <strong>{chaos}</strong> · <span class="contexte">{humeur(chaos)}</span>
          </span>
          <div class="compteur">
            <button class="choix" aria-label={t('oracle.moins')} disabled={chaos <= CHAOS_MIN} onClick={() => changerChaos(-1)}>
              −
            </button>
            <button class="choix" aria-label={t('oracle.plus')} disabled={chaos >= CHAOS_MAX} onClick={() => changerChaos(1)}>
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
        {t('oracle.consulter')}
      </Bouton>

      {derniere && 'reponse' in derniere && <Reponse c={derniere} />}
      {derniere && 'inspiration' in derniere && <Mots i={derniere.inspiration} mots={derniere.mots} />}

      <p class="champ-titre">{t('oracle.inspiration')}</p>
      <div class="oracle-inspirations">
        {(Object.keys(INSPIRATIONS) as Inspiration[]).map((i) => (
          <button key={i} class="choix" onClick={() => garder({ inspiration: i, mots: inspirer(i, Math.random) })}>
            {INSPIRATIONS[i].nom}
          </button>
        ))}
      </div>

      {historique.length > 1 && (
        <details class="oracle-historique">
          <summary>{t('oracle.dernieres')}</summary>
          {historique.slice(1).map((x, k) => (
            <p key={k} class="contexte">
              {'reponse' in x
                ? `${x.question ? `${t('oracle.guillemets', { texte: x.question })} ` : ''}${REPONSES[x.reponse].nom} ${t('oracle.deCourt', { d: x.d100 })}${x.evenement ? ` · ⚡ ${x.evenement.theme}` : ''}`
                : `${INSPIRATIONS[x.inspiration].nom}${t('commun.suite', { texte: x.mots.join(' · ') })}`}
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
      {c.question && <p class="oracle-question">{t('oracle.guillemets', { texte: c.question })}</p>}
      <p class="oracle-mot">{r.nom}</p>
      <p class="contexte">{r.aide}</p>
      <p class="oracle-de">
        {t('oracle.de', { d: c.d100, chance: c.chance, chaos: c.chaos })}
      </p>
      {c.evenement && (
        <div class="oracle-destin">
          <p class="oracle-destin-titre">{t('oracle.destin', { theme: c.evenement.theme })}</p>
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
        {t('oracle.chaosDeLOracle', { n: apres })}
      </p>
      <p class="contexte">{t('oracle.journee')}</p>
      <div class="grille-choix trois">
        <button class={choix === -1 ? 'choix actif' : 'choix'} onClick={() => choisir(-1)}>
          {t('oracle.sousControle')}
        </button>
        <button class={choix === 0 ? 'choix actif' : 'choix'} onClick={() => choisir(0)}>
          {t('oracle.entreDeux')}
        </button>
        <button class={choix === 1 ? 'choix actif' : 'choix'} onClick={() => choisir(1)}>
          {t('oracle.horsControle')}
        </button>
      </div>
    </div>
  );
}
