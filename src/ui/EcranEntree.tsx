// Écran affiché après un jalon : ce qui vient d'être noté, un texte facultatif, « Terminé ».
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { completerEntree } from '../domaine/jeu';
import {
  annulerBadge,
  bilanEffacementEntree,
  deplacerEntree,
  effacerEntree,
  estBorne,
  placeEntree,
  type BilanEffacementEntree,
  type PlaceEntree,
} from '../domaine/journal';
import type { Entree, Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran, texteContexte } from './commun';
import { PortraitDe } from './portrait';
import { estMoment } from '../domaine/images';
import { t } from '../i18n';

export function EcranEntree({
  entreeId,
  titre,
  invite = t('entree.invite'),
  avant,
  apres,
  ajout,
  rafraichir,
  gerer,
  onTermine,
}: {
  entreeId: Id;
  titre?: string;
  invite?: string;
  avant?: ComponentChildren;
  apres?: ComponentChildren;
  /** Texte à ajouter au champ (présage, rêve…) ; n change à chaque ajout. */
  ajout?: { texte: string; n: number };
  /** Change de valeur quand le résumé de l'entrée a été modifié ailleurs (départ, halte…). */
  rafraichir?: number;
  /** Ouvert depuis le journal : monter, descendre, effacer. */
  gerer?: boolean;
  onTermine: () => void;
}) {
  const [entree, setEntree] = useState<Entree>();
  const [texte, setTexte] = useState('');
  const [place, setPlace] = useState<PlaceEntree>();
  const [effacer, setEffacer] = useState<BilanEffacementEntree>();
  /** 5.6 : « Annuler ce badge », juste après le tap. */
  const [annuler, setAnnuler] = useState<BilanEffacementEntree>();
  const relirePlace = () => void placeEntree(base, entreeId).then(setPlace);
  useEffect(() => {
    if (gerer) relirePlace();
  }, [entreeId]);

  useEffect(() => {
    base.entrees.get(entreeId).then((e) => {
      setEntree(e);
      setTexte(e?.texteJoueur ?? '');
    });
  }, [entreeId]);

  useEffect(() => {
    // Recharge le résumé sans toucher au texte en cours de saisie.
    if (rafraichir) base.entrees.get(entreeId).then(setEntree);
  }, [rafraichir]);

  useEffect(() => {
    if (!ajout) return;
    // Le texte proposé (présage, événement…) est enregistré aussitôt : rien ne se perd si l'on change d'écran.
    setTexte((t) => {
      const suivant = t.trim() ? `${t.trim()}\n${ajout.texte}` : ajout.texte;
      completerEntree(base, entreeId, suivant);
      return suivant;
    });
  }, [ajout?.n]);

  if (!entree) return null;
  if (gerer && effacer) return <ConfirmerEffacement entree={entree} bilan={effacer} onFait={onTermine} onAnnuler={() => setEffacer(undefined)} />;
  if (annuler) return <ConfirmerEffacement entree={entree} bilan={annuler} annulation onFait={onTermine} onAnnuler={() => setAnnuler(undefined)} />;
  // Le badge qu'on vient de toucher peut être annulé ; ni l'Aube ni le Crépuscule, ni une note.
  const annulable = !gerer && !estBorne(entree) && entree.badge !== 'note';
  const annulerCeBadge = async () => {
    const bilan = await bilanEffacementEntree(base, entreeId);
    if (bilan.interdit) return;
    if (bilan.lignes.length === 0 && bilan.avis.length === 0) {
      await annulerBadge(base, entreeId);
      onTermine();
    } else setAnnuler(bilan);
  };

  const enregistrer = () => completerEntree(base, entreeId, texte);
  const terminer = async () => {
    await enregistrer();
    onTermine();
  };

  return (
    <Ecran
      titre={titre ?? entree.resume}
      photo={estMoment(entree) ? <PortraitDe famille="moment" cibleId={entree.id} nom={entree.resume} /> : undefined}
    >
      <p class="contexte">{t('entree.note', { contexte: texteContexte(entree) })}</p>
      {avant}
      <textarea
        class="saisie"
        rows={3}
        placeholder={invite}
        value={texte}
        onInput={(ev) => setTexte((ev.target as HTMLTextAreaElement).value)}
        onBlur={enregistrer}
      />
      <Bouton onClick={terminer}>{t('entree.termine')}</Bouton>
      {apres}
      {annulable && (
        <Bouton discret icone="effacer" onClick={() => void annulerCeBadge()}>
          {t('entree.annulerBadge')}
        </Bouton>
      )}
      {gerer && place && (
        <div class="carte gerer-entree">
          <p class="champ-titre">{t('entree.dansJournal')}</p>
          <p class="contexte">
            {place.total - place.rang + 1 === 1
              ? t('entree.placePremiere', { total: place.total })
              : t('entree.place', { n: place.total - place.rang + 1, total: place.total })}
          </p>
          <div class="grille-choix">
            {/* Le journal montre les plus récentes en haut : monter, c'est plus tard dans la journée. */}
            <button
              class="choix"
              disabled={!place.peutReculer}
              onClick={async () => {
                await enregistrer();
                await deplacerEntree(base, entreeId, 1);
                relirePlace();
              }}
            >
              {t('entree.monter')}
            </button>
            <button
              class="choix"
              disabled={!place.peutAvancer}
              onClick={async () => {
                await enregistrer();
                await deplacerEntree(base, entreeId, -1);
                relirePlace();
              }}
            >
              {t('entree.descendre')}
            </button>
          </div>
          <Bouton discret icone="effacer" onClick={async () => setEffacer(await bilanEffacementEntree(base, entreeId))}>
            {t('entree.effacerEntree')}
          </Bouton>
        </div>
      )}
    </Ecran>
  );
}

/** Avant d'effacer : ce qui part avec l'entrée, ce qui reste. */
function ConfirmerEffacement({
  entree,
  bilan,
  annulation,
  onFait,
  onAnnuler,
}: {
  entree: Entree;
  bilan: BilanEffacementEntree;
  /** 5.6 : « Annuler ce badge » plutôt qu'effacer une entrée du journal. */
  annulation?: boolean;
  onFait: () => void;
  onAnnuler: () => void;
}) {
  const titre = annulation ? t('entree.annulerBadge.titre') : t('entree.effacer.titre');
  if (bilan.interdit) {
    return (
      <Ecran titre={titre}>
        <p>{bilan.interdit}</p>
        <Bouton onClick={onAnnuler}>{t('entree.retour')}</Bouton>
      </Ecran>
    );
  }
  return (
    <Ecran titre={titre}>
      <div class="carte">
        <p>
          <strong>{entree.resume}</strong>
        </p>
        {entree.texteJoueur && <p class="contexte">{entree.texteJoueur}</p>}
      </div>
      {bilan.lignes.length > 0 ? (
        <>
          <p>{t('entree.partAvec')}</p>
          <ul>
            {bilan.lignes.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>{t('entree.seuleLigne')}</p>
      )}
      {bilan.avis.map((a) => (
        <p key={a} class="contexte">
          {a}
        </p>
      ))}
      <p class="contexte">{t('entree.definitif')}</p>
      <Bouton
        icone="effacer"
        onClick={async () => {
          await (annulation ? annulerBadge(base, entree.id) : effacerEntree(base, entree.id));
          onFait();
        }}
      >
        {annulation ? t('entree.annulerLeBadge') : t('entree.effacer')}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        {annulation ? t('entree.continuer') : t('entree.annuler')}
      </Bouton>
    </Ecran>
  );
}
