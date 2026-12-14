// Le badge Événement : écrire ce qui se passe, avec des idées si l'on sèche,
// une étoile pour les moments forts, un fil à faire avancer, la dernière réponse de l'Oracle.
import { useEffect, useState } from 'preact/hooks';
import { noterEvenement, surprise, troisIdees, type IdeeEvenement } from '../domaine/evenement';
import type { Fil } from '../domaine/fils';
import { filsOuverts } from '../domaine/jeu';
import { annulerBadge } from '../domaine/journal';
import type { Entree, Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { derniereReponseOracle } from './oracle';

export function EcranEvenement({ entreeId, onTermine }: { entreeId: Id; onTermine: () => void }) {
  const [entree, setEntree] = useState<Entree>();
  const [texte, setTexte] = useState('');
  const [fort, setFort] = useState(false);
  const [fils, setFils] = useState<Fil[]>([]);
  const [filId, setFilId] = useState<Id>();
  const [idees, setIdees] = useState<IdeeEvenement[]>();
  const oracle = derniereReponseOracle();

  useEffect(() => {
    base.entrees.get(entreeId).then((e) => {
      setEntree(e);
      setTexte(e?.texteJoueur ?? '');
      setFort(!!e?.fort);
    });
    filsOuverts(base).then(setFils);
  }, [entreeId]);

  if (!entree) return null;
  const ajouter = (t: string) => setTexte((x) => (x.trim() ? `${x.trim()}\n${t}` : t));
  const noter = async () => {
    await noterEvenement(base, entreeId, { texte, fort, ...(filId ? { filId } : {}) });
    onTermine();
  };

  return (
    <Ecran titre="Événement">
      <p class="contexte">
        Noté · jour {entree.contexte.jour}, {entree.contexte.moment}. Ce qui arrive et n’entre dans aucun autre badge.
      </p>
      <textarea
        class="saisie"
        rows={4}
        placeholder="Ce qui se passe : un orage, une chute, un rêve, une décision…"
        value={texte}
        onInput={(ev) => setTexte((ev.target as HTMLTextAreaElement).value)}
      />

      {oracle && (
        <button class="proposition evenement-oracle" onClick={() => ajouter(oracle)}>
          <span class="proposition-titre">☉ Noter la dernière réponse de l’Oracle</span>
          <span class="proposition-texte">{oracle}</span>
        </button>
      )}

      <div class="evenement-idees">
        {idees ? (
          idees.map((i) => (
            <button key={i.texte} class="proposition" onClick={() => ajouter(i.texte)}>
              <span class="proposition-titre">{i.theme}</span>
              <span class="proposition-texte">{i.texte}</span>
            </button>
          ))
        ) : (
          <div class="rangee">
            <Bouton discret onClick={() => setIdees(troisIdees())}>
              3 idées
            </Bouton>
            <Bouton discret onClick={() => ajouter(surprise().texte)}>
              Surprise
            </Bouton>
          </div>
        )}
        {idees && (
          <Bouton discret onClick={() => setIdees(troisIdees())}>
            Trois autres
          </Bouton>
        )}
      </div>

      <button class={fort ? 'choix evenement-fort actif' : 'choix evenement-fort'} aria-pressed={fort} onClick={() => setFort(!fort)}>
        {fort ? '★ Moment fort' : '☆ En faire un moment fort'}
      </button>

      {fils.length > 0 && (
        <>
          <p class="champ-titre">Fait avancer un fil ?</p>
          <div class="grille-choix">
            {fils.map((f) => (
              <button key={f.id} class={filId === f.id ? 'choix actif' : 'choix'} onClick={() => setFilId(filId === f.id ? undefined : f.id)}>
                {f.titre}
              </button>
            ))}
          </div>
          {filId && <p class="contexte">L’événement s’ajoutera à l’histoire de ce fil.</p>}
        </>
      )}

      <Bouton icone="valider" onClick={noter}>
        Noter
      </Bouton>
      <Bouton
        discret
        icone="effacer"
        onClick={async () => {
          await annulerBadge(base, entreeId);
          onTermine();
        }}
      >
        Annuler ce badge
      </Bouton>
    </Ecran>
  );
}
