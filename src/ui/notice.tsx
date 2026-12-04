// La notice : le mode d'emploi de l'app, lisible sur téléphone, disponible hors ligne
// (elle fait partie de l'app elle-même). Ouverte depuis l'accueil, sous le numéro de version.
import type { ComponentChildren } from "preact";
import { useEffect } from "preact/hooks";
import { NOMS_BADGES, type BadgeId } from "../badges";
import { Bouton } from "./commun";
import { ICONES, type NomIcone } from "./icones";

interface Chapitre {
  id: string;
  icone: NomIcone;
  titre: string;
  contenu: ComponentChildren;
}

const ROLE_BADGES: { b: BadgeId; role: string }[] = [
  {
    b: "aube",
    role: "Ouvre la journée : météo, rappel de la veille, qui t’accompagne. Sans quête, en déclare une.",
  },
  {
    b: "crepuscule",
    role: "Ferme la journée : le camp, la ration, la garde de nuit, et « Et la quête ? ».",
  },
  {
    b: "memoire",
    role: "« Où en suis-je ? » : la quête, les compagnons, les derniers faits, les fils ouverts.",
  },
  {
    b: "route",
    role: "Départ en voyage (destination, terrain, allure), ou une halte en chemin.",
  },
  { b: "lieu", role: "Arrivée quelque part, ou le temps qui passe sur place." },
  {
    b: "rencontre",
    role: "Un PNJ : choisi, proposé, ou une surprise (parfois un visage connu).",
  },
  {
    b: "combat",
    role: "Le journal d’un combat : adversaires, qui a combattu, l’XP partagé.",
  },
  {
    b: "trouvaille",
    role: "Des pièces, un objet, un indice, rarement un objet magique.",
  },
  {
    b: "fil",
    role: "Une intrigue qui court : l’ouvrir, la faire avancer, la résoudre.",
  },
  {
    b: "bestiaire",
    role: "Ouvre le générateur de rencontres du Grimoire, prêt à combattre.",
  },
];

