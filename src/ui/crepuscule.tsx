// Crépuscule V1 : où dormir, la garde, le repos long, la revue des fils, le mot pour demain.
import { useEffect, useState } from 'preact/hooks';
import { mettreEnPause } from '../domaine/jeu';
import {
  dormir,
  entreeDeNuit,
  evoluerFil,
  filsOuverts,
  lireEtat,
  marquerReposInterrompu,
  type ResultatCouchage,
} from '../domaine/jeu';
import type { Fil } from '../domaine/fils';
import {
  NOMS_NUIT,
  proposerNuits,
  REGLE_REPOS_INTERROMPU,
  REGLE_REPOS_LONG,
  SANS_RATION,
  tirerNuit,
  type Couchage,
  type Nuit,
} from '../domaine/nuits';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { EcranEntree } from './EcranEntree';
import { RappelSauvegarde } from './EcranSauvegarde';
import { Ico } from './icones';
import { ChaosDuJour } from './oracle';
import { t } from '../i18n';

export function EcranCrepuscule({
  entreeId,
  onTermine,
  onCloture,
  onSauvegarde,
  onCombat,
}: {
  entreeId: Id;
  onTermine: () => void;
  onCloture: () => void;
  onSauvegarde: () => void;
  onCombat: (entreeId: Id) => void;
}) {
  const [ajout, setAjout] = useState<{ texte: string; n: number }>();
  const [version, setVersion] = useState(0);
  const verser = (texte: string) => setAjout((a) => ({ texte, n: (a?.n ?? 0) + 1 }));
  return (
    <EcranEntree
      entreeId={entreeId}
      rafraichir={version}
      invite={t('crepuscule.invite')}
      avant={
        <Soir
          entreeId={entreeId}
          onTexte={verser}
          onResume={() => setVersion((v) => v + 1)}
          onCombat={onCombat}
        />
      }
      apres={
        <>
          <ChaosDuJour />
          <EtLaQuete onCloture={onCloture} />
          <RappelSauvegarde onSauvegarder={onSauvegarde} />
        </>
      }
      {...(ajout ? { ajout } : {})}
      onTermine={onTermine}
    />
  );
}

/** Après la journée : continuer demain, mettre la quête en pause, ou la clore. */
function EtLaQuete({ onCloture }: { onCloture: () => void }) {
  const [pause, setPause] = useState(false);
  return (
    <div class="carte et-la-quete">
      <p>
        <strong>{t('crepuscule.etLaQuete')}</strong>
      </p>
      {pause ? (
        <>
          <p class="contexte">{t('crepuscule.enPause')}</p>
        </>
      ) : (
        <div class="grille-choix trois">
          <button class="choix actif" aria-pressed="true">
            <Ico n="suivant" />
            {t('crepuscule.continuer')}
          </button>
          <button
            class="choix"
            onClick={async () => {
              await mettreEnPause(base);
              setPause(true);
            }}
          >
            <Ico n="pause" />
            {t('crepuscule.pause')}
          </button>
          <button class="choix" onClick={onCloture}>
            <Ico n="clore" />
            {t('crepuscule.clore')}
          </button>
        </div>
      )}
    </div>
  );
}

type Garde =
  | { type: 'attente' }
  | { type: 'signe'; nuit: Nuit }
  | { type: 'propositions'; liste: Nuit[] }
  | { type: 'faite'; nuit: Nuit; combat: boolean };

