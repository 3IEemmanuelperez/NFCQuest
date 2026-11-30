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
  onTermine,
}: {
  entreeId: Id;
  titre?: string;
  invite?: string;
  avant?: ComponentChildren;
  apres?: ComponentChildren;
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
