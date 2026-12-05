// Badge Rencontre : retrouver un PNJ connu, en noter un soi-même, ou se laisser proposer.
import { useEffect, useState } from 'preact/hooks';
import { changerAttitude, contexteRencontre, listerPnjs, rencontrer } from '../domaine/jeu';
import { cleNom, nomTypeLieu, type Lieu } from '../domaine/lieux';
import {
  ATTITUDES,
  descriptionPnj,
  nomAttitude,
  proposerPnjs,
  REGLE_INFLUENCER,
  regleAttitude,
  surprisePnj,
  type Attitude,
  type ContexteRencontre,
  type Pnj,
  type PnjPropose,
} from '../domaine/pnj';
import type { Id } from '../domaine/types';
import { nomTerrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { EcranEntree } from './EcranEntree';
import { PnjsDeLAventure } from './aventureJeu';

export function EcranRencontre({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [pnj, setPnj] = useState<Pnj>();
  const [version, setVersion] = useState(0);
  const noter = (p: Pnj) => {
    setPnj(p);
    setVersion((v) => v + 1);
  };
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite="Ce qui se dit, ce qu'il ou elle veut (facultatif)"
      avant={pnj ? <FichePnj pnj={pnj} entreeId={entreeId} onChange={noter} /> : <Choix entreeId={entreeId} onNote={noter} />}
      onTermine={onTermine}
    />
  );
}

type Mode =
  | { type: 'base' }
  | { type: 'propositions'; liste: PnjPropose[] }
  | { type: 'surprise'; tirage: { connu: Pnj } | { nouveau: PnjPropose }; relance: boolean };

function Choix({ entreeId, onNote }: { entreeId: Id; onNote: (p: Pnj) => void }) {
  const [ctx, setCtx] = useState<ContexteRencontre & { lieu?: Lieu }>();
  const [carnet, setCarnet] = useState<Pnj[]>([]);
  const [nom, setNom] = useState('');
  const [detail, setDetail] = useState('');
  const [attitude, setAttitude] = useState<Attitude>();
  const [mode, setMode] = useState<Mode>({ type: 'base' });

  useEffect(() => {
    (async () => {
      setCtx(await contexteRencontre(base));
      setCarnet(await listerPnjs(base));
    })();
  }, []);
  if (!ctx) return null;

  const retrouver = async (p: Pnj) => onNote(await rencontrer(base, entreeId, { pnjId: p.id }));
  const nouveau = async (p: PnjPropose) => onNote(await rencontrer(base, entreeId, { nouveau: p }));
  const aLaMain = async () =>
    onNote(
      await rencontrer(base, entreeId, {
        nouveau: { nom, ...(detail.trim() ? { trait: detail.trim() } : {}), ...(attitude ? { attitude } : {}) },
      }),
    );

  const ici = ctx.lieu ? carnet.filter((p) => p.lieuId === ctx.lieu!.id) : [];
  const cle = cleNom(nom);
  const connu = cle ? carnet.find((p) => cleNom(p.nom) === cle) : undefined;
  const ou = ctx.lieu
    ? `À ${ctx.lieu.nom} (${nomTypeLieu(ctx.lieu.type)})`
    : ctx.terrain
      ? `En chemin (${nomTerrain(ctx.terrain)})`
      : 'Quelque part';

  if (mode.type === 'propositions') {
    return (
      <div class="carte pnj">
        <h2>Trois visages possibles</h2>
        {mode.liste.map((p) => (
          <button key={p.nom} class="proposition" onClick={() => nouveau(p)}>
            <span class="proposition-titre">
              {p.nom} · {descriptionPnj(p)}
            </span>
            <span class="proposition-texte">
              {p.trait}. Veut {p.envie}. Attitude {nomAttitude(p.attitude)}.
            </span>
          </button>
        ))}
        <Bouton discret onClick={() => setMode({ type: 'base' })}>
          Aucun
        </Bouton>
      </div>
    );
  }

  if (mode.type === 'surprise') {
    const t = mode.tirage;
    const tirer = () => surprisePnj(ctx, carnet, ctx.lieu?.id, Math.random);
    return (
      <div class="carte pnj">
        <h2>Surprise</h2>
        {'connu' in t ? (
          <>
            <p class="meteo-titre">{t.connu.nom} est là !</p>
            <p class="contexte">Un visage connu · {descriptionPnj(t.connu) || 'déjà rencontré'}</p>
          </>
        ) : (
          <>
            <p class="meteo-titre">{t.nouveau.nom}</p>
            <p class="contexte">{descriptionPnj(t.nouveau)}</p>
            <p class="presage">
              {t.nouveau.trait}. Veut {t.nouveau.envie}. Attitude {nomAttitude(t.nouveau.attitude)}.
            </p>
          </>
        )}
        <Bouton onClick={() => ('connu' in t ? retrouver(t.connu) : nouveau(t.nouveau))}>Garder</Bouton>
        {!mode.relance && (
          <Bouton discret onClick={() => setMode({ type: 'surprise', tirage: tirer(), relance: true })}>
            Quelqu'un d'autre (une seule fois)
          </Bouton>
        )}
        <Bouton discret onClick={() => setMode({ type: 'base' })}>
          Annuler
        </Bouton>
      </div>
    );
  }

  return (
    <div class="carte pnj">
      <p class="contexte">{ou}</p>
      <PnjsDeLAventure onChoisir={async (pnjId) => onNote(await rencontrer(base, entreeId, { pnjId }))} />
      {ici.length > 0 && (
        <>
          <h2>Ils sont d'ici</h2>
          <div class="grille-choix">
            {ici.slice(0, 6).map((p) => (
              <button key={p.id} class="choix" onClick={() => retrouver(p)}>
                {p.nom}
              </button>
            ))}
          </div>
        </>
      )}
      <h2>Je parle à…</h2>
      <input
        class="saisie"
        placeholder="Nom"
        value={nom}
        onInput={(e) => setNom((e.target as HTMLInputElement).value)}
      />
      {connu ? (
        <Bouton onClick={() => retrouver(connu)}>Retrouvailles avec {connu.nom}</Bouton>
      ) : (
        <>
          <input
            class="saisie"
            placeholder="Un détail (facultatif)"
            value={detail}
            onInput={(e) => setDetail((e.target as HTMLInputElement).value)}
          />
          <ChoixAttitude valeur={attitude} onChoix={setAttitude} />
          <Bouton onClick={aLaMain} desactive={!nom.trim()}>
            Noter
          </Bouton>
        </>
      )}
      <div class="rangee">
        <Bouton discret onClick={() => setMode({ type: 'propositions', liste: proposerPnjs(ctx, Math.random) })}>
          3 propositions
        </Bouton>
        <Bouton
          discret
          onClick={() =>
            setMode({ type: 'surprise', tirage: surprisePnj(ctx, carnet, ctx.lieu?.id, Math.random), relance: false })
          }
        >
          Surprise
        </Bouton>
      </div>
    </div>
  );
}

export function ChoixAttitude({ valeur, onChoix }: { valeur?: Attitude; onChoix: (a: Attitude) => void }) {
  return (
    <div class="grille-choix">
      {ATTITUDES.map((a) => (
        <button key={a} class={a === valeur ? 'choix actif' : 'choix'} onClick={() => onChoix(a)}>
          {nomAttitude(a)}
        </button>
      ))}
    </div>
  );
}

function FichePnj({ pnj, entreeId, onChange }: { pnj: Pnj; entreeId: Id; onChange: (p: Pnj) => void }) {
  return (
    <div class="carte pnj">
      <p class="meteo-titre">{pnj.nom}</p>
      {descriptionPnj(pnj) && <p class="contexte">{descriptionPnj(pnj)}</p>}
      {pnj.trait && <p>{pnj.trait}.</p>}
      {pnj.envie && <p class="presage">Veut {pnj.envie}.</p>}
      {pnj.notes && <p class="presage">{pnj.notes}</p>}
      {pnj.rencontres.length > 1 && <p class="contexte">{pnj.rencontres.length}e rencontre</p>}
      <h2>Attitude</h2>
      <ChoixAttitude
        {...(pnj.attitude ? { valeur: pnj.attitude } : {})}
        onChoix={async (a) => onChange(await changerAttitude(base, pnj.id, a, entreeId))}
      />
      <ul class="regles">
        {pnj.attitude && <li>{regleAttitude(pnj.attitude)}</li>}
        <li>{REGLE_INFLUENCER}</li>
      </ul>
    </div>
  );
}
