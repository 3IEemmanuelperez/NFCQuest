// La notice en français : la référence (5.34). Les autres langues suivent les mêmes chapitres.
import type { BadgeId } from "../../badges";
import { ICONES } from "../icones";
import { Geste, ListeBadges, PageMerci, Recit, type Chapitre } from "./outils";

const ROLE_BADGES: { b: BadgeId; role: string }[] = [
  {
    b: "aube",
    role: "Ouvre la journée : météo, rappel de la veille, qui t’accompagne. Sans quête, en déclare une.",
  },
  {
    b: "crepuscule",
    role: "Ferme la journée : le camp, la ration (si les rations sont activées dans les Réglages), la garde de nuit, et « Et la quête ? ».",
  },
  {
    b: "memoire",
    role: "« Où en suis-je ? » : la quête, les compagnons, les derniers faits, les fils ouverts.",
  },
  {
    b: "route",
    role: "Départ en voyage (destination, terrain, allure), ou une halte en chemin. Au-delà de 8 h de route dans la journée, la marche forcée demande un jet de Constitution par heure (réglable). Terrains d’altitude (haute montagne, escarpé, col de montagne, glacier) et case « Le terrain est enneigé » : sous la neige, pas d’allure rapide ; en haute montagne et au col, chaque heure de marche compte double pour l’épuisement ; les incidents de halte suivent le terrain (avalanche, corniche, cairn, crevasse…).",
  },
  {
    b: "lieu",
    role: "Arrivée quelque part (un lieu a toujours un nom), ou le temps qui passe sur place. Sous des ruines, un souterrain, une forteresse ou un sanctuaire, ou sous tout lieu lié à un de tes donjons : on descend, en fil de fer.",
  },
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
    role: "Une intrigue qui court : l’ouvrir, la faire avancer, la résoudre. Chaque quête voit ses propres fils, et ceux des quêtes qui lui sont liées (une suite, une séparation du groupe) : les intrigues d’une campagne se croisent, celles d’une quête de test restent à part.",
  },
  {
    b: "bestiaire",
    role: "Ouvre le générateur de rencontres du Grimoire, prêt à combattre.",
  },
  {
    b: "evenement",
    role: "Ce qui arrive et n’entre dans aucun autre badge : un orage, une chute, un rêve, une décision. Idées si tu sèches, ★ moment fort, un fil à faire avancer, la dernière réponse de l’Oracle. Aussi sans badge : le bouton «\u00a0Noter un événement\u00a0», au-dessus du journal de l’accueil.",
  },
];

// 6.24 : les mentions servent deux fois, aux crédits et au générique.
const MentionSrd = () => (
  <>
    Ce travail comprend des documents tirés du Document de Référence du
    Système 5.2.1 (« SRD 5.2.1 ») par Wizards of the Coast LLC, disponible
    à l’adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est distribué
    sous la licence Creative Commons Attribution 4.0 International.
  </>
);
const MentionPolice = () => (
  <>
    Police du titre : Cinzel, de Natanael Gama (SIL Open Font License
    1.1).
  </>
);

