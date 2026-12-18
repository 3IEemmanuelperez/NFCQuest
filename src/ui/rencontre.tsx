// Badge Rencontre : retrouver un PNJ connu, en noter un soi-même, ou se laisser proposer.
import { useEffect, useState } from 'preact/hooks';
import { changerAttitude, contexteRencontre, listerPnjs, rencontrer } from '../domaine/jeu';
import { cleNom, nomTypeLieu, type Lieu } from '../domaine/lieux';
import {
  ATTITUDES,
  descriptionPnj,
  nomAttitude,
  proposerPnjs,
  regleInfluencer,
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
import { t } from '../i18n';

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
      invite={t('rencontre.invite')}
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
    ? t('rencontre.a', { nom: ctx.lieu.nom, type: nomTypeLieu(ctx.lieu.type) })
    : ctx.terrain
      ? t('rencontre.enChemin', { terrain: nomTerrain(ctx.terrain) })
      : t('rencontre.quelquePart');

  if (mode.type === 'propositions') {
    return (
      <div class="carte pnj">
        <h2>{t('rencontre.trois')}</h2>
        {mode.liste.map((p) => (
          <button key={p.nom} class="proposition" onClick={() => nouveau(p)}>
            <span class="proposition-titre">
              {p.nom} · {descriptionPnj(p)}
            </span>
            <span class="proposition-texte">
              {t('rencontre.portrait', { trait: p.trait ?? '', envie: p.envie ?? '', attitude: nomAttitude(p.attitude) })}
            </span>
          </button>
        ))}
        <Bouton discret onClick={() => setMode({ type: 'base' })}>
          {t('commun.aucun')}
        </Bouton>
      </div>
    );
  }

  if (mode.type === 'surprise') {
    const x = mode.tirage;
    const tirer = () => surprisePnj(ctx, carnet, ctx.lieu?.id, Math.random);
    return (
      <div class="carte pnj">
        <h2>{t('commun.surprise')}</h2>
        {'connu' in x ? (
          <>
            <p class="meteo-titre">{t('rencontre.estLa', { nom: x.connu.nom })}</p>
            <p class="contexte">{t('rencontre.visageConnu', { description: descriptionPnj(x.connu) || t('rencontre.dejaRencontre') })}</p>
          </>
        ) : (
          <>
            <p class="meteo-titre">{x.nouveau.nom}</p>
            <p class="contexte">{descriptionPnj(x.nouveau)}</p>
            <p class="presage">
              {t('rencontre.portrait', { trait: x.nouveau.trait ?? '', envie: x.nouveau.envie ?? '', attitude: nomAttitude(x.nouveau.attitude) })}
            </p>
          </>
        )}
        <Bouton onClick={() => ('connu' in x ? retrouver(x.connu) : nouveau(x.nouveau))}>{t('commun.garder')}</Bouton>
        {!mode.relance && (
          <Bouton discret onClick={() => setMode({ type: 'surprise', tirage: tirer(), relance: true })}>
            {t('rencontre.autre')}
          </Bouton>
        )}
        <Bouton discret onClick={() => setMode({ type: 'base' })}>
          {t('commun.annuler')}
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
          <h2>{t('rencontre.dIci')}</h2>
          <div class="grille-choix">
            {ici.slice(0, 6).map((p) => (
              <button key={p.id} class="choix" onClick={() => retrouver(p)}>
                {p.nom}
              </button>
            ))}
          </div>
        </>
      )}
      <h2>{t('rencontre.jeParle')}</h2>
      <input
        class="saisie"
        placeholder={t('rencontre.nom')}
        value={nom}
        onInput={(e) => setNom((e.target as HTMLInputElement).value)}
      />
      {connu ? (
        <Bouton onClick={() => retrouver(connu)}>{t('rencontre.retrouvailles', { nom: connu.nom })}</Bouton>
      ) : (
        <>
          <input
            class="saisie"
            placeholder={t('rencontre.detail')}
            value={detail}
            onInput={(e) => setDetail((e.target as HTMLInputElement).value)}
          />
          <ChoixAttitude valeur={attitude} onChoix={setAttitude} />
          <Bouton onClick={aLaMain} desactive={!nom.trim()}>
            {t('commun.noter')}
          </Bouton>
        </>
      )}
      <div class="rangee">
        <Bouton discret onClick={() => setMode({ type: 'propositions', liste: proposerPnjs(ctx, Math.random) })}>
          {t('commun.trois')}
        </Bouton>
        <Bouton
          discret
          onClick={() =>
            setMode({ type: 'surprise', tirage: surprisePnj(ctx, carnet, ctx.lieu?.id, Math.random), relance: false })
          }
        >
          {t('commun.surprise')}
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
      {pnj.envie && <p class="presage">{t('rencontre.veut', { envie: pnj.envie })}</p>}
      {pnj.notes && <p class="presage">{pnj.notes}</p>}
      {pnj.rencontres.length > 1 && <p class="contexte">{t('rencontre.nieme', { n: pnj.rencontres.length })}</p>}
      <h2>{t('rencontre.attitude')}</h2>
      <ChoixAttitude
        {...(pnj.attitude ? { valeur: pnj.attitude } : {})}
        onChoix={async (a) => onChange(await changerAttitude(base, pnj.id, a, entreeId))}
      />
      <ul class="regles">
        {pnj.attitude && <li>{regleAttitude(pnj.attitude)}</li>}
        <li>{regleInfluencer()}</li>
      </ul>
    </div>
  );
}
