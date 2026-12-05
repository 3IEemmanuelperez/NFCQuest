// Jouer une Aventure : les annonces (chapitres, révélations), la carte de l'aventure en cours,
// et ce que l'aventure propose dans les badges Lieu, Rencontre, Trouvaille et Combat.
import { useEffect, useState } from 'preact/hooks';
import {
  aventureEnCours,
  engagerRencontre,
  lieuAuCarnet,
  lieuxPrepares,
  lireAnnonces,
  nomTresor,
  objectifAtteint,
  pnjAuCarnet,
  pnjsPrepares,
  rencontresPreparees,
  retirerAnnonce,
  surAnnonce,
  terminerAventure,
  trouvaillesPreparees,
  trouverPrepare,
  type Annonce,
  type EnCours,
  type LieuPrepare,
  type PnjPrepare,
  type RencontrePreparee,
  type TrouvaillePreparee,
} from '../domaine/aventure';
import { chargerBestiaireComplet } from '../domaine/univers';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { Ico } from './icones';
import { engagerCreature } from './melee';
import { useNavigation } from './navigation';

/** Relire quand l'aventure bouge (annonce, chapitre) ou qu'on change d'écran. */
function useAventure(): [EnCours | undefined | null, () => void] {
  const [e, setE] = useState<EnCours | undefined | null>(null);
  const nav = useNavigation();
  const relire = () => void aventureEnCours(base).then(setE);
  useEffect(() => {
    relire();
    return surAnnonce(relire);
  }, [nav.jeton]);
  return [e, relire];
}

// ---------------------------------------------------------------- les annonces

const ENTETES: Record<Annonce['sorte'], string> = {
  introduction: 'L’aventure commence',
  chapitre: 'Nouveau chapitre',
  fin: 'Le dernier chapitre',
  lieu: 'Tu découvres un lieu',
  pnj: 'Tu fais une rencontre',
  indice: 'Tu trouves un indice',
  tresor: 'Tu trouves un trésor',
  fil: 'Un fil s’ouvre',
};

