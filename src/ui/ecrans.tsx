import { useEffect, useState } from 'preact/hooks';
import { NOMS_BADGES, type BadgeId } from '../badges';
import {
  cloreQuete,
  declarerQuete,
  derniereQueteClose,
  dernieresEntrees,
  filsOuverts,
  lireEtat,
  precedemment,
  quetesOuvertes,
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
  AMBIANCES,
  type Ambiance,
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
import { Ico, type NomIcone } from './icones';
import { BandeauDeLaVeille, BandeauJour } from './photo';
import { ResumeAventure } from './aventureJeu';
import { t } from '../i18n';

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
  // 6.52 : médiéval fantastique ou urbain (les bandeaux du voyage en dépendent).
  const [ambiance, setAmbiance] = useState<Ambiance>('medfan');
  const [envoi, setEnvoi] = useState(false);
  const [lien, setLien] = useState<{ queteId: Id; nature: NatureLien }>();
  const [herosIds, setHerosIds] = useState<string[]>();
  const [suivie, setSuivie] = useState<Quete>();
  useEffect(() => {
    quetesOuvertes(base).then((q) => setSuivie(q.find((x) => x.statut === 'active')));
  }, []);

  // Une quête part toujours avec au moins un héros.
  const personne = !herosIds?.length;
  const partir = async () => {
    if (personne) return;
    setEnvoi(true);
    try {
      onDeclaree(
        await declarerQuete(base, titre, objectif, new Date(), {
          saison,
          climat,
          ambiance,
          ...(lien ? { lien } : {}),
          ...(herosIds ? { herosIds } : {}),
        }),
      );
    } catch (e) {
      setEnvoi(false); // le bouton ne doit jamais rester grisé
      throw e;
    }
  };

  return (
    <Ecran titre={t('quete.nouvelle')}>
      {badgeEnAttente && badgeEnAttente !== 'aube' && (
        <p class="contexte">{t('quete.badgeApres', { nom: NOMS_BADGES[badgeEnAttente] })}</p>
      )}
      {suivie && <p class="contexte">{t('quete.enPause', { titre: suivie.titre })}</p>}
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          partir();
        }}
      >
        <input
          class="saisie"
          placeholder={t('quete.titre')}
          value={titre}
          enterKeyHint="go"
          autoFocus
          onInput={(ev) => setTitre((ev.target as HTMLInputElement).value)}
        />
        <input
          class="saisie"
          placeholder={t('quete.objectifFacultatif')}
          value={objectif}
          enterKeyHint="go"
          onInput={(ev) => setObjectif((ev.target as HTMLInputElement).value)}
        />
        <div class="choix-ambiance" role="group" aria-label={t('quete.ambiance')}>
          <span class="champ-titre">{t('quete.ambiance')}</span>
          <div class="univers-filtre">
            {AMBIANCES.map((a) => (
              <button key={a} type="button" class={ambiance === a ? 'puce actif' : 'puce'} aria-pressed={ambiance === a} onClick={() => setAmbiance(a)}>
                {t(`quete.ambiance.${a}`)}
              </button>
            ))}
          </div>
        </div>
        <div class="rangee">
          <label class="champ">
            {t('quete.saison')}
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
            {t('quete.climat')}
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
        <button class="bouton" type="submit" disabled={envoi || personne}>
          <Ico n="route" />
          {t('quete.partir')}
        </button>
      </form>
      <Bouton discret onClick={onAnnuler}>
        {t('quete.annuler')}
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
      {etat?.quete?.objectif && <p class="objectif">{t('quete.objectif', { objectif: etat.quete.objectif })}</p>}
      {veille && veille.length > 0 && (
        <div class="bloc">
          <h2>{t('quete.precedemment')}</h2>
          <BandeauDeLaVeille />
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
    <Ecran titre={t('quete.ouEnSuisJe')}>
      {etat.quete ? (
        <>
          <BandeauJour journeeId={etat.journee?.id} />
          <ResumeQuete etat={etat} />
          <ResumeAventure />
          <QuiTAccompagne />
          {derniers.length > 0 && (
            <div class="bloc">
              <h2>{t('quete.derniersFaits')}</h2>
              {derniers.map((e) => (
                <LigneEntree key={e.id} e={e} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p>{t('accueil.aucuneQuete')}</p>
          {close && (
            <p class="contexte">
              {t('quete.derniere', { titre: close.titre, issue: NOMS_ISSUES[close.statut as IssueQuete], n: close.jourCourant })}
            </p>
          )}
        </>
      )}
      <Chronique />
      {fils.length > 0 && (
        <div class="bloc">
          <h2>{t('quete.filsOuverts')}</h2>
          {fils.map((f) => (
            <p key={f} class="ligne-joueur">
              {f}
            </p>
          ))}
        </div>
      )}
      <Bouton onClick={onTermine}>{t('quete.termine')}</Bouton>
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
    <div class="resume-cadre">
      <span class="portrait-coin hg" aria-hidden="true" />
      <span class="portrait-coin hd" aria-hidden="true" />
      <span class="portrait-coin bg" aria-hidden="true" />
      <span class="portrait-coin bd" aria-hidden="true" />
      <div class="carte quete">
        <p class="quete-titre resume-nom">{quete.titre}</p>
        {quete.objectif && <p class="objectif">{t('quete.objectif', { objectif: quete.objectif })}</p>}
        <InfosQuete quete={quete} />
        <p class="quete-jour">
          {etat.etat === 'E2' && journee
            ? `${t('quete.jourEnCours', { n: journee.numero, moment: NOMS_MOMENTS[journee.moment] })}${mode ? ` · ${mode}` : ''}`
            : t('quete.jourTermine', { n: quete.jourCourant })}
        </p>
        {etat.etat === 'E2' && <LigneMeteo etat={etat} />}
        {lieu && <p class="meteo-ligne">{t('quete.a', { lieu })}</p>}
        {!lieu && quete.trajet && etat.etat === 'E2' && (
          <p class="meteo-ligne">{t('quete.versDestination', { destination: quete.trajet.destination })}</p>
        )}
      </div>
    </div>
  );
}

/** Le lien de la quête et ceux qui la vivent. */
function InfosQuete({ quete }: { quete: Quete }) {
  const [texte, setTexte] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      const lignes: string[] = [];
      const lien = libelleLien(quete, await toutesLesQuetes(base));
      if (lien) lignes.push(lien[0]!.toUpperCase() + lien.slice(1));
      if (quete.herosIds) {
        const noms = (await base.heros.bulkGet(quete.herosIds)).flatMap((h) => (h ? [h.nom] : []));
        lignes.push(noms.length ? t('quete.avec', { noms: noms.join(', ') }) : t('quete.seul'));
      }
      setTexte(lignes);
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
  actions?: { libelle: string; faire: () => void; icone?: NomIcone }[];
  onTermine: () => void;
}) {
  return (
    <Ecran titre={titre}>
      <p>{texte}</p>
      {actions?.map((a) => (
        <Bouton key={a.libelle} {...(a.icone ? { icone: a.icone } : {})} onClick={a.faire}>
          {a.libelle}
        </Bouton>
      ))}
      <Bouton discret={!!actions?.length} onClick={onTermine}>
        {actions?.length ? t('quete.annuler') : t('quete.termine')}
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
      <Ecran titre={t('quete.close')}>
        <ProposerReprise close={close.quete} onFini={() => onClose(close.entreeId)} />
      </Ecran>
    );
  }
  if (!etat?.quete) return null;
  return (
    <Ecran titre={t('quete.clore')}>
      <p>{t('quete.seTermine', { titre: etat.quete.titre })}</p>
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
      <Bouton discret icone="annuler" onClick={onAnnuler}>
        {t('quete.continue')}
      </Bouton>
    </Ecran>
  );
}