const CHAPITRES: Chapitre[] = [
  {
    id: "idee",
    icone: "quete",
    titre: "En deux mots",
    contenu: (
      <>
        <p>
          Tu joues à D&amp;D 2024 en solitaire, dans ta tête. Chaque fois que
          l’histoire avance, tu touches un badge avec le téléphone : l’app note
          une ligne au journal, puis t’aide sur ce moment (règles, idées, dés).
        </p>
        <p>
          Elle tient la mémoire à ta place : où tu es, avec qui, ce qui s’est
          passé. Toi, tu racontes.
        </p>
        <p class="contexte">
          En bas, trois onglets : <strong>❦ Grimoire</strong> (héros, monstres,
          sorts, combat), <strong>✦ Quête</strong> (le journal et les badges),{" "}
          <strong>⬢ Dés</strong>.
        </p>
      </>
    ),
  },
  {
    id: "installer",
    icone: "importer",
    titre: "Installer l’app",
    contenu: (
      <ol>
        <li>Ouvre le site dans Safari, une fois, avec du réseau.</li>
        <li>
          Touche <strong>Partager</strong>, puis{" "}
          <strong>Sur l’écran d’accueil</strong>.
        </li>
        <li>
          Ouvre l’app depuis son icône : en bas de l’accueil, « Sans réseau »
          doit dire <em>prêt</em>. L’app marche alors sans connexion.
        </li>
        <li>
          Les badges ouvrent l’app tout seuls : approche le haut du téléphone du
          badge.
        </li>
      </ol>
    ),
  },
  {
    id: "journee",
    icone: "route",
    titre: "Une journée de jeu",
    contenu: (
      <>
        <ol>
          <li>
            <strong>Aube</strong> : la journée s’ouvre. Lis la météo, coche qui
            t’accompagne, note le programme du jour si tu veux.
          </li>
          <li>
            <strong>Les faits du jour</strong> : Route, Lieu, Rencontre, Combat,
            Trouvaille, Fil… au fil de l’histoire.
          </li>
          <li>
            <strong>Crépuscule</strong> : le camp, la nuit, puis « Et la quête ?
            » : continuer demain, la mettre en pause, ou la clore.
          </li>
          <li>
            Perdu ? <strong>Mémoire</strong> te résume tout.
          </li>
        </ol>
        <h3>Les dix badges</h3>
        <ul class="notice-badges">
          {ROLE_BADGES.map(({ b, role }) => (
            <li key={b}>
              <span class={`pastille b-${b}`} aria-hidden="true" />
              <span>
                <strong>{NOMS_BADGES[b]}</strong> · {role}
              </span>
            </li>
          ))}
        </ul>
        <h3>Bon à savoir</h3>
        <ul>
          <li>
            Le même badge touché deux fois en moins de 10 secondes ne compte
            qu’une fois.
          </li>
          <li>
            Un badge touché au mauvais moment (pas de quête, journée fermée)
            n’est pas perdu : l’app propose de commencer la quête ou d’ouvrir la
            journée, puis le rejoue.
          </li>
          <li>
            Toucher une ligne du journal (onglet Quête) permet de la compléter
            ou de la corriger.
          </li>
          <li>
            <strong>Photo du jour</strong> (facultatif) : à l’Aube, ou au départ
            d’une sortie de nuit, « Photo du jour » prend ou choisit une photo.
            Elle orne la journée d’un bandeau : glisse du doigt pour la cadrer.
            On la retrouve à l’accueil, dans le journal, dans Mémoire et dans «
            Précédemment… ». La sauvegarde l’emporte.
          </li>
          <li>
            Le titre <strong>Journal</strong> de l’accueil replie le journal ;
            l’app se souvient de ton choix.
          </li>
          <li>
            <strong>Repartir de nuit</strong> : touche Crépuscule une seconde
            fois (au moins 10 secondes après). La journée se rouvre en pleine
            nuit ; le repos long est perdu. Le Crépuscule suivant ramène au
            camp.
          </li>
          <li>
            Le temps se compte en jours et en heures de marche, jamais en
            kilomètres.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "quetes",
    icone: "pause",
    titre: "Plusieurs quêtes",
    contenu: (
      <>
        <p>
          Une seule quête est suivie à la fois ; les autres attendent en pause.
        </p>
        <ol>
          <li>
            Au <strong>Crépuscule</strong>, choisis <strong>Pause</strong> dans
            « Et la quête ? ».
          </li>
          <li>
            À l’<strong>Aube</strong> suivante, l’app demande « que fais-tu ce
            matin ? » : reprendre une quête en pause, ou en commencer une
            nouvelle.
          </li>
          <li>
            Une nouvelle quête peut être <em>liée</em> à une autre : le groupe
            se sépare, une rencontre, une suite. Coche alors qui part.
          </li>
        </ol>
        <p>
          Chaque héros n’est que dans une quête. Le cocher à l’Aube le fait
          venir et le retire de l’autre. Chaque quête garde son propre jour, sa
          saison et sa météo. La <strong>Chronique</strong> (badge Mémoire)
          montre l’arbre des quêtes.
        </p>
      </>
    ),
  },
  {
    id: "grimoire",
    icone: "fiche",
    titre: "Le Grimoire",
    contenu: (
      <>
        <p>Cinq onglets en haut, en icônes :</p>
        <ul>
          <li>
            <strong>⚜︎ Compagnie</strong> : tes héros. Création en 8 étapes, puis
            une fiche vivante : tout chiffre se touche et lance les dés. PV,
            repos, XP et passage de niveau s’y font.
          </li>
          <li>
            <strong>♞︎ Bestiaire</strong> : les créatures du SRD et les tiennes,
            rangées par univers. Le « + » à côté du nombre de créatures en crée
            une ; le générateur propose des rencontres à la mesure de tes héros.
            Le dé ⚄ tire une créature au hasard pour un FP, dans les univers
            cochés (le SRD seul par défaut) ; sur sa fiche, « Combat de quête »
            ou « Combat libre ».
          </li>
          <li>
            <strong>⚜︎ Antagonistes</strong> : le « + » du Bestiaire crée aussi
            un antagoniste (Auril…), avec le même assistant qu’un héros, plus
            son univers et son FP. Sa fiche est vivante ; « Combattre » le fait
            entrer en lice face à la Compagnie. Vaincu à 0 PV, il rapporte les
            PX de son FP.
          </li>
          <li>
            <strong>✧ Sorts</strong> : le recueil des sorts. Sur la fiche d’un
            lanceur de sorts, choisis tes sorts puis lance-les : l’app compte
            les emplacements et la concentration.
          </li>
          <li>
            <strong>⚔︎ Combat</strong> : initiative, tours, PV de chacun. Les
            dégâts roulés s’appliquent d’un toucher ; à la fin, le combat se
            note au journal.
            <p>
              <strong>Camps</strong> : « ⇄ Avec toi » fait d’une créature ou
              d’un antagoniste un allié ; il ne rapporte pas d’XP et n’en prend
              pas. <strong>Combat libre</strong> (case à cocher avant le premier
              combattant) : pour s’entraîner ou opposer deux monstres, camp ◆
              contre camp ◇. Rien n’est noté, et à la fin toutes les fiches
              reviennent comme avant (PV, sorts, ressources, concentration).
            </p>
          </li>
          <li>
            <strong>§ Règles</strong> : le SRD dans la poche, PHB et DMG.
            Comment jouer, création de personnage, origines, dons, équipement,
            incantation, glossaire, boîte à outils du MJ (voyage, poisons,
            pièges, rencontres) et les objets magiques de A à Z. Une recherche
            sans accents, des marque-pages (☆) et des dés qui se lancent d’un
            toucher.
          </li>
          <li>
            Partout dans l’app (règles, sorts, aptitudes, monstres), les termes
            soulignés en pointillé (Agrippé, Repos long, Avantage…) ouvrent leur
            définition d’un toucher.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "carte",
    icone: "carte",
    titre: "La carte du monde",
    contenu: (
      <>
        <p>
          La tuile <strong>Carte du monde</strong> de l’accueil ouvre tes cartes
          : Toril, Faerûn, une région, ou ta propre carte dessinée. Tu choisis
          l’image dans Fichiers ou Photos ; elle reste dans le téléphone et
          s’ouvre hors ligne. Chaque carte va avec un univers ; une quête
          retient la carte que tu y regardes.
        </p>
        <ul>
          <li>
            Un doigt fait glisser, deux doigts zooment, deux touchers rapides
            zooment sur un point.
          </li>
          <li>
            <strong>Épingler</strong> : choisis un lieu de ton carnet, puis
            touche la carte où il se trouve. Le bouton{" "}
            <strong>Sur la carte</strong> du badge Lieu fait la même chose pour
            le lieu où tu arrives.
          </li>
          <li>
            Le lieu du jour pulse en orange : <strong>◎ Ici</strong> te ramène
            dessus. Le badge Route a un bouton
            <strong> Voir la carte</strong> pour choisir ta destination.
          </li>
          <li>
            La sauvegarde garde tes cartes et tes épingles, pas les images (trop
            lourdes). Après une restauration sur un autre téléphone, l’app te
            demande de choisir l’image de nouveau.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "des",
    icone: "des",
    titre: "Les dés",
    contenu: (
      <>
        <p>
          L’onglet <strong>Dés</strong> : choisis combien de dés, puis lequel.
          Un bonus ou un malus s’ajoute toujours : c’est la règle d’or de l’app,
          partout où l’on choisit des dés.
        </p>
        <p>
          Un d20 se lance aussi avec avantage ou désavantage. Le dernier total
          reste affiché sur l’onglet du bas.
        </p>
      </>
    ),
  },
  {
    id: "oracle",
    icone: "oracle",
    titre: "L’Oracle",
    contenu: (
      <>
        <p>
          Seul à la table, qui répond aux questions ? L’Oracle, en haut de
          l’onglet <strong>Dés</strong>. Pose ta question (ou garde-la en tête),
          choisis sa probabilité, de <em>Impossible</em> à <em>Certain</em>, puis
          consulte. Réponse : <strong>oui</strong> ou <strong>non</strong>,
          parfois nuancée — « oui, mais », « non, et »…
        </p>
        <p>
          Le <strong>chaos</strong> (de 1 à 9, 5 au départ) penche la balance
          vers le oui quand il monte, et fait surgir des{" "}
          <strong>coups du destin</strong> : un double au d100 (11, 22, 33…)
          dont le chiffre ne dépasse pas le chaos. Le destin puise d’abord dans
          tes carnets — un fil ouvert, un PNJ, un lieu, un héros — puis te
          donne deux mots à interpréter.
        </p>
        <p>
          Chaque quête a son chaos. Règle-le avec − et +, ou au{" "}
          <strong>Crépuscule</strong> : journée sous contrôle, il baisse ; hors
          de contrôle, il monte.
        </p>
        <p>
          Les boutons d’<strong>inspiration</strong> tirent des mots quand tu
          sèches : une action et un sujet, deux descripteurs, un personnage, un
          lieu et son ambiance. Les tables sont originales, écrites pour
          NFCQuest.
        </p>
      </>
    ),
  },
  {
    id: "sauvegarde",
    icone: "sauvegarde",
    titre: "Sauvegarder",
    contenu: (
      <>
        <p>
          Ta partie vit seulement dans ce téléphone. La tuile{" "}
          <strong>Sauvegarde</strong> de l’accueil crée un fichier : range-le
          dans Fichiers ou iCloud. L’app te le rappelle au Crépuscule quand la
          dernière date un peu.
        </p>
        <p>
          <strong>Restaurer</strong> remplace toute la partie par celle du
          fichier : l’app demande confirmation avant.
        </p>
      </>
    ),
  },
  {
    id: "souci",
    icone: "relancer",
    titre: "En cas de souci",
    contenu: (
      <ul>
        <li>
          <strong>Écran noir sur un badge</strong> : ferme complètement Safari
          (balaye-le vers le haut dans le sélecteur d’apps), puis retape le
          badge. C’est le plus souvent une ancienne version restée en mémoire.
        </li>
        <li>
          <strong>Cadre « Oups »</strong> : fais une capture du cadre et
          envoie-la, puis touche Réessayer.
        </li>
        <li>
          <strong>« L’enregistrement du badge ne se termine pas »</strong> :
          ferme l’app et Safari, rouvre, retape.
        </li>
        <li>
          <strong>Badge sans réaction</strong> : le mode avion coupe la lecture
          NFC sur iPhone. Coupe plutôt le Wi-Fi et les données.
        </li>
        <li>
          <strong>Bandeau « Nouvelle version »</strong> : touche-le, l’app se
          recharge. Puis ferme Safari.
        </li>
      </ul>
    ),
  },
  {
    id: "publier",
    icone: "partager",
    titre: "Annexe · Publier une mise à jour",
    contenu: (
      <>
        <p>
          Claude envoie un fichier .patch. Dans la console cmd, dans le dossier
          du projet :
        </p>
        <pre class="notice-code">
          {[
            "git branch",
            "git am %USERPROFILE%\\Downloads\\NOM-DU-PATCH.patch",
            "git push",
            "git switch main",
            "git merge v1",
            "git push",
            "git switch v1",
          ].join("\n")}
        </pre>
        <ol>
          <li>
            <code>git branch</code> : l’étoile doit être devant{" "}
            <strong>v1</strong>.
          </li>
          <li>
            <code>git am</code> applique le patch : « Applying: … » sans erreur.
          </li>
          <li>
            Les deux push publient v1 puis main ; on revient sur v1 à la fin.
          </li>
          <li>
            Sur GitHub, onglet <strong>Actions</strong> : attends la coche
            verte.
          </li>
          <li>
            Sur le téléphone : ouvre l’app, touche « Nouvelle version », puis{" "}
            <strong>ferme complètement Safari</strong>.
          </li>
        </ol>
      </>
    ),
  },
  {
    id: "credits",
    icone: "notice",
    titre: "Crédits",
    contenu: (
      <>
        <ul class="credits">
          <li>
            <strong>Original concept</strong> - Emmanuel Perez
          </li>
          <li>
            <strong>Design and project managing</strong> : Emmanuel Perez
          </li>
          <li>
            <strong>Code</strong> : Claude AI
          </li>
        </ul>
        <p class="contexte">
          Ce travail comprend des documents tirés du Document de Référence du
          Système 5.2.1 (« SRD 5.2.1 ») par Wizards of the Coast LLC, disponible
          à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est distribué
          sous la licence Creative Commons Attribution 4.0 International.
        </p>
        <p class="contexte">
          Police du titre : Cinzel, de Natanael Gama (SIL Open Font License
          1.1).
        </p>
      </>
    ),
  },
];

export function EcranNotice({ onTermine }: { onTermine: () => void }) {
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, []);
  return (
    <section class="ecran notice">
      <h1>Notice</h1>
      <p class="contexte">
        Version {__APP_VERSION__}. Touche un chapitre pour l’ouvrir.
      </p>
      {CHAPITRES.map((c) => (
        <details key={c.id} id={`notice-${c.id}`} class="notice-chapitre">
          <summary>
            <span class="ico" aria-hidden="true">
              {ICONES[c.icone]}
            </span>
            {c.titre}
          </summary>
          <div class="notice-corps">{c.contenu}</div>
        </details>
      ))}
      <Bouton onClick={onTermine}>Terminé</Bouton>
    </section>
  );
}