/** Par-dessus tout l'écran, une annonce à la fois, jusqu'à « Continuer ». */
export function AnnoncesAventure() {
  const [annonces, setAnnonces] = useState<Annonce[]>([]);
  const nav = useNavigation();
  const relire = () => void lireAnnonces(base).then(setAnnonces);
  useEffect(() => {
    relire();
    return surAnnonce(relire);
  }, [nav.jeton]);
  const a = annonces[0];
  if (!a) return null;
  return (
    <div class="annonce-fond" role="dialog" aria-modal="true" aria-label={a.titre}>
      <div class={`annonce annonce-${a.sorte}`}>
        <p class="annonce-entete">{ENTETES[a.sorte]}</p>
        <h2 class="annonce-titre">{a.titre}</h2>
        {a.texte.trim() && (
          <div class="annonce-texte">
            {a.texte.split(/\n+/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}
        {a.objectif && (
          <p class="annonce-objectif">
            <strong>Objectif :</strong> {a.objectif}
          </p>
        )}
        {a.sorte === 'fin' && <p class="contexte">C’est la fin de l’aventure. Joue-la, puis touche « Terminer l’aventure » sur l’accueil.</p>}
        <Bouton
          onClick={async () => {
            await retirerAnnonce(base);
            relire();
          }}
        >
          {annonces.length > 1 ? `Continuer (${annonces.length - 1} de plus)` : 'Continuer'}
        </Bouton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- la carte de l'aventure en cours

/** Sur l'accueil : le chapitre en cours, son objectif, les suites, les rencontres d'ici. */
export function CarteAventure({ onLireMj }: { onLireMj: (id: Id) => void }) {
  const [e, relire] = useAventure();
  const [suites, setSuites] = useState(false);
  const [relue, setRelue] = useState(false);
  const [rencontres, setRencontres] = useState<RencontrePreparee[]>([]);
  useEffect(() => {
    if (e) rencontresPreparees(base).then(setRencontres);
    setSuites(false);
  }, [e?.qa.chapitreId, e?.qa.reveles.length]);
  if (!e) return null;
  const { aventure, chapitre, qa } = e;
  const fin = chapitre.suites.length === 0;
  return (
    <div class="carte aventure-en-cours">
      <p class="meteo-titre">
        <Ico n="aventure" />
        {aventure.titre}
      </p>
      <h3 class="aventure-chapitre">
        Chapitre {qa.parcours.length} : {chapitre.titre}
      </h3>
      {chapitre.objectif.trim() && (
        <p>
          <strong>Objectif :</strong> {chapitre.objectif}
        </p>
      )}
      {relue && chapitre.texte.trim() && (
        <div class="annonce-texte">
          {chapitre.texte.split(/\n+/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      )}
      <button class="lien-discret" onClick={() => setRelue(!relue)}>
        {relue ? 'Replier le chapitre' : 'Relire le chapitre'}
      </button>

      {rencontres.length > 0 && (
        <div class="aventure-rencontres">
          <p class="champ-titre">Ici, tu peux affronter</p>
          {rencontres.map((r) => (
            <div key={r.id} class="aventure-ligne">
              <span>
                <strong>{r.nom || 'Une rencontre'}</strong>
                <span class="contexte"> · {r.adversaires.map((x) => `${x.nombre} × ${x.nom}`).join(', ')}</span>
              </span>
              <button class="choix" onClick={() => combattre(r)}>
                Combattre
              </button>
            </div>
          ))}
        </div>
      )}

      {fin ? (
        <Bouton
          icone="aventure"
          onClick={async () => {
            await terminerAventure(base);
            relire();
          }}
        >
          Terminer l’aventure
        </Bouton>
      ) : suites ? (
        <>
          <p class="champ-titre">Que s’est-il passé ?</p>
          {chapitre.suites.map((s) => (
            <button
              key={s.id}
              class="proposition"
              onClick={async () => {
                await objectifAtteint(base, s.id);
                relire();
              }}
            >
              <span class="proposition-titre">{s.libelle.trim() || aventure.chapitres.find((c) => c.id === s.vers)?.titre || 'La suite'}</span>
            </button>
          ))}
          <Bouton discret onClick={() => setSuites(false)}>
            Pas encore
          </Bouton>
        </>
      ) : (
        <Bouton icone="valider" onClick={() => setSuites(true)}>
          Objectif atteint
        </Bouton>
      )}
      <Bouton discret onClick={() => onLireMj(aventure.id)}>
        Lire en MJ
      </Bouton>
    </div>
  );
}

/** Les adversaires de la rencontre entrent dans la mêlée ; sa victoire comptera pour l'aventure. */
export async function combattre(r: RencontrePreparee) {
  const b = await chargerBestiaireComplet(base);
  await engagerRencontre(base, r.id);
  for (const x of r.adversaires) {
    const c = b.creatures.find((y) => y.id === x.creatureId);
    if (c) await engagerCreature(c, Math.max(1, x.nombre));
  }
}

// ---------------------------------------------------------------- dans les badges

/** Badge Lieu : les lieux de l'aventure où l'on peut se rendre. */
export function LieuxDeLAventure({ onChoisir }: { onChoisir: (lieuId: Id) => void }) {
  const [liste, setListe] = useState<{ el: LieuPrepare; lieuId?: Id }[]>([]);
  useEffect(() => {
    lieuxPrepares(base).then(setListe);
  }, []);
  if (!liste.length) return null;
  return (
    <div class="aventure-propose">
      <p class="champ-titre">
        <Ico n="aventure" /> Lieux de l’aventure
      </p>
      <div class="grille-choix">
        {liste.map(({ el }) => (
          <button
            key={el.id}
            class="choix aventure"
            onClick={async () => {
              const id = await lieuAuCarnet(base, el.id);
              if (id) onChoisir(id);
            }}
          >
            {el.nom}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Badge Rencontre : les personnages de l'aventure qu'on peut croiser ici. */
export function PnjsDeLAventure({ onChoisir }: { onChoisir: (pnjId: Id) => void }) {
  const [liste, setListe] = useState<{ el: PnjPrepare; pnjId?: Id }[]>([]);
  useEffect(() => {
    pnjsPrepares(base).then(setListe);
  }, []);
  if (!liste.length) return null;
  return (
    <div class="aventure-propose">
      <p class="champ-titre">
        <Ico n="aventure" /> Personnages de l’aventure
      </p>
      <div class="grille-choix">
        {liste.map(({ el }) => (
          <button
            key={el.id}
            class="choix aventure"
            onClick={async () => {
              const id = await pnjAuCarnet(base, el.id);
              if (id) onChoisir(id);
            }}
          >
            {el.nom}
          </button>
        ))}
      </div>
    </div>
  );
}

const libelleTrouvaillePreparee = (t: TrouvaillePreparee) => (t.sorte === 'indice' ? t.el.texte : nomTresor(t.el));

/** Badge Trouvaille : ce que l'aventure a caché ici. */
export function TrouvaillesDeLAventure({ entreeId, onTrouve }: { entreeId: Id; onTrouve: (libelle: string) => void }) {
  const [liste, setListe] = useState<TrouvaillePreparee[]>([]);
  const relire = () => void trouvaillesPreparees(base).then(setListe);
  useEffect(relire, []);
  if (!liste.length) return null;
  return (
    <div class="aventure-propose">
      <p class="champ-titre">
        <Ico n="aventure" /> À trouver ici
      </p>
      <p class="contexte">Ce que l’aventure a caché. Ne le prends que si tes héros le trouvent vraiment.</p>
      {liste.map((t) => (
        <button
          key={t.el.id}
          class="proposition"
          onClick={async () => {
            await trouverPrepare(base, entreeId, t);
            onTrouve(libelleTrouvaillePreparee(t));
            relire();
          }}
        >
          <span class="proposition-titre">
            {t.sorte === 'indice' ? 'Un indice' : 'Un trésor'}
          </span>
          <span class="proposition-texte">{t.sorte === 'indice' ? 'Quelque chose attire ton regard…' : 'Quelque chose brille…'}</span>
        </button>
      ))}
    </div>
  );
}

/** Badge Combat : ce combat était-il une rencontre de l'aventure ? */
export function RencontreDuCombat() {
  const [liste, setListe] = useState<RencontrePreparee[]>([]);
  const [choisie, setChoisie] = useState<string>();
  useEffect(() => {
    rencontresPreparees(base).then(setListe);
    base.meta.get('rencontreAventure').then((m) => setChoisie(m?.valeur as string | undefined));
  }, []);
  if (!liste.length) return null;
  const choisir = async (id: string | undefined) => {
    setChoisie(id);
    if (id) await engagerRencontre(base, id);
    else await base.meta.delete('rencontreAventure');
  };
  return (
    <div class="aventure-propose">
      <p class="champ-titre">
        <Ico n="aventure" /> Une rencontre de l’aventure ?
      </p>
      <div class="grille-choix">
        {liste.map((r) => (
          <button key={r.id} class={choisie === r.id ? 'choix actif' : 'choix'} onClick={() => choisir(choisie === r.id ? undefined : r.id)}>
            {r.nom || 'Rencontre'}
          </button>
        ))}
      </div>
      {choisie && <p class="contexte">Une victoire comptera pour l’aventure.</p>}
    </div>
  );
}

/** Badge Mémoire : où l'on en est de l'aventure, en deux lignes. */
export function ResumeAventure() {
  const [e] = useAventure();
  if (!e) return null;
  return (
    <div class="carte aventure-en-cours">
      <p class="meteo-titre">
        <Ico n="aventure" />
        {e.aventure.titre}
      </p>
      <h3 class="aventure-chapitre">
        Chapitre {e.qa.parcours.length} : {e.chapitre.titre}
      </h3>
      {e.chapitre.objectif.trim() && (
        <p>
          <strong>Objectif :</strong> {e.chapitre.objectif}
        </p>
      )}
    </div>
  );
}