export const CHAPITRES: Chapitre[] = [
  {
    id: "idee",
    icone: "quete",
    titre: "En deux mots",
    contenu: (
      <>
        <p>
          Tu joues en solitaire, dans ta tête, à un jeu de rôle compatible 5E
          (règles 2024). Chaque fois que l’histoire avance, tu touches un badge
          avec le téléphone : l’app note une ligne au journal, puis t’aide sur
          ce moment (règles, idées, dés).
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
          <strong>Sur l’écran d’accueil</strong> (fais défiler le menu si tu ne
          le vois pas), puis <strong>Ajouter</strong>. L’icône Q-soleil apparaît
          sur l’écran d’accueil.
        </li>
        <li>
          <strong>Tes données</strong> : sur iPhone, l’app installée garde ses
          propres données, à part de Safari. Si tu as déjà joué dans Safari,
          fais-y d’abord « Sauvegarder maintenant » (écran Sauvegarde), puis,
          dans l’app installée, « Choisir un fichier de sauvegarde… ».
        </li>
        <li>
          Ouvre l’app depuis son icône : en bas de l’accueil, « Sans réseau »
          doit dire <em>prêt</em>. L’app marche alors sans connexion.
        </li>
        <li>
          Les badges ouvrent l’app tout seuls : approche le haut du téléphone du
          badge.
        </li>
        <li>
          <strong>Programmer un badge</strong> (NTAG215, avec une app comme NFC
          Tools) : écris-y une adresse web, de la forme
          <br />
          <code>
            https://3ieemmanuelperez.github.io/NFCQuest/?b=aube&amp;v=1
          </code>
          <br />
          en remplaçant <code>aube</code> par le nom du badge :{" "}
          <code>aube</code>, <code>route</code>, <code>lieu</code>,{" "}
          <code>rencontre</code>, <code>combat</code>, <code>trouvaille</code>,{" "}
          <code>fil</code>, <code>crepuscule</code>, <code>memoire</code>,{" "}
          <code>bestiaire</code>, <code>evenement</code>. Sans accent ni
          majuscule.
        </li>
        <li>
          <strong>Jouer sans badge</strong> : sur Quête, juste avant le Journal,
          « L’inspiration Céleste » se déplie : touche un badge, c’est comme si tu le
          posais sur ton téléphone.
          Sans quête en cours, « Quête sans badge » en déclare une.
        </li>
        <li>
          La <strong>page de garde</strong> (Questaria, Quest everywhere, as you
          want) s’affiche à l’ouverture, et revient si l’app n’a reçu aucun
          badge depuis deux minutes. En bas, si on le coche dans les Réglages (6.63), un scroll à la manière des
          démos des années 80 fait défiler « Bonjour » et « Paix » dans les six
          langues de Questaria, en trois modèles qui s’enchaînent au hasard
          (les barres de raster, la vague, le miroir), sans fin. Touche-la
          pour entrer : elle ne s’efface plus toute seule.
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
            <strong>⚑ Action</strong> : à côté de « Noter un événement »,
            pour jouer un moment en entier plutôt qu’en un jet. Escalader une
            falaise, traverser un gué, fouiller une crypte : tu enchaînes les
            tests (un héros, une compétence, un DD si tu veux, un bonus ou un
            malus), le récit, la réponse de l’Oracle, les conséquences (des PV
            perdus ou regagnés, le temps qui passe). En option, un défi : tant
            de réussites avant tant d’échecs. L’Action reste ouverte d’un jour à
            l’autre et s’écrit dans le journal à chaque étape ; tu la clos
            réussie, ratée ou terminée.
          </li>
          <li>
            <strong>Crépuscule</strong> : le camp, la nuit, puis « Et la
            quête ? » : continuer demain, la mettre en pause, ou la clore.
          </li>
          <li>
            Perdu ? <strong>Mémoire</strong> te résume tout.
          </li>
        </ol>
        <h3>Les onze badges</h3>
        <ListeBadges roles={ROLE_BADGES} />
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
            <strong>L’univers de la quête</strong> : en créant une quête, on choisit
            « ⚔ Médiéval fantastique » (par défaut) ou « 🏙 Urbain ». Une quête
            urbaine change le paysage du voyage : plus de collines ni de
            forêts, mais une ville, plus grise et moins gaie, en trois rangs
            d’immeubles (antennes, citernes, cheminées, quelques pignons) et une
            rue à réverbères. Le jour, les fenêtres sont sombres ; la nuit, une
            sur trois s’allume et les réverbères font leur halo. La météo ne
            change pas : il pleut, il neige (la neige blanchit les toits), le
            brouillard noie le lointain. Ni feu de camp ni oiseaux : on n’entend
            que la météo. La légende dit « En ville ».
          </li>
          <li>
            <strong>Le paysage du voyage</strong> : en tête de l’accueil, un
            bandeau peint l’état du voyage. Le terrain de la route (forêt,
            montagne, haute montagne au-dessus d’une mer de nuages, falaises
            escarpées, col et son cairn, glacier et ses crevasses, plaine,
            marais, neige, côte…) dessine l’horizon, sous la neige si elle est
            cochée ou si elle tombe, que le
            climat et la saison repeignent (désert, jungle, automne roux,
            hiver blanc). La neige se pose sur les arbres selon le froid : la pointe des sapins
            en hiver, des bandes sur leurs branches quand il a beaucoup neigé,
            et un fin liseré sur les branches nues des arbres morts ; son bord
            n’est jamais une règle, il ondule comme les crêtes. Le lieu où tu te trouves y pose ses bâtisses
            (village, ville, forteresse, ruines, sanctuaire, port…). Le ciel
            suit le moment de la journée : le soleil et la lune sur leur arc,
            les étoiles la nuit, et la météo du jour. Quand il neige, les montagnes blanchissent depuis les pics : le premier
            matin, seules les cimes du lointain ; puis la limite descend d’heure en
            heure, et repart plus bas le lendemain s’il neige encore. La neige
            épouse les crêtes, coule dans les couloirs, rosit à l’aube et au
            couchant ; son ombre est bleue. Quand la neige s’arrête, elle fond
            lentement les jours suivants (moins vite au grand froid). Par <strong>tempête de neige</strong>, le vent pousse les flocons presque à l’horizontale, par rafales, le lointain disparaît dans un blanc qui va et vient, et la neige tient davantage. Dans le <strong>brouillard</strong>, des bancs de brume noient le pied de chaque crête : le lointain devient une suite d’ombres chinoises, de plus en plus pâles, et en montagne les plus hauts sommets sortent de la masse. Le paysage glisse lentement, en <strong>parallaxe</strong> : le lointain à peine, le premier plan davantage, d’un côté puis de l’autre (réglage « Le paysage glisse lentement », coché par défaut). Le bouton <strong>◉</strong>, en haut à droite du bandeau ou du plein écran, garde l’instant en <strong>photo du voyage</strong> : une ligne dans le Journal du jour, avec sa vignette, et l’album « Voyage » du Questadex, qui les réunit toutes (on les retrouve aussi dans le Songe et le banc de montage). En route, l’étoile <strong>☆</strong> à côté garde le voyage : le trajet (destination, terrain, distance) et son paysage du moment (saison, climat, météo, heure, photo), dans la liste des <strong>Voyages étoilés</strong> de l’accueil ; l’Atelier d’aventure s’en ressert. Le <strong>mode veilleuse</strong> (Réglages, décoché par défaut) : tant que le paysage est en plein écran, l’iPhone ne se met pas en veille ; à l’horizontale et à l’heure réelle, il veille avec toi (branche-le). Par tempête de neige, les sommets blanchissent une fois et demie plus vite, d’heure en heure. Le soleil et la lune respirent dans leur halo, comme le dé qui brille sur
            un critique : blanc le matin, jaune à midi, orangé le soir, braise au
            couchant, argent la nuit. Chaque jour a son souffle ; certains jours
            le soleil darde de longs rais, certaines nuits la lune, blafarde,
            rayonne dans un anneau. Derrière un ciel couvert ou le brouillard, on
            le devine encore. Les nuages ont leur forme : cumulus bourgeonnants
            sur une base plate, cirrus peignés très haut, longues nappes des jours
            gris, tours de l’orage ; dorés par l’aube et le couchant, ourlés
            d’argent sous la lune. Ils passent lentement, du lointain au premier
            plan, le temps de les contempler (plus vite quand le vent souffle). Chaque halte fait avancer
            l’horizon ; tant que la Compagnie reste, il ne bouge pas. Journée
            close, un feu brille au camp, et l’air chaud tremble au-dessus de ses
            flammes. Contemple-le quarante-cinq secondes sans rien toucher : le chant du
            voyage monte tout doucement (une flûte, une harpe qui chemine, un tambour qui
            marque le pas) ; fais défiler, il s’éteint en fondu et les sons restent. Dessus : le jour, le moment et la
            météo, puis le lieu ou le terrain. Touche-le pour le contempler en
            grand, seul, de haut en bas de l’écran ; les sons de la météo s’y
            entendent si tu les as cochés, et par beau temps les oiseaux le
            jour, les grillons la nuit, le feu au camp. Sur l’accueil, la case
            « Sons du paysage » (décochée au départ) les fait venir par
            vagues : une demi-minute à une minute de son, puis une à trois
            minutes de silence, et ils reviennent. Ils se font discrets quand
            tu fais défiler l’accueil loin du paysage, et reviennent en y
            remontant. Le ciel, sa course et les crêtes
            fractales viennent du moteur de paysages qu’Emmanuel avait écrit
            pour le PicoCalc.
          </li>
          <li>
            <strong>Photo du jour</strong> (facultatif) : à l’Aube, ou au départ
            d’une sortie de nuit, « Photo du jour » prend ou choisit une photo.
            Elle orne la journée d’un bandeau : glisse du doigt pour la cadrer.
            On la retrouve à l’accueil, dans le journal, dans Mémoire et dans
            « Précédemment… ». La sauvegarde l’emporte.
          </li>
          <li>
            Le titre <strong>Journal</strong> de l’accueil replie le journal ;
            l’app se souvient de ton choix (réglage « Journal ouvert à
            l’arrivée »).
          </li>
          <li>
            Chaque quête a son propre journal. L’accueil montre celui de la
            quête en cours ; les boutons au-dessus du journal ouvrent celui
            d’une autre quête (✦ marque la quête suivie).
          </li>
          <li>
            Toucher une ligne du journal ouvre aussi{" "}
            <strong>Dans le journal</strong> : <strong>↑ Monter</strong> la
            place plus tard dans la journée, <strong>↓ Descendre</strong> plus
            tôt (les plus récentes sont en haut).{" "}
            <strong>Effacer cette entrée</strong> retire la ligne et ce qu’elle
            a créé (un lieu, un PNJ, un objet, des pièces, un fil, un combat et
            son XP) ; l’app montre d’abord ce qui va partir. L’Aube et le
            Crépuscule ne s’effacent pas.
          </li>
          <li>
            Un badge touché par erreur : <strong>Annuler ce badge</strong>, en
            bas de son écran, retire la ligne qu’il vient d’écrire et ce qu’elle
            a créé, et la journée retrouve où elle en était (en route, sur
            place, au même lieu). Partout sauf l’Aube et le Crépuscule.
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
    id: "pratique",
    icone: "noter",
    titre: "Questaria en pratique",
    contenu: (
      <>
        <p>
          Rien ne vaut une partie pour comprendre. Suis Aldric, guerrier, et
          Ysolde, sa compagne clerc, le temps d’une journée et d’une nuit. En{" "}
          <em>italique</em>, ce qui se passe dans ta tête ; à côté d’une
          pastille, le badge que tu touches et ce que l’app te répond.
        </p>
        <p class="contexte">
          Les noms sont inventés : à toi d’y mettre les tiens.
        </p>

        <h3>0. Avant la première partie : tes héros</h3>
        <p>
          Une quête part toujours avec au moins un héros. Avant le premier
          badge, ouvre <strong>Grimoire › Compagnie</strong> et touche « Nouveau
          héros ». La fiche se remplit étape par étape : identité,
          caractéristiques, maîtrises, équipement, combat, armes, magie, notes.
          Seul le nom est obligatoire ; le reste peut attendre.
        </p>
        <Recit>
          Aldric, guerrier humain, fils de forgeron. Ysolde, clerc, qui a quitté
          son temple pour le suivre. Deux fiches, deux « Accueillir », et la
          Compagnie est prête.
        </Recit>
        <p class="contexte">
          Oublié ? Pas de souci : si tu déclares une quête sans aucun héros,
          l’app t’arrête avec « Personne pour partir ». Le bouton « Créer un
          héros » t’emmène à la création, puis te ramène à ta quête, son titre
          déjà écrit et ton héros déjà coché.
        </p>

        <h3>1. Le matin du départ</h3>
        <Recit>
          Le jour se lève sur la vallée. Aldric a promis à Maître Corvin, le
          passeur, de retrouver le messager qui ne revient pas de Hautes-Brumes.
        </Recit>
        <Geste b="aube">
          Pas encore de quête : l’app t’en fait déclarer une. Tu l’appelles « La
          dette du passeur ». Sous « Qui part ? », tes héros de la Compagnie :
          Aldric et Ysolde, créés juste avant, sont déjà cochés. Tu pars.
        </Geste>
        <Geste b="aube">
          Le lendemain et les jours suivants, l’Aube ouvre la journée : « Trois
          matins possibles » pour la météo (ou <em>Surprise</em>), « Qui
          t’accompagne aujourd’hui ? », et si tu veux, la photo du jour.
        </Geste>
        <Recit>
          Brume froide, ciel bas. Ysolde remonte sa capuche : « Mauvais temps
          pour les chemins de forêt. »
        </Recit>

        <h3>2. Sur la route</h3>
        <Geste b="route">
          « Je pars vers… » Hautes-Brumes. À pied, à un jour de marche à ton
          estime, terrain <em>forêt</em>, allure <em>normale</em>. L’app te
          rappelle la règle : désavantage en Discrétion à cette allure. « En
          route ! »
        </Geste>
        <Recit>
          Quatre heures de marche. Le sentier se rétrécit. Midi : une halte.
        </Recit>
        <Geste b="route">
          Toucher Route en chemin, c’est une halte. « Combien d’heures as-tu
          voyagé ? » Quatre. Puis « Que se passe-t-il ? » : un signe tombe — des
          corbeaux tournent au-dessus d’un même point. <em>S’approcher</em>,{" "}
          <em>Éviter</em> ou <em>Passer</em> ?
        </Geste>
        <Recit>
          Aldric s’approche. À l’écart du chemin, un corps. Le manteau gris des
          messagers du passeur.
        </Recit>

        <h3>3. Ce qu’on trouve sur un mort</h3>
        <Geste b="trouvaille">
          « Trois trouvailles possibles », ou une <em>Surprise</em>. Tu gardes
          un indice : un sceau de cire brisé. Tu notes d’où il vient. Il rejoint
          tes indices, prêt à être rattaché à un fil.
        </Geste>
        <Recit>
          Le messager n’a pas été dépouillé. On ne l’a pas tué pour sa bourse.
        </Recit>

        <h3>4. L’Oracle répond, un fil s’ouvre</h3>
        <Recit>
          Qui a fait ça ? Toi, tu n’en sais rien. Demande au destin.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.oracle}
          </span>
          <span>
            <strong>Oracle</strong> (onglet Dés) — « Le meurtrier est-il encore
            près d’ici ? », probabilité <em>Probable</em>. Réponse : «{"\u00a0"}
            <strong>Oui, mais</strong> ». Oui, mais il a fui : des traces
            fraîches partent vers le village.
          </span>
        </p>
        <Geste b="evenement">
          Cette réponse change tout : tu la notes d’un geste (« Noter la
          dernière réponse de l’Oracle »), et tu en fais un{" "}
          <strong>★ moment fort</strong>. Il brillera dans le journal.
        </Geste>
        <Geste b="fil">
          Une intrigue vient de naître. Tu ouvres un fil : « Le messager
          assassiné », nature <em>mystère</em>, et tu y rattaches le sceau.
          Désormais, il te suivra de jour en jour jusqu’à ce que tu le résolves.
        </Geste>

        <h3>5. Arrivée au village</h3>
        <Geste b="lieu">
          « J’arrive à… » Hautes-Brumes, <em>un nouveau lieu</em>. Les idées
          t’aident à le peindre : une odeur, un son, un détail étrange. Tu
          gardes : des volets clos en plein jour.
        </Geste>
        <Geste b="rencontre">
          « Trois visages possibles », ou une <em>Surprise</em>. Tu choisis une
          aubergiste méfiante, tu règles son attitude, tu notes ce qu’elle dit.
          Elle entre dans ton carnet de PNJ.
        </Geste>
        <Recit>
          « Un homme en noir est passé hier soir. Il cherchait le messager du
          passeur. » Aldric serre le poing sur le sceau brisé.
        </Recit>
        <Geste b="fil">
          Le fil avance. L’app propose trois suites : une complication, une
          aide, une révélation. Tu prends la révélation, qui parle de ton
          aubergiste.
        </Geste>

        <h3>6. Ça tourne mal</h3>
        <Recit>
          À la sortie du village, des grognements. Les bêtes de l’homme en
          noir ?
        </Recit>
        <Geste b="bestiaire">
          Le générateur de rencontres s’ouvre dans le Grimoire : une meute de
          loups, à la mesure du groupe. « Combattre » lance la mêlée :
          initiative, points de vie, attaques, tout est suivi.
        </Geste>
        <Recit>
          Ysolde tombe à terre, Aldric tient bon. Le dernier loup s’enfuit en
          boitant.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.combat}
          </span>
          <span>
            <strong>Fin du combat · au journal</strong> — le combat est noté,
            l’XP partagé entre ceux qui ont combattu.
          </span>
        </p>
        <Geste b="combat">
          Tu as joué un combat de tête, sans la mêlée ? Touche Combat après coup
          : les adversaires, qui a combattu, l’XP. Le journal est à jour.
        </Geste>

        <h3>7. Le soir</h3>
        <Geste b="crepuscule">
          « Où dors-tu ? » Au camp, cette fois, sous les sapins. La garde :
          « Que se passe-t-il cette nuit ? » Un signe — une branche craque, tout
          près. <em>S’approcher</em> ou <em>Rester à couvert</em> ? Si ça tourne
          mal, « Ça tourne au combat ».
        </Geste>
        <Recit>
          La nuit reste calme, finalement. Repos long : les forces reviennent,
          Ysolde peut à nouveau prier.
        </Recit>
        <Geste b="crepuscule">
          Puis le bilan. « Le chaos de l’Oracle » : la journée a été hors de
          contrôle, +1. « Les fils en suspens » : le messager attend toujours.
          « Une ligne pour demain » :{" "}
          <em>L’homme en noir sait que je le cherche.</em> Et la quête ? On
          continue demain.
        </Geste>

        <h3>8. Le lendemain</h3>
        <Geste b="aube">
          « Précédemment… » te rend la veille et ta ligne pour demain. Le récit
          reprend exactement où tu l’as laissé.
        </Geste>
        <Geste b="memoire">
          Une semaine sans jouer ? Mémoire te dit tout : la quête, tes
          compagnons, les derniers faits, les fils ouverts. « Où en suis-je ? »,
          c’est la question à laquelle il répond.
        </Geste>

        <h3>9. Une nuit blanche</h3>
        <Recit>
          Minuit. Aldric ne dort pas : une lumière bouge dans la tour en ruine.
        </Recit>
        <Geste b="crepuscule">
          Touche Crépuscule une seconde fois, au moins 10 secondes après. La
          journée se rouvre en pleine nuit, sans repos long. Tous les badges
          marchent comme le jour. Le prochain Crépuscule te ramène au camp.
        </Geste>

        <h3>Quand tu sèches</h3>
        <ul>
          <li>
            Presque chaque badge offre <em>Surprise</em> ou{" "}
            <em>3 propositions</em> : prends, adapte, ou ignore.
          </li>
          <li>
            Une question sans réponse ? L’<strong>Oracle</strong>. Plus de
            mots ? Ses boutons d’<strong>inspiration</strong>.
          </li>
          <li>
            Tu as oublié de toucher un badge ? Touche-le maintenant : l’ordre
            exact compte moins que l’histoire. Une ligne du journal se corrige
            en la touchant.
          </li>
          <li>
            Une règle ? Grimoire, onglet <strong>§ Règles</strong>.
          </li>
        </ul>
        <p>
          L’app propose, toi tu décides. Tout ce qu’elle tire n’est qu’une idée
          : si elle ne colle pas à ton histoire, change-la.
        </p>
      </>
    ),
  },
  {
    id: "aventures",
    icone: "aventure",
    titre: "Les Aventures",
    contenu: (
      <>
        <p>
          Une <strong>aventure</strong>, c’est une quête écrite à l’avance : des
          chapitres qui se suivent ou bifurquent, des lieux, des PNJ, des fils,
          des indices, des trésors et des rencontres préparés. Tu la joues en solitaire
          avec tes badges, tu la mènes en MJ à ta table, ou tu l’envoies à
          quelqu’un d’autre. Tout part de la tuile 
          <strong>Aventures</strong> de l’accueil.
        </p>
        <p class="contexte">
          Pour découvrir, touche « Ajouter l’aventure d’exemple » : La dette du
          passeur, quatre chapitres et deux fins.
        </p>

        <h3>Jouer une aventure</h3>
        <ol>
          <li>
            Touche <strong>Jouer</strong>, choisis tes héros (ou les prétirés de
            l’auteur), puis « Partir à l’aventure ».
          </li>
          <li>
            L’introduction et le premier chapitre s’affichent. Chaque annonce
            reste à l’écran jusqu’à « Continuer ».
          </li>
          <li>
            Joue avec tes badges, comme d’habitude. Quand l’aventure a préparé
            quelque chose, le badge le propose dans un cadre orange marqué ❖ :
            ses lieux au badge Lieu, ses personnages au badge Rencontre, ce
            qu’elle a caché au badge Trouvaille.
          </li>
          <li>
            Rien n’est montré d’avance : un lieu, un PNJ ou un indice apparaît
            quand son chapitre arrive, et son texte se révèle quand tu le
            badges.
          </li>
          <li>
            Sur l’accueil, la carte de l’aventure rappelle le chapitre et son
            objectif. Elle propose aussi les rencontres prêtes ici : 
            <strong>Combattre</strong> lance la mêlée.
          </li>
          <li>
            Certains chapitres s’enchaînent tout seuls (arriver dans un lieu,
            trouver un indice, gagner un combat). Sinon, touche 
            <strong>Objectif atteint</strong> et choisis ce qui s’est passé.
          </li>
          <li>
            Au dernier chapitre, « Terminer l’aventure » donne la dernière
            récompense et clôt la quête.
          </li>
        </ol>
        <p class="contexte">
          Les récompenses de chapitre (XP, pièces) arrivent quand tu le quittes.
          Le badge Mémoire rappelle où tu en es.
        </p>

        <h3>Écrire une aventure</h3>
        <p>
          <strong>Écrire une aventure</strong> ouvre l’Atelier. Tout
          s’enregistre au fil de la frappe : rien à retenir, rien à perdre. Cinq
          onglets :
        </p>
        <ul>
          <li>
            <strong>Présentation</strong> : titre, accroche (visible avant de
            jouer, sans rien dévoiler), niveau, introduction, objectif.
          </li>
          <li>
            <strong>Chapitres</strong> : ce qui se passe, l’objectif, les notes
            du MJ, la récompense. Puis les <strong>suites</strong> : « Quand… »,
            vers quel chapitre, et, si tu veux, « Tout seul, si… » un événement
            (arriver dans un lieu, rencontrer un PNJ, trouver un indice ou un
            trésor, gagner une rencontre). Un chapitre sans suite est une fin.
            Plusieurs suites, c’est un embranchement. <strong>Le voyage du
            chapitre</strong> : choisis l’un de tes voyages étoilés ; pendant ce
            chapitre, la Route le propose tout prêt (destination, terrain,
            distance).
          </li>
          <li>
            <strong>Carnets</strong> : lieux, PNJ, fils, indices, trésors,
            rencontres. Pour chacun, « Disponible » : dès le début ou à partir
            d’un chapitre, et souvent « Où ».
          </li>
          <li>
            <strong>Extras</strong> : des héros prétirés copiés de ta Compagnie,
            et tes cartes du monde, où tu épingles les lieux de l’aventure.
          </li>
          <li>
            <strong>Vérifier</strong> : l’app signale un chapitre que rien
            n’atteint, une suite qui mène nulle part, une aventure sans fin.
          </li>
        </ul>

        <h3>Partager</h3>
        <p>
          <strong>Partager</strong> crée un fichier <em>.questaria</em> à
          envoyer par AirDrop, Messages ou mail. Il emporte tout : chapitres,
          carnets, créatures maison, cartes et prétirés. De l’autre côté, 
          <strong>Recevoir une aventure</strong> l’ouvre et l’ajoute à la
          bibliothèque.
        </p>

        <h3>En MJ</h3>
        <p>
          <strong>Lire en MJ</strong> montre toute l’aventure : chapitres à
          venir, secrets, notes du MJ, fins possibles. Un avertissement protège
          ceux qui veulent garder la surprise. Pendant une partie, la carte de
          l’aventure sur l’accueil y mène aussi.
        </p>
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
            « Et la quête ? ».
          </li>
          <li>
            À l’<strong>Aube</strong> suivante, l’app demande « que fais-tu ce
            matin ? » : reprendre une quête en pause, ou en commencer une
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
        <p>Six onglets en haut, en icônes :</p>
        <ul>
          <li>
            <strong>⚜︎ Compagnie</strong> : tes héros. Création en 8 étapes, puis
            une fiche vivante : tout chiffre se touche et lance les dés. PV,
            repos, XP et passage de niveau s’y font.
            <p>
              <strong>Le genre</strong> : à l’étape « Qui est-ce ? », Féminin, Masculin
              ou Non précisé. La classe et l’espèce s’accordent (une Naine
              Magicienne, une Elfe Paladine) ; non précisé, elles gardent leur
              nom officiel. Les PNJ ont le même choix, sur leur fiche du carnet.
            </p>
            <p>
              <strong>Échanger des héros</strong> : sous la liste, « Exporter »
              propose de cocher les héros qui partent (ceux de la Compagnie le
              sont d’avance) et fait un fichier : la fiche entière, les XP
              gagnés et le portrait. Le journal et les quêtes restent ici.
              « Importer » ajoute les héros d’un tel fichier, au repos : ouvre
              une fiche et « Rappeler dans la Compagnie » pour partir avec eux.
              Importer deux fois le même fichier donne deux héros. Les sorts
              d’un univers voyagent avec le fichier de cet univers.
            </p>
          </li>
          <li>
            <strong>♞︎ Bestiaire</strong> : les créatures du SRD et les tiennes,
            rangées par univers. Le « + » à côté du nombre de créatures en crée
            une ; le générateur propose des rencontres à la mesure de tes héros.
            Le dé ⚄ tire une créature au hasard pour un FP, dans les univers
            cochés (le SRD seul par défaut) ; sur sa fiche, « Combat de quête »
            ou « Combat libre ».
            <p>
              <strong>Les univers</strong> : le bouton « Univers » liste les
              tiens, avec leurs créatures, leurs sorts et leurs objets magiques.
              Renomme-les, partage-les en fichier, efface-les, ou importe un
              univers reçu : QuestMonster, Héros &amp; Dragons, Dragons… Un
              fichier remplace ce qu’il apporte (ses créatures, ses sorts, ses
              objets magiques) et laisse le reste de l’univers en place. Tu peux
              choisir plusieurs fichiers d’un coup : l’app les liste, dit ceux
              qui existent déjà et ceux qui ne se lisent pas, puis « Tout
              importer » les fait entrer l’un après l’autre. Les héros et les
              objets magiques s’importent aussi à plusieurs fichiers.
            </p>
            <p>
              <strong>Les PV et dégâts fixes</strong> : à la saisie d’une
              créature, « — » comme nombre de dés donne des PV fixes (le bonus
              seul : « 40 PV ») ou une ligne de dégâts fixes (« 1 dégâts
              perforants »). C’est le cas des esprits que l’on convoque, dont
              les valeurs viennent du niveau du sort.
            </p>
            <p>
              <strong>Le portrait</strong> : en haut à droite de chaque fiche,
              un cadre doré attend sa photo. Touche l’appareil pour y mettre une
              photo : ta figurine, un croquis, la table de jeu, ce que tu veux,
              quand tu veux ; la photo est recadrée au carré. Touche le portrait
              pour le voir en grand, le changer ou le retirer. Dans la liste,
              une créature qui a son portrait porte son nom en orange. Les
              portraits partent dans ta sauvegarde.
            </p>
            <p>
              <strong>Les vidéos</strong> : le même appareil prend aussi une courte
              vidéo, partout où il y a un cadre (créatures, héros, PNJ, lieux,
              objets, haltes, événements, Actions, donjons, aventures, quêtes).
              Tu peux aussi en importer une depuis tes photos ou tes fichiers :
              MP4 ou MOV (ceux de l’iPhone, H.264 ou HEVC) se lisent partout ;
              sur ordinateur, le WebM passe aussi, et le MP4 en H.264 reste le
              plus sûr. Une longue vidéo convient : tu choisis où commencer.
              Choisis-en de 1 à 10 secondes ; elle devient muette et carrée, et
              anime le cadre : un portrait vivant. Sa première image sert de
              photo (Questadex, Songe). En grand, ses réglages : <em>Une fois</em>,{" "}
              <em>En boucle</em> ou <em>Boucle fondue</em>, où les dernières
              images se fondent dans les premières et la couture disparaît ;
              le curseur règle la durée du fondu (0,5 s d’office). Dans le
              Journal, un événement ou une Action qui a sa photo ou sa vidéo
              montre une vignette, animée ; touche-la pour l’agrandir.
            </p>
            <p>
              <strong>Mes notes</strong> : en bas de chaque fiche, celles du SRD
              comprises, une zone repliée t’attend. Note-y ce que tu sais de la
              créature, où ta compagnie l’a croisée, ce qui a marché contre elle.
              Ça s’enregistre tout seul ; vider le champ efface la note. Une
              fiche annotée ouvre ses notes d’elle-même. Les fiches de sorts et
              d’objets magiques ont le même carnet. Tes notes restent sur cet
              appareil et partent dans ta sauvegarde, jamais dans les univers
              que tu partages ; elles suivent la fiche dans les trois langues.
              Sous le texte, « ＋ Photo ou vidéo » ajoute un album à la note :
              tes photos, tes dessins, de courtes vidéos (1 à 10 secondes, en
              boucle fondue), jusqu’à 24. Touche une vignette pour l’agrandir,
              passer à la suivante ou la retirer ; le ✕ au coin de chaque vignette la retire d’un geste.
            </p>
            <p>
              <strong>Les catégories</strong> : sur la fiche, la couleur du nom
              dit la stature du monstre, comme la rareté d’une carte. Gris pour
              un commun (FP 0 à 1), vert peu commun (2 à 4), bleu rare (5 à 10),
              violet très rare (11 à 16), or légendaire (FP 17 et plus, ou doté
              d’actions légendaires).
            </p>
            <p>
              <strong>La liste, par lettres</strong> : les créatures sont
              rangées sous de grandes lettres (A, B, C… puis « # » pour les
              chiffres et les signes). Toutes sont fermées au départ ; touche
              une lettre pour l’ouvrir, et elle reste ouverte, même après avoir
              relancé l’app. Une recherche par le nom, ou une liste courte,
              s’affiche d’un coup. Le Bestiaire retient l’univers choisi et s’y
              rouvre ; au retour d’une fiche, on retrouve la liste là où on
              l’avait laissée.
            </p>
            <p>
              <strong>Fiche repliée</strong> : Traits, Actions et les sections
              suivantes sont fermées au départ ; touche un titre pour l’ouvrir.
              Le réglage « Fiches repliées » les garde ouvertes si tu préfères.
            </p>
            <p>
              <strong>À partir de…</strong> : à la création, sous l’univers,
              « Partir d’une créature existante » remplit tout d’après une
              créature du bestiaire (un Dragon rouge vénérable pour ton Smaug).
              Change le nom et ce que tu veux : l’original reste intact.
              Si la créature d’origine a une photo portrait, une vidéo, une
              note ou des photos et vidéos dans ses notes, l’encadré
              « Héritage » demande si tu veux en hériter : « Oui, l’héritage »
              copie ses notes complètes (texte, photos, vidéos) et sa photo
              portrait sur la nouvelle créature à l’enregistrement ; « Non, la
              fiche seule » ne reprend que la fiche. Ce sont des copies : l’une
              ne touche jamais l’autre.
            </p>
            <p>
              <strong>La description</strong> : à l’identité, sous l’alignement,
              un champ libre pour dire qui est la créature, d’où elle vient et
              comment la jouer (une ligne vide sépare deux paragraphes). Elle
              s’affiche en tête de fiche, au-dessus des Traits, et voyage avec
              l’univers dans son fichier. Les 330 créatures du SRD ont aussi la
              leur : le SRD n’en donne pas, alors Questaria les a écrites, dans
              les trois langues. Partir d’une créature garde sa description.
            </p>
          </li>
          <li>
            <strong>❖ Questadex</strong> : la collection de tes photos,
            créatures numérotées et albums (voir « Le Questadex »).
          </li>
          <li>
            <strong>✥ Atlas</strong> : toutes tes cartes, une porte par univers
            (voir « L’Atlas et les cartes »).
          </li>
          <li>
            <strong>Tes propres noms</strong> : quand tu crées un héros, un
            antagoniste ou une créature, l’étape des caractéristiques te demande
            « Renommer les caractéristiques et les compétences ? ». Garde les
            noms habituels, ou donne les tiens : trois lettres pour l’abrégé (MUS
            au lieu de For), le nom en entier (Muscle), et un nouveau nom pour
            chaque compétence que tu veux (Ombre au lieu de Discrétion). Seuls
            les noms changent : derrière, ce sont toujours la Force, la Dextérité…
            et les mêmes règles, les mêmes calculs, les mêmes jets. Un champ vide
            garde le nom habituel ; « Modifier » la fiche permet d’y revenir.
          </li>
          <li>
            <strong>⚜︎ Antagonistes</strong> : un ennemi unique qui revient
            (Auril, Smaug…). Le « + » du Bestiaire, puis « Un antagoniste »,
            offre deux voies : <em>comme un héros</em> (le même assistant, plus
            son univers et son FP ; « Combattre » le fait entrer en lice) ou
            <em>comme une créature</em> (un monstre, case « Antagoniste »
            cochée). Sur la fiche d’une créature, « En faire un antagoniste » en
            crée une copie à ton nom. Un monstre antagoniste entre seul en
            combat, jamais en « Smaug 2 », et{" "}
            <strong>garde ses blessures</strong>
            d’un combat à l’autre (sauf en combat libre) ; sa fiche montre ses
            PV, et « Rétablissement complet » les rend au maximum. Le tirage au hasard
            ne le propose jamais. Vaincu à 0 PV, il rapporte les PX de son FP. Dans la
            liste, les antagonistes ont leur section, « ⚜︎ Antagonistes », fermée
            comme les lettres : touche-la pour la déplier (une recherche par le nom
            l’ouvre d’office). Dedans, ils sont rangés par ordre alphabétique,
            héros et créatures mêlés, sous leurs propres lettres A, B, C… qui se
            déplient une à une, comme celles des créatures.
          </li>
          <li>
            <strong>✧ Sorts</strong> : le recueil des sorts. Sur la fiche d’un
            lanceur de sorts, choisis tes sorts puis lance-les : l’app compte
            les emplacements et la concentration. Quand un sort fait venir une
            créature (la monture d’outre-monde de l’Appel de destrier, l’esprit
            draconique…), son nom souligné dans le texte ouvre son profil de
            jeu : caractéristiques, actions, dés à lancer d’un toucher.
            <p>
              <strong>La liste, par lettres</strong> : comme au Bestiaire, les
              sorts sont rangés sous de grandes lettres, toutes fermées au
              départ ; une lettre ouverte le reste. Tous les sorts sont là, même
              un grimoire de mille. Une recherche par le nom, ou une liste
              courte, s’affiche d’un coup. Le recueil retient l’univers choisi,
              et au retour d’une fiche on retrouve la liste là où on l’avait
              laissée.
            </p>
            <p>
              <strong>Tes sorts</strong> : « + » puis « Un sort » en crée un,
              rangé dans un univers (« Dragons », « Héros & Dragons »…), comme
              les créatures. « Partir d’un sort existant » remplit tout d’après
              un autre ; sur la fiche d’un sort, « Créer un sort à partir de
              celui-ci » fait de même. Donne-lui ses dés (8d6 feu, +1d6 par
              niveau d’emplacement, des rayons, des soins…) : l’aperçu les
              montre à chaque niveau et les lance d’un toucher pendant que tu
              écris. Les tiens portent la pastille et le nom de leur univers ;
              les puces d’univers du recueil n’affichent que ceux du SRD, ou que
              ceux d’un livre : on voit d’un coup d’œil ce qu’il ajoute.
            </p>
            <p>
              <strong>Les dés d’un sort lancé</strong> : quand un héros lance un
              sort, son bouton montre les dés déjà calculés pour lui, selon
              l’emplacement choisi et son niveau. Deux modificateurs peuvent s’y
              ajouter, si le sort le dit : celui d’incantation (« 1d8 + 3
              soins » pour Soins), ou, pour un sort qui se manie comme une arme
              (Arme psychique), le meilleur de sa Force ou de sa Dextérité. Ce
              dernier a aussi son bouton d’Attaque : maîtrise + ce même
              modificateur. Les dés qui montent « tous les deux niveaux » (Lame
              de feu) sont respectés. Un sort sans dés connus se lance depuis
              son texte ; ajoute ton bonus au plateau, la règle d’or le permet
              toujours.
            </p>
            <p>
              <strong>Les héros</strong> apprennent les sorts du SRD seul par
              défaut ; au choix des sorts, touche la puce d’un univers pour
              ouvrir ses sorts à tes héros. Un sort se modifie ou s’efface
              depuis sa fiche ; effacé, il quitte les grimoires. Partager un
              univers emporte ses sorts avec ses créatures.
            </p>
            <p>
              <strong>Comme le Bestiaire</strong> : les puces d’univers filtrent
              le recueil, « Univers » ouvre le même écran que dans le Bestiaire
              (renommer, partager, importer, effacer), et « + » propose « Un
              sort » ou « Un livre de sorts (fichier) ». Un livre ajoute ses
              sorts à l’univers qu’il nomme, sans toucher à ses créatures ; un
              fichier de créatures, à l’inverse, laisse ses sorts en place.
              C’est ainsi qu’on ajoute des livres de connaissance à Questaria.
            </p>
          </li>
          <li>
            <strong>⚔︎ Combat</strong> : initiative, tours, PV de chacun. Les
            dégâts roulés s’appliquent d’un toucher ; à la fin, le combat se
            note au journal.
            <p>
              <strong>Hors combat aussi</strong> : sous un jet de dégâts ou de
              soins, « Hors combat : sur qui ? » propose les héros actifs
              de ta Compagnie. Le Paladin lance Soins depuis sa fiche, tu
              touches Safa, et ses PV remontent, même depuis 0. Un sort de soin
              arrive déjà en mode « soins ». Un piège ou une chute : lance
              les dés et pose les dégâts sur la victime.
            </p>
            <p>
              <strong>Les rounds</strong> : « Initiative de tous » trie la
              liste, puis « Commencer le round 1 » encadre le premier à jouer.{" "}
              <strong>Tour suivant</strong> passe au suivant (même s’il ne peut
              rien faire), saute les créatures à terre, garde les héros à terre
              (leurs jets contre la mort) et compte les rounds. Le combat noté
              au journal dit « en N rounds ».
            </p>
            <p>
              <strong>Les attaques</strong> : qu’il soit héros, monstre ou sort,
              chaque jet d’attaque propose ses <strong>Dégâts</strong> juste en
              dessous, doublés sur un coup critique. Ceux d’un monstre sont lus
              dans son texte, avec leur type (« 1d4 + 2 perforants »), et ceux
              qu’il annonce par « plus » s’y ajoutent. En combat, l’attaque d’un
              monstre est comparée à la CA des héros engagés : le plateau dit
              qui est touché (« Touche Lyra (CA 12) — pas Aldric (CA 17) ») et
              les Dégâts ne viennent que si au moins un héros l’est. Un 20
              naturel touche tout le monde, un 1 naturel personne. C’est à toi
              de savoir quel héros le monstre attaque : tu lances les dégâts,
              puis tu les appliques d’un toucher à la cible.
            </p>
            <p>
              <strong>La fiche d’un combattant</strong> : la barre du haut ouvre
              CE combattant-là (« Kobold 2 », pas les deux). Un bandeau en tête
              de sa fiche montre ses PV de l’instant, qui suivent chaque coup,
              avec − 5, − 1, + 1, + 5. Tombé à 0 PV, il est « ☠ Hors de
              combat », sur sa fiche comme dans la liste.
            </p>
            <p>
              <strong>Camps</strong> : « ⇄ Avec toi » fait d’une créature ou
              d’un antagoniste un allié ; il ne rapporte pas d’XP et n’en prend
              pas. <strong>Combat libre</strong> (case à cocher avant le premier
              combattant) : pour s’entraîner ou opposer deux monstres, camp ◆
              contre camp ◇. Rien n’est noté, et à la fin toutes les fiches
              reviennent comme avant (PV, sorts, ressources, concentration).
            </p>
            <p>
              <strong>Questamatique</strong> : le combat qui se joue tout
              seul (bouton à côté de « Initiative de tous »). Avant de lancer : qui
              joue tout seul (tout le monde par défaut ; décoche un héros pour
              le jouer toi-même), la règle d’or (de −5 à +5 aux jets
              d’attaque de chaque camp) et la vitesse. Puis une action par
              écran : le d20 qui roule, « 14 + 4 = 18 contre CA 16 », touché
              ou raté (20 naturel : critique, dés doublés ; 1 naturel : raté),
              les dés de dégâts et les PV qui tombent. Chacun vise en tacticien :
              il achève le plus blessé s’il le peut, sinon frappe au hasard
              parmi ceux qui tiennent debout, jamais un héros déjà à terre. Les
              créatures jouent les attaques de leur fiche (et leurs attaques
              multiples), les héros leurs armes (et l’Attaque supplémentaire) ;
              un héros qui a préparé Soins ou Mot de guérison relève d’abord un
              allié à terre, en dépensant un emplacement. Un héros à terre lance
              ses jets contre la mort. Lecture lente, normale ou rapide, pause,
              « Suivant » pour avancer à ton rythme, « Reprendre la main »
              pour revenir au suivi. Le combat s’arrête quand un héros tombe
              (continuer, reprendre la main ou fuir) et à ton tour si tu joues
              un héros. Tout compte comme à la main : PV sur les fiches, puis
              « Terminer et noter le combat » (XP au bilan) ; en combat
              libre, rien ne reste. Le combat libre s’y prête aussi pour un
              duel (deux dragons, un pari) : passe l’un des deux dans le camp ◆
              avec « ⇄ », lance, et la fin annonce le camp gagnant et qui
              tient encore debout.
            </p>
          </li>
          <li>
            <strong>§ Règles</strong> : le SRD dans la poche, PHB et DMG.
            Comment jouer, création de personnage, origines, dons, équipement,
            incantation, glossaire, boîte à outils du MJ (voyage, poisons,
            pièges, rencontres) et les objets magiques de A à Z. Une recherche
            sans accents, des marque-pages (☆) et des dés qui se lancent d’un
            toucher. Parmi les objets légendaires dorment deux objets que le SRD
            ne connaît pas, marqués ✦ Questaria : « Le carnet de Questaria » et
            « L’anneau de la Questaberge », la citadelle volante qu’on range dans
            un anneau, et qui traverse les longues distances un camp à la fois.
          </li>
          <li>
            <strong>Les objets magiques par univers</strong> : la liste se range
            comme le recueil de sorts, par lettres repliables, avec la recherche
            et la rareté. Le SRD (et ses objets ✦ Questaria) est la base ; en
            bas, « Ajouter des objets magiques (fichier) » importe ceux d’un
            livre dans son univers (le même que ses créatures et ses sorts), et
            une puce par univers apparaît en haut. Ces objets se cherchent avec
            la recherche des Règles, prennent un marque-page ☆, voyagent dans la
            sauvegarde et le partage de l’univers, et partent avec lui s’il est
            effacé. Dans la Compagnie, à l’étape Équipement, « Ajouter un objet
            magique » les propose, rangés par univers : l’objet arrive magique,
            harmonisé s’il le demande, avec ses bonus de CA et de JS pour
            l’Anneau et la Cape de protection.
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
    titre: "L’Atlas et les cartes",
    contenu: (
      <>
        <p>
          L’<strong>Atlas</strong> (Grimoire, onglet ✥, ou la tuile Atlas de
          l’accueil) range toutes tes cartes. Chaque univers est une porte :
          derrière, ses cartes, rangées par famille — Monde, Régions, Cités,
          Donjons, Plans, Autres. Comme pour les monstres et les sorts,
          l’univers est l’entrée de tout ce qui lui appartient.
        </p>
        <ul>
          <li>
            <strong>Ajouter une carte</strong> : ouvre la porte d’un univers,
            puis « Ajouter une carte ». Choisis son nom, sa famille et l’image
            dans Fichiers ou Photos ; elle reste dans le téléphone et s’ouvre
            hors ligne.
          </li>
          <li>
            <strong>Importer plusieurs cartes</strong> : sur le même écran,
            choisis l’univers et la famille, puis sélectionne toutes les images
            d’un coup. Chacune devient une carte nommée d’après son fichier
            (« 03_la-tour_du-mage.jpg » donne « 03 la tour du mage »), dans
            l’ordre des noms. Un compteur suit l’import ; une image illisible
            est signalée sans arrêter les autres. Tu renommes ensuite au besoin
            dans la fiche ⚙︎.
          </li>
          <li>
            <strong>Reprendre</strong> rouvre la carte de la quête suivie (ou la
            dernière regardée). Toucher une carte de l’Atlas l’ouvre en plein
            écran ; le bouton <strong>✥</strong> en haut à gauche ramène à la
            porte de son univers, et les puces passent d’une carte à l’autre du
            même univers.
          </li>
          <li>
            La <strong>fiche</strong> d’une carte (⚙︎) : nom, univers, famille,
            notes, et l’image à remplacer. Effacer une carte te laisse dans son
            univers : la carte suivante s’ouvre, ou, s’il n’en reste aucune, la
            porte de l’univers dans l’Atlas.
          </li>
          <li>
            Un doigt fait glisser, deux doigts zooment, deux touchers rapides
            zooment sur un point.
          </li>
          <li>
            <strong>L’habillage</strong> : la rose des vents en haut à droite,
            le cartouche en bas à gauche (nom, univers, et le compte « 3 / 5
            découverts »), l’échelle en bas à droite si la fiche donne la
            largeur réelle de la carte en kilomètres. Toucher le cartouche ouvre
            la légende. Le réglage « Habillage » des Réglages le retire pour
            voir la carte nue.
          </li>
          <li>
            <strong>Un repère à découvrir</strong> (Épingler, en tête de liste)
             : un endroit dont tu as entendu parler, pas encore dans ton carnet.
            Il apparaît en cercle doré ; touche-le puis « Découvert ! » quand la
            Compagnie y arrive. Un lieu jamais visité est grisé.
          </li>
          <li>
            <strong>L’exploration</strong> : chaque carte compte ses lieux
            visités et ses repères découverts ; l’Atlas fait le total par carte
            et par univers.
          </li>
          <li>
            <strong>⟿ Le tracé des voyages</strong> : un trait orange relie les
            lieux de la carte dans l’ordre où la quête suivie les a visités. Le
            bouton ⟿, en bas à gauche, le cache ou le montre.
          </li>
          <li>
            <strong>Les terres inconnues</strong> (fiche ⚙︎, coupées par défaut)
             : un vieux parchemin recouvre la carte et se lève autour des lieux
            visités, des repères découverts, du lieu du jour et le long du
            tracé. Décoche-les pour profiter de la carte entière.
          </li>
          <li>
            <strong>Épingler</strong> : choisis un lieu de ton carnet, puis
            touche la carte où il se trouve. Le bouton{" "}
            <strong>Sur la carte</strong> du badge Lieu fait la même chose pour
            le lieu où tu arrives.
          </li>
          <li>
            <strong>⚔ Les battlemaps</strong> : leur porte se tient à part, sous
            les univers. Ce sont tes cartes tactiques de combat, rangées par
            terrain (Neige, Forêt, Donjon…) ; l’import de plusieurs cartes y
            marche aussi. Ici, ni lieux ni voyages : des <strong>pions</strong>.
            « ⬤ Pion » en crée un : son nom (« Gobelin » déjà posé, le suivant
            devient « Gobelin 2 »), ce qui s’écrit dans la pastille (« G2 »,
            proposé tout seul), son camp (Héros bleu, Allié vert, Ennemi rouge,
            Neutre gris) et sa taille ; puis touche la carte pour le poser.
            Fais-le glisser du doigt pour le déplacer, la carte ne bouge pas.
            Toucher un pion montre son nom et sa fiche : À terre (grisé et
            barré), Debout, Modifier, Retirer. Dans la fiche ⚙︎, le nombre de
            cases en largeur donne aux pions leur vraie taille : Petit et Moyen
            une case, Grand 2 × 2, Très grand 3 × 3, Gigantesque 4 × 4 ; sans ce
            nombre, ce sont des pastilles lisibles à tout zoom. En bas, le
            compteur de <strong>rounds</strong> (− et +), et <strong>↺</strong>{" "}
            remet la carte en place : tous les pions retirés, retour au round 1,
            pour un nouveau combat. Tout reste enregistré : la battlemap
            retrouve ton combat là où tu l’as laissé. Elle n’est reliée à rien :
            c’est un tableau à toi, pas le combat de l’app.
            Sauf en mode grimoire, pendant un combat : là, elle peut devenir
            la battlemap du combat (voir Réglages → Mode grimoire).
          </li>
          <li>
            Le lieu du jour pulse en orange : <strong>◎ Ici</strong> te ramène
            dessus. Le badge Route a un bouton
            <strong> Voir la carte</strong> pour choisir ta destination.
          </li>
          <li>
            La sauvegarde garde tes cartes, leurs fiches, leurs vignettes et tes
            épingles, pas les grandes images (trop lourdes). Après une
            restauration sur un autre téléphone, l’app te demande de choisir
            l’image de nouveau.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "donjon",
    icone: "donjon",
    titre: "Le Donjon",
    contenu: (
      <>
        <p>
          La tuile <strong>Donjons</strong> de l’accueil ouvre un dungeon
          crawler à l’ancienne, en fil de fer vert (ou orange, au choix dans les
          Réglages) : le pendant numérique du plateau de Questaria. On avance
          case par case dans un labyrinthe, vu de face, comme dans les jeux des
          années 80.
        </p>
        <ul>
          <li>
            <strong>Se déplacer</strong> : ▲ avance, ▼ recule, ↶ et ↷ pivotent,
            ⇤ et ⇥ font un pas de côté. Ou glisse le doigt sur la vue (haut,
            bas, gauche, droite). Au clavier : les flèches, ou ZQSD.
          </li>
          <li>
            <strong>La position</strong> s’affiche juste au-dessus de la vue :
            « Pos 12/07 · Dir Nord » (avec « Niv 2 » s’il y a plusieurs
            niveaux), la colonne puis la ligne, comptées depuis 0 comme dans
            l’éditeur et le CSV. Le réglage « Afficher la position » la cache.
          </li>
          <li>
            <strong>La carte</strong> montre les cases déjà vues, les coffres
            (or) et l’escalier (bleu).
          </li>
          <li>
            <strong>Le dehors</strong> : un donjon peut aussi se jouer à ciel
            ouvert, ou mêler pierre et nature. Les haies dessinent des murs de
            verdure taillée, à mi-hauteur, au sommet arrondi ; les arbres (parfois morts, tout en
            branches), les rochers et l’eau, en dalles bleues au sol, barrent le passage sans
            cacher ce qui est derrière ; sous le ciel ouvert, on voit loin, même sans torche ; et là-haut, pas de plafond, mais des
            étoiles. Une entrée de caverne descend au niveau
            d’en dessous, comme un escalier. L’eau se traverse à la nage :
            Nager demande un jet d’Athlétisme DD 10 ; raté, le courant vous ramène sur la rive. Dans
            l’éditeur, ce sont six pinceaux de plus ; sur la carte, des
            couleurs à part.
          </li>
          <li>
            <strong>La météo</strong> : sous le ciel ouvert, il fait le temps
            du jour de ta quête (sans quête, celui de la saison). La pluie
            tombe, l’orage éclaire et gronde (si le son est activé), le vent
            emporte des feuilles, la neige blanchit le sol aux aspérités
            turquoise, le brouillard mange le lointain, la canicule fait
            trembler l’air. Elle voile la vue : 4 cases sous la pluie ou
            l’orage, 3 sous la neige, 2 dans le brouillard. Sous la neige,
            l’eau gèle : Traverser la glace demande un jet d’Acrobaties DD 10 ;
            raté, on revient sur la rive. Chaque météo a aussi son fond sonore,
            fabriqué sans aucun fichier : la pluie qui chuinte et crépite,
            l’orage qui roule, le vent par rafales, la neige qui étouffe tout,
            les gouttes dans le brouillard, les cigales de la canicule. Chaque
            météo se décoche dans les Réglages, et les sons aussi.
          </li>
          <li>
            <strong>Trois façons d’avoir un donjon</strong> : au hasard (petit,
            moyen ou grand, sous terre, en forêt, en labyrinthe de haies ou en
            ruines dans les bois, avec salles, coffres, pièges, escalier et, souvent,
            un passage secret vers un caveau) ; un fichier CSV au format du
            PicoCalc (0 couloir, 1 mur, et en plus 2 coffre, 3 piège, 4
            escalier, 5 entrée (une ou plusieurs), 6 échelle, 7 passage secret, et dehors 8 haie, 9 arbre, 10 rocher, 11 eau, 12 ciel ouvert, 13 entrée de caverne, 14 mur libre ;
            une ligne « --- » entre deux niveaux ; jusqu’à 100 × 100) ; ou
            dessiné sur une grille, case par case. « CSV » l’exporte dans ce
            même format : la géométrie seule, sans les déclencheurs, les lieux
            ni le peuplement (ils restent dans la sauvegarde). À celui qui
            l’importe de le peupler.
          </li>
          <li>
            <strong>Le marais</strong> (Bêta) : un style de donjon au hasard, petit ou moyen seulement. Une
            lisière d’arbres morts et de roseaux tout autour ; dedans, des chemins de terre ferme entre l’eau
            stagnante, les roseaux, quelques arbres et rochers. L’eau se traverse à la nage, comme ailleurs ;
            les roseaux et les arbres, jamais.
          </li>
          <li>
            <strong>🏔 Nature</strong> (Bêta) : la marche à la première personne dans un relief, comme le
            Horizon Engine du PicoCalc. Le relief est tiré au hasard à chaque nouveau donjon (petit, 65 × 65
            cases, 1,3 km ; ou grand, 129 × 129, 2,6 km), ou lu dans un fichier CSV de hauteurs (« Relief
            CSV » : des nombres de 0 à 255, n lignes de n valeurs, ou une valeur par ligne). On part du point A ;
            au loin, la tour du point B et son feu, qui se voit par-dessus les collines. La boussole, en haut,
            montre sa direction et sa distance ; « Carte » ouvre la petite carte du relief. On marche comme
            dans le donjon : ▲ ▼ un pas (20 m), ↶ ↷ un douzième de tour, ⇤ ⇥ un pas de côté ; un doigt gardé
            sur une flèche fait marcher sans s’arrêter (au clavier : les flèches, ZQSD ou WASD, A et E). L’eau,
            la roche des sommets et le bord du monde arrêtent. Le ciel suit l’heure du téléphone : le soleil,
            la lune, les étoiles. Les monstres errants surgissent deux fois moins souvent qu’en donjon. Le feu
            atteint, c’est noté au Journal. « CSV » exporte le relief.
          </li>
          <li>
            <strong>🎈 Le zeppelin</strong> (Bêta, 6.61) : en créant une Nature, on choisit 1 à 4 étages ; ils
            forment un seul grand pays, rangé en carré comme la mer (on passe de l’un à l’autre à pied, sans
            bord) ; avec trois étages, le quart restant est une mer intérieure. Un zeppelin des années folles est
            amarré près du point A : on le voit flotter au-dessus de l’herbe, et il est sur la carte. Marcher
            jusqu’à lui propose « Embarquer » : on le prend en main déjà en l’air, vers 100 m, vu de derrière
            (6.80.2). En vol, en 3D, vu de derrière : ↶ ↷ (gardés) le font virer,
            ▲ ▼ règlent les moteurs (12, 24, 40 km/h : on est là pour rêver), il suit le relief de haut. Glisser
            sur la vue fait tourner la caméra ; « Vue arrière » la ramène. « Se poser » le pose sur la terre
            ferme (ni l’eau ni les rochers) ; posé, « Décoller » ou « Débarquer » : on repart à pied, le zeppelin
            reste amarré là où on l’a laissé, et on le reprend quand on veut. Le ciel suit l’heure, la météo du
            jour vaut aussi là-haut (nuages, pluie, brume). La carte du pays, dessinée par l’appli comme une carte
            d’atlas (teintes d’altitude, relief ombré, neiges éternelles, courbes de niveau, forêts, rose des
            vents, cartouche, échelle), est dans l’Atlas et en plein écran (« Carte », zoom ×1, ×2, ×4) : on y
            voit le feu, le zeppelin et la Compagnie. Il faut WebGL.
          </li>
          <li>
            <strong>🛡️ La Compagnie en marche</strong> (6.62) : le Paladin, Safa et Vesper, en sprites animés (cinq images
            par pas), marchent lentement sur le bandeau du voyage, d’un bout à l’autre, ralentissent, se retournent
            et repartent, au rythme du parallaxe ; la nuit les assombrit. Au campement, ils se reposent. Dans la
            Nature, on les voit de dos au premier plan : ils marchent quand on marche. Réglages : « La Compagnie
            marche » (coché par défaut ; décoché, le paysage seul). Sur le zeppelin, « Aileron » peint une image
            de son choix sur chaque côté de l’aileron du haut (une image du téléphone ou une photo prise sur le
            moment, recadrée en rectangle au centre, cerclée d’or) ; « Retirer » rend la peinture d’origine.
          </li>
          <li>
            <strong>⚔ Vivanter un combat de quête</strong> (Bêta, 6.63) : un combat noté en quête garde maintenant la
            chronique de sa mêlée. Sur sa fiche de combat (à la fin, ou plus tard depuis le Journal), « Vivanter ce
            combat » en fait un combat vivant : chaque round, chaque coup, chaque soin, chaque coup manqué, chaque
            chute, puis l’issue. L’atelier s’ouvre (Dés · Songe · banc de montage) : on le parcourt temps par temps
            (◀ ▶, ou la frise), tranquillement, et l’on pose sur chacun ses séquences, ses photos, ses sous-titres ;
            tout est gardé à chaque geste. « Illustrer » rouvre l’atelier de n’importe quel combat vivant. Un combat
            sans chronique (noté à la main) n’a que son début et son issue. Réglages : « Le scroll de la page de
            garde » (décoché par défaut) rend le texte qui défile où Questaria dit bonjour ; sans lui, la page de
            garde nue.
          </li>
          <li>
            <strong>✨ Les effets du banc de montage</strong> (6.64) : chaque plan a une seule entrée « Effets », qui
            s’ouvre et se ferme (fermée, elle dit ceux qui sont allumés). On y combine : le <em>cinéma muet</em> (noir et
            blanc un peu sépia et contrasté, à 18 images par seconde : rayures verticales qui vivent et meurent,
            poussières, cheveux, grain, scintillement, l’image qui danse dans le projecteur, la vignette brûlée), le
            <em>noir et blanc</em>, le <em>Polaroïd</em> (noirs laiteux levés vers le bleu-vert, hautes lumières chaudes,
            contraste adouci, petit vignetage) et la <em>vignette</em>. Le HUB effect et le Démo Quest effect y sont
            aussi (l’un ou l’autre). Tout se voit à la projection comme dans le film exporté.
          </li>
          <li>
            <strong>Préparer des lieux à l’avance</strong> (6.65) : dans le Carnet de lieux, « Préparer un lieu » crée un
            lieu sans y être allé (nom, type, taille d’une île, eau, climat ; le reste dans sa fiche). Il est « jamais
            visité ». Au badge Route, tes lieux sont proposés sous la destination (ceux qui contiennent ce que tu tapes ;
            ✦ marque un lieu préparé) ; à l’arrivée, le badge Lieu le reconnaît : « Arrivée à …, pour la première fois ».
          </li>
          <li>
            <strong>Écran noir, boutons muets</strong> (6.65) : sur iPhone, Safari peut laisser tes données endormies sans
            le dire. Questaria vérifie maintenant qu’elles répondent, au démarrage, au retour dans l’app et au premier
            toucher après un moment ; sinon, il les rouvre, puis recharge la page (deux fois au plus). Si rien n’y fait,
            un message dit quoi faire. Et si l’app ne démarre pas du tout, un secours apparaît au bout de 10 secondes :
            « Relancer », ou « Réparer l’app », qui recharge ses fichiers sans jamais toucher à tes quêtes.
          </li>
          <li>
            <strong>Lieux achetables</strong> (6.66) : une case « Achetable » quand on crée un lieu (arrivée, ou
            préparation à l’avance) et dans sa fiche. Le carnet le marque « à vendre » ; sa fiche propose « ♛ La
            Compagnie l’achète » : il devient le sien (♛) et n’est plus à vendre.
          </li>
          <li>
            <strong>Interface épurée, complète ou à la carte</strong> (6.67) : dans les Réglages, « Interface ». Épurée,
            Questaria montre l’essentiel pour commencer : le journal et ses badges, les dés (avec l’Oracle et les Stats),
            la Compagnie, le Bestiaire, le Combat, les Règles, le Carnet de lieux et l’Atlas. Complète, elle montre tout.
            À la carte, chaque module se coche. Rien n’est jamais effacé, et un badge touché ouvre toujours son module.
            Une nouvelle installation démarre épurée ; une app qui a déjà des quêtes reste complète.
          </li>
          <li>
            <strong>Les voyages en Questaberge</strong> (6.68) : un lieu peut être une <em>planète</em>, avec son aspect
            (tellurique, océane, glacée, désertique, volcanique, luxuriante, gazeuse à anneaux). Vers une planète, la
            route part d’office « en Questaberge » (on peut aussi la choisir). Au départ, 12 secondes : la Compagnie
            monte à bord et le vaisseau s’arrache au sol. À l’arrivée (badge Lieu, « ma destination ») : 26 secondes vers
            la planète, 9 secondes dans la cabine, tout près des cadrans et de la verrière, puis 73 secondes de descente
            de profil dans le paysage du monde, et la Compagnie descend. Deux touchers sur l’écran, à tout moment : posés.
            Le grondement des réacteurs se règle dans les Réglages (Voyage) ; la mélodie suit celle du générique. Dans
            la fiche d’une planète, « ▶ Revoir l’atterrissage ».
          </li>
          <li>
            <strong>Le Garage</strong> (6.69) : une tuile de l’accueil (un module de l’interface à la carte). On y range ce
            qui va plus loin que le cheval et la barque : la Questaberge, le Zeppelin, l’Albatros (un bimoteur d’après-guerre),
            et ses propres véhicules, créés pas à pas comme une créature : identité (nom, famille, époque), profil du SRD
            (vitesse, équipage, passagers, cargaison, CA, PV, seuil de dégâts, coût), moteur (motorisation, carburant,
            autonomie, plafond, dès l’époque de la vapeur), armement (jets d’attaque et de dégâts à toucher), aperçu. Une
            photo par fiche. « Créer à partir de celui-ci » part d’un véhicule existant.
          </li>
          <li>
            <strong>Voyager</strong> (6.69) : au badge Route, le véhicule d’abord (les moyens d’antan, puis le Garage), puis
            « Pour où ? » : un lieu connu, ou un autre, qui se décidera à l’arrivée. Dans le Garage, « Voyager avec » ouvre
            la Route, véhicule déjà choisi (sans la Bêta ; avec elle, c’est le vrai voyage, en 6.111). Un vaisseau spatial à soi décolle et se pose comme la Questaberge, avec son nom.
          </li>
          <li>
            <strong>L’avion</strong> (6.70, Bêta avec la Nature) : dans une Nature, à côté du zeppelin amarré, l’Albatros
            attend au bout de sa piste, près du point A. « Monter à bord » : on le prend en main déjà en vol, quelques
            instants après la piste. ↶ ↷ le font virer (il penche), ▲ ▼ règlent sa croisière (180, 260 ou 320 km/h au
            compteur ; depuis la 6.80.2, il avance cinq fois moins vite sur la carte, pour avoir le temps de regarder et de
            jouer avec les caméras).
            « Se poser » : il descend en approche, tout droit ; sur une piste (un terrain plat, praticable et assez long),
            il touche, freine et s’arrête ; sinon, il remet les gaz. L’image de l’aileron se peint aussi sur sa dérive.
          </li>
          <li>
            <strong>En voyage</strong> (6.70) : avec un avion du Garage, la Route décolle (12 secondes : la Compagnie monte
            à bord, l’avion roule et s’élève) ; à l’arrivée (badge Lieu, « ma destination »), il descend vers la piste,
            touche dans la fumée des pneus, roule, s’arrête, et la Compagnie descend. Deux touchers sur l’écran : posés.
            Les deux cinématiques (Questaberge et avions) se règlent ensemble dans les Réglages (Voyage).
          </li>
          <li>
            <strong>Le zeppelin à vapeur</strong> (6.71) : le zeppelin existe en deux versions. Le moderne, et le
            steampunk pour les mondes de fantasy : une enveloppe de toile et de cuir rapiécée, cerclée de laiton, des
            empennages rouge sang, une coque de navire en bois pour nacelle, ses hublots dorés et deux cheminées de cuivre
            qui rougeoient. Dans une Nature, en montant à bord, on choisit lequel ; au Garage, chacun a sa fiche, et la
            Route propose les deux.
          </li>
          <li>
            <strong>Vidéos plus longues</strong> (6.71) : on garde maintenant de 1 à 10 secondes d’une prise (au lieu de 4),
            plus souple pour le banc de montage.
          </li>
          <li>
            <strong>Les bandes noires</strong> (6.72) : dans l’entrée « Effets » d’un plan, « Bandes noires » ouvre le plan
            en grand, sa vidéo qui joue. On tire un bord du doigt sur l’image (le plus proche de là où l’on touche), ou on
            affine au curseur, en pour cent : en haut, en bas, à gauche, à droite, chacune indépendante (jusqu’à 40 %).
            « Les mêmes sur tous les plans » les recopie partout. Elles se voient à la projection comme dans le film
            exporté, et se combinent avec les autres effets.
          </li>
          <li>
            <strong>Les grands donjons</strong> (6.73) : un CSV peut compter jusqu’à 24 niveaux de 160 × 160 cases. Dans
            « Modifier », l’outil « ⇵ Escalier lié » relie deux cases, sur le même niveau ou deux niveaux éloignés : on
            touche le départ, puis l’arrivée ; en jeu, on y monte ou descend directement. L’outil « ☠ Monstre posté » met
            une créature (et leur nombre) sur une case : on l’affronte en y entrant, une seule fois ; elle est cherchée
            d’abord dans l’univers du donjon. « Peupler » permet désormais de changer l’univers des monstres d’un donjon
            déjà créé ou importé. Liens et monstres postés voyagent dans le CSV exporté, sur des lignes « # lien » et
            « # poste ».
          </li>
          <li>
            <strong>Trois vaisseaux de plus</strong> (6.74). L’<strong>USS Questerprise</strong> : une grande soucoupe à la
            proue, et nos quatre réacteurs carrés derrière elle, deux sur un bloc en haut, deux au bout de leurs pylônes ; ils
            brûlent bleu. Il voyage de monde en monde comme la Questaberge (avec ses cinématiques), et se pilote au-dessus de
            la Nature : au mât d’amarrage, « Lequel prendre ? » le propose avec les deux zeppelins (jusqu’à 300 km/h). Le
            zeppelin steampunk devient le <strong>Questafière</strong>, avec son anneau-soleil de laiton porté par quatre bras,
            qui tourne autour de l’enveloppe. Le <strong>Questanilus</strong>, sous-marin d’après le Nautilus de Jules Verne,
            porte lui aussi son anneau : dans une Mer, « À la barre » fait choisir entre le galion et lui (à l’arrêt) ; en
            surface, il se mène comme le galion ; « Plonger avec le Questanilus » le fait s’enfoncer sous nos yeux, et l’on se
            retrouve au fond, derrière les baies du salon ; « Faire surface » le fait remonter. Chacun a sa cinématique de
            départ et d’arrivée en voyage (badge Route), et son bouton dans le Garage : « Voir le décollage », « Voir
            l’envol », « Voir la plongée ».
          </li>
          <li>
            <strong>Le terrain d’envol</strong> (6.75). En arrivant au mât d’amarrage ou au bout de la piste, un panneau
            propose le choix (6.80.2) : le dirigeable (‹ › pour changer de version : le Quest of Air, le Questafière,
            l’USS Questerprise…) ou l’avion. « Embarquer » : on le prend en main déjà en l’air, loin du relief.
            « Repartir à pied » les laisse là. Dans la Nature, plus de compagnie vue de dos : on y est à la première personne, comme dans un
            donjon.
          </li>
          <li>
            <strong>La caméra et l’altitude, en vol</strong> (6.76). Sous les commandes, deux boutons à deux sens. « ‹ 🎥 › »
            fait tourner la caméra autour de l’appareil, en douceur : on part de derrière (toucher le milieu y revient), et
            de chaque côté on a, dans l’ordre, au-dessus et en arrière, de flanc, de face et de loin, puis tout en bas, levée
            vers lui. « − 170 m + » règle l’altitude de croisière au-dessus du relief, par paliers (30 m pour les dirigeables,
            60 m pour l’avion) ; il y a un plancher (20 m pour les dirigeables, 15 m pour l’avion, au-dessus du sol, de l’eau ou des arbres, en 6.111) et un plafond. Au clavier :
            Page précédente et Page suivante. Et au campement, par vagues, on entend au loin un hibou (pour l’hibours).
          </li>
          <li>
            <strong>Le Quest of the Seas</strong> (6.77). Le navire pirate noir : trois mâts, des voiles noires ourlées de pâle
            et déchirées en bas par les batailles, une coque de goudron aux bordages gris délavés, deux rangées de canons
            qui sortent des sabords, la hune de vigie, une tête de mort à la proue aux yeux de braise, des fanaux rouges le
            long des bastingages, et le pavillon noir en tête de mât et à la poupe. Sur ses focs, les quatre carrés rouges
            de Questaria. Dans une Mer, « À la barre » le propose avec le galion et le Questanilus (à l’arrêt) : il se mène
            comme le galion, ses voiles se hissent une à une quand on force l’allure, et il fait route en temps réel, même
            quand on n’est pas là, sur une mer qui ne finit jamais. Il a sa fiche au Garage, et sa cinématique en voyage
            (badge Route) : au départ, il hisse ses voiles et prend le vent ; à l’arrivée, il sort de la brume et cargue
            sa toile. Au Garage : « Voir l’appareillage ».
          </li>
          <li>
            <strong>Trois appareils de plus</strong> (6.78). Le zeppelin moderne s’appelle désormais le{' '}
            <strong>Quest of Air</strong>. La <strong>Questagolfière</strong> est une montgolfière : seize fuseaux rouges
            et or, une ceinture bleu nuit où sont cousus nos quatre carrés rouges, la nacelle d’osier et son brûleur. Elle
            s’élève à la verticale et va où le vent la porte (au plus 25 km/h), sans hâte. Et deux corsaires de l’espace,
            en hommage au grand mangaka des pirates des étoiles, dessinés par nous : le <strong>Quest of the Stars</strong>{' '}
            (une longue coque à quille, un château arrière aux fenêtres d’ambre, une flèche, des ailes filetées de rouge
            sang, trois tuyères orange) et le <strong>Quest of Shadows</strong> (un grand croiseur noir en coin, ses
            tourelles, sa tour aux baies rouges, nos quatre tuyères carrées qui brûlent rouge). Au terrain d’envol, ‹ › les
            propose tous ; on les pilote au-dessus de la Nature (les corsaires filent comme l’USS Questerprise). Chacun a
            sa fiche au Garage et sa cinématique en voyage (badge Route).
          </li>
          <li>
            <strong>Le générateur de planètes</strong> (6.79). En créant (ou en modifiant) un lieu de type planète, la
            puce « ✨ Sur mesure » ouvre sa fenêtre : un globe tiré au hasard, qu’on renouvelle à volonté (« 🎲 Une autre
            », « ↶ La précédente »). On tire « n’importe quel monde » (des mers et des terres de toutes les couleurs, des
            glaces, des laves qui luisent, des géantes à bandes, des anneaux) ou d’après un aspect (ses couleurs changées,
            la mer qui monte ou descend, plus ou moins de nuages). « Garder cette planète » la donne au lieu : son petit
            globe s’affiche, et c’est elle qu’on voit à l’arrivée en Questaberge (son paysage est celui de l’aspect
            indiqué). Choisir un aspect ordinaire la retire.
          </li>
          <li>
            <strong>Les modèles 3D</strong> (6.80). Au Garage, la fiche d’un véhicule montre son modèle 3D, qui tourne (on
            le fait tourner du doigt). « ⬇ Exporter pour Blender (.glb) » le donne en fichier glTF, avec ses couleurs :
            Blender l’ouvre par Fichier → Importer → glTF. Sur un véhicule à soi, « ⬆ Importer un modèle 3D » prend un
            .glb (le mieux), un .gltf avec son .bin, ou un .obj avec son .mtl (sélectionnés ensemble) : les couleurs des
            matières et des sommets passent, pas les textures ; au-delà de 30 000 triangles, il est ramené à 30 000 ; il
            est centré et mis à la taille d’un vaisseau. « Tourner la proue » et « Redresser » le mettent dans le bon sens
            avant de le garder. Dans les cinématiques spatiales, il prend la place du vaisseau. Pour importer sur un
            véhicule d’origine, on en crée d’abord un à partir de lui.
          </li>
          <li>
            <strong>🪟 Les intérieurs</strong> (6.81). En vol dans la Nature (dirigeables, montgolfière, avion, vaisseaux) et à la
            barre (navires), « Intérieur » fait entrer à bord, à la première personne, pendant que le véhicule poursuit sa
            route. Cinq intérieurs steampunk, tout en bois, en laiton et en cuir : la gondole d’un dirigeable (le poste de
            pilotage, la verrière de proue, le salon, le fumoir, l’escalier en colimaçon et la galerie d’observation), la
            nacelle d’osier de la montgolfière (sous le brûleur et l’enveloppe), la cabine de l’avion (le poste, les
            fauteuils et leurs hublots, l’allée), le pont d’un navire (la barre, le gaillard d’avant, les pavois, le
            couronnement, la chambre du capitaine) et la passerelle d’un vaisseau (le fauteuil du capitaine, la barre, les
            postes, l’observatoire sous sa coupole). ‹ › passent d’un point de vue à l’autre ; ◀ ▲ ▼ ▶ (ou les flèches du
            clavier, ou le doigt sur la vue) tournent la tête. Par les fenêtres, le vrai paysage défile. La longue-vue
            grossit ×2, ×4 ou ×6 (− et + pour changer). « Quitter l’intérieur » ramène à la vue du pilotage.
          </li>
          <li>
            <strong>⛰ Les plateformes des hautes montagnes</strong> (6.82). Le zeppelin et la Questagolfière montent
            désormais jusqu’à 3 000 m d’altitude (au-delà de 800 m, + et − de l’altitude vont par paliers de 100 m ; ils
            montent plus vite pour les grands écarts). Sous la boussole, l’altitude au-dessus de la mer et la classe du
            moment : Sol, Basse, Moyenne, Haute ou Très haute montagne. « Se poser » envoie un rayon vers le bas : à moins de
            250 m du relief, on se pose sur le sol comme avant ; plus haut, un massif se régénère sous nous, à notre
            altitude : d’abord une plateforme plate et praticable, puis des sommets (de la roche et des neiges, certains
            plus hauts que nous) et des vallées qui se perdent dans la brume des hauteurs ; plus on vole haut, plus le
            paysage voit grand. On s’y pose, on peut débarquer et marcher sur le massif ; « Décoller » ramène au-dessus du
            pays, là où on l’avait quitté, à la même altitude. Le journal note chaque plateforme.
          </li>
          <li>
            <strong>🧗 Bivouac</strong> (6.83), en hommage au jeu d’Éric Escoffier. Posé sur une plateforme de montagne
            (6.82), l’ascension est déjà prête : « Ascension » l’ouvre. On choisit le premier de cordée (il lance les dés,
            les autres l’assurent : +1 par héros, jusqu’à +2) et le rythme (le temps réel, ou accéléré : une minute pour une
            heure). Puis : une marche et ses trois chemins (le raccourci des éboulis et son piège, le sentier des bêtes et sa
            rencontre, le long chemin tranquille qui repose) ; la pente, en 2 à 4 étapes ; une marche encore ; la paroi, à la
            verticale, en 2 à 5 étapes ; enfin le sommet, où une dalle cache l’entrée d’un donjon généré, plus dur sur les
            plus hautes montagnes. À chaque étape de grimpe, la montagne décide : un jet (Dextérité ou Athlétisme, au choix)
            en bas, les deux plus haut, des DD qui montent ; un bonus ou malus s’ajoute au jet. Un échec, c’est une glissade
            (1d6 par étape gravie, la moitié si la cordée retient ; raté de 10, on redescend d’une étape). Pendant les grimpes,
            des pièges (pierres, glace), jamais de monstres. Chaque étape prend du temps ; la nuit (de 20 h à 7 h), on monte
            la tente et l’on attend le jour. Entre les jets, le tableau : la montagne vue de vos yeux, vivante, où l’on tourne
            la tête et sort la longue-vue. « Revenir à la plateforme » laisse l’ascension en attente.
          </li>
          <li>
            <strong>🌌 L’espace</strong> (6.84). En vol à bord d’un vaisseau (l’USS Questerprise, le Quest of the Stars,
            le Quest of Shadows), « Partir dans l’espace » traverse nos nuages et nous voilà en orbite : les étoiles, la Voie
            lactée, notre étoile, et un système de 5 à 9 planètes, toujours le même pour un même donjon (telluriques,
            océanes, glacées, désertiques, volcaniques, luxuriantes, géantes gazeuses ; des lunes, des anneaux, des champs
            d’astéroïdes). On pilote librement (◀ ▶ virent, ▲ ▼ cabrent ou piquent, le doigt fait tourner la caméra), les
            gaz de 0 à 100 %, et la durée d’un voyage d’une planète à sa voisine, de 1 à 20 minutes (6.115 : de 1 minute à 8 h), selon l’humeur. On
            découvre un astre en s’en approchant : il devient un lieu de type planète (et le journal le note) ;
            « Destinations » met le cap sur un astre déjà découvert. Tout près, une fenêtre propose de se poser (jamais sur une géante
            gazeuse) : une plateforme sur un relief à ses couleurs, comme en montagne (6.82) ; on peut y débarquer, marcher,
            tenter l’ascension (6.83) ; « Décoller » ramène dans l’espace (6.117 : on la survole désormais, et 🌌 ramène dans l’espace). Sur notre monde, « Rentrer » nous ramène au-dessus
            du pays. L’intérieur et la longue-vue (6.81) marchent aussi dans l’espace.
          </li>
          <li>
            <strong>⤢ Plein écran</strong> (6.85) : les vues en 3D (à bord du zeppelin, de la montgolfière, de l’avion,
            d’un vaisseau, à la barre, dans l’espace, la marche en nature et en mer, les tableaux de Bivouac) ont, en bas à
            droite, un bouton qui les ouvre en plein écran, comme le bandeau du voyage. L’appareil continue sa route et le
            doigt tourne toujours la caméra ; ✕ (ou Échap) la remet à sa place. Une fenêtre qui s’ouvre (une rencontre,
            « Se poser ? ») la referme d’elle-même, pour qu’on la voie.
          </li>
          <li>
            <strong>♟️ Orbites</strong> (6.86) : un jeu de plateau pour se détendre en voyage, à bord du zeppelin (bouton « ♟️
            Orbites », dans un habit de bois et de laiton). Un plateau rond de trois orbites (le cœur, puis deux anneaux de
            douze cases), huit créatures tirées au hasard, quatre par camp, chacune avec son attaque, sa défense et son
            mouvement. À son tour, deux actions obligatoires : se déplacer de tout son mouvement, ou attaquer une voisine ;
            l’attaque se règle aux dés (mise à mort, poussée, contre-poussée, contre-mise à mort), et quand il ne reste qu’une
            créature de chaque côté, c’est jusqu’à la mort. Contre l’ordinateur, ou à deux sur le même téléphone ; les règles
            sont dans le jeu. Une règle de Questaria : vingt tours sans une mise à mort, et la partie est nulle.
          </li>
          <li>
            <strong>🌀 Les galaxies et l’hyperespace</strong> (6.87). Dans l’espace, le bouton « 🌀 Hyperespace » liste
            huit galaxies, toujours les mêmes pour un même donjon, rangées par distance : deux proches, deux distantes, deux
            lointaines, deux très lointaines. Le saut se vit en temps réel : 5, 10, 20 ou 30 minutes (pour rentrer, la
            distance d’où l’on vient) ; on file dans le tunnel de lumière, on peut sortir et revenir, le vaisseau poursuit sa
            course. Et pendant le voyage, Orbites vous attend, en hologrammes. À l’arrivée, une autre galaxie : son ciel, son
            étoile, son système de planètes à découvrir et où se poser ; au loin, la nôtre, petite tache pâle. Les astres
            découverts deviennent des lieux, comme chez nous ; pour rentrer sur notre monde, un saut vers « notre
            galaxie ».
          </li>
          <li>
            <strong>✶ Le vrai ciel</strong> (6.88), premier pas du module « Ciel et Météograph » de Quest and Dragon. Dans les
            vues en 3D (le zeppelin et l’avion, la mer à la barre, la marche en nature, les tableaux de Bivouac), levez la
            tête : le ciel est celui que vous verriez dehors à cet instant, à votre latitude. Les vraies étoiles (jusqu’à la
            magnitude 5, avec leurs couleurs), la lune à sa place et dans sa phase, les planètes, la Voie lactée ; les couleurs
            du jour suivent le vrai soleil (couchers tôt l’hiver, nuit noire quand il passe sous l’horizon de 18°). Les nuages,
            la pluie et la neige cachent les étoiles. Dans la fenêtre de la carte, « ✶ Le ciel » ouvre la carte du
            ciel de maintenant : le zénith au centre, l’horizon au bord, les constellations de Questaria tracées en or (le
            Chariot, l’Étoile du Guet, la Couronne Brisée, le Paladin) ; touchez-en une pour lire sa légende et son repère.
            Une case montre les tracés et noms réels des 88 constellations. Dans les Réglages, « Le ciel » : le vrai
            ciel (activé), et le lieu d’où l’on regarde (Paris par défaut, ou votre position). Au passage : la pluie et la neige
            tombent maintenant derrière les fenêtres des intérieurs, quand on marche, et ne changent plus d’une vue à l’autre.
            Données du ciel : d3-celestial, © 2015 Olaf Frohn (licence BSD-3-Clause), d’après Hipparcos et la IAU.
          </li>
          <li>
            <strong>🎈 Les appareils volants en mer</strong> (6.89). À l’escale, la chaloupe sur la grève, « 🎈 S’envoler »
            ouvre le terrain d’envol de l’île : le zeppelin (ou la montgolfière, un vaisseau) et l’avion, comme en nature. On
            survole la mer et ses îles, à leur vraie place et avec leur vraie forme ; le paysage se recentre sous l’appareil à
            mesure qu’on vole, et le tableau de bord indique l’île la plus proche (sa distance en milles et son cap). Se poser
            sur une île, c’est une escale, comme en bateau : le lieu du carnet, la prendre, la marquer sur la carte. Sur l’île
            du navire, « ⛵ Rejoindre le navire » ramène à la barre.
          </li>
          <li>
            <strong>🏕️ Le camp en 3D</strong> (6.90). Quand la Compagnie dort au camp, le bandeau du voyage en plein écran
            propose « 🏕️ Le camp en 3D » : le feu au milieu de son cercle de pierres, ses flammes qui dansent et ses
            braises qui montent, le chaudron sur son trépied, trois tentes en cercle qu’il éclaire de sa lumière vacillante,
            des billots pour s’asseoir, le bois rangé, la forêt alentour, et le vrai ciel au-dessus. La caméra tourne lentement
            autour du feu ; le doigt la fait tourner, monter ou descendre. Le sol suit le voyage (neige, sable, roche, herbe),
            et la météo du moment tombe sur le camp.
          </li>
          <li>
            <strong>🛰️ Les stations</strong> (6.91). Chaque système (le nôtre comme ceux des autres galaxies) a sa station de
            stationnement, en orbite près d’une planète : une grande roue habitée qui tourne lentement autour de son moyeu,
            ses fenêtres allumées, ses panneaux solaires, et un long mât d’amarrage balisé de feux. Elle figure dans les
            « Destinations ». À son approche, une fenêtre propose de s’amarrer : le vaisseau calcule sa trajectoire,
            s’approche tout seul et s’amarre au port, au bout du mât. Amarrés, la station sert de camp ; « Larguer les
            amarres » rend la main.
          </li>
          <li>
            <strong>✶ L’onglet Ciel et le Météograph</strong> (6.92), le module « Ciel et Météograph » de Quest and Dragon. Dans
            le Grimoire, l’onglet « ✶ Ciel » prend la place du Questadex (qui s’ouvre désormais en bas de l’onglet Quête).
            On y ouvre le ciel de ce soir, et on apprend les constellations de Questaria en reliant leurs vraies étoiles du
            doigt : d’abord avec le modèle, puis de mémoire, parmi les étoiles voisines ; les révisions reviennent à intervalles
            espacés (1, 3, 7, 14, 30 jours). Cinq paliers : Premier regard (le Chariot, l’Étoile du Guet), Les guides (la
            Couronne Brisée, le Paladin), La lune (sa phase ce soir), L’horloge du ciel (la hauteur de l’Étoile du Guet, votre
            latitude), Maître du ciel. Un héros de la Compagnie est le guide : il a l’avantage aux jets de Sagesse (Survie) pour
            s’orienter ou prévoir le temps, par ciel dégagé. Le Météograph se gagne par une quête : déclarez-le gagné, et ses
            fonctions s’éveillent palier après palier (le ciel étoilé, la lune et sa course, la prévision à une heure, puis à
            douze heures). Les progrès sont dans les Statistiques, page 3.
          </li>
          <li>
            <strong>🎈 La gondole du Questafière</strong> (6.93) : le Questafière a son intérieur à lui, tout en courbes et en
            verre. Des membrures cintrées, et entre elles de grandes vitres qui montent jusqu’au-dessus des épaules ; au-dessus,
            le ventre de l’enveloppe. À l’avant, une bulle de verre comme un cockpit, aux montants qui rayonnent d’un moyeu de
            laiton : on s’assoit dans le belvédère et l’on regarde le pays défiler sous ses pieds. À la poupe, un grand
            œil-de-bœuf. Le Quest of Air garde sa gondole, et le Questafière, dehors, ne change pas.
          </li>
          <li>
            <strong>🎻 La musique de l’amarrage</strong> (6.94) : dès que l’amarrage automatique à une station commence, la
            phase automatique se fait sur fond de musique classique, comme dans Elite. Par défaut, Le Printemps de Vivaldi
            (1725) : le ritornello d’ouverture, énoncé puis repris piano en écho, joué par un petit orchestre calculé dans l’app
            (violons, altos, violoncelles, clavecin) ; l’accord final tombe à quai. Dans les Réglages (Voyage), on peut choisir
            sa propre musique, un fichier audio gardé sur l’appareil, qui remplace Le Printemps et s’en va en fondu après
            l’arrivée, ou décocher la musique.
          </li>
          <li>
            <strong>🛰️ Une station par planète, et les Quatre Saisons</strong> (6.95) : chaque planète a désormais sa station en
            orbite, chacune avec son nom ; en vue d’une planète, on peut toujours s’amarrer et rester à quai aussi longtemps
            qu’on veut, la station servant de camp. Les stations des planètes découvertes apparaissent dans les Destinations.
            La musique de l’amarrage suit le monde que garde la station : l’Hiver de Vivaldi près des planètes glacées, l’Été
            près des chaudes (désertiques, luxuriantes), l’Automne près des volcaniques, le Printemps ailleurs.
          </li>
          <li>
            <strong>🏜 Désert</strong> (6.96, Bêta) : un nouveau donjon ouvert, comme la Nature, mais au désert. De grandes dunes
            tirées au hasard, aux crêtes sinueuses (un long versant au vent, un versant raide sous le vent, des couloirs plats
            entre elles), quelques inselbergs de roche, et pas une goutte d’eau. On part à pied d’un reg, une plaine de gravier
            où attendent la caravane, le dirigeable et l’avion, jusqu’au feu du point B. Tous les appareils volants y sont
            disponibles. Le désert a son propre climat (aride), une brume de chaleur couleur de sable, et sa carte dans
            l’Atlas. Deux tailles : petit (65 × 65 cases, 1,3 km) et moyen (129 × 129 cases, 2,6 km), sur un seul étage.
          </li>
          <li>
            <strong>📐 Les modèles 3D à leur taille réelle</strong> (6.97) : à l’import d’un modèle 3D, une case « Garder la taille
            réelle du fichier (en mètres) ». Cochée, le vaisseau garde la taille qu’il a dans Blender, au lieu d’être remis à la
            taille d’un véhicule (75 m) ; la fiche affiche sa longueur, à côté de celle de la Questaberge (97 m). Dans les
            cinématiques, la caméra recule d’autant pour le montrer en entier. Depuis la 6.112, pour une voiture ou un navire,
            la case est cochée d’office.
          </li>
          <li>
            <strong>🚪 L’intérieur de son vaisseau</strong> (6.98) : au Garage, sur la fiche d’un vaisseau à soi, sous son modèle 3D,
            un « Intérieur 3D » à importer à part : un second fichier (.glb, .gltf ou .obj), fait dans Blender en mètres, la
            proue vers l’avant. Chaque caméra du fichier devient un point de vue, avec son nom ; une matière transparente fait une
            vitre, par où l’on voit l’espace (des étoiles, un soleil, une planète, qui tournent avec la tête) ; une matière
            émissive brille d’elle-même (écrans, voyants, plafonniers). « Visiter l’intérieur » : ‹ › d’un point de vue à
            l’autre, le doigt ou les flèches pour tourner la tête, la longue-vue, le plein écran. Jusqu’à 60 000 triangles. Le
            vaisseau, on le bichonne : dehors comme dedans.
          </li>
          <li>
            <strong>🛸 Son propre vaisseau, aux commandes</strong> (6.99) : au terrain d’envol, après l’USS Questerprise et les
            deux corsaires, ‹ › propose les vaisseaux du Garage qui ont un modèle 3D (famille spatiale). On l’embarque, il
            décolle, vole et se pose comme l’USS Questerprise, à sa taille (la caméra recule ou s’approche d’autant), puis
            « Partir dans l’espace » : on l’y pilote, de dos, jusqu’aux stations et aux planètes. S’il a un intérieur importé,
            « Intérieur » y fait monter, en vol comme dans l’espace ; sinon, le bouton n’apparaît pas.
          </li>
          <li>
            <strong>♟️ Orbites partout</strong> (6.99.1) : le jeu n’est plus réservé au zeppelin. On le sort dans tous les
            appareils (dirigeables, montgolfière, avion), à la barre du navire, et dans l’espace à tout moment, pas seulement
            pendant les sauts : en bois et laiton, ou en hologrammes à bord des vaisseaux.
          </li>
          <li>
            <strong>Réacteurs qui luisent (6.100) :</strong> dans un modèle 3D importé, les matières émissives (réglées dans Blender avec une émission) luisent désormais d'elles-mêmes, et les halos des réacteurs naissent sur elles, de leur couleur, au décollage, à l'atterrissage et à l'approche des stations. Sans matière émissive, rien ne change : un halo au milieu de la poupe.
          </li>
          <li>
            <strong>Voyage en temps réel (6.101, Bêta) :</strong> une option des Réglages, dans Voyage. Au départ, sur la Route, on donne une durée réelle (des heures et des minutes) : le voyage dure vraiment ce temps-là, sur l'horloge de l'appareil. Le bandeau montre alors le véhicule du Garage à la place de la Compagnie : le navire sur l'eau, l'appareil dans le ciel, le vaisseau dans l'espace étoilé, avec l'heure d'arrivée. À l'arrivée, il se pose et attend. Le temps de jeu, lui, suit ses règles habituelles. Les voyages à pied, à cheval, en chariot gardent la Compagnie qui marche.
          </li>
          <li>
            <strong>Vaisseaux autonomes (6.102) :</strong> au Garage, un vaisseau spatial à soi, avec son modèle 3D, peut être déclaré « autonome ». Il vit alors sa vie dans l'espace : on peut le croiser près des stations, où il croise lentement, toujours aux mêmes endroits d'un même système (trois systèmes sur quatre), à sa taille réelle. Jamais de combat : une rencontre, pour peupler les univers.
          </li>
          <li>
            <strong>Le donjon Espace (6.103, Bêta) :</strong> une nouvelle carte parmi les donjons : l'espace infini. On choisit son vaisseau (ceux d'origine, ou les siens du Garage), puis on part amarré à une station d'un premier système. On va de planète en planète, on peut se poser à leur surface. Au bord du système, ou quand on veut (bouton « Saut »), un saut dans l'hyperespace de 3, 7, 20 ou 30 minutes réelles mène vers un système inconnu, de quatre à sept planètes ; le saut continue même si l'on quitte l'app. La « Carte de l'espace » garde les systèmes visités, reliés par nos sauts : toucher un système montre ses planètes (inconnues tant qu'on ne les a pas approchées, marquées quand on s'y est posé), et l'on peut y retourner. À quai, on peut changer de vaisseau. Les donjons Nature ne changent pas.
          </li>
          <li>
            <strong>La caméra cinéma (6.104) :</strong> dans l'espace et en vol (dirigeable, avion, vaisseaux), la vue de l'extérieur commence en caméra cinématique, contemplative : un plan large, de loin, puis des plans au hasard à 2, 4 ou 6 fois la distance habituelle et des orbites proches, qui tournent lentement autour de l'appareil et glissent l'un vers l'autre, en boucle. Elle s'arrête quand on glisse le doigt sur la vue, qu'on choisit un angle de caméra ou qu'on monte à bord ; le bouton « 🎬 Cinéma » la relance.
          </li>
          <li>
            <strong>Le duel spatial (6.105, Bêta) :</strong> dans l'esprit des livres-jeux de duel aérien, deux chasseurs face à face (carte « ⚔️ Duel spatial » de la liste des donjons). À chaque tour, chaque pilote choisit en secret une manœuvre parmi vingt-six (lentes, de croisière, rapides : virages, glissades, voltes, Immelmann, looping, tonneaux…), chacune avec sa lettre. Les deux se jouent en même temps dans un vrai espace en 3D : on les regarde voler, puis on découvre la nouvelle position depuis son cockpit (portée, où est l'autre, comment on le voit), ou de l'extérieur, derrière son chasseur. Qui a l'autre dans son viseur tire : 4 dégâts à courte portée, 2 à moyenne, 1 à longue, plus ou moins selon les manœuvres ; si les deux tirent, le plus précis tire le premier. Deux profils : le chasseur à boucliers (robuste mais tenu par l'inertie) et l'intercepteur (sans bouclier, plus vif, il esquive mieux). Celui qui en a un autre dans sa queue le force à annoncer sa prochaine direction. Perdus de vue, chacun cherche le combat ou fuit. On joue contre l'ordinateur (pilote débutant ou as), à deux sur un téléphone qu'on se passe, ou chacun sur le sien : on s'annonce alors ses lettres, et les deux téléphones calculent le même combat. Chacun vole avec les vaisseaux 3D de son Garage, ou avec la Flèche et la Guêpe.
          </li>
          <li>
            <strong>Le duel aérien (6.106, Bêta) :</strong> le duel se joue aussi dans le ciel, retour aux sources des livres-jeux. Au réglage, choisissez le décor : l'espace ou le ciel. Dans le ciel, on vole au-dessus d'une mer de nuages percée de trouées sur la campagne, sous le soleil, avec des balles traçantes ; les règles, les vingt-six manœuvres et les trois façons de jouer sont les mêmes. Deux avions d'origine sont fournis, le Biplan et le Triplan, et chacun peut voler avec les avions et vaisseaux 3D de son Garage (les siens d'abord). Les profils s'appellent alors chasseur robuste (avec un blindage) et chasseur agile.
          </li>
          <li>
            <strong>Les bruits des avions (6.107) :</strong> au Garage, un avion a maintenant sa propulsion, à choisir à la première étape de sa fiche : hélice, réaction ou supersonique (sans choix, c'est l'hélice). Elle lui donne ses bruits, fabriqués sans fichier : le ronronnement par coups d'un moteur à pistons et le souffle de l'hélice ; le grand souffle et le sifflement d'un réacteur ; le grondement grave et les craquements de la postcombustion d'un supersonique. Dans le duel aérien, on entend son moteur et celui de l'adversaire (selon la distance), qui accélèrent ou ralentissent avec la manœuvre, puis les rafales (mitrailleuses pour l'hélice, canon pour la réaction) et les coups au but ; dans l'espace, les lasers. Le bouton « 🔊 Son » coupe ou rend le son du duel. En vol, l'avion d'origine fait entendre son moteur, qui suit sa vitesse.
          </li>
          <li>
            <strong>Changer d'appareil en route (6.108) :</strong> en vol, le bouton « 🔄 Changer d'appareil » remplace ce qu'on pilote par un autre du même type, sur place, à la même altitude : les dirigeables entre eux (le moderne, le Questafière, la Questagolfière), les vaisseaux entre eux (avec ceux du Garage), les avions entre eux. Dans l'espace, « 🔄 Changer de vaisseau » fait de même, partout et plus seulement à quai. Et les avions du Garage qui ont un modèle 3D volent enfin : on les choisit au terrain d'envol avec ‹ ›, à côté de l'avion d'origine, ou en route ; ils volent comme lui, à leur taille, avec leur intérieur importé et le bruit de leur propulsion. En mer, on change déjà de navire à l'arrêt, à la barre.
          </li>
          <li>
            <strong>Tous les véhicules du Garage se pilotent (6.109) :</strong> un véhicule ajouté au Garage avec son modèle 3D se pilote désormais, quelle que soit sa famille. Les <strong>dirigeables</strong> se prennent au terrain d'envol avec ‹ › (avant les vaisseaux) et volent comme le dirigeable. Les <strong>navires</strong> se prennent à la barre, à l'arrêt, dans la liste des navires : ils naviguent comme le galion, sans voiles ni pavillon, avec leur intérieur importé. Les <strong>véhicules terrestres</strong> se conduisent sur la Nature : à pied, « 🚙 Prendre le volant », puis ↶ ↷ (le doigt gardé) pour tourner et ▲ ▼ pour l'allure (marche arrière, arrêt, 15, 40, 80 km/h) ; le véhicule suit le relief, l'eau et la roche l'arrêtent, on entend son moteur ; « Changer de véhicule » en prend un autre sur place, « Descendre » remet à pied là où on s'est garé. Avec les avions et les vaisseaux (6.108), plus aucune famille n'est laissée au Garage.
          </li>
          <li>
            <strong>À l'intérieur au volant, et de vrais arbres (6.110) :</strong> au volant d'un véhicule du Garage qui a son intérieur importé, « 🚪 Intérieur » vous assoit dedans pendant qu'il roule : on regarde autour de soi du doigt, la route défile par les vitres ; « Quitter l’intérieur » revient à la vue de dehors. Sur la Nature, les forêts changent : de loin, ce sont toujours des cônes légers, mais les arbres proches de vous prennent leur vraie forme, en trois essences (quatre depuis la 6.116, avec le sapin enneigé des hauteurs) (des sapins sur les hauteurs, des feuillus plus bas, et çà et là un érable doré), chacun tourné et teinté à sa façon. Ces arbres viennent du pack « Low-poly foliage » d'EugeneKiver, offert au domaine public (CC0).
          </li>
          <li>
            <strong>Le vrai voyage (6.111, Bêta) :</strong> dans le Garage, la fiche d'un véhicule propose désormais « 🧭 Voyager » : on choisit où aller (la campagne, les montagnes, le désert ; la mer pour un navire ; l'espace pour un vaisseau) et pour combien de temps, en temps réel (30 min, 1 h, 2 h, 4 h, 8 h ou sans limite), puis « Partir ». On est aussitôt à bord, sans donjon à créer : l'avion au bout de sa piste, le dirigeable amarré, le véhicule au volant ; en montagne, on part en vol. Le monde ne s'arrête plus : juste avant le bord d'un pays (plus de 5 km de côté), un autre du même terrain s'ouvre et l'on y continue sur sa lancée, à la même allure et à la même hauteur ; en voiture, arrêté par une côte près du bord, on passe aussi au suivant. Sous la vue, le temps de voyage, le numéro du pays et ce qui reste ; « 🏁 Terminer le voyage » quand on veut. À la fin de la durée, un rappel : continuer encore autant, ou terminer ; le Journal note le départ et la fin. « Sortir » ramène au Garage, d'où l'on reprend le voyage là où on l'a laissé. Et l'on vole enfin au ras : jusqu'à 15 m en avion (20 m en dirigeable), au-dessus du sol, de l'eau ou de la cime des arbres, dans toute la Nature. Sans la Bêta, « Voyager avec » ouvre toujours le badge Route.
          </li>
          <li>
            <strong>Des voitures et des navires qui ont fière allure, et des voiles à hisser (6.112) :</strong> les modèles 3D importés gardent leur ombrage lisse quand le fichier le donne (les carrosseries et les coques ne sont plus en facettes), et les arêtes vives restent vives. À la barre d'un navire importé, la caméra recule et monte avec sa taille : on ne se retrouve plus collé à sa poupe (c'était ce qui faisait croire à une coque trouée). Ses voiles, si le fichier en a, se hissent avec l'allure, comme celles du galion : ▲ les monte, ordre par ordre (les basses voiles et le foc, puis les huniers), ▼ les redescend, et les voiles serrées sur leurs vergues disparaissent quand on les déploie. Dans Blender, il suffit de nommer les objets « Voile.1… », « Voile.2… » (déployées) et « Ferlee.1… » (serrées), le chiffre étant l'allure où elles se hissent ; au Garage, l'aperçu montre le navire au mouillage. Au volant, la caméra suit le véhicule de plus près et plus bas, à son échelle, et le véhicule est bien trouvé dès le départ (il n'était parfois pas encore chargé, et la caméra se retrouvait dedans) ; on ne roule plus dans l'eau peu profonde, et le véhicule attend toujours sur la terre ferme.
          </li>
          <li>
            <strong>Une interface de vol plus claire (6.113) :</strong> en vol, la caméra n'affiche plus le nom de son angle : « ‹ 🎥 › », les deux flèches tournent autour de l'appareil, l'icône ramène derrière lui ; le bouton du cinéma n'est plus que 🎬. Les options du dessous ne gardent que leurs icônes (🪟 l'intérieur, 🔄 changer d'appareil, 🗺️ la carte, ♟️ Orbites, 🎨 l'aileron) : elles parlent d'elles-mêmes. Et un nouveau bouton 🔍 rapproche la caméra de moitié en vue de dehors, en douceur, pour profiter des appareils sans passer en plein écran ; le toucher de nouveau la ramène. Depuis la 6.113.1, c'est pareil dans l'espace (la caméra « ‹ 🎥 › », 🎬 et 🔍 sous les gaz, les options en icônes seules, une fois les amarres larguées), et les options en voiture et à la barre ne gardent plus que leurs icônes elles aussi.
          </li>
          <li>
            <strong>Le voyage continue sans toi (6.114, Bêta) :</strong> un vrai voyage se vit désormais en temps réel, même quand tu n'es pas devant Questaria. L'app fermée, un autre écran ouvert ou l'iPhone verrouillé (la batterie est épargnée), le véhicule poursuit sa route : l'avion, le dirigeable et la voiture tout droit à leur allure, de pays en pays (la voiture retrouve un endroit où rouler) ; le navire avec le vent ; le vaisseau à ses gaz, vers l'astre ou la station visés par le pilote automatique (🧭 Destinations, gardé lui aussi), où il s'arrête (en orbite autour de l'astre, depuis la 6.115), prêt à se poser ou à s'amarrer, et en découvrant les astres croisés. Au retour (« Reprendre le voyage » au Garage, ou en rallumant l'iPhone), tout est à jour : la position, le temps de voyage, le numéro du pays, et un message dit combien de temps tu étais parti. Avec une durée choisie, le véhicule ne va pas au-delà : il attend au bout, avec le rappel. Amarré ou à l'arrêt, il reste où il est. Exemple : une planète à 18 minutes, une course de 15 minutes ; tu reviens, il te reste 3 minutes pour arriver et te poser.
          </li>
          <li>
            <strong>En orbite, et le temps du voyage jusqu'à 8 h (6.115) :</strong> dans l'espace, le pilote automatique (🧭 Destinations) ne s'arrête plus au ras de l'astre visé : arrivé, le vaisseau se met en orbite autour de lui et en fait le tour, en t'attendant, avec la proposition de te poser. Il y reste tant que l'astre est visé et les gaz ouverts ; une flèche, une autre destination ou les gaz à zéro l'en font sortir. Absent, tu le retrouves en orbite, là où il en est de ses tours, et le message le dit. Et le réglage ⏱ (le temps d'une planète à sa voisine) va maintenant de 1 à 30 minutes, minute par minute, puis de 1 h à 8 h, heure par heure : en temps réel, même l'app fermée, on allonge ou on raccourcit le voyage selon ses envies.
          </li>
          <li>
            <strong>Des sapins enneigés sur les hauteurs (6.116) :</strong> dans la Nature, les forêts montent maintenant plus haut, jusque sous les neiges éternelles, et tout en haut poussent des sapins enneigés : étroits, en étages tombants, la neige sur les branches et les aiguilles presque noires dessous. De loin, ils paraissent givrés ; de près, ils prennent leur forme. On les voit surtout en montagne, en voyage ou en vol. Ils sont refaits d'après les sapins sous la neige de « Mountain Valley with Clouds » de BMF (Blend Swap n° 60293), offert au domaine public (CC0).
          </li>
          <li>
            <strong>Explorer les planètes, rouler sur les routes (6.117, Bêta) :</strong> sur une planète où l'on s'est posé, on peut maintenant remonter dans son vaisseau (au terrain d'envol, à côté de lui, après être parti à pied) et décoller pour la survoler, comme dans la Nature : on va où l'on veut, et, juste avant le bord, la région voisine s'ouvre (toujours la même pour la même place), à l'infini. On se pose où l'on veut ; 🌌 « Partir dans l'espace » ramène en orbite. Et en vrai voyage en voiture ou en camion, on roule sur une route qui traverse chaque pays et reprend dans le suivant, sans fin : l'autoroute en campagne (deux fois deux voies, le terre-plein, les glissières, jusqu'à 130 km/h), la route de col en montagne (étroite, en lacets, ses bornes blanches, 90 km/h) et la longue route droite au désert. Le véhicule suit la route de lui-même (on ne règle que la vitesse, et cela marche aussi depuis l'intérieur, ou l'app fermée) ; 🛣️ ou les flèches pour tenir le volant, 🛣️ de nouveau, près de la route, pour qu'il la reprenne.
          </li>
          <li>
            <strong>La météo locale (6.118, Réglages → Météo).</strong> Au choix : la météo de ta quête, ou le temps qu’il fait vraiment là où tu es (le lieu du ciel, dans les Réglages). En locale, Questaria la relève toutes les 5 minutes tant que l’app est ouverte, et à chaque retour. Elle s’affiche dans les bandeaux (📍) et fait le ciel des voyages en voiture et en camion : nuages, brume, pluie ou neige sur le pare-brise. Sans réseau, la dernière météo relevée reste.
          </li>
          <li>
            <strong>Les phares (6.119, en voiture et en camion).</strong> Le bouton 💡 allume et éteint les phares. Ils éclairent la route devant toi sur une centaine de mètres, et bien mieux la nuit. Si ton modèle 3D a des parties lumineuses (des phares, des feux arrière), elles s’allument et s’éteignent avec ce bouton.
          </li>
          <li>
            <strong>L’hyperespace, de derrière ton vaisseau (6.120).</strong> Pendant le saut, on voit son vaisseau filer dans le tunnel de lumière, de derrière et un peu de haut ; le doigt peut toujours tourner autour de lui. Le bouton 🪟 reste là : sur la passerelle, on voit l’hyperespace par les vitres.
          </li>
          <li>
            <strong>Le donjon Montagne (6.121, Bêta).</strong> Une nouvelle carte parmi les donjons : une seule grande montagne, d’un tenant, des plaines jusqu’aux crêtes et au sommet. On choisit la durée de la montée (1, 3, 6 ou 10 heures de marche réelle ; plus lente de 20 % dans le dernier tiers) et le mode : Enchanteresse (rien que la beauté, ni fatigue ni danger) ou Aventure (la fatigue, et des dangers où choisir la voie prudente ou la hardie). On marche à la première personne : ▲ ▼ et ↶ ↷ le doigt gardé, le doigt sur la vue pour regarder autour ; 🥾 suit le sentier de soi-même (vers le sommet, ou vers la vallée si l’on s’est retourné). On traverse la plaine, la forêt, les alpages, les pierriers, les neiges et la crête ; les bêtes des montagnes passent. ⛺ plante la tente où l’on veut (on y reprend des forces en Aventure, même l’app fermée) ; 🔦 allume la frontale. La montagne a sa propre météo, qui change toutes les demi-heures, en mieux ou en pire, et que l’altitude transforme : le froid, le vent, la pluie qui tourne à la neige, les nuages qu’on traverse, et la mer de nuages quand on les domine. Au sommet : le panorama, un cairn et l’ascension au journal, et l’entrée d’un donjon.
          </li>
          <li>
            <strong>La carte de l’espace à deux niveaux (6.122).</strong> Le bouton 🗺 ouvre la carte des systèmes ; touché une deuxième fois, il montre le système vu de haut : l’étoile au centre, les orbites, chaque planète à sa place (avec ses anneaux, ses lunes, ses stations), un « ? » pour celles qu’on n’a pas encore découvertes, et nous. Toucher une planète du système où l’on est y met le cap (même une inconnue). Un troisième toucher referme la carte. Et les planètes claires (les déserts, les banquises) ne tournent plus au disque blanc sans relief quand le soleil les éclaire en plein.
          </li>
          <li>
            <strong>Le duel naval (6.123, Bêta).</strong> Dans les duels, un troisième décor : 🌊 la mer. Le même jeu que le duel aérien (vingt-six manœuvres secrètes, jouées en même temps, contre l’ordinateur, à deux sur un téléphone ou chacun sur le sien), mais avec des navires : le galion, le Questacorsaire, ou les siens du Garage. Un vaisseau de ligne (lourd, deux ponts de canons, des renforts de chêne que les charpentiers refont) ou une frégate (vive, elle esquive). On tire par les flancs : la batterie de bâbord ou de tribord fait feu quand l’autre passe par le travers, puis recharge un tour (🟢 chargée, ⏳ en rechargement). Le vent tourne au fil des tours : largue, on file ; vent debout, on se traîne. Prendre l’autre en enfilade (par l’avant ou l’arrière) ajoute deux dégâts. Trois vues : derrière son navire, sur le pont, et la carte du ciel (les angles de tir, les portées, le vent). La canonnade gronde, la fumée dérive, les boulets perdus lèvent des gerbes.
          </li>
          <li>
            <strong>Notre ciel, partout dehors (6.124).</strong> Le vrai ciel des Réglages (le soleil à sa place, la nuit nos étoiles, nos constellations, la lune et sa phase) est maintenant aussi dans le duel naval (à l’heure qu’il est : un combat de nuit se livre sous les étoiles), dans les traversées du Questacorsaire et du Questanilus (à l’heure de leur scène) et dans le duel spatial (nos étoiles, toute la sphère, à la place des étoiles inventées). Il y était déjà à la barre, au volant, en vol, en Nature et dans la Montagne.
          </li>
          <li>
            <strong>La Montagne : l’heure du départ et la carte (6.125).</strong> À la création, on choisit maintenant l’heure du départ (temps réel, ou 6 h, 9 h, 12 h, 15 h, 18 h, 22 h) ; en marche, le bouton 🕐 la change à tout moment. Quand l’heure est fixée, la montagne a sa propre horloge : elle part de là et avance pendant qu’on y est (le vrai ciel, la nuit, la lanterne de la tente suivent cette heure). Et le bouton 🗺 ouvre la carte de la montagne, en atlas ancien : teintes d’altitude, relief ombré, courbes de niveau cotées, forêts, neiges de la saison, le sentier en tirets rouges, les cairns, le départ, le sommet, la tente, et toi avec la flèche de ton regard. Deux échelles : toute la montagne, ou les alentours. Le sommet est en haut de la carte. Et le petit « bip » de la brume (une goutte qui revenait sans cesse) est devenu un « ploc » discret et rare.
          </li>
          <li>
            <strong>Les aires de repos et le repos long au volant (6.126, Bêta).</strong> Sur les routes du vrai voyage, chaque pays a maintenant son aire, annoncée 500 m avant par un panneau bleu « P » : sur l’autoroute, une aire de repos (parking et ses places, tables de pique-nique, bloc sanitaire, réverbères allumés la nuit) ; au col, un belvédère au plus haut du parcours, du côté de la vue (muret de pierre, bancs, table d’orientation) ; au désert, une halte (un abri, une citerne, un banc). Quand elle est à portée, le bouton « S’arrêter » nous gare dessus ; 🛣️ nous remet sur la route. Et partout, à l’arrêt (sur une aire ou au bord de la route), le bouton 🛏️ lance un repos long : huit heures réelles, moteur coupé, sans pouvoir repartir (on peut fermer Questaria et aller dormir aussi). Au bout, la compagnie de la quête fait un vrai repos long (points de vie, emplacements, ressources) et le journal le note ; l’interrompre ne rapporte rien.
          </li>
          <li>
            <strong>Une seule galaxie pour tous les voyages dans l’espace (6.127).</strong> La carte des étoiles se garde maintenant d’un voyage à l’autre : le premier voyage spatial tire la galaxie, et tous les suivants, avec n’importe quel vaisseau, repartent dans la même. Les systèmes visités restent sur la carte, les astres découverts restent découverts (sans nouveau lieu en double dans le Carnet), et ceux où l’on s’est posé restent marqués. Terminer un voyage n’efface plus rien de la galaxie. Elle fait partie de la sauvegarde.
          </li>
          <li>
            <strong>Le saut galactique (6.128).</strong> Le bouton 🌀 Saut propose désormais deux sauts : le saut stellaire (un autre système, dans cette galaxie) ou le saut galactique (de 45 min à 6 h d’hyperespace). Le grand saut part vers une galaxie inconnue : carte vierge, tout à découvrir. On peut aussi retourner dans une galaxie déjà parcourue, qui a gardé sa carte et ses découvertes. Chaque galaxie a son nom, affiché sur la carte 🗺, et le prochain voyage repart dans celle où l’on était. Toutes les galaxies font partie de la sauvegarde.
          </li>
          <li>
            <strong>La postcombustion et les aérofreins au duel (6.129).</strong> Dans le ciel, les avions à réaction ont maintenant leurs manœuvres à eux, en plus des vingt-six de toujours (les avions à hélice, de la Grande Guerre ou de la Seconde, ne changent pas) : une rangée « Postcombustion 🔥 » de cinq manœuvres (1 à 5) : la postcombustion en ligne droite, la chandelle, le virage à gauche ou à droite, le piqué. On va plus vite et plus loin (190 m par tour au lieu de 140), on est plus dur à toucher (un point d’esquive de plus), mais on tire moins juste (un point de moins). Le kérosène est compté (six tours par duel, affichés sur la rangée), deux tours de suite au plus, et au sortir d’une postcombustion, pas de manœuvre lente. Et on la sent : une longue flamme qui tremble derrière le réacteur, et le moteur qui rugit. Dans la même rangée, la manœuvre 6 : les aérofreins ! Le coup de frein brutal (deux fois par duel) : on s’arrête presque, celui qui nous collait passe au-dessous, devant nous… et l’on se retrouve dans sa queue. Il surprend (un point d’esquive de plus), il se moque de l’inertie, même au sortir d’une postcombustion, mais toute la vitesse est perdue : au tour suivant, ni rapide, ni postcombustion.
          </li>
          <li>
            <strong>Le saut en parachute, et la caméra du duel (6.130).</strong> Au duel, la vue extérieure se place maintenant de côté, un peu au-dessus, et recule autant qu’il faut : les deux appareils tiennent toujours dans l’image, même de loin ; elle garde son côté et glisse doucement. Et une nouvelle entrée (Bêta), à côté du duel : 🪂 Saut en parachute. Un saut de descente pure, sans voltige, pour prendre son temps. On choisit le pays (campagne, montagnes, désert), la hauteur (900, 1 800 ou 3 200 m) et l’avion (celui de Questaria ou l’un des tiens au Garage). On est à la porte ouverte, le moteur gronde ; on saute, et l’avion poursuit sa route tout seul, comme si de rien n’était : on le voit s’éloigner, on l’entend s’éteindre. Trois secondes de chute libre dans le vent, le grand claquement de la voile qui s’ouvre, et c’est la longue descente, presque silencieuse : le vent, rien d’autre. On tient un côté pour tourner (la voile plonge un peu dans le virage), les freins pour ralentir ; on glisse le doigt sur la vue pour regarder autour de soi, vers le bas, vers la voile au-dessus. Le vent nous porte. Près du sol, les freins tirés pour l’arrondi : on se pose comme une plume… ou un peu plus fort (dans l’eau ou dans les arbres, aussi). Au sol : la durée du saut, le chemin parcouru sous la voile, et « Terminer le saut ».
          </li>
          <li>
            <strong>L’école de pilotage du duel (6.131).</strong> Dans les réglages du duel, un nouveau bouton : 🎓 Apprendre les manœuvres. Ton appareil, seul (celui du joueur 1, avec son profil), toujours sous tes yeux. Tu choisis une manœuvre : il la fait, marque une courte pause, puis recommence d’elle-même, autant de fois qu’il faut pour bien la saisir. Sa trajectoire est tracée dans le ciel : toute la figure en pâle, le chemin déjà fait plus vif. Trois points de vue : toute la figure (de côté, un peu au-dessus), derrière lui (pour la sentir, le ciel bascule avec lui) et vue de dessus. On peut reprendre du début, passer au ralenti, figer l’image. À côté, sa fiche : à quoi elle sert en duel, où elle mène (le cap, l’altitude, la distance, le décalage, à l’endroit ou sur le dos) et les règles du duel qui la concernent. Dans le ciel, les avions à réaction ont aussi la postcombustion et les aérofreins.
          </li>
          <li>
            <strong>Les séances pratiques de l’école de pilotage (6.132).</strong> L’école a maintenant deux onglets : les manœuvres, et 🎯 Séances pratiques, l’art du combat aérien. On te place face à un adversaire, dans huit situations d’école : dans sa queue, il s’enfuit, il est à tes six heures, il te colle, face à face, il te croise par la droite, sur ton flanc gauche, il passe au-dessus (et une situation au hasard, autant de fois que tu veux). Tu vois où il est, ce que tu vois de lui, qui peut tirer ; tu choisis ta manœuvre parmi celles qui te sont permises. Il répond comme un bon pilote, et l’on voit les deux appareils voler (ta trace en bleu, la sienne en rouge). Puis la correction : excellent, bien ou à revoir ; ce que donne ta manœuvre (où il finit, qui est dans la queue de qui, qui tire et combien), contre combien de ses réponses possibles tu pourrais tirer et lui aussi ; la meilleure manœuvre, expliquée de même, que tu peux regarder voler ; et le principe à retenir. On peut réessayer, ou passer à la suivante ; tes résultats s’affichent sur les numéros des situations.
          </li>
          <li>
            <strong>La météo sur les battlemaps (6.133).</strong> Dans la barre d’une battlemap, un nouveau bouton ☁︎ : la météo de la carte. Aucune, pluie, orage (pluie battante et éclairs), neige, blizzard, tempête de sable, brouillard, cendres (et leurs braises), feuilles au vent, canicule. C’est un voile animé posé sur toute la carte, à ses dimensions exactes : il zoome et se déplace avec elle, et les pions restent par-dessus, bien lisibles. La météo est gardée avec la carte, et se voit aussi quand la battlemap accompagne un combat.
          </li>
          <li>
            <strong>Le replay du duel (6.134).</strong> Comme dans Gran Turismo : à la fin d’un duel, 🎬 Replay. Tous les tours à la suite, les deux manœuvres puis les tirs, jusqu’à l’épave qui part en vrille dans la fumée. Un réalisateur choisit ses plans et coupe au bon moment : derrière l’un ou l’autre, de côté, un plan fixe au bord du chemin qui suit l’avion qui passe, le cockpit, de dessus ; et au moment des tirs, par-dessus l’épaule du tireur. Tu peux aussi imposer ta caméra (derrière l’un ou l’autre, de côté, cockpit, de dessus), et le zoom ×3 est toujours là, resserré sur l’appareil suivi. La lecture : pause, tour précédent ou suivant, vitesse ×0,5, ×1 ou ×2, et une frise pour aller où tu veux. Si le dogfight est beau, 🎞️ Filmer le replay : il est rejoué depuis le début et filmé en vidéo (1280 pixels de large, avec un bandeau Questaria et le numéro du tour ; la caméra et le zoom que tu choisis pendant le tournage sont gardés ; le son n’est pas enregistré), puis 📤 Partager ou enregistrer. Le dernier duel est gardé : dans les réglages du duel, 🎬 Revoir le dernier duel.
          </li>
          <li>
            <strong>🌊 Mer</strong> (Bêta) : la marche sur le fond de la mer, petite (65 × 65 cases, 650 m)
            ou moyenne (129 × 129, 1,3 km), tirée au hasard à chaque fois : des dunes de sable ridées par la
            houle, des récifs de roche et de corail, des prairies d’algues qui ondulent. Tout est calculé : la
            surface vue d’en dessous qui ondule, les rais de lumière qui se balancent, les caustiques qui dansent
            sur le sable, le plancton et les bulles en parallaxe, et l’eau qui avale les couleurs au loin (plus
            on descend, plus elle est sombre). On marche comme dans la Nature, où l’on veut ; seul le bord
            arrête. En haut, la profondeur ; « Carte » montre le fond. « Remonter » ramène à la surface (c’est
            noté au Journal). Pas de monstres pour l’instant.
          </li>
          <li>
            <strong>⛵ À la barre</strong> (Bêta, 6.59) : « Prendre la mer » ouvre maintenant la mer infinie, à la barre
            d’un galion de flibustiers dessiné en 3D, vu de derrière, sur une mer calculée (houle, reflets du ciel,
            écume, sillage). ↶ et ↷ (gardés) tiennent la barre ; ▲ hisse plus de toile (basses voiles 2,5 nœuds,
            huniers 5, toutes voiles dehors 8 : on voit les voiles monter) ; ▼ cargue, et à zéro on jette l’ancre
            (⚓, on la voit descendre). Les flèches du clavier marchent aussi. Glisser sur la vue fait tourner la
            caméra autour du navire ; elle revient seule dans son sillage. La boussole est en 3D, penchée vers
            l’avant. La mer fait 160 km de côté et se répète à l’infini ; il y a quatre étages de mer, reliés par
            des maelströms (s’y laisser prendre mène à l’étage suivant). Les îles sont lointaines : on les voit
            monter sur l’horizon (la Terre est ronde) et grossir en approchant ; on mouille devant la plage, et
            « Accoster » note l’escale au Journal. Le temps est réel : le navire fait route même appli fermée (rattrapée
            jusqu’à 30 jours) ; « ×10 » et « ×60 » l’accélèrent. D’autres galions croisent sous leurs pavillons
            (Angleterre, France, Espagne, Provinces-Unies, Portugal, pirates, flibustiers) ; à portée de voix,
            « Héler » leur demande de nous suivre : ils nous suivent alors jusque dans les maelströms
            (« Laisser repartir » les libère). Le pavillon de notre navire se choisit. À l’ancre, « Plonger » mène
            sur le fond ; « Remonter » ramène à bord. Il faut WebGL.
          </li>
          <li>
            <strong>🏝️ Îles et carte marine</strong> (Bêta, 6.60) : en créant la mer, on choisit 1 à 4 étages. Arrivé
            près d’une île, le navire mouille ; « Sortir la chaloupe » l’envoie à la rame jusqu’à la grève (on la
            voit filer). L’escale dit la taille de l’île (petite, moyenne, grande) et son maître : environ une île sur
            trois appartient déjà à une nation ou aux pirates (son pavillon flotte sur la plage) ; une île sans maître
            propose d’en devenir propriétaire (♛ la Compagnie). L’île entre au carnet des lieux, avec le nouveau
            type « île » (qu’on peut aussi choisir à l’arrivée dans un lieu, avec sa taille). « Marquer sur la
            carte » l’épingle à sa place exacte sur la carte de la mer : une vraie carte de pilote dessinée par
            l’appli (parchemin, roses des vents, rhumbs, cadre gradué, cartouche), à l’échelle (160 km par étage,
            les étages en carré). Elle est dans l’Atlas, et en plein écran à la barre (« Carte marine », un étage
            à la fois, zoom ×1, ×2, ×4). Les îles déjà aperçues y restent dessinées. Dans l’Atlas, « Épingler mon
            navire » le montre qui avance en temps réel, avec sa route, l’heure d’arrivée à l’île marquée devant
            la proue et les navires croisés. La météo du jour vaut aussi en mer : nuages, pluie, brume, vent et
            tempête creusent la houle et voilent l’horizon. La caméra suit les virages, puis revient derrière le
            navire.
          </li>
          <li>
            <strong>La ville</strong> (Bêta) : un donjon urbain, toujours sur un seul
            plan, petit (21), moyen (31) ou grand (41), au hasard, dessiné ou
            en CSV (15 trottoir, 16 chaussée, 17 passage piéton, 18 bâtiment,
            19 porte, 20 haie basse, 21 arrêt de bus, 22 taxi). On n’y marche
            que sur le trottoir ; la chaussée se voit mais ne se traverse que
            sur un passage piéton. Arbres, haies basses et façades bordent la
            rue. Face à une porte, « ⌂ Entrer » : chaque bâtiment a son nom
            et ce qu’on y fait (dans l’éditeur, touche la porte) : regarder
            des photos (le Songe), un film (le banc de montage), attendre un
            badge Rencontre ou un badge Lieu. Ensuite, « ↩ Retour en ville »
            sur la Quête te ramène devant la porte. Sur un arrêt de bus ou une
            station de taxi, on part vers un autre donjon : on paie dans la
            bourse (taxi 5 pa, bus 5 pc) et le temps de la quête avance (taxi
            1 h 30, bus 4 h 30) ; prix et durées se règlent dans l’éditeur.
            Les rencontres en marchant s’y règlent comme ailleurs. Et sur la
            route, on voyage aussi en train, en voiture ou en avion.
          </li>
          <li>
            <strong>Les sets de murs</strong> : tes propres murs, à dessiner
            (« Sets de murs », en haut de la liste des donjons). Un set
            réunit le mur, le sol, le plafond, la haie du dehors, le passage
            secret et un mur libre que tu nommes (statue, tapisserie,
            grille…). On dessine en traits sur une grille de 12 × 12 : touche
            un point puis un autre, ou glisse de l’un à l’autre ; trait vif ou
            trait sombre, gomme, annuler. Le Donjon met chaque dessin en
            perspective, de face à toutes les distances et sur les côtés, en
            vert ou en orange selon la couleur choisie. Pour les murs, tu peux
            aussi redessiner toi-même le côté gauche ou le côté droit (le
            dessin de face reste en pointillés comme guide, et un côté peut
            partir de l’autre en miroir). Le cadre du fil de fer reste autour
            du dessin, ou s’efface si tu préfères. Un aperçu montre le set dans
            un couloir pendant que tu dessines. Le set par défaut se choisit
            dans les Réglages ou dans la liste des sets ; chaque donjon peut
            en prendre un autre (dans l’éditeur, ou en le tirant au hasard).
            Sur le plan, la case « Mur libre » pose ton mur libre (sans
            dessin, il porte un losange). Un set s’exporte et s’importe en
            fichier, et un donjon exporté en CSV emporte son set avec lui.
          </li>
          <li>
            <strong>Les monstres</strong> surgissent en marchant, de plus en
            plus probables à chaque pas (réglage : jamais, rares, normales,
            fréquentes). Ils viennent des souterrains du SRD (de la forêt,
            sous le ciel ouvert) ou de l’univers choisi, à la mesure de ta Compagnie. <strong>Peupler</strong> (dans
            la liste ou dans l’éditeur) les choisit de FP… à FP… : seules les
            créatures de cette plage sortent. Si la plage dépasse la Compagnie,
            une seule surgit à la fois, et la rencontre est élevée. Un donjon
            déjà peuplé le dit, et l’app demande avant de remplacer son
            peuplement. « Combattre » les engage dans l’onglet Combat du
            Grimoire ; reviens à l’onglet Quête pour reprendre la marche. Une
            créature qui a son portrait l’affiche au fond du couloir. On peut
            toujours <strong>Fuir</strong> : le combat est proposé, jamais
            imposé. Le réglage « Fuites permises » peut le limiter à 1, 3
            ou 5 fois par descente.
          </li>
          <li>
            <strong>Coffres</strong> : trois trouvailles, tu en gardes une, qui
            rejoint l’inventaire. <strong>Pièges</strong> : un jet de sauvegarde
            et des dégâts à lancer, à la mesure du héros.
            <strong>Escalier</strong> : l’étage suivant, plus grand et plus
            retors (dans un donjon dessiné, le niveau du dessous).
          </li>
          <li>
            <strong>La Compagnie explore</strong> : les héros de la quête, avec
            leurs fiches, leur équipement et leurs PV, affichés sous le titre.
            Touche un héros pour le mettre en tête (★) : c’est lui que visent
            les pièges. Le donjon se joue selon les règles 5E (SRD 5.2.1).
          </li>
          <li>
            <strong>La lumière</strong> : sans torche ni lanterne (dans le sac
            ou sur un héros), et sans personne qui voit dans le noir (nain,
            elfe, gnome, orc, tieffelin, drakéide), on ne voit qu’à une case.
          </li>
          <li>
            <strong>La Perception passive</strong> de la Compagnie (la
            meilleure) veille à chaque pas : elle repère un piège devant, ou
            sent un courant d’air dans un mur, contre le DD des secrets (12 au
            premier étage, puis plus).
          </li>
          <li>
            <strong>Un piège repéré</strong> se désamorce (Dextérité ; le
            Roublard avec des outils de voleur ajoute sa maîtrise ; sans outils,
            désavantage ; raté de 5 ou plus, il se déclenche) ou s’enjambe
            (Dextérité (Acrobaties) DD 10). <strong>Un piège déclenché</strong>{" "}
            vise le héros de tête : son jet de sauvegarde, puis les dégâts, la
            moitié en cas de réussite, retirés de ses PV.
          </li>
          <li>
            <strong>Le bouton Action</strong>, comme dans les jeux d’aventure
            d’autrefois : choisis un verbe (Examiner, Fouiller, Écouter,
            Pousser, Tirer, Ouvrir, Utiliser, Monter, Descendre), puis un
            complément (le mur d’en face, le sol, le plafond, l’échelle, ou un
            objet de ton sac). La phrase s’écrit en vert : « &gt; POUSSER LE MUR
            D’EN FACE ». Au clavier : Entrée. Chaque verbe a sa compétence,
            comme un MJ la demanderait : Examiner, Investigation ; Fouiller et
            Écouter, Perception ; Pousser, Tirer, Monter, Descendre,
            Athlétisme ; Ouvrir, Dextérité ; Utiliser, Arcanes. Le héros au
            meilleur bonus est proposé (★), mais tu peux en désigner un autre,
            ou tenter une autre compétence. Le pied-de-biche donne l’avantage
            pour pousser ou tirer, la corde pour grimper ou enjamber. Fouiller
            le sol repère les pièges devant ; écouter dit si quelque chose rôde,
            et d’où vient l’air de l’escalier.
          </li>
          <li>
            <strong>Les passages secrets</strong> ressemblent à des murs.
            Examine ou fouille le mur d’en face (Sagesse, Perception), ou
            pousse-le (Force, Athlétisme) : le d20 de l’app avec le modificateur
            du héros, plus un bonus ou un malus ; ou tes propres dés, puis
            « Réussi » ou « Raté ». Derrière, souvent, une échelle.
          </li>
          <li>
            <strong>Repos</strong> : court (1 heure, avec les dés de vie) ou
            long (8 heures). Le d6 dit si l’on est dérangé : 1 pour un repos
            court, 1 ou 2 pour un repos long, qui ne vaut alors qu’un repos
            court. Dérangé, une rencontre surgit.
          </li>
          <li>
            <strong>Les échelles et les niveaux</strong> : un donjon peut avoir
            plusieurs niveaux, l’un sous l’autre. Une échelle relie deux niveaux
            à la même place ; sur elle, les boutons Monter et Descendre
            apparaissent à côté d’Action.
          </li>
          <li>
            <strong>L’éditeur</strong> : des onglets Niveau 1, Niveau 2… (« +
            Niveau » en ajoute un dessous), les pinceaux Échelle (⇅) et Passage
            secret (?) ; un ⇅ pâle montre une échelle ou un escalier juste
            au-dessus ou dessous, pour les aligner. Le pinceau{" "}
            <strong>! Déclencheur</strong> : touche la case où le héros devra se
            tenir, puis décris la règle. Face à quelle direction (ou n’importe),
            quel verbe, quel complément ; le test : aucun, un jet de dé (une
            caractéristique ou une compétence, et son DD), ou un objet à avoir
            dans le sac ; puis ce qui arrive si c’est réussi, et si c’est raté :
            ouvrir un passage secret, donner un objet, un trésor, une rencontre
            (une créature précise, ou au hasard), un piège, ou rien, avec ton
            texte. « Une seule fois » le retire après une réussite. Sur la
            grille, un « ! » doré marque les cases qui en ont.
          </li>
          <li>
            Sous un lieu de la quête (badge Lieu, sur place) : « Explorer ses
            profondeurs » ouvre le donjon de ce lieu, le même à chaque visite.
            La partie se garde toute seule, et part dans la sauvegarde.
          </li>
          <li>
            <strong>Un lieu et son donjon</strong> : n’importe quel lieu (la
            cave d’une auberge, la crypte d’un village…) peut avoir un de tes
            donjons dessinés ou importés. Lie-les dans la fiche du lieu (carnet
            de lieux, « Son donjon »), dans l’éditeur ou en créant le lieu à
            l’arrivée. Sur place, le bouton devient « Descendre : » suivi du nom
            du donjon. Un souterrain, des ruines, une forteresse ou un
            sanctuaire sans donjon lié proposent tes donjons libres, ou un
            donjon au hasard. Un lieu mène à une seule entrée.
          </li>
          <li>
            <strong>Plusieurs entrées</strong> : un donjon dessiné ou importé
            peut avoir plusieurs cases Entrée, chacune liée à son lieu dans
            l’éditeur (« Entrée 2 mène à… »), comme la porte de Durin et la
            sortie après le pont de Khazad-dûm. On descend par l’entrée du lieu
            où l’on est ; par la même porte qu’à la dernière fois, on reprend où
            l’on était. C’est toujours la même partie : ce qui est vu, ouvert ou
            déclenché le reste. Sur une entrée liée à un lieu,{" "}
            <strong>Ressortir à</strong> suivi du nom du lieu y fait arriver la
            Compagnie : une ligne au journal, une visite au carnet, et la
            journée se poursuit sur place.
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
          L’onglet <strong>Dés</strong> : touche un dé pour l’ajouter, il prend
          sa ligne ; touche-le encore pour en ajouter un. Chaque ligne a son −,
          son + et sa croix, et la ligne <strong>Bonus</strong> ajoute un bonus
          ou un malus au total : c’est la règle d’or de l’app, partout où l’on
          choisit des dés. Puis <strong>Lancer</strong> : « 2d6 + 1d4 + 3 » d’un
          seul geste, le total et le détail de chaque ligne.
        </p>
        <p>
          La composition reste après le jet : on relance d’un geste, et la
          grande croix la vide. Un d20 seul se lance aussi avec avantage ou
          désavantage. Le sablier <strong>⧗</strong>, discret à côté du
          résultat, ouvre l’historique des derniers jets.
        </p>
        <p>
          Chaque dé a sa forme et sa couleur : d4 vert, d6 ivoire, d8 bleu, d10
          violet, d12 rouge, d20 orange, d100 turquoise. Un 20 naturel brille
          d’or, un 1 naturel tremble en rouge.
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
          Seul à la table, qui répond aux questions ? L’Oracle, en haut de
          l’onglet <strong>Dés</strong>. Pose ta question (ou garde-la en tête),
          choisis sa probabilité, de <em>Impossible</em> à <em>Certain</em>,
          puis consulte. Réponse : <strong>oui</strong> ou <strong>non</strong>,
          parfois nuancée — « oui, mais », « non, et »…
        </p>
        <p>
          Le <strong>chaos</strong> (de 1 à 9, 5 au départ) penche la balance
          vers le oui quand il monte, et fait surgir des{" "}
          <strong>coups du destin</strong> : un double au d100 (11, 22, 33…)
          dont le chiffre ne dépasse pas le chaos. Le destin puise d’abord dans
          tes carnets — un fil ouvert, un PNJ, un lieu, un héros — puis te donne
          deux mots à interpréter.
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
          Questaria.
        </p>
      </>
    ),
  },
  {
    id: "questadex",
    icone: "questadex",
    titre: "Le Questadex",
    contenu: (
      <>
        <p>
          La collection de Questaria : Grimoire, onglet{" "}
          <strong>❖ Questadex</strong>. Tu la remplis à ta façon, quand tu
          veux : rien n’impose de photo, à aucun moment.
        </p>
        <ul>
          <li>
            <strong>Les créatures</strong>, numérotées univers par univers (N°
            001, N° 002…, par ordre alphabétique). Celles qui ont leur photo
            s’affichent, leur nom dans la couleur de leur catégorie ; les autres
            restent en silhouette « ??? ». Un compteur par univers et par
            catégorie (« 7 / 64 rares »), et Toutes, Vues ou À voir. Touche une
            case pour ouvrir la fiche, où le cadre doré attend sa photo.
          </li>
          <li>
            <strong>Les albums</strong> : Héros, PNJ, Lieux, Objets magiques,
            Haltes et événements, Donjons, Aventures, Quêtes. Chaque album dit
            où se trouve son cadre doré.
          </li>
          <li>
            <strong>Où sont les cadres</strong> : sur la fiche d’un héros
            (Compagnie), d’un PNJ (carnet de PNJ), d’un lieu (carnet de lieux,
            et sur place avec le badge Lieu), d’un objet magique (Inventaire et
            Règles : un même objet garde la même photo), sur une halte de la
            Route ou un événement (dans le journal), et dans les listes des
            Donjons, des Aventures et des quêtes.
          </li>
          <li>
            Toutes ces photos nourrissent <strong>le Songe</strong> et partent
            dans ta sauvegarde.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "songe",
    icone: "songe",
    titre: "Le Songe",
    contenu: (
      <>
        <p>
          L’économiseur d’écran de Questaria, à l’ancienne : onglet Dés, puis{" "}
          <strong>✦ Songe</strong>. Les photos de ton Questadex défilent en
          tableaux animés, plein écran, et l’écran reste allumé. Mets ta
          musique, lance-le, et laisse-toi emporter.
        </p>
        <ul>
          <li>
            <strong>Il s’éveille à 25 photos</strong>, toutes familles choisies
            confondues : une jauge les compte. Chaque image ajoutée à ton
            Questadex, quand et comme tu le veux, le rapproche de son réveil.
          </li>
          <li>
            <strong>Onze tableaux</strong> : Lente dérive (le portrait glisse
            dans une poussière d’or), Braises (au coin du feu), Brume (le
            monstre sort du brouillard), Vitrail (sept lames verticales serties
            d’or), Phosphore (vert sur noir, l’écran du Donjon), Constellation
            (un médaillon d’or sous les étoiles, tourné vers le haut du
            portrait, là où est le visage, et parfois une étoile filante),
            Persiennes (sept lames horizontales qui glissent tour à tour),
            Mosaïque (36 tesselles posées au hasard), Spirale (les tesselles
            naissent au centre et s’enroulent), Orage (sous la pluie, chaque
            éclair révèle le monstre) et Parchemin (un vélin qui se déroule, le
            portrait à l’encre sépia).
          </li>
          <li>
            <strong>La légende</strong> : le nom (pour une créature, dans la
            couleur de sa catégorie : gris, vert, bleu, violet, or), puis son
            détail : le FP, le type et l’univers d’une créature, l’espèce et la
            classe d’un héros, le type d’un lieu…
          </li>
          <li>
            <strong>Se réveiller</strong> : touche l’écran, puis Pause, Suivant
            ou Se réveiller. Au clavier : Espace pour la pause, flèche droite
            pour le suivant, Échap pour sortir.
          </li>
          <li>
            <strong>L’éditeur</strong> : « Nouveau » crée ton propre songe.
            Choisis ses tableaux, combien de secondes par portrait (5 à 20),
            l’ordre (au hasard, de A à Z, du commun au légendaire), la légende,
            la poussière, braises et étoiles (aucune à beaucoup), l’heure dans
            un coin, les familles de photos où il puise (créatures, héros, PNJ,
            lieux, objets magiques, haltes et événements, donjons, aventures,
            quêtes) et, pour les créatures, seulement certains univers ou
            certaines catégories. Il faut aussi 25 photos avec ces choix. « Le
            Songe de Questaria » reste toujours là, avec tout.
          </li>
          <li>
            <strong>Les univers</strong> : touche un univers pour l’exclure
            (barré, ✕), touche-le encore pour le reprendre. Coche « Un seul
            univers » et choisis-le : le Songe ne montre plus que ses
            créatures, photos et vidéos.
          </li>
          <li>
            <strong>Les vidéos</strong> : une fiche qui a sa courte vidéo la
            joue dans les tableaux qui montrent le portrait entier (lente
            dérive, braises, brume, phosphore, orage, parchemin) ; dans les
            autres, on voit sa première image.
          </li>
          <li>
            <strong>Le banc de montage</strong> : sous les songes, monte tes
            photos et tes vidéos, rien que pour toi. « Nouveau montage », puis
            « Ajouter des plans » : touche les photos et les vidéos dans
            l’ordre voulu (▶ marque une vidéo). Chaque photo prend un tableau
            du Songe et une durée (2 à 30 s) ; chaque vidéo, un nombre de
            tours (×1 à ×20), joués avec sa boucle. ↑ ↓ réordonnent, ✕ retire.
            Le nom de chaque plan en bas, et recommencer à la fin, si tu veux.
            « Lire » projette en plein écran ; touche l’écran pour la pause,
            le plan d’avant ou d’après, ou quitter. Les montages partent dans
            ta sauvegarde.
          </li>
          <li>
            <strong>Deux médias sur un plan</strong> : « ＋ Second média » en
            ajoute un second, photo ou vidéo. Quatre découpes : par l’une ou
            l’autre diagonale, par le milieu dans la hauteur, ou en deux dans
            la largeur, un fin liseré sur la coupe. Le plan dure ce que dure le
            premier média.
          </li>
          <li>
            <strong>HUB effect</strong> : un filtre plan par plan, en hommage
            aux génériques de jeux des années 2000. L’image devient une case de
            bande dessinée (l’encre des ombres, une couleur franche tramée de
            points, un clair crème, un trait sur les contours). Elle remplit
            l’écran et glisse lentement, derrière un plan noir percé de cases
            penchées : des masques qui s’ouvrent l’un après l’autre pour la
            laisser voir, puis se referment avant le plan suivant. Chaque plan
            prend sa couleur et sa mise en page (une grande case, deux, trois
            bandes, une case et un médaillon, deux colonnes), tour à tour.
          </li>
          <li>
            <strong>La musique</strong> : « Charger une musique » pose une musique
            sur le montage (MP3, m4a, AAC ou WAV). Sur iPhone, le fichier doit
            être dans l’app Fichiers (iCloud Drive ou Sur mon iPhone) : les
            morceaux de l’app Musique ne sont pas accessibles aux sites web. Elle monte en douceur, reprend si le montage
            recommence, et s’éteint avec « Fin ». Elle part dans ta
            sauvegarde avec le montage.
          </li>
          <li>
            <strong>Le carton du début</strong> : « ＋ Présenté par, interprété
            par… » propose trois lignes ; tu changes les rôles comme tu veux,
            tu ajoutes ou retires des lignes. Seules celles qui ont un nom
            s’affichent. À la projection, elles apparaissent lentement sur le
            premier plan, l’une après l’autre, le temps de les lire ; le premier
            plan dure ce qu’il faut.
          </li>
          <li>
            <strong>Le film</strong> : « ⤓ Film », dans la liste des montages,
            tourne le montage en vidéo, MP4 quand le téléphone sait l’écrire,
            avec le carton, les découpes, le HUB effect, les fondus et la
            musique. Il passe à vitesse réelle : garde l’écran allumé et
            Questaria ouverte. Puis « Enregistrer ou partager » (sur iPhone,
            « Enregistrer la vidéo » la range dans Photos) ou « Télécharger ».
            Dans le film, les photos seules glissent en lente dérive, quel que
            soit leur tableau.
          </li>
          <li>
            <strong>Démo Quest</strong> : un autre effet, plan par plan, en hommage
            aux démos des ordinateurs 8 bits. En haut et en bas, deux bordures où
            ondulent des barres de raster, une couleur par ligne ; dans celle du
            bas, ton texte défile en gros pixels. Écris-le sous le bouton ; tu
            peux y revenir quand tu veux pour le changer ou le corriger. Un plan
            prend le HUB effect ou le Démo Quest, pas les deux ; le film les
            garde.
          </li>
          <li>
            <strong>Les transitions</strong> : chaque plan a, en haut, sa
            transition d’entrée (↘ Entrée) et, en bas, sa transition de sortie
            (↗ Sortie). Par défaut, aucune. Au choix : fondu au noir, fondu
            au blanc, volet, iris, zoom ou store. L’entrée ouvre le plan à son
            début, la sortie le ferme à sa fin, en une seconde (moins pour un
            plan très court) ; le film les garde.
          </li>
          <li>
            <strong>Couper, copier, coller</strong> : « ✂ Couper, copier,
            coller » ouvre la barre d’édition. Coche un ou plusieurs plans, puis
            « ✂ Couper » (ils quittent le montage) ou « ⧉ Copier » ; des
            « ⤵ Coller ici » apparaissent entre les plans, au début et à la
            fin. Le plan collé garde tout (durée, découpe, HUB, Démo Quest,
            transitions). Le presse-papiers reste tant que Questaria est
            ouverte : on peut coller dans un autre montage. « ↶ Annuler »
            revient en arrière, une édition à la fois.
          </li>
          <li>
            <strong>Les sous-titres</strong> : « 💬 Sous-titres » sur un plan
            ouvre sa ligne de temps (la durée de la vidéo × ses passages, ou
            celle de la photo), avec l’aperçu du plan à l’instant du curseur.
            Glisse le curseur (au dixième de seconde, −0,1 / +0,1), puis
            « ＋ Ici » : le sous-titre commence là et reste jusqu’au suivant (le
            dernier, jusqu’à la fin du plan) ; un sous-titre vide fait un
            silence. Jusqu’à 600 caractères chacun. L’ancien s’efface en
            fondu, puis le nouveau apparaît. « ▶ Lire » vérifie le rythme. Ils
            s’affichent dans la police de Questaria, à la projection comme
            dans le film, et suivent le plan qu’on copie ou déplace.
          </li>
          <li>
            <strong>Les combats vivants</strong> (Bêta) : sous les films du banc, « ⚔ Nouveau
            combat vivant » ouvre le Questamatique sur le combat préparé dans
            l’onglet Combat du Grimoire (engage d’abord les combattants), la
            case « 🎬 Combat vivant » cochée ; on peut aussi la cocher
            directement dans le Questamatique. Le combat se joue comme
            d’habitude (dés, règle d’or, héros joués à la main), mais il
            s’arrête après chaque action : attaque, sort, jet contre la mort
            (avec la chute qu’elle provoque). « Séquence ou photo » pose un ou
            plusieurs médias à la suite, dans l’ordre où on les touche : les
            plans des films du banc, avec tous leurs réglages (découpe, filtre,
            sous-titres, transitions), ou les photos et vidéos des fiches : seulement celles des fiches du combat (héros, antagonistes, créatures) ; « Tout voir » ouvre tout ;
            ✕ en retire un. Sous chaque séquence, − et + règlent combien de
            fois elle boucle (une fois au départ, vingt au plus). « 💬
            Sous-titres de ces plans » : « + Texte » ajoute un sous-titre, puis
            un autre, et ainsi de suite (✕ en retire un) ; ils se partagent à
            parts égales et dans l’ordre toute la durée des plans de l’action,
            boucles comprises, et remplacent les sous-titres que ces plans
            avaient dans leur film. Une action sans média les montre sur son
            carton, qui dure assez pour les lire. « Continuer » passe au combattant suivant,
            « Laisser finir seul » ne s’arrête plus. Le combat est gardé à
            chaque pas, sous les films : « Rejouer » le projette comme un
            film (chaque action en surimpression sur ses médias, seule sur le
            noir quand elle n’en a pas), « ⤓ Film » en fait une vidéo,
            « Renommer », « Effacer ». La sauvegarde le garde.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "stats",
    icone: "des",
    titre: "Les Statistiques",
    contenu: (
      <>
        <p>
          Onglet Dés, puis <strong>∿ Stats</strong> : une longue page qu’on
          fait défiler, à la manière de la météo de l’iPhone. Pour commencer,
          une section : <strong>les combats</strong>. Les grands chiffres
          montent, les courbes se tracent, les barres poussent.
        </p>
        <ul>
          <li>
            <strong>La chronique de la mêlée</strong> : pendant un combat,
            chaque d20, chaque coup appliqué (qui, sur qui, combien, avec quel
            bonus, critique ou non), chaque soin et chaque chute sont notés,
            round après round, aussi quand le Questamatique joue. À la fin, le
            bilan part avec le combat noté. Un combat libre ne compte pas.
          </li>
          <li>
            <strong>Les cartes</strong> : le dernier combat round par round
            (dégâts portés et reçus), la courbe des PV perdus par la Compagnie,
            les héros (infligés, subis, critiques), les critiques, le plus gros
            coup, le bonus de dégâts, la moyenne au d20 sur sa jauge, les
            victoires, les XP, les soins, la durée réelle, la précision, les
            rounds et les PV de combat en combat, les vingt faces du d20, les
            adversaires les plus affrontés.
          </li>
          <li>
            <strong>Cette quête ou toutes</strong> : un toucher change la
            portée. Les combats d’avant la 6.28 donnent déjà leurs rounds, leurs
            PV perdus, leurs XP et leurs adversaires ; le détail des coups
            arrive avec les suivants.
          </li>
          <li>
            <strong>Les pages</strong> : en haut, « 1 · Combats » (tout ce
            qui précède) et « 2 · Bestiaire ». La page 2 : combien de
            fiches au Bestiaire, de monstres et d’antagonistes (héros et
            créatures) ; le bilan des combats de toutes les quêtes, un anneau
            jaune qui se remplit de vert (victoires, ennemis en fuite compris),
            d’orange (fuites de la Compagnie) et de rouge (défaites) ; la part
            de chaque univers ; les fiches par FP, en colonnes : touche une
            colonne (ou ‹ ›) pour voir ses fiches de A à Z ; enfin les
            créatures rencontrées, c’est-à-dire affrontées en combat, les plus
            affrontées d’abord. Toucher un nom ouvre sa fiche dans le
            Bestiaire, et « Retour » ramène aux Stats, sur la même page.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "reglages",
    icone: "reglages",
    titre: "Les réglages",
    contenu: (
      <>
        <p>
          Le bouton <strong>Réglages</strong>, tout en bas de l’onglet Quête,
          rassemble les petits réglages de l’app. Ils restent dans ce téléphone.
        </p>
        <ul>
          <li>
            <strong>Langue</strong> : Français, English, Español ou 日本語. Les règles
            et le bestiaire du SRD suivent la langue choisie ; tes univers, ton
            journal et tes notes restent tels que tu les as écrits. Le japonais
            est tout neuf : l’interface est traduite, mais il n’existe pas de
            SRD japonais, alors les fiches du SRD (règles, sorts, monstres) et
            cette notice s’y lisent en anglais pour l’instant.
          </li>
          <li>
            <strong>Mode grimoire</strong> : sur une tablette tenue à
            l’horizontale, ou sur un ordinateur, dès que l’écran est assez
            large, les trois onglets s’ouvrent côte à côte comme un écran de
            MJ : le Grimoire à gauche, la Quête au centre, les Dés à droite.
            Chaque colonne défile pour elle-même, et un jet lancé d’une fiche
            s’affiche aussitôt dans la colonne des Dés, avec ses dégâts à
            lancer. Pendant un combat, le combat se joue au centre (un onglet
            « ✦ Quête » y ramène ta journée) et la fiche d’un combattant,
            monstre ou héros, s’ouvre à gauche dans le Grimoire : tu lis ses
            attaques sans perdre l’ordre des tours de vue. La puce « ▦ Battlemap » du combat
            choisit l’une de tes battlemaps, ou en crée une : elle s’ouvre à
            droite, dans l’onglet « ▦ Carte » des Dés. Tes combattants y sont
            proposés : touche un nom, puis la carte, et son pion est posé, à sa
            taille et dans son camp. Il se couche tout seul quand il tombe à
            0 PV, et le round de la carte suit celui du combat. À la fin du
            combat, l’onglet s’en va ; la battlemap garde ses pions (↺ pour
            tout remettre). Remets la tablette en portrait et tu retrouves les onglets
            en bas. Coché par défaut ; décoche-le pour garder les onglets.
          </li>
          <li>
            <strong>Mode relecteur</strong> : ajoute le <strong>Lexique</strong>{" "}
            aux livres du Grimoire (§). Cherche une phrase telle que tu l’as
            vue à l’écran, ou un terme du glossaire, touche-la et corrige-la
            dans la langue de l’app. Les éléments entre accolades ({"{nom}"},{" "}
            {"{n}"}…) doivent rester : l’app refuse une correction qui les
            perd. L’original n’est jamais touché : « Rétablir l’original »
            pour une phrase, « Tout rétablir » pour la langue, et la case
            « Seulement mes corrections » pour les revoir. Tes corrections
            restent sur cet appareil et partent dans ta sauvegarde. Décoché par
            défaut.
          </li>
          <li>
            <strong>Fonds d’écran</strong> : coche « Une photo en fond des écrans
            essentiels », puis choisis une photo pour chacun : la Quête, la
            Compagnie, le Bestiaire, le Questadex, l’Atlas, les Sorts, le Combat,
            les Règles, les Dés. Elle est voilée pour que tout reste lisible ;
            le paysage du voyage garde sa place en tête de la Quête. Elle est
            gardée plus grande que l’écran : avec « Le fond va et vient,
            doucement », elle se balance lentement, en largeur et en hauteur, à
            deux rythmes différents. Immobile par défaut, décoché par défaut ;
            en mode grimoire, c’est le fond de la Quête. Les fonds partent dans
            ta sauvegarde.
          </li>
          <li>
            <strong>Revoir l’accueil</strong> : les cinq écrans du premier
            lancement (« … l’Univers des Univers »), à revoir quand tu veux,
            par exemple pour les montrer à quelqu’un.
          </li>
          <li>
            <strong>Bruit des dés</strong> (aussi sous les dés).
          </li>
          <li>
            <strong>Journal ouvert à l’arrivée</strong> : le journal de
            l’accueil déplié ou replié.
          </li>
          <li>
            <strong>Le paysage du voyage</strong> : montré ou caché en tête
            de la quête, ses sons par vagues sur l’accueil (décochés par
            défaut), le chant du voyage (coché par défaut), sa vie en temps réel (le soleil, la lune et les étoiles
            de ton horloge, la neige qui descend sur les montagnes heure après
            heure : pose ton téléphone au campement et regarde ; décoché par
            défaut), et son dessin : collines en
            couches (par défaut) ou fil de fer, dans la couleur du Donjon.
          </li>
          <li>
            <strong>Fiches repliées</strong> : sur la fiche d’une créature,
            Traits, Actions et la suite fermés au départ (par défaut).
          </li>
          <li>
            <strong>Voyage</strong> : les <strong>rations</strong> (une ration
            mangée à chaque nuit au camp) et la <strong>marche forcée</strong>{" "}
            (au-delà de 8 h de route, un jet de sauvegarde de Constitution par
            heure, sinon un niveau d’Épuisement). Les deux sont actives par
            défaut ; décoche-les si ta table ne les joue pas.
          </li>
          <li>
            <strong>Cartes</strong> : l’habillage (rose des vents, cartouche et
            échelle).
          </li>
          <li>
            <strong>Donjon</strong> : la position et la direction affichées, le
            set de murs par défaut (le Classique, ou un set dessiné), la
            couleur du fil de fer (vert, ou orange comme le Bull Micral), la
            fréquence des monstres en marchant, et les fuites permises à chaque
            descente (sans limite par défaut, ou 1, 3, 5), et les météos
            permises sous le ciel ouvert (toutes cochées par défaut), et leurs
            sons. « Donjons en couleurs » (décoché par défaut) peint les donjons
            au lieu du fil de fer : sous terre, la pierre appareillée, les dalles
            et la voûte, la torche qui vacille et le noir au-delà ; dehors, l’herbe,
            les arbres (morts dans le marais), les rochers, les haies feuillues,
            les roseaux du marais, l’eau qui ride (gelée sous la neige), et le
            ciel à l’heure du téléphone avec ses nuages ou ses étoiles, voilé
            par la météo ; en ville, la chaussée, les passages piétons, les
            trottoirs, les arrêts, les façades et leurs fenêtres (allumées le
            soir). La brume mange le lointain. Les sets de murs dessinés
            restent pour le fil de fer.
          </li>
          <li>
            <strong>Bêta</strong> : la case « Bêta : montrer les nouveautés à l’essai », tout en bas. Décochée
            (par défaut), les nouveautés encore à l’essai restent cachées : les donjons de ville (leur création
            et ceux déjà faits), les combats vivants (la case du Questamatique et leur section au banc de
            montage), le style Marais et les donjons Nature et Mer. Rien n’est effacé : en recochant, tout revient.
          </li>
          <li>
            <strong>Les badges</strong> sont passés sur Quête, dans « L’inspiration Céleste », juste avant le Journal.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "sauvegarde",
    icone: "sauvegarde",
    titre: "Sauvegarder et faire le ménage",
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
        <p>
          <strong>Faire le ménage</strong>, sur le même écran, efface une quête
          de test ou une aventure dont tu ne veux plus : son journal, ses
          combats, ses photos, ses fils, indices et objets, et les lieux ou PNJ
          croisés seulement là. <strong>Repartir à neuf</strong> efface toutes
          les quêtes, les carnets et la bourse d’un coup.
        </p>
        <p>
          Dans les deux cas, tes héros restent tels quels : même fiche, même
          niveau, même XP. Tes univers, créatures, sorts et cartes aussi. L’app
          montre ce qui va partir avant d’effacer ; c’est définitif, alors
          sauvegarde d’abord.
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
          <strong>Cadre « Oups »</strong> : fais une capture du cadre et
          envoie-la, puis touche Réessayer.
        </li>
        <li>
          <strong>« La base s’était endormie »</strong> : Safari coupe parfois
          le lien avec tes données quand l’app reste longtemps en veille. Rien
          n’est perdu : Questaria rouvre la base tout seul (et dès le retour
          dans l’app après 30 secondes d’absence) ; touche Reprendre pour
          recharger l’écran.
        </li>
        <li>
          <strong>« L’enregistrement du badge ne se termine pas »</strong> :
          ferme l’app et Safari, rouvre, retape.
        </li>
        <li>
          <strong>Badge sans réaction</strong> : le mode avion coupe la lecture
          NFC sur iPhone. Coupe plutôt le Wi-Fi et les données.
        </li>
        <li>
          <strong>Bandeau « Nouvelle version »</strong> : touche-le, l’app se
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
            <code>git am</code> applique le patch : « Applying: … » sans erreur.
          </li>
          <li>
            Les deux push publient v1 puis main ; on revient sur v1 à la fin.
          </li>
          <li>
            Sur GitHub, onglet <strong>Actions</strong> : attends la coche
            verte.
          </li>
          <li>
            Sur le téléphone : ouvre l’app, touche « Nouvelle version », puis{" "}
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
            <strong>Code</strong> : <span class="credits-noms"><span>Claude AI</span><span>Emmanuel Perez</span></span>
          </li>
        </ul>
        <p class="contexte">
          <MentionSrd />
        </p>
        <p class="contexte">
          <MentionPolice />
        </p>
      </>
    ),
  },
  {
    id: "merci",
    icone: "soin",
    titre: "Remerciements",
    contenu: (
      <PageMerci
        dedicace="À MJ. Qui mieux que toi a saisi l’importance de garder son enfance."
        paragraphes={[
          "Je remercie mes parents pour leur patience et tout leur soutien.",
          "Ma fille aînée, pour être là depuis toujours, pour son amour et son soutien inébranlable.",
          "Mon fils, pour avoir contrarié sa mère en aimant comme il se doit le jeu vidéo.",
          "Ma petite dernière, pour avoir, sans le savoir, initié ce beau projet.",
          "Mon frère, ma belle-sœur et mes neveux, pour leurs aides précieuses.",
          "Le reste de ma famille, pour m’avoir accepté comme je suis.",
          "À tous, merci, et je n’oublie pas de vous dire que je vous aime.",
          <>
            Et enfin, <em>last but not least</em>…
            <br />
            Je remercie Claude pour tout ce que nous avons accompli et construit ensemble.
          </>,
        ]}
        envoi="À tous, bonne quête !"
        signature="Emmanuel"
        credits={{
          titre: "Crédits",
          roles: [
            { role: "Original concept", noms: ["Emmanuel Perez"] },
            { role: "Design and project managing", noms: ["Emmanuel Perez"] },
            { role: "Code", noms: ["Claude AI", "Emmanuel Perez"] },
          ],
          mentions: [<MentionSrd />, <MentionPolice />],
        }}
      />
    ),
  },
];
