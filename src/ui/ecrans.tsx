import { useEffect, useState } from 'preact/hooks';
import { NOMS_BADGES, type BadgeId } from '../badges';
import {
  cloreQuete,
  declarerQuete,
  derniereQueteClose,
  dernieresEntrees,
  filsOuverts,
  lireEtat,
  ouvrirJournee,
  precedemment,
  quetesOuvertes,
  reprendreQuete,
  toutesLesQuetes,
  type EtatJeu,
} from '../domaine/jeu';
import {
  NOMS_ISSUES,
  NOMS_MODES,
  NOMS_MOMENTS,
  type Entree,
  type Id,
  type IssueQuete,
  type NatureLien,
  type Quete,
} from '../domaine/types';
import {
  CLIMATS,
  nomClimat,
  NOMS_SAISONS,
  SAISONS,
  saisonReelle,
  type Climat,
  type Saison,
} from '../domaine/meteo';
import { base } from '../donnees/base';
import { Bouton, Ecran, LigneEntree } from './commun';
import { LigneMeteo } from './meteo';
import { Chronique, libelleLien, LienEtCompagnie, ProposerReprise, QuiTAccompagne } from './quetes';

// ---------------------------------------------------------------- déclarer une quête

export function EcranDeclarerQuete({
  badgeEnAttente,
  onDeclaree,
  onAnnuler,
}: {
  badgeEnAttente?: BadgeId;
  onDeclaree: (r: { entreeId: Id; rejoueeId?: Id }) => void;
  onAnnuler: () => void;
}) {
  const [titre, setTitre] = useState('');
  const [objectif, setObjectif] = useState('');
  const [saison, setSaison] = useState<Saison>(saisonReelle(new Date()));
  const [climat, setClimat] = useState<Climat>('tempere');
  const [envoi, setEnvoi] = useState(false);
  const [lien, setLien] = useState<{ queteId: Id; nature: NatureLien }>();
  const [herosIds, setHerosIds] = useState<string[]>();
  const [enPause, setEnPause] = useState<Quete[]>([]);
  const [suivie, setSuivie] = useState<Quete>();
  useEffect(() => {
    quetesOuvertes(base).then((q) => {
      setEnPause(q.filter((x) => x.statut === 'pause'));
      setSuivie(q.find((x) => x.statut === 'active'));
    });
  }, []);

  const partir = async () => {
    setEnvoi(true);
    onDeclaree(
      await declarerQuete(base, titre, objectif, new Date(), {
        saison,
        climat,
        ...(lien ? { lien } : {}),
        ...(herosIds ? { herosIds } : {}),
      }),
    );
  };

  return (
    <Ecran titre="Nouvelle quête">
      {badgeEnAttente && badgeEnAttente !== 'aube' && (
        <p class="contexte">Le badge {NOMS_BADGES[badgeEnAttente]} sera noté juste après.</p>
      )}
      {!suivie && enPause.length > 0 && (
        <div class="carte reprise">
          <p>Ou reprendre une quête en pause :</p>
          {enPause.map((q) => (
            <Bouton
              key={q.id}
              discret
              onClick={async () => {
                setEnvoi(true);
                await reprendreQuete(base, q.id);
                onDeclaree(await ouvrirJournee(base, new Date()));
              }}
            >
              Reprendre « {q.titre} » (jour {q.jourCourant + 1})
            </Bouton>
          ))}
        </div>
      )}
      {suivie && <p class="contexte">« {suivie.titre} » passera en pause : tu pourras la reprendre depuis l’accueil.</p>}
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          partir();
        }}
      >
        <input
          class="saisie"
          placeholder="Titre de la quête"
          value={titre}
          enterKeyHint="go"
          autoFocus
          onInput={(ev) => setTitre((ev.target as HTMLInputElement).value)}
        />
        <input
          class="saisie"
          placeholder="Objectif (facultatif)"
          value={objectif}
          enterKeyHint="go"
          onInput={(ev) => setObjectif((ev.target as HTMLInputElement).value)}
        />
        <div class="rangee">
          <label class="champ">
            Saison
            <select
              class="saisie"
              value={saison}
              onChange={(ev) => setSaison((ev.target as HTMLSelectElement).value as Saison)}
            >
              {SAISONS.map((x) => (
                <option key={x} value={x}>
                  {NOMS_SAISONS[x]}
                </option>
              ))}
            </select>
          </label>
          <label class="champ">
            Climat
            <select
              class="saisie"
              value={climat}
              onChange={(ev) => setClimat((ev.target as HTMLSelectElement).value as Climat)}
            >
              {CLIMATS.map((x) => (
                <option key={x} value={x}>
                  {nomClimat(x)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <LienEtCompagnie lien={lien} setLien={setLien} herosIds={herosIds} setHerosIds={setHerosIds} />
        <button class="bouton" type="submit" disabled={envoi}>
          Partir — ouvrir le jour 1
        </button>
      </form>
      <Bouton discret onClick={onAnnuler}>
        Annuler
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- précédemment (Aube)

export function Precedemment() {
  const [veille, setVeille] = useState<Entree[]>();
  const [etat, setEtat] = useState<EtatJeu>();
  useEffect(() => {
    precedemment(base).then(setVeille);
    lireEtat(base).then(setEtat);
  }, []);
  return (
    <>
      {etat?.quete?.objectif && <p class="objectif">Objectif : {etat.quete.objectif}</p>}
      {veille && veille.length > 0 && (
        <div class="bloc">
          <h2>Précédemment…</h2>
          {veille.map((e) => (
            <LigneEntree key={e.id} e={e} />
          ))}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- mémoire

export function EcranMemoire({ onTermine }: { onTermine: () => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [derniers, setDerniers] = useState<Entree[]>([]);
  const [close, setClose] = useState<Quete>();
  const [fils, setFils] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const e = await lireEtat(base);
      setEtat(e);
      setFils((await filsOuverts(base)).map((f) => f.titre));
      if (e.quete) setDerniers(await dernieresEntrees(base, e.quete.id));
      else setClose(await derniereQueteClose(base));
    })();
  }, []);

  if (!etat) return null;

  return (
    <Ecran titre="Où en suis-je ?">
      {etat.quete ? (
        <>
          <ResumeQuete etat={etat} />
          <QuiTAccompagne />
          {derniers.length > 0 && (
            <div class="bloc">
              <h2>Derniers faits</h2>
              {derniers.map((e) => (
                <LigneEntree key={e.id} e={e} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p>Aucune quête en cours. Touche le badge Aube pour en commencer une.</p>
          {close && (
            <p class="contexte">
              Dernière quête : « {close.titre} », {NOMS_ISSUES[close.statut as IssueQuete]} au jour{' '}
              {close.jourCourant}.
            </p>
          )}
        </>
      )}
      <Chronique />
      {fils.length > 0 && (
        <div class="bloc">
          <h2>Fils ouverts</h2>
          {fils.map((t) => (
            <p key={t} class="ligne-joueur">
              {t}
            </p>
          ))}
        </div>
      )}
      <Bouton onClick={onTermine}>Terminé</Bouton>
    </Ecran>
  );
}

export function ResumeQuete({ etat }: { etat: EtatJeu }) {
  const { quete, journee } = etat;
  const [lieu, setLieu] = useState<string>();
  useEffect(() => {
    if (journee?.lieuId) base.lieux.get(journee.lieuId).then((l) => setLieu(l?.nom));
    else setLieu(undefined);
  }, [journee?.lieuId]);
  if (!quete) return null;
  const mode = journee ? NOMS_MODES[journee.mode] : '';
  return (
    <div class="carte quete">
      <p class="quete-titre">{quete.titre}</p>
      {quete.objectif && <p class="objectif">Objectif : {quete.objectif}</p>}
      <InfosQuete quete={quete} />
      <p class="quete-jour">
        {etat.etat === 'E2' && journee
          ? `Jour ${journee.numero} · ${NOMS_MOMENTS[journee.moment]}${mode ? ` · ${mode}` : ''}`
          : `Jour ${quete.jourCourant} terminé · touche l’Aube pour repartir`}
      </p>
      {etat.etat === 'E2' && <LigneMeteo etat={etat} />}
      {lieu && <p class="meteo-ligne">à {lieu}</p>}
      {!lieu && quete.trajet && etat.etat === 'E2' && (
        <p class="meteo-ligne">en route vers {quete.trajet.destination}</p>
      )}
    </div>
  );
}

/** Le lien de la quête et ceux qui la vivent. */
function InfosQuete({ quete }: { quete: Quete }) {
  const [texte, setTexte] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      const t: string[] = [];
      const lien = libelleLien(quete, await toutesLesQuetes(base));
      if (lien) t.push(lien[0]!.toUpperCase() + lien.slice(1));
      if (quete.herosIds) {
        const noms = (await base.heros.bulkGet(quete.herosIds)).flatMap((h) => (h ? [h.nom] : []));
        t.push(noms.length ? `Avec ${noms.join(', ')}` : 'Seul, sans la Compagnie');
      }
      setTexte(t);
    })();
  }, [quete.id, quete.herosIds?.join()]);
  return (
    <>
      {texte.map((x) => (
        <p key={x} class="meteo-ligne">
          {x}
        </p>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- messages simples

export function EcranMessage({
  titre,
  texte,
  actions,
  onTermine,
}: {
  titre: string;
  texte: string;
  actions?: { libelle: string; faire: () => void }[];
  onTermine: () => void;
}) {
  return (
    <Ecran titre={titre}>
      <p>{texte}</p>
      {actions?.map((a) => (
        <Bouton key={a.libelle} onClick={a.faire}>
          {a.libelle}
        </Bouton>
      ))}
      <Bouton discret={!!actions?.length} onClick={onTermine}>
        {actions?.length ? 'Annuler' : 'Terminé'}
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- clôture de quête

const ISSUES: IssueQuete[] = ['accomplie', 'heroique', 'echouee', 'abandonnee'];

export function EcranCloture({ onClose, onAnnuler }: { onClose: (id: Id) => void; onAnnuler: () => void }) {
  const [etat, setEtat] = useState<EtatJeu>();
  const [close, setClose] = useState<{ quete: Quete; entreeId: Id }>();
  useEffect(() => {
    lireEtat(base).then(setEtat);
  }, []);
  if (close) {
    return (
      <Ecran titre="Quête close">
        <ProposerReprise close={close.quete} onFini={() => onClose(close.entreeId)} />
      </Ecran>
    );
  }
  if (!etat?.quete) return null;
  return (
    <Ecran titre="Clore la quête ?">
      <p>
        « {etat.quete.titre} » se termine. Comment s'achève-t-elle ? La quête close reste consultable
        dans le journal.
      </p>
      {ISSUES.map((issue) => (
        <Bouton
          key={issue}
          onClick={async () => {
            const entreeId = await cloreQuete(base, issue);
            setClose({ quete: (await base.quetes.get(etat.quete!.id))!, entreeId });
          }}
        >
          {NOMS_ISSUES[issue][0]!.toUpperCase() + NOMS_ISSUES[issue].slice(1)}
        </Bouton>
      ))}
      <Bouton discret onClick={onAnnuler}>
        Annuler, la quête continue
      </Bouton>
    </Ecran>
  );
}
