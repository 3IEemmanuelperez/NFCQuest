// Écran affiché après un jalon : ce qui vient d'être noté, un texte facultatif, « Terminé ».
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { completerEntree } from '../domaine/jeu';
import type { Entree, Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran, texteContexte } from './commun';

export function EcranEntree({
  entreeId,
  titre,
  invite = 'Un mot, une phrase (facultatif)',
  avant,
  apres,
  ajout,
  rafraichir,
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
  onTermine: () => void;
}) {
  const [entree, setEntree] = useState<Entree>();
  const [texte, setTexte] = useState('');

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

  const enregistrer = () => completerEntree(base, entreeId, texte);
  const terminer = async () => {
    await enregistrer();
    onTermine();
  };

  return (
    <Ecran titre={titre ?? entree.resume}>
      <p class="contexte">Noté · {texteContexte(entree)}</p>
      {avant}
      <textarea
        class="saisie"
        rows={3}
        placeholder={invite}
        value={texte}
        onInput={(ev) => setTexte((ev.target as HTMLTextAreaElement).value)}
        onBlur={enregistrer}
      />
      <Bouton onClick={terminer}>Terminé</Bouton>
      {apres}
    </Ecran>
  );
}