function Soir({
  entreeId,
  onTexte,
  onResume,
  onCombat,
}: {
  entreeId: Id;
  onTexte: (t: string) => void;
  onResume: () => void;
  onCombat: (id: Id) => void;
}) {
  const [couchage, setCouchage] = useState<Couchage>();
  const [resultat, setResultat] = useState<ResultatCouchage>();
  const [garde, setGarde] = useState<Garde>({ type: 'attente' });
  const [interrompu, setInterrompu] = useState(false);
  const [fils, setFils] = useState<Fil[]>([]);
  const [traites, setTraites] = useState(new Map<Id, string>());

  const choisirCouchage = async (c: Couchage) => {
    setCouchage(c);
    setResultat(await dormir(base, entreeId, c));
    onResume();
  };

  useEffect(() => {
    (async () => {
      // Par défaut : à l'abri si l'on est dans un lieu, sinon au camp (modifiable d'un geste).
      const { journee } = await lireEtat(base);
      // Après une sortie de nuit, le repos est déjà interrompu.
      setInterrompu(Boolean(journee?.reposInterrompu));
      await choisirCouchage(journee?.lieuId ? 'abri' : 'camp');
      setFils(await filsOuverts(base));
    })();
  }, []);
  if (!couchage) return null;

  const vivre = (nuit: Nuit, approche: boolean) => {
    if (nuit.sorte === 'calme') onTexte(nuit.texte);
    else onTexte(approche ? `${nuit.signe} → ${nuit.texte}` : t('crepuscule.cache', { signe: nuit.signe ?? '' }));
    setGarde({ type: 'faite', nuit, combat: approche && nuit.sorte === 'incident' });
  };
  const combat = async () => {
    await marquerReposInterrompu(base, true);
    setInterrompu(true);
    onCombat(await entreeDeNuit(base, 'combat'));
  };
  const trancher = async (f: Fil, sorte: 'resolution' | 'abandon') => {
    await evoluerFil(base, undefined, f.id, sorte, '');
    onTexte(t(sorte === 'resolution' ? 'crepuscule.filResolu' : 'crepuscule.filAbandonne', { titre: f.titre }));
    setTraites((m) => new Map(m).set(f.id, t(sorte === 'resolution' ? 'crepuscule.resolu' : 'crepuscule.abandonne')));
  };

  return (
    <div class="carte crepuscule">
      <h2>{t('crepuscule.ouDors')}</h2>
      <div class="grille-choix">
        <button class={couchage === 'camp' ? 'choix actif' : 'choix'} onClick={() => choisirCouchage('camp')}>
          {t('crepuscule.auCamp')}
        </button>
        <button class={couchage === 'abri' ? 'choix actif' : 'choix'} onClick={() => choisirCouchage('abri')}>
          {resultat?.lieu ? t('crepuscule.aLAbriA', { lieu: resultat.lieu }) : t('crepuscule.aLAbri')}
        </button>
      </div>
      {couchage === 'camp' && resultat?.ration && (
        <p class="contexte">
          {resultat.ration === 'aucune'
            ? SANS_RATION
            : t('crepuscule.ration', { n: resultat.ration.reste })}
        </p>
      )}
      {couchage === 'abri' && <p class="contexte">{t('crepuscule.abriRepas')}</p>}

      <h2>{t('crepuscule.garde')}</h2>
      {garde.type === 'attente' && (
        <>
          <Bouton discret onClick={() => vivre(proposerNuits(couchage, Math.random)[0]!, false)}>
            {t('crepuscule.nuitCalme')}
          </Bouton>
          <div class="rangee">
            <Bouton
              discret
              onClick={() => {
                const n = tirerNuit(couchage, Math.random);
                if (n.sorte === 'calme') vivre(n, false);
                else setGarde({ type: 'signe', nuit: n });
              }}
            >
              <Ico n="repos" />
              {t('crepuscule.queSePasse')}
            </Bouton>
            <Bouton discret onClick={() => setGarde({ type: 'propositions', liste: proposerNuits(couchage, Math.random) })}>
              {t('crepuscule.trois')}
            </Bouton>
          </div>
        </>
      )}
      {garde.type === 'signe' && (
        <>
          <p class="presage">{garde.nuit.signe}</p>
          <div class="rangee">
            <Bouton discret onClick={() => vivre(garde.nuit, true)}>
              {t('crepuscule.approcher')}
            </Bouton>
            <Bouton discret onClick={() => vivre(garde.nuit, false)}>
              {t('crepuscule.rester')}
            </Bouton>
          </div>
        </>
      )}
      {garde.type === 'propositions' &&
        garde.liste.map((n) => (
          <button key={n.sorte} class="proposition" onClick={() => vivre(n, true)}>
            <span class="proposition-titre">{NOMS_NUIT[n.sorte]}</span>
            <span class="proposition-texte">{n.signe ? `${n.signe} ${n.texte}` : n.texte}</span>
          </button>
        ))}
      {garde.type === 'faite' && (
        <>
          <p class="presage">{garde.nuit.signe ? `${garde.nuit.signe} ${garde.nuit.texte}` : garde.nuit.texte}</p>
          {garde.combat && (
            <Bouton icone="combat" onClick={combat}>
              {t('crepuscule.combat')}
            </Bouton>
          )}
        </>
      )}

      <h2>{t('crepuscule.reposLong')}</h2>
      <ul class="regles">
        <li>{REGLE_REPOS_LONG}</li>
        {interrompu && <li>{REGLE_REPOS_INTERROMPU}</li>}
      </ul>
      <label class="case">
        <input
          type="checkbox"
          checked={interrompu}
          onChange={async (e) => {
            const v = (e.target as HTMLInputElement).checked;
            setInterrompu(v);
            await marquerReposInterrompu(base, v);
            if (v) onTexte(t('crepuscule.interrompuNote'));
          }}
        />
        {t('crepuscule.interrompu')}
      </label>

      {fils.length > 0 && (
        <>
          <h2>{t('crepuscule.filsSuspens')}</h2>
          {fils.map((f) => (
            <div key={f.id} class="fil-revue">
              <span class="ligne-resume">{f.titre}</span>
              {traites.has(f.id) ? (
                <span class="contexte">{traites.get(f.id)}</span>
              ) : (
                <div class="rangee">
                  <Bouton discret onClick={() => trancher(f, 'resolution')}>
                    {t('crepuscule.resolu')}
                  </Bouton>
                  <Bouton discret onClick={() => trancher(f, 'abandon')}>
                    {t('crepuscule.abandonne')}
                  </Bouton>
                </div>
              )}
            </div>
          ))}
          <p class="contexte">{t('crepuscule.autres')}</p>
        </>
      )}
    </div>
  );
}
