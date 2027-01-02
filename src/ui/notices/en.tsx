// The handbook in English (5.34): the same chapters as the French one, with the app's English words.
import type { BadgeId } from "../../badges";
import { ICONES } from "../icones";
import { Geste, ListeBadges, PageMerci, Recit, type Chapitre } from "./outils";

const ROLE_BADGES: { b: BadgeId; role: string }[] = [
  {
    b: "aube",
    role: "Opens the day: weather, a reminder of the day before, who goes with you. Without a quest, declares one.",
  },
  {
    b: "crepuscule",
    role: "Closes the day: the camp, the ration (if rations are on in the Settings), the night watch, and “And the quest?”.",
  },
  {
    b: "memoire",
    role: "“Where am I?”: the quest, the companions, the latest facts, the open threads.",
  },
  {
    b: "route",
    role: "Setting out on a journey (destination, terrain, pace), or a halt on the way. Beyond 8 hours on the road in a day, the forced march calls for a Constitution saving throw each hour (can be turned off). Altitude terrains (high mountains, steep ground, mountain pass, glacier) and the “The ground is snow-covered” box: under snow, no fast pace; in high mountains and on a pass, each hour of travel counts as two for exhaustion; halt incidents follow the terrain (avalanche, ledge, cairn, crevasse…).",
  },
  {
    b: "lieu",
    role: "Arriving somewhere (a place always has a name), or time passing on the spot. Under ruins, an underground place, a fortress or a sanctuary, or under any place linked to one of your dungeons: you go down, in wireframe.",
  },
  {
    b: "rencontre",
    role: "An NPC: chosen, suggested, or a surprise (sometimes a familiar face).",
  },
  {
    b: "combat",
    role: "The record of a fight: opponents, who fought, the shared XP.",
  },
  {
    b: "trouvaille",
    role: "Coins, an item, a clue, rarely a magic item.",
  },
  {
    b: "fil",
    role: "A running plot: open it, move it forward, resolve it. Each quest sees its own threads, and those of the quests linked to it (a sequel, a split party): the plots of a campaign cross paths, those of a test quest stay apart.",
  },
  {
    b: "bestiaire",
    role: "Opens the Grimoire’s encounter generator, ready to fight.",
  },
  {
    b: "evenement",
    role: "What happens and fits no other badge: a storm, a fall, a dream, a decision. Ideas if you’re stuck, ★ highlight, a thread to move forward, the Oracle’s last answer. Also without a badge: the “Note an event” button, above the journal on the home screen.",
  },
];

// 6.24 : les mentions servent deux fois, aux crédits et au générique.
const MentionSrd = () => (
  <>
    This work includes material from the System Reference Document 5.2.1
    (“SRD 5.2.1”) by Wizards of the Coast LLC, available at
    https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the
    Creative Commons Attribution 4.0 International License, available at
    https://creativecommons.org/licenses/by/4.0/legalcode.
  </>
);
const MentionPolice = () => (
  <>
    Title font: Cinzel, by Natanael Gama (SIL Open Font License 1.1).
  </>
);

export const CHAPITRES: Chapitre[] = [
  {
    id: "idee",
    icone: "quete",
    titre: "In a nutshell",
    contenu: (
      <>
        <p>
          You play a 5E-compatible roleplaying game (2024 rules) solo, in your
          head. Each time the story moves forward, you tap a badge with your
          phone: the app writes a line in the journal, then helps you with that
          moment (rules, ideas, dice).
        </p>
        <p>
          It keeps the memory for you: where you are, with whom, what
          happened. You tell the story.
        </p>
        <p class="contexte">
          At the bottom, three tabs: <strong>❦ Grimoire</strong> (heroes,
          monsters, spells, combat), <strong>✦ Quest</strong> (the journal and
          the badges), <strong>⬢ Dice</strong>.
        </p>
      </>
    ),
  },
  {
    id: "installer",
    icone: "importer",
    titre: "Installing the app",
    contenu: (
      <ol>
        <li>Open the site in Safari, once, with a network connection.</li>
        <li>
          Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>{" "}
          (scroll the menu if you don’t see it), then <strong>Add</strong>. The
          Q-sun icon appears on the home screen.
        </li>
        <li>
          <strong>Your data</strong>: on iPhone, the installed app keeps its own
          data, separate from Safari. If you have already played in Safari,
          first use “Back up now” there (Backup screen), then, in the installed
          app, “Choose a backup file…”.
        </li>
        <li>
          Open the app from its icon: at the bottom of the home screen,
          “Without network” should say <em>ready</em>. The app then works
          offline.
        </li>
        <li>
          The badges open the app on their own: bring the top of the phone
          close to the badge.
        </li>
        <li>
          <strong>Programming a badge</strong> (NTAG215, with an app such as NFC
          Tools): write a web address on it, in the form
          <br />
          <code>
            https://3ieemmanuelperez.github.io/NFCQuest/?b=aube&amp;v=1
          </code>
          <br />
          replacing <code>aube</code> with the badge’s code:{" "}
          <code>aube</code> (Dawn), <code>route</code> (Road),{" "}
          <code>lieu</code> (Place), <code>rencontre</code> (Encounter),{" "}
          <code>combat</code> (Combat), <code>trouvaille</code> (Find),{" "}
          <code>fil</code> (Thread), <code>crepuscule</code> (Dusk),{" "}
          <code>memoire</code> (Memory), <code>bestiaire</code> (Bestiary),{" "}
          <code>evenement</code> (Event). No accents, no capitals: the codes
          are the same in every language.
        </li>
        <li>
          <strong>Playing without badges</strong>: on Quest, just before the
          Journal, “The Celestial Inspiration” unfolds: tap a badge, it’s as if
          you held it to your phone. With no quest in progress, “Quest without a badge”
          declares one.
        </li>
        <li>
          The <strong>title page</strong> (Questaria, Quest everywhere, as you
          want) shows when the app opens, and comes back if the app has
          received no badge for two minutes. At the bottom, if ticked in the Settings (6.63), a scroller in the
          style of 1980s demos runs “Hello” and “Peace” in Questaria’s six
          languages, in three styles that follow one another at random
          (raster bars, the wave, the mirror), endlessly. Tap it to enter:
          it no longer fades away on its own.
        </li>
      </ol>
    ),
  },
  {
    id: "journee",
    icone: "route",
    titre: "A day of play",
    contenu: (
      <>
        <ol>
          <li>
            <strong>Dawn</strong>: the day opens. Read the weather, tick who
            goes with you, note the day’s plan if you like.
          </li>
          <li>
            <strong>The day’s facts</strong>: Road, Place, Encounter, Combat,
            Find, Thread… as the story unfolds.
          </li>
          <li>
            <strong>⚑ Action</strong>: next to “Note an event”, to play a
            moment in full rather than in one roll. Climbing a cliff, fording a
            river, searching a crypt: you chain checks (a hero, a skill, a DC
            if you like, a bonus or a penalty), story, the Oracle’s answer,
            consequences (HP lost or regained, time going by). Optionally, a
            challenge: so many successes before so many failures. The Action
            stays open from one day to the next and is written into the journal
            at every step; you close it as succeeded, failed or over.
          </li>
          <li>
            <strong>Dusk</strong>: the camp, the night, then “And the quest?”:
            continue tomorrow, pause it, or close it.
          </li>
          <li>
            Lost? <strong>Memory</strong> sums it all up for you.
          </li>
        </ol>
        <h3>The eleven badges</h3>
        <ListeBadges roles={ROLE_BADGES} />
        <h3>Good to know</h3>
        <ul>
          <li>
            The same badge tapped twice in less than 10 seconds only counts
            once.
          </li>
          <li>
            A badge tapped at the wrong moment (no quest, day closed) isn’t
            lost: the app offers to start the quest or open the day, then
            replays it.
          </li>
          <li>
            Tapping a line of the journal (Quest tab) lets you complete or
            correct it.
          </li>
          <li>
            <strong>The quest’s setting</strong>: when creating a quest, you
            choose “⚔ Medieval fantasy” (the default) or “🏙 Urban”. An urban
            quest changes the journey landscape: no more hills or forests, but
            a town, greyer and less cheerful, in three rows of buildings
            (aerials, water tanks, chimneys, a few gables) and a street with
            lamp posts. By day the windows are dark; at night one in three
            lights up and the lamps glow. The weather does not change: it
            rains, it snows (the snow whitens the roofs), fog drowns the
            distance. No campfire, no birds: you only hear the weather. The
            caption says “In town”.
          </li>
          <li>
            <strong>The journey landscape</strong>: at the top of the home
            screen, a banner paints where the journey stands. The terrain of
            the road (forest, mountains, high mountains above a sea of clouds,
            steep cliffs, a pass and its cairn, a glacier and its crevasses,
            plains, swamp, snow, coast…) draws the horizon, under snow if it
            is ticked or falling, repainted by climate and season (desert, jungle, russet
            autumn, white winter). Snow settles on the trees with the cold: the tip of the firs
            in winter, bands on their branches after heavy snowfall, and a thin
            rim on the bare branches of dead trees; its edge is never a ruler
            line, it ripples like the ridges. The place you are in sets its buildings on
            it (village, town, fortress, ruins, shrine, port…). The sky follows
            the time of day: the sun and moon on their arc, stars at night, and
            the day’s weather. When it snows, the mountains whiten from the peaks down:
            the first morning, only the distant summits; then the snow line
            comes down hour by hour, and starts lower the next day if it keeps
            snowing. The snow hugs the ridges, runs down the gullies, turns pink
            at dawn and sunset; its shade is blue. When the snow stops, it melts
            slowly over the following days (slower in bitter cold). In a <strong>blizzard</strong>, the wind drives the flakes almost sideways in gusts, the distance vanishes into a white that comes and goes, and more snow settles. In <strong>fog</strong>, banks of mist drown the foot of each ridge: the distance becomes a row of shadow-puppet silhouettes, paler and paler, and in the mountains the highest peaks rise out of the mass. The landscape drifts slowly in <strong>parallax</strong>: the distance barely, the foreground more, one way then the other (setting “The landscape drifts slowly”, on by default). The <strong>◉</strong> button, top right of the banner or full screen, keeps the moment as a <strong>journey photo</strong>: a line in the day’s Journal, with its thumbnail, and the Questadex “Journey” album, which gathers them all (they also appear in the Reverie and the montage bench). On the road, the <strong>☆</strong> star beside it keeps the journey: the route (destination, terrain, distance) and its landscape of the moment (season, climate, weather, hour, photo), in the <strong>Starred journeys</strong> list on the home screen; the Adventure workshop reuses them. <strong>Night-light mode</strong> (Settings, off by default): while the landscape is full screen, the iPhone won’t go to sleep; sideways and in real time, it keeps watch with you (plug it in). In a blizzard, the peaks whiten one and a half times faster, hour by hour. The sun and moon breathe in their halo, like the die that
            glows on a critical: white in the morning, yellow at noon, orange in
            the evening, ember at sunset, silver at night. Each day has its own
            breath; some days the sun casts long rays, some nights the pale moon
            shines out within a ring. Behind an overcast sky or fog, you can
            still make it out. Clouds have their shapes: billowing cumulus on a
            flat base, cirrus combed out high up, long grey sheets, storm
            towers; gilded by dawn and sunset, rimmed with silver under the
            moon. They drift slowly, from far to near, giving you time to watch
            them (faster when the wind blows). Each halt moves the horizon on; while the
            Company stays, it holds still. Once the day is closed, a fire glows
            at camp, the hot air shimmering above its flames. Watch it for forty-five seconds without touching anything: the journey song slowly rises (a flute, a walking harp, a drum keeping the pace); scroll, and it fades away while the sounds stay. On it: the day, the time of day and the weather, then the
            place or the terrain. Tap it to gaze at it full screen, on its
            own, from top to bottom of the screen; the weather sounds can be heard there if you ticked
            them, and in fair weather birds by day, crickets at night, the fire
            at camp. On the home screen, the “Landscape sounds” box (unticked
            at first) brings them in waves: half a minute to a minute of
            sound, then one to three minutes of silence, and back they come.
            They grow quiet as you scroll away from the landscape, and come
            back as you scroll up to it. The sky, its course and the fractal ridges come from the
            landscape engine Emmanuel wrote for the PicoCalc.
          </li>
          <li>
            <strong>Photo of the day</strong> (optional): at Dawn, or when you
            set out at night, “Photo of the day” takes or picks a photo. It
            adorns the day with a banner: slide your finger to frame it. You
            find it on the home screen, in the journal, in Memory and in
            “Previously…”. The backup takes it along.
          </li>
          <li>
            The <strong>Journal</strong> title on the home screen folds the
            journal; the app remembers your choice (setting “Journal open on
            arrival”).
          </li>
          <li>
            Each quest has its own journal. The home screen shows the one of
            the quest in progress; the buttons above the journal open another
            quest’s (✦ marks the quest being followed).
          </li>
          <li>
            Tapping a line of the journal also opens{" "}
            <strong>In the journal</strong>: <strong>↑ Go up</strong> places it
            later in the day, <strong>↓ Go down</strong> earlier (the most
            recent are at the top). <strong>Erase this entry</strong> removes
            the line and what it created (a place, an NPC, an item, coins, a
            thread, a fight and its XP); the app first shows what will go. Dawn
            and Dusk can’t be erased.
          </li>
          <li>
            A badge tapped by mistake: <strong>Cancel this tap</strong>, at the
            bottom of its screen, removes the line it just wrote and what it
            created, and the day goes back to where it was (on the road, on
            the spot, at the same place). Everywhere except Dawn and Dusk.
          </li>
          <li>
            <strong>Setting out by night</strong>: tap Dusk a second time (at
            least 10 seconds later). The day reopens in the dead of night; the
            Long Rest is lost. The next Dusk brings you back to camp.
          </li>
          <li>
            Time is counted in days and hours of travel, never in miles.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "pratique",
    icone: "noter",
    titre: "Questaria in practice",
    contenu: (
      <>
        <p>
          Nothing beats a game to understand. Follow Aldric, a fighter, and
          Ysolde, his cleric companion, for a day and a night. In{" "}
          <em>italics</em>, what happens in your head; next to a dot, the badge
          you tap and what the app answers.
        </p>
        <p class="contexte">The names are made up: put your own in.</p>

        <h3>0. Before the first game: your heroes</h3>
        <p>
          A quest always sets out with at least one hero. Before the first
          badge, open <strong>Grimoire › Fellowship</strong> and tap “New
          hero”. The sheet fills in step by step: identity, ability scores,
          proficiencies, equipment, combat, weapons, magic, notes. Only the
          name is required; the rest can wait.
        </p>
        <Recit>
          Aldric, human fighter, a blacksmith’s son. Ysolde, a cleric who left
          her temple to follow him. Two sheets, two “Welcome”, and the
          Fellowship is ready.
        </Recit>
        <p class="contexte">
          Forgot? No problem: if you declare a quest without any hero, the app
          stops you with “No one to set out”. The “Create a hero” button takes
          you to the creation, then brings you back to your quest, its title
          already written and your hero already ticked.
        </p>

        <h3>1. The morning of departure</h3>
        <Recit>
          Day breaks over the valley. Aldric promised Master Corvin, the
          ferryman, to find the messenger who never came back from
          Highmist.
        </Recit>
        <Geste b="aube">
          No quest yet: the app has you declare one. You call it “The
          Ferryman’s Debt”. Under “Who sets out?”, your heroes from the
          Fellowship: Aldric and Ysolde, created just before, are already
          ticked. You set out.
        </Geste>
        <Geste b="aube">
          The next day and the days after, Dawn opens the day: “Three possible
          mornings” for the weather (or <em>Surprise</em>), “Who goes with you
          today?”, and if you like, the photo of the day.
        </Geste>
        <Recit>
          Cold mist, low sky. Ysolde pulls up her hood: “Bad weather for the
          forest paths.”
        </Recit>

        <h3>2. On the road</h3>
        <Geste b="route">
          “I set out for…” Highmist. On foot, a day’s walk by your
          reckoning, terrain <em>forest</em>, pace <em>normal</em>. The app
          reminds you of the rule: Disadvantage on Stealth at this pace. “On
          the road!”
        </Geste>
        <Recit>
          Four hours of walking. The path narrows. Noon: a halt.
        </Recit>
        <Geste b="route">
          Tapping Road on the way means a halt. “How many hours have you
          traveled since your last halt?” Four. Then “What happens?”: a sign comes up — crows
          circling above the same spot. <em>Draw near</em>, <em>Avoid</em> or{" "}
          <em>Pass by</em>?
        </Geste>
        <Recit>
          Aldric draws near. Away from the path, a body. The grey cloak of the
          ferryman’s messengers.
        </Recit>

        <h3>3. What you find on a dead man</h3>
        <Geste b="trouvaille">
          “Three possible finds”, or a <em>Surprise</em>. You keep a clue: a
          broken wax seal. You note where it comes from. It joins your clues,
          ready to be tied to a thread.
        </Geste>
        <Recit>
          The messenger wasn’t robbed. He wasn’t killed for his purse.
        </Recit>

        <h3>4. The Oracle answers, a thread opens</h3>
        <Recit>
          Who did this? You have no idea. Ask fate.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.oracle}
          </span>
          <span>
            <strong>Oracle</strong> (Dice tab) — “Is the murderer still nearby?”,
            likelihood <em>Likely</em>. Answer: “<strong>Yes, but</strong>”.
            Yes, but he fled: fresh tracks lead towards the village.
          </span>
        </p>
        <Geste b="evenement">
          This answer changes everything: you note it with one gesture (“Note
          the Oracle’s last answer”), and you make it a{" "}
          <strong>★ highlight</strong>. It will shine in the journal.
        </Geste>
        <Geste b="fil">
          A plot has just been born. You open a thread: “The murdered
          messenger”, nature <em>mystery</em>, and you tie the seal to it.
          From now on, it will follow you day after day until you resolve it.
        </Geste>

        <h3>5. Arriving at the village</h3>
        <Geste b="lieu">
          “Arriving at…” Highmist, <em>a new place</em>. The ideas help you
          paint it: a smell, a sound, a strange detail. You keep: shutters
          closed in broad daylight.
        </Geste>
        <Geste b="rencontre">
          “Three possible faces”, or a <em>Surprise</em>. You choose a wary
          innkeeper, set her attitude, note what she says. She enters your
          book of NPCs.
        </Geste>
        <Recit>
          “A man in black came by last night. He was looking for the
          ferryman’s messenger.” Aldric clenches his fist around the broken
          seal.
        </Recit>
        <Geste b="fil">
          The thread moves forward. The app suggests three next steps: a
          complication, a help, a revelation. You take the revelation, which
          speaks of your innkeeper.
        </Geste>

        <h3>6. Things go wrong</h3>
        <Recit>
          On the way out of the village, growls. The man in black’s beasts?
        </Recit>
        <Geste b="bestiaire">
          The encounter generator opens in the Grimoire: a pack of wolves,
          matched to the party. “Fight” starts the melee: initiative, hit
          points, attacks, everything is tracked.
        </Geste>
        <Recit>
          Ysolde falls Prone, Aldric holds firm. The last wolf limps away.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.combat}
          </span>
          <span>
            <strong>End of the fight · to the journal</strong> — the fight is
            recorded, the XP shared among those who fought.
          </span>
        </p>
        <Geste b="combat">
          You played a fight in your head, without the melee? Tap Combat
          afterwards: the opponents, who fought, the XP. The journal is up to
          date.
        </Geste>

        <h3>7. The evening</h3>
        <Geste b="crepuscule">
          “Where do you sleep?” In camp, this time, under the firs. The watch:
          “What happens tonight?” A sign — a branch cracks, very close.{" "}
          <em>Draw near</em> or <em>Stay hidden</em>? If things go wrong, “It
          turns into a fight”.
        </Geste>
        <Recit>
          The night stays calm, in the end. Long Rest: strength returns, Ysolde
          can pray again.
        </Recit>
        <Geste b="crepuscule">
          Then the review. “The Oracle’s chaos”: the day was out of control,
          +1. “Threads left hanging”: the messenger is still waiting. “A line
          for tomorrow”: <em>The man in black knows I’m after him.</em> And the
          quest? We continue tomorrow.
        </Geste>

        <h3>8. The next day</h3>
        <Geste b="aube">
          “Previously…” gives you back the day before and your line for
          tomorrow. The story picks up exactly where you left it.
        </Geste>
        <Geste b="memoire">
          A week without playing? Memory tells you everything: the quest, your
          companions, the latest facts, the open threads. “Where am I?” is the
          question it answers.
        </Geste>

        <h3>9. A sleepless night</h3>
        <Recit>
          Midnight. Aldric isn’t sleeping: a light is moving in the ruined
          tower.
        </Recit>
        <Geste b="crepuscule">
          Tap Dusk a second time, at least 10 seconds later. The day reopens
          in the dead of night, without a Long Rest. All the badges work as
          they do by day. The next Dusk brings you back to camp.
        </Geste>

        <h3>When you’re stuck</h3>
        <ul>
          <li>
            Almost every badge offers <em>Surprise</em> or{" "}
            <em>3 suggestions</em>: take, adapt, or ignore.
          </li>
          <li>
            A question with no answer? The <strong>Oracle</strong>. Out of
            words? Its <strong>inspiration</strong> buttons.
          </li>
          <li>
            Forgot to tap a badge? Tap it now: the exact order matters less
            than the story. A line of the journal is corrected by tapping it.
          </li>
          <li>
            A rule? Grimoire, <strong>§ Rules</strong> tab.
          </li>
        </ul>
        <p>
          The app suggests, you decide. Everything it draws is only an idea:
          if it doesn’t fit your story, change it.
        </p>
      </>
    ),
  },
  {
    id: "aventures",
    icone: "aventure",
    titre: "Adventures",
    contenu: (
      <>
        <p>
          An <strong>adventure</strong> is a quest written in advance:
          chapters that follow one another or branch off, places, NPCs,
          threads, clues, treasures and encounters prepared beforehand. You
          play it solo with your badges, run it as a GM at your table, or send
          it to someone else. Everything starts from the{" "}
          <strong>Adventures</strong> tile on the home screen.
        </p>
        <p class="contexte">
          To discover it, tap “Add the sample adventure”: The Ferryman’s Debt,
          four chapters and two endings.
        </p>

        <h3>Playing an adventure</h3>
        <ol>
          <li>
            Tap <strong>Play</strong>, choose your heroes (or the author’s
            pregenerated heroes), then “Set out on the adventure”.
          </li>
          <li>
            The introduction and the first chapter appear. Each announcement
            stays on screen until “Continue”.
          </li>
          <li>
            Play with your badges, as usual. When the adventure has prepared
            something, the badge offers it in an orange frame marked ❖: its
            places on the Place badge, its characters on the Encounter badge,
            what it has hidden on the Find badge.
          </li>
          <li>
            Nothing is shown in advance: a place, an NPC or a clue appears when
            its chapter comes, and its text is revealed when you tap it.
          </li>
          <li>
            On the home screen, the adventure’s card recalls the chapter and
            its objective. It also offers the encounters ready here:{" "}
            <strong>Fight</strong> starts the melee.
          </li>
          <li>
            Some chapters follow on their own (reaching a place, finding a
            clue, winning a fight). Otherwise, tap{" "}
            <strong>Objective reached</strong> and choose what happened.
          </li>
          <li>
            In the last chapter, “End the adventure” gives the last reward and
            closes the quest.
          </li>
        </ol>
        <p class="contexte">
          Chapter rewards (XP, coins) come when you leave it. The Memory badge
          reminds you where you are.
        </p>

        <h3>Writing an adventure</h3>
        <p>
          <strong>Write an adventure</strong> opens the Workshop. Everything
          is saved as you type: nothing to remember, nothing to lose. Five
          tabs:
        </p>
        <ul>
          <li>
            <strong>Overview</strong>: title, hook (visible before playing,
            without giving anything away), level, introduction, objective.
          </li>
          <li>
            <strong>Chapters</strong>: what happens, the objective, the GM
            notes, the reward. Then the <strong>follow-ups</strong>: “When…”,
            towards which chapter, and, if you like, “On its own, if…” an event
            (reaching a place, meeting an NPC, finding a clue or a treasure,
            winning an encounter). A chapter without follow-ups is an ending.
            Several follow-ups make a branch. <strong>The chapter’s
            journey</strong>: pick one of your starred journeys; during that
            chapter, the Road offers it ready to go (destination, terrain,
            distance).
          </li>
          <li>
            <strong>Books</strong>: places, NPCs, threads, clues, treasures,
            encounters. For each, “Available”: from the start or from a
            chapter on, and often “Where”.
          </li>
          <li>
            <strong>Extras</strong>: pregenerated heroes copied from your
            Fellowship, and your world maps, where you pin the adventure’s
            places.
          </li>
          <li>
            <strong>Check</strong>: the app points out a chapter nothing
            reaches, a follow-up that leads nowhere, an adventure without an
            ending.
          </li>
        </ul>

        <h3>Sharing</h3>
        <p>
          <strong>Share</strong> creates a <em>.questaria</em> file to send by
          AirDrop, Messages or email. It takes everything along: chapters,
          books, homebrew creatures, maps and pregenerated heroes. On the
          other side, <strong>Receive an adventure</strong> opens it and adds
          it to the library.
        </p>

        <h3>As a GM</h3>
        <p>
          <strong>Read as GM</strong> shows the whole adventure: chapters to
          come, secrets, GM notes, possible endings. A warning protects those
          who want to keep the surprise. During a game, the adventure’s card
          on the home screen leads there too.
        </p>
      </>
    ),
  },
  {
    id: "quetes",
    icone: "pause",
    titre: "Several quests",
    contenu: (
      <>
        <p>
          Only one quest is followed at a time; the others wait on pause.
        </p>
        <ol>
          <li>
            At <strong>Dusk</strong>, choose <strong>Pause</strong> in “And
            the quest?”.
          </li>
          <li>
            At the next <strong>Dawn</strong>, the app asks what you are doing
            this morning: resume a paused quest, or start a new one.
          </li>
          <li>
            A new quest can be <em>linked</em> to another one: the party
            splits, a meeting, a sequel. Then tick who sets out.
          </li>
        </ol>
        <p>
          Each hero is in only one quest. Ticking them at Dawn brings them
          along and takes them out of the other one. Each quest keeps its own
          day, season and weather. The <strong>Chronicle</strong> (Memory
          badge) shows the tree of quests.
        </p>
      </>
    ),
  },
  {
    id: "grimoire",
    icone: "fiche",
    titre: "The Grimoire",
    contenu: (
      <>
        <p>Six tabs at the top, as icons:</p>
        <ul>
          <li>
            <strong>⚜︎ Fellowship</strong>: your heroes. Creation in 8 steps,
            then a living sheet: every number can be tapped and rolls the
            dice. HP, rests, XP and leveling up happen there.
            <p>
              <strong>Gender</strong>: at the “Who is it?” step, Female, Male or
              Unspecified. In French and Spanish, the class and species agree
              with it (Magicienne, Maga); unspecified, they keep their official
              name. NPCs have the same choice, on their sheet in the book.
            </p>
            <p>
              <strong>Exchanging heroes</strong>: under the list, “Export”
              lets you tick the heroes who leave (those of the Fellowship are
              ticked in advance) and makes a file: the whole sheet, the XP
              earned and the portrait. The journal and the quests stay here.
              “Import” adds the heroes of such a file, at rest: open a sheet
              and “Recall to the Fellowship” to set out with them. Importing
              the same file twice gives two heroes. A world’s spells travel
              with that world’s file.
            </p>
          </li>
          <li>
            <strong>♞︎ Bestiary</strong>: the SRD creatures and your own,
            sorted by world. The “+” next to the number of creatures creates
            one; the generator suggests encounters matched to your heroes. The
            ⚄ die draws a random creature for a CR, in the ticked worlds (the
            SRD alone by default); on its sheet, “Quest fight” or “Free
            fight”.
            <p>
              <strong>Worlds</strong>: the “Worlds” button lists yours, with
              their creatures, their spells and their magic items. Rename
              them, share them as a file, erase them, or import a world you
              received: QuestMonster, Heroes &amp; Dragons, Dragons… A file
              replaces what it brings (its creatures, its spells, its magic
              items) and leaves the rest of the world in place. You can pick
              several files at once: the app lists them, says which ones
              already exist and which ones can’t be read, then “Import all”
              brings them in one after the other. Heroes and magic items can
              also be imported from several files.
            </p>
            <p>
              <strong>Fixed HP and damage</strong>: when entering a creature,
              “—” as the number of dice gives fixed HP (the bonus alone: “40
              HP”) or a line of fixed damage (“1 Piercing damage”). That is the
              case for summoned spirits, whose values come from the spell’s
              level.
            </p>
            <p>
              <strong>The portrait</strong>: at the top right of every sheet, a
              golden frame awaits its photo. Tap the camera to put a photo in
              it: your miniature, a sketch, the game table, whatever you like,
              whenever you like; the photo is cropped square. Tap the portrait
              to see it large, change it or remove it. In the list, a creature
              with a portrait has its name in orange. Portraits go into your
              backup.
            </p>
            <p>
              <strong>Videos</strong>: the same camera also takes a short video,
              wherever there is a frame (creatures, heroes, NPCs, places, items,
              halts, events, Actions, dungeons, adventures, quests). You can also
              import one from your photos or files: MP4 or MOV (the iPhone’s,
              H.264 or HEVC) play everywhere; on a computer WebM works too, and
              MP4 in H.264 is the safest. A long video is fine: you choose where
              to start. Pick 1 to 10
              seconds; it becomes silent and square, and brings the frame to
              life: a living portrait. Its first frame serves as the photo
              (Questadex, Reverie). Shown large, its settings: <em>Once</em>,{" "}
              <em>Loop</em> or <em>Blended loop</em>, where the last frames melt
              into the first and the seam disappears; the slider sets how long
              the blend lasts (0.5 s by default). In the Journal, an event or an
              Action with a photo or video shows a thumbnail, animated; tap it
              to enlarge it.
            </p>
            <p>
              <strong>My notes</strong>: at the bottom of every sheet, SRD ones
              included, a folded area waits for you. Write what you know about
              the creature, where your company met it, what worked against it.
              It saves on its own; clearing the field deletes the note. A sheet
              with a note opens it by itself. Spell and magic item sheets have
              the same notebook. Your notes stay on this device and go into your
              backup, never into the worlds you share; they follow the sheet in
              all three languages. Under the text, “＋ Photo or video” adds an
              album to the note: your photos, drawings, short videos (1 to 10
              seconds, blended loop), up to 24. Tap a thumbnail to enlarge it,
              move to the next one or remove it; the ✕ in the corner of each thumbnail removes it in one tap.
            </p>
            <p>
              <strong>Categories</strong>: on the sheet, the color of the name
              tells the monster’s stature, like a card’s rarity. Grey for a
              common one (CR 0 to 1), green uncommon (2 to 4), blue rare (5 to
              10), purple very rare (11 to 16), gold legendary (CR 17 and up,
              or with legendary actions).
            </p>
            <p>
              <strong>The list, by letter</strong>: creatures are sorted under
              big letters (A, B, C… then “#” for numbers and signs). All are
              closed at first; tap a letter to open it, and it stays open, even
              after restarting the app. A search by name, or a short list,
              shows at once. The Bestiary remembers the chosen world and
              reopens on it; coming back from a sheet, you find the list where
              you left it.
            </p>
            <p>
              <strong>Folded sheet</strong>: Traits, Actions and the following
              sections are closed at first; tap a title to open it. The
              “Folded sheets” setting keeps them open if you prefer.
            </p>
            <p>
              <strong>Starting from…</strong>: when creating, under the world,
              “Start from an existing creature” fills everything in from a
              creature of the bestiary (an Ancient Red Dragon for your Smaug).
              Change the name and whatever you like: the original stays
              intact. If the original creature has a portrait photo, a video,
              a note or photos and videos in its notes, the “Inheritance” box
              asks whether you want to inherit them: “Yes, the inheritance”
              copies its full notes (text, photos, videos) and its portrait
              photo onto the new creature when you save; “No, the sheet only”
              takes only the sheet. They are copies: one never touches the
              other. Your creatures are written in the app’s language, like
              the SRD in that language; a creature written in one language
              reads in the others.
            </p>
            <p>
              <strong>The description</strong>: in the identity step, under the
              alignment, a free field to say who the creature is, where it comes
              from and how to play it (a blank line separates two paragraphs).
              It shows at the top of the sheet, above the Traits, and travels
              with the world in its file. The 330 SRD creatures have one too:
              the SRD gives none, so Questaria wrote them, in all three
              languages. Starting from a creature keeps its description.
            </p>
          </li>
          <li>
            <strong>❖ Questadex</strong>: the collection of your photos,
            numbered creatures and albums (see “The Questadex”).
          </li>
          <li>
            <strong>✥ Atlas</strong>: all your maps, one door per world (see
            “The Atlas and the maps”).
          </li>
          <li>
            <strong>Your own names</strong>: when you create a hero, an
            antagonist or a creature, the abilities step asks “Rename the
            abilities and skills?”. Keep the usual names, or give your own:
            three letters for the short form (MUS instead of Str), the full name
            (Muscle), and a new name for any skill you like (Shadow instead of
            Stealth). Only the names change: underneath, it is still Strength,
            Dexterity… with the same rules, calculations and rolls. A blank
            field keeps the usual name; edit the sheet to come back to it.
          </li>
          <li>
            <strong>⚜︎ Antagonists</strong>: a unique enemy who comes back
            (Auril, Smaug…). The Bestiary’s “+”, then “An antagonist”, offers
            two ways: <em>Like a hero</em> (the same wizard, plus their world
            and their CR; “Fight” brings them into the fray) or{" "}
            <em>Like a creature</em> (a monster, with the “Antagonist” box
            ticked). On a creature’s sheet, “Make it an antagonist” creates a
            copy under your name. A monster antagonist enters a fight alone,
            never as “Smaug 2”, and <strong>keeps its wounds</strong> from one
            fight to the next (except in a free fight); its sheet shows its HP,
            and “Full recovery” brings them back to maximum. The random
            draw never offers it. Defeated at 0 HP, it brings the XP of its CR. In the
            list, antagonists have their own section, “⚜︎ Antagonists”, closed
            like the letters: tap it to unfold it (a search by name opens it).
            Inside, they are sorted alphabetically, heroes and creatures mixed,
            under their own letters A, B, C… that unfold one by one, like the
            creatures’ letters.
          </li>
          <li>
            <strong>✧ Spells</strong>: the spell compendium. On a
            spellcaster’s sheet, choose your spells then cast them: the app
            counts the slots and the concentration. When a spell brings a
            creature (the otherworldly steed of Find Steed, the draconic
            spirit…), its name underlined in the text opens its game profile:
            ability scores, actions, dice to roll with a tap.
            <p>
              <strong>The list, by letter</strong>: as in the Bestiary, the
              spells are sorted under big letters, all closed at first; an
              opened letter stays open. All the spells are there, even a
              spellbook of a thousand. A search by name, or a short list, shows
              at once. The compendium remembers the chosen world, and coming
              back from a sheet you find the list where you left it.
            </p>
            <p>
              <strong>Your spells</strong>: “+” then “A spell” creates one,
              stored in a world (“Dragons”, “Heroes &amp; Dragons”…), like the
              creatures. “Start from an existing spell” fills everything in
              from another one; on a spell’s sheet, “Create a spell from this
              one” does the same. Give it its dice (8d6 fire, +1d6 per slot
              level, rays, healing…): the preview shows them at each level and
              rolls them with a tap while you write. Yours carry the dot and
              the name of their world; the compendium’s world chips show only
              the SRD’s, or only a book’s: you see at a glance what it adds.
            </p>
            <p>
              <strong>The dice of a cast spell</strong>: when a hero casts a
              spell, its button shows the dice already worked out for them,
              according to the chosen slot and their level. Two modifiers can
              be added, if the spell says so: the spellcasting one (“1d8 + 3
              healing” for Cure Wounds), or, for a spell wielded like a weapon
              (a psychic blade, say), the better of their Strength or
              Dexterity. The latter also has its Attack button: proficiency +
              that same modifier. Dice that go up “every two levels” (Flame
              Blade) are respected. A spell without known dice is rolled from
              its text; add your bonus on the tray, the golden rule always
              allows it.
            </p>
            <p>
              <strong>Heroes</strong> learn the SRD spells alone by default;
              when choosing spells, tap a world’s chip to open its spells to
              your heroes. A spell is edited or erased from its sheet; erased,
              it leaves the spellbooks. Sharing a world takes its spells along
              with its creatures.
            </p>
            <p>
              <strong>Like the Bestiary</strong>: the world chips filter the
              compendium, “Worlds” opens the same screen as in the Bestiary
              (rename, share, import, erase), and “+” offers “A spell” or “A
              spell book (file)”. A book adds its spells to the world it names,
              without touching its creatures; a creature file, the other way
              round, leaves its spells in place. This is how knowledge books
              are added to Questaria.
            </p>
          </li>
          <li>
            <strong>⚔︎ Combat</strong>: initiative, turns, everyone’s HP. The
            rolled damage is applied with a tap; at the end, the fight is
            recorded in the journal.
            <p>
              <strong>Outside combat too</strong>: under a damage or healing
              roll, “Outside combat: on whom?” offers your Fellowship’s active
              heroes. The Paladin casts Cure Wounds from their sheet, you tap
              Safa, and her HP go back up, even from 0. A healing spell arrives
              already in “healing” mode. A trap or a fall: roll the dice and put
              the damage on the victim.
            </p>
            <p>
              <strong>Rounds</strong>: “Everyone’s initiative” sorts the list,
              then “Start round 1” frames the first to act.{" "}
              <strong>Next turn</strong> moves to the next one (even if they
              can do nothing), skips the creatures that are down, keeps the
              heroes who are down (their death saving throws) and counts the
              rounds. The fight recorded in the journal says “in N rounds”.
            </p>
            <p>
              <strong>Attacks</strong>: hero, monster or spell, every attack
              roll offers its <strong>Damage</strong> just below, doubled on a
              critical hit. A monster’s damage is read in its text, with its
              type (“1d4 + 2 Piercing”), and the damage it announces with
              “plus” is added. In a fight, a monster’s attack is compared with
              the AC of the heroes engaged: the tray says who is hit (“Hits
              Lyra (AC 12) — not Aldric (AC 17)”) and the Damage only comes if
              at least one hero is. A natural 20 hits everyone, a natural 1 no
              one. It’s up to you to know which hero the monster attacks: you
              roll the damage, then apply it to the target with a tap.
            </p>
            <p>
              <strong>A combatant’s sheet</strong>: the bar at the top opens
              THAT combatant (“Kobold 2”, not both). A banner at the head of
              its sheet shows its HP of the moment, which follow every blow,
              with − 5, − 1, + 1, + 5. Down to 0 HP, it is “☠ Out of the fight”,
              on its sheet as in the list.
            </p>
            <p>
              <strong>Sides</strong>: “⇄ With you” makes a creature or an
              antagonist an ally; it brings no XP and takes none.{" "}
              <strong>Free fight</strong> (a box to tick before the first
              combatant): to practice or to pit two monsters against each
              other, side ◆ against side ◇. Nothing is recorded, and at the end
              all the sheets go back to how they were (HP, spells, resources,
              concentration).
            </p>
            <p>
              <strong>Questamatic</strong>: the fight that plays itself (button
              next to “Everyone’s initiative”). Before starting: who plays by itself
              (everyone by default; untick a hero to play them yourself), the
              golden rule (−5 to +5 to each side’s attack rolls) and the speed.
              Then one action per screen: the d20 rolling, “14 + 4 = 18 against
              AC 16”, hit or miss (natural 20: critical, doubled dice; natural
              1: miss), the damage dice and the hit points dropping. Everyone
              aims like a tactician: they finish off the most wounded if they
              can, otherwise strike at random among those still standing, never
              at a hero already down. Creatures use the attacks on their sheet
              (and their multiattacks), heroes their weapons (and Extra
              Attack); a hero who prepared Cure Wounds or Healing Word first
              gets a fallen ally back up, spending a slot. A hero who is down
              makes death saves. Slow, normal or fast playback, pause, “Next”
              to go at your own pace, “Take back control” to return to the
              tracker. The fight stops when a hero falls (carry on, take back
              control or flee) and on your turn if you play a hero. Everything
              counts as if played by hand: HP on the sheets, then “End and log
              the fight” (XP at the end); in a free fight, nothing stays. A
              free fight also suits a duel (two dragons, a bet): move one of
              them to side ◆ with “⇄”, start, and the end announces the winning
              side and who is still standing.
            </p>
          </li>
          <li>
            <strong>§ Rules</strong>: the SRD in your pocket. Playing the game,
            character creation, character origins, feats, equipment, spells,
            the rules glossary, the gameplay toolbox (travel, poisons, traps,
            encounters) and the magic items from A to Z. A search that ignores
            accents, bookmarks (☆) and dice that roll with a tap. Among the
            legendary items sleep two items the SRD doesn’t know, marked ✦
            Questaria: “The Questaria Journal” and “The Ring of the
            Questaberge”, the flying citadel you stow in a ring, which crosses
            long distances one camp at a time.
          </li>
          <li>
            <strong>Magic items by world</strong>: the list is sorted like the
            spell compendium, by foldable letters, with the search and the
            rarity. The SRD (and its ✦ Questaria items) is the base; at the
            bottom, “Add magic items (file)” imports those of a book into its
            world (the same as its creatures and spells), and a chip per world
            appears at the top. These items can be found with the Rules
            search, take a ☆ bookmark, travel in the backup and in the world’s
            sharing, and go with it if it is erased. In the Fellowship, at the
            Equipment step, “Add a magic item” offers them, sorted by world:
            the item arrives magic, attuned if it requires it, with its AC and
            saving throw bonuses for the Ring of Protection and the Cloak of
            Protection.
          </li>
          <li>
            Everywhere in the app (rules, spells, features, monsters), the
            terms underlined with dots (Grappled, Long Rest, Advantage…) open
            their definition with a tap.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "carte",
    icone: "carte",
    titre: "The Atlas and the maps",
    contenu: (
      <>
        <p>
          The <strong>Atlas</strong> (Grimoire, ✥ tab, or the Atlas tile on
          the home screen) holds all your maps. Each world is a door: behind
          it, its maps, sorted by family — World, Regions, Cities, Dungeons,
          Plans, Others. As for monsters and spells, the world is the way in to
          everything that belongs to it.
        </p>
        <ul>
          <li>
            <strong>Add a map</strong>: open a world’s door, then “Add a map”.
            Choose its name, its family and the image from Files or Photos; it
            stays in the phone and opens offline.
          </li>
          <li>
            <strong>Import several maps</strong>: on the same screen, choose
            the world and the family, then select all the images at once. Each
            becomes a map named after its file (“03_the-tower_of-the-mage.jpg”
            gives “03 the tower of the mage”), in the order of the names. A
            counter follows the import; an unreadable image is reported without
            stopping the others. You rename them afterwards if need be, in the
            ⚙︎ sheet.
          </li>
          <li>
            <strong>Resume</strong> reopens the map of the quest being followed
            (or the last one viewed). Tapping a map in the Atlas opens it full
            screen; the <strong>✥</strong> button at the top left takes you
            back to its world’s door, and the chips move from one map to
            another of the same world.
          </li>
          <li>
            A map’s <strong>sheet</strong> (⚙︎): name, world, family, notes, and
            the image to replace. Erasing a map leaves you in its world: the
            next map opens, or, if none is left, the world’s door in the Atlas.
          </li>
          <li>
            One finger pans, two fingers zoom, two quick taps zoom on a point.
          </li>
          <li>
            <strong>Map dressing</strong>: the compass rose at the top right,
            the cartouche at the bottom left (name, world, and the count “3 / 5
            discovered”), the scale at the bottom right if the sheet gives the
            map’s real width in miles. Tapping the cartouche opens the legend.
            The “Map dressing” setting in the Settings removes it to see the
            bare map.
          </li>
          <li>
            <strong>A landmark to discover</strong> (Pin, at the top of the
            list): a place you have heard of, not yet in your book. It appears
            as a golden circle; tap it then “Discovered!” when the Fellowship
            gets there. A place never visited is greyed out.
          </li>
          <li>
            <strong>Exploration</strong>: each map counts its visited places
            and its discovered landmarks; the Atlas adds them up per map and
            per world.
          </li>
          <li>
            <strong>⟿ The travel route</strong>: an orange line links the
            map’s places in the order the quest being followed visited them.
            The ⟿ button, at the bottom left, hides or shows it.
          </li>
          <li>
            <strong>Unknown lands</strong> (⚙︎ sheet, off by default): an old
            parchment covers the map and lifts around the visited places, the
            discovered landmarks, the place of the day and along the route.
            Untick them to enjoy the whole map.
          </li>
          <li>
            <strong>Pin</strong>: choose a place from your book, then tap the
            map where it lies. The <strong>On the map</strong> button of the
            Place badge does the same for the place you are arriving at.
          </li>
          <li>
            <strong>⚔ Battle maps</strong>: their door stands apart, below the
            worlds. These are your tactical combat maps, sorted by terrain
            (Snow, Forest, Dungeon…); importing several maps works there too.
            Here, no places or journeys: <strong>tokens</strong>. “⬤ Token”
            creates one: its name (with “Goblin” already placed, the next one
            becomes “Goblin 2”), what is written on the disc (“G2”, suggested
            on its own), its side (Hero blue, Ally green, Enemy red, Neutral
            grey) and its size; then tap the map to place it. Drag it with your
            finger to move it, the map doesn’t move. Tapping a token shows its
            name and its sheet: Prone (greyed out and struck through),
            Standing, Edit, Remove. In the ⚙︎ sheet, the number of squares
            across gives the tokens their true size: Small and Medium one
            square, Large 2 × 2, Huge 3 × 3, Gargantuan 4 × 4; without that
            number, they are discs readable at any zoom. At the bottom, the{" "}
            <strong>round</strong> counter (− and +), and <strong>↺</strong>{" "}
            resets the map: all tokens removed, back to round 1, for a new
            fight. Everything stays saved: the battle map finds your fight where
            you left it. It is linked to nothing: it is a board of your own,
            not the app’s combat.
            Except in Grimoire mode, during a fight: there it can become the
            fight’s battle map (see Settings → Grimoire mode).
          </li>
          <li>
            The place of the day pulses in orange: <strong>◎ Here</strong>{" "}
            brings you back to it. The Road badge has a{" "}
            <strong>See the map</strong> button to choose your destination.
          </li>
          <li>
            The backup keeps your maps, their sheets, their thumbnails and your
            pins, not the large images (too heavy). After restoring on another
            phone, the app asks you to choose the image again.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "donjon",
    icone: "donjon",
    titre: "The Dungeon",
    contenu: (
      <>
        <p>
          The <strong>Dungeons</strong> tile on the home screen opens an
          old-school dungeon crawler, in green wireframe (or orange, your
          choice in the Settings): the digital counterpart of the Questaria
          board. You move square by square through a maze, seen head-on, like
          in the games of the 80s.
        </p>
        <ul>
          <li>
            <strong>Moving</strong>: ▲ forward, ▼ back, ↶ and ↷ turn, ⇤ and ⇥
            step sideways. Or swipe on the view (up, down, left, right). On a
            keyboard: the arrows, or WASD.
          </li>
          <li>
            <strong>The position</strong> shows just above the view: “Pos 12/07
            · Dir North” (with “Lvl 2” if there are several levels), the column
            then the row, counted from 0 as in the editor and the CSV. The
            “Show position and direction” setting hides it.
          </li>
          <li>
            <strong>The map</strong> shows the squares already seen, the chests
            (gold) and the stairs (blue).
          </li>
          <li>
            <strong>Outdoors</strong>: a dungeon can also be played under the
            open sky, or mix stone and nature. Hedges draw trimmed green walls,
            half height, with rounded tops; trees (sometimes dead, all bare
            branches), boulders and water, in blue tiles on the ground, bar the
            way without hiding what lies behind;
            under the open sky you see far, even without a torch, and above
            you, no ceiling, but stars. A cave entrance goes
            down to the level below, like stairs. Water is crossed by swimming:
            Swim calls for an Athletics check, DC 10; on a failure, the current
            carries you back to the bank. In the editor, these are six more
            brushes; on the map, colors of their own.
          </li>
          <li>
            <strong>Weather</strong>: under the open sky, the weather is that of
            your quest day (with no quest, that of the season). Rain falls,
            the storm flashes and rumbles (if sound is on), the wind carries
            leaves away, snow whitens the ground with turquoise bumps, fog
            swallows the distance, a heatwave makes the air shimmer. It veils
            the view: 4 squares in rain or storm, 3 in snow, 2 in fog. Under
            snow, water freezes: Cross the ice calls for an Acrobatics check,
            DC 10; on a failure, you go back to the bank. Each weather also has
            its own soundscape, made without any file: rain hissing and
            pattering, rolling thunder, gusts of wind, snow muffling
            everything, drops in the fog, the cicadas of a heatwave. Each
            weather can be unticked in the Settings, and so can the sounds.
          </li>
          <li>
            <strong>Three ways to get a dungeon</strong>: random (small, medium
            or large, underground, in a forest, in a hedge maze or as ruins in
            the woods, with rooms, chests, traps, stairs and, often, a secret
            passage to a vault); a CSV file in the PicoCalc format (0 corridor,
            1 wall, and also 2 chest, 3 trap, 4 stairs, 5 entrance (one or
            several), 6 ladder, 7 secret passage, and outdoors 8 hedge, 9 tree, 10 boulder, 11 water, 12 open sky, 13 cave entrance, 14 free wall; a “---” line between two
            levels; up to 100 × 100); or drawn on a grid, square by square.
            “CSV” exports it in that same format: the geometry alone, without
            the triggers, the places or the population (they stay in the
            backup). Whoever imports it populates it.
          </li>
          <li>
            <strong>The marsh</strong> (Beta): a random dungeon style, small or medium only. An edge of dead
            trees and reeds all around; inside, paths of firm ground between stagnant water, reeds, a few
            trees and rocks. Water can be swum across, as elsewhere; reeds and trees, never.
          </li>
          <li>
            <strong>🏔 Nature</strong> (Beta): walking in first person through a landscape, like the Horizon
            Engine on the PicoCalc. The terrain is random for each new dungeon (small, 65 × 65 cells, 1.3 km;
            or large, 129 × 129, 2.6 km), or read from a CSV heightmap (“CSV terrain”: numbers from 0 to 255,
            n lines of n values, or one value per line). You start from point A; far away, the tower of point
            B and its fire, which shows above the hills. The compass at the top shows its direction and
            distance; “Map” opens the little terrain map. You walk as in the dungeon: ▲ ▼ one step (20 m), ↶ ↷
            a twelfth of a turn, ⇤ ⇥ a side step; a finger held on an arrow keeps walking (keyboard: arrows,
            WASD, A and E). Water, the rock of the peaks and the edge of the world stop you. The sky follows
            the phone’s clock: sun, moon, stars. Wandering monsters show up half as often as in a dungeon.
            Reaching the fire is noted in the Journal. “CSV” exports the terrain.
          </li>
          <li>
            <strong>🎈 The zeppelin</strong> (Beta, 6.61): when creating a Nature, you choose 1 to 4 levels; they
            form one big land, laid out in a square like the sea (you walk from one to the next, no edge between
            them); with three levels, the remaining quarter is an inland sea. A Roaring Twenties zeppelin is
            moored near point A: you see it floating above the grass, and it is on the map. Walking up to it
            offers “Step aboard”: you take the helm already airborne, at about 100 m, seen from behind (6.80.2).
            In flight, in 3D, seen from behind: ↶ ↷ (held) turn it, ▲ ▼ set the engines
            (12, 24, 40 km/h: we are here to dream), and it follows the land from on high. Dragging on the view
            swings the camera; “Rear view” brings it back. “Land” sets it down on solid ground (neither water nor
            rock); landed, “Take off” or “Disembark”: you go on foot, the zeppelin stays moored where you left it,
            and you take it again whenever you like. The sky follows the time, and the day’s weather applies up
            there too (clouds, rain, fog). The map of the land, drawn by the app like an atlas map (altitude tints,
            shaded relief, eternal snows, contour lines, forests, compass rose, cartouche, scale), is in the Atlas
            and full screen (“Map”, zoom ×1, ×2, ×4): it shows the fire, the zeppelin and the Fellowship.
            Requires WebGL.
          </li>
          <li>
            <strong>🛡️ The Fellowship on the move</strong> (6.62): the Paladin, Safa and Vesper, as animated sprites (five
            frames per step), walk slowly across the travel banner, end to end, slow down, turn around and set off
            again, in time with the parallax; night darkens them. At camp, they rest. In the Nature, you see them from
            behind in the foreground: they walk when you walk. Settings: “The Fellowship walks” (ticked by default;
            unticked, the landscape alone). On the zeppelin, “Tail fin” paints a picture of your choice on each side
            of the top fin (a picture from the phone or a photo taken on the spot, cropped to a centred rectangle,
            ringed with gold); “Remove” brings back the original paint.
          </li>
          <li>
            <strong>⚔ Bringing a quest battle to life</strong> (Beta, 6.63): a battle recorded during a quest now keeps
            the chronicle of its melee. On its battle sheet (at the end, or later from the Journal), “Bring this
            battle to life” turns it into a living battle: each round, each blow, each heal, each miss, each fall,
            then the outcome. The workshop opens (Dice · Dream · editing bench): you go through it beat by beat
            (◀ ▶, or the strip), at your own pace, and lay your clips, photos and subtitles on each; everything is
            saved as you go. “Illustrate” reopens the workshop of any living battle. A battle without a chronicle
            (recorded by hand) only has its start and its outcome. Settings: “The title page scroller” (unticked by
            default) brings back the scrolling text where Questaria says hello; without it, the bare title page.
          </li>
          <li>
            <strong>✨ Editing bench effects</strong> (6.64): each shot has a single “Effects” entry that opens and closes
            (closed, it lists those switched on). You combine there: <em>silent film</em> (black and white, slightly sepia
            and contrasty, at 18 frames per second: vertical scratches that come and go, dust, hairs, grain, flicker,
            the picture dancing in the projector, the burnt vignette), <em>black &amp; white</em>, <em>Polaroid</em>
            (milky blacks lifted towards teal, warm highlights, softened contrast, gentle vignetting) and
            <em>vignette</em>. The HUB effect and the Demo Quest effect are there too (one or the other). Everything
            shows in the screening as in the exported film.
          </li>
          <li>
            <strong>Preparing places in advance</strong> (6.65): in the Book of places, “Prepare a place” creates a place
            without having been there (name, type, island size, water, climate; the rest in its sheet). It is “never
            visited”. With the Road badge, your places are offered under the destination (those containing what you
            type; ✦ marks a prepared place); on arrival, the Place badge recognises it: “Arriving at … for the first
            time”.
          </li>
          <li>
            <strong>Black screen, silent buttons</strong> (6.65): on iPhone, Safari can leave your data asleep without
            saying so. Questaria now checks that it answers, at start-up, when coming back to the app and on the first
            touch after a while; otherwise it reopens it, then reloads the page (twice at most). If nothing helps, a
            message says what to do. And if the app does not start at all, a rescue appears after 10 seconds:
            “Restart”, or “Repair the app”, which reloads its files without ever touching your quests.
          </li>
          <li>
            <strong>Places that can be bought</strong> (6.66): a “Can be bought” box when creating a place (on arrival,
            or prepared in advance) and in its sheet. The book marks it “for sale”; its sheet offers “♛ The Fellowship
            buys it”: it becomes theirs (♛) and is no longer for sale.
          </li>
          <li>
            <strong>Streamlined, complete or pick-and-choose interface</strong> (6.67): in the Settings, “Interface”.
            Streamlined, Questaria shows the essentials to begin: the journal and its badges, the dice (with the Oracle
            and the Stats), the Fellowship, the Bestiary, Combat, the Rules, the Book of places and the Atlas. Complete,
            it shows everything. Pick and choose, each module is ticked. Nothing is ever erased, and a tapped badge
            always opens its module. A new install starts streamlined; an app that already has quests stays complete.
          </li>
          <li>
            <strong>Travelling by Questaberge</strong> (6.68): a place can be a <em>planet</em>, with its kind (rocky,
            ocean, frozen, desert, volcanic, lush, ringed gas giant). Towards a planet, the road goes “by Questaberge” on
            its own (you can also pick it). On departure, 12 seconds: the Fellowship boards and the ship tears itself from
            the ground. On arrival (Place badge, “my destination”): 26 seconds towards the planet, 9 seconds in the
            cockpit, right up against the dials and the canopy, then 73 seconds of descent seen side-on in the world’s
            landscape, and the Fellowship steps down. Tap the screen twice, at any moment: landed. The thruster rumble is
            set in the Settings (Journey); the melody follows the credits’ one. In a planet’s sheet, “▶ Watch the landing
            again”.
          </li>
          <li>
            <strong>The Garage</strong> (6.69): a home tile (a module of the pick-and-choose interface). It keeps what goes
            further than horse and rowboat: the Questaberge, the Zeppelin, the Albatross (a post-war twin-engine), and your
            own vehicles, created step by step like a creature: identity (name, family, era), SRD profile (speed, crew,
            passengers, cargo, AC, HP, damage threshold, cost), engine (engines, fuel, range, ceiling, from the steam era
            on), armament (attack and damage rolls to tap), preview. One photo per sheet. “Create from this one” starts
            from an existing vehicle.
          </li>
          <li>
            <strong>Travelling</strong> (6.69): with the Road badge, the vehicle first (the old ways, then the Garage),
            then “Where to?”: a known place, or another, decided on arrival. In the Garage, “Travel with it” opens the
            Road with the vehicle already chosen (without the Beta; with it, it is the real journey, in 6.111). A spaceship of your own takes off and lands like the Questaberge, with its
            name.
          </li>
          <li>
            <strong>The aeroplane</strong> (6.70, Beta with Nature): in a Nature map, next to the moored zeppelin, the
            Albatross waits at the end of its strip, near point A. “Climb aboard”: you take the controls already in flight, a
            few moments after the strip. ↶ ↷ turn it (it banks), ▲ ▼ set its cruise (180, 260 or 320 km/h on the dial;
            since 6.80.2 it moves five times slower on the map, so there is time to look around and play with the
            cameras).
            “Land”: it glides straight down on approach; over a strip (flat, passable and long enough ground) it touches
            down, brakes and stops; otherwise it goes around. The fin image is painted on its tail too.
          </li>
          <li>
            <strong>Travelling</strong> (6.70): with an aeroplane from the Garage, the Road takes off (12 seconds: the
            Fellowship boards, the aeroplane rolls and climbs); on arrival (Place badge, “my destination”) it comes down
            to the strip, touches down in a puff of tyre smoke, rolls, stops, and the Fellowship steps off. Tap the screen
            twice: landed. Both cinematics (Questaberge and aeroplanes) share one setting (Journey).
          </li>
          <li>
            <strong>The steam zeppelin</strong> (6.71): the zeppelin comes in two versions. The modern one, and the
            steampunk one for fantasy worlds: a patched canvas-and-leather envelope hooped with brass, blood-red fins, a
            wooden ship’s hull for a gondola, golden portholes and two glowing copper funnels. In a Nature map you choose
            which one when boarding; in the Garage each has its sheet, and the Road offers both.
          </li>
          <li>
            <strong>Longer videos</strong> (6.71): you now keep 1 to 10 seconds of a take (instead of 4), more room for
            the editing bench.
          </li>
          <li>
            <strong>Black bars</strong> (6.72): in a shot’s “Effects” entry, “Black bars” shows the shot large, its video
            playing. Drag an edge with your finger on the picture (the one nearest where you touch), or fine-tune with the
            slider, in per cent: top, bottom, left, right, each independent (up to 40%). “Same on every shot” copies them
            everywhere. They show in the screening as in the exported film, and combine with the other effects.
          </li>
          <li>
            <strong>Big dungeons</strong> (6.73): a CSV can hold up to 24 levels of 160 × 160 squares. In “Edit”, the
            “⇵ Linked stairs” tool joins two squares, on the same level or two distant ones: tap the start, then the
            arrival; in play you climb or descend straight there. The “☠ Posted monster” tool puts a creature (and how
            many) on a square: it is fought on entering, once; it is looked up first in the dungeon’s universe.
            “Populate” now lets you change the monsters’ universe of a dungeon already created or imported. Links and
            posted monsters travel in the exported CSV, on “# lien” and “# poste” lines.
          </li>
          <li>
            <strong>Three more craft</strong> (6.74). The <strong>USS Questerprise</strong>: a great saucer at the bow, and
            our four square engines behind it, two on a block above, two at the end of their pylons; they burn blue. It
            travels from world to world like the Questaberge (with its cinematics), and can be flown over Nature: at the
            mooring mast, “Which one?” offers it alongside the two zeppelins (up to 300 km/h). The steampunk zeppelin becomes
            the <strong>Questafière</strong>, with its brass sun-ring held by four arms, turning around the envelope. The
            <strong>Questanilus</strong>, a submarine after Jules Verne’s Nautilus, carries its own ring: in a Sea, “At the
            helm” lets you choose between the galleon and it (when stopped); on the surface it handles like the galleon;
            “Dive with the Questanilus” sinks it before your eyes and you find yourself on the seabed, behind the saloon
            windows; “Surface” brings it back up. Each has its departure and arrival cinematics when travelling (Route badge),
            and its button in the Garage: “Watch the take-off”, “Watch it lift off”, “Watch the dive”.
          </li>
          <li>
            <strong>The airfield</strong> (6.75). Reaching the mooring mast or the end of the runway, a panel offers
            the choice (6.80.2): the airship (‹ › to switch versions: the Quest of Air, the Questafière, the USS
            Questerprise…) or the plane. “Board”: you take the helm already airborne, clear of the land. “Go on foot”
            leaves them be. In
            the Nature, no more party seen from behind: you are there in first person, as in a dungeon.
          </li>
          <li>
            <strong>Camera and altitude, in flight</strong> (6.76). Below the controls, two two-way buttons. “‹ 🎥 ›” swings
            the camera smoothly around the craft: it starts from behind (tap the middle to come back), and on each side
            there is, in order, above and behind, side-on, from the front and far away, then right down low, looking up at
            it. “− 170 m +” sets the cruising altitude above the ground, in steps (30 m for the airships, 60 m for the
            plane); there is a floor (20 m for the airships, 15 m for the plane, above the ground, the water or the trees, in 6.111) and a ceiling. On a keyboard: Page Up and
            Page Down. And at the campsite, now and then, an owl hoots far away (for the owlbear).
          </li>
          <li>
            <strong>The Quest of the Seas</strong> (6.77). The black pirate ship: three masts, black sails edged in pale and
            torn at the foot by battles, a tar-black hull with faded grey planking, two rows of cannons out of the gunports,
            the lookout's top, a skull at the bow with ember eyes, red lanterns along the rails, and the black flag at the
            masthead and the stern. On its jibs, the four red squares of Questaria. In a Sea, “At the helm” offers it
            alongside the galleon and the Questanilus (when stopped): it handles like the galleon, its sails go up one by
            one as you crowd on speed, and it sails on in real time, even when you are away, over a sea that never ends. It
            has its sheet in the Garage, and its cinematic when travelling (Route badge): setting out, it hoists its sails
            and catches the wind; arriving, it comes out of the fog and furls its canvas. In the Garage: “Watch it set
            sail”.
          </li>
          <li>
            <strong>Three more craft</strong> (6.78). The modern zeppelin is now called the <strong>Quest of Air</strong>.
            The <strong>Questagolfière</strong> is a hot-air balloon: sixteen red and gold gores, a midnight-blue belt with
            our four red squares sewn on, the wicker basket and its burner. It rises straight up and goes where the wind
            takes it (25 km/h at most), unhurried. And two space corsairs, in homage to the great mangaka of star pirates,
            designed by us: the <strong>Quest of the Stars</strong> (a long keeled hull, a stern castle with amber
            windows, a spire, wings edged in blood red, three orange nozzles) and the <strong>Quest of Shadows</strong> (a
            great black wedge-shaped cruiser, its turrets, its tower with red windows, our four square nozzles burning
            red). At the airfield, ‹ › offers them all; you fly them above the Nature (the corsairs are as fast as the USS
            Questerprise). Each has its sheet in the Garage and its travel cinematic (Route badge).
          </li>
          <li>
            <strong>The planet generator</strong> (6.79). When creating (or editing) a planet-type place, the “✨ Custom”
            chip opens its window: a globe drawn at random, renewed at will (“🎲 Another one”, “↶ The previous one”). Draw
            “any world” (seas and lands of every colour, ice, glowing lava, banded giants, rings) or from an aspect (its
            colours shifted, the sea rising or falling, more or fewer clouds). “Keep this planet” gives it to the place:
            its small globe shows, and it is the one you see when arriving by Questaberge (its landscape is that of the
            aspect shown). Picking an ordinary aspect removes it.
          </li>
          <li>
            <strong>3D models</strong> (6.80). In the Garage, a vehicle's sheet shows its 3D model, turning (spin it with
            your finger). “⬇ Export for Blender (.glb)” gives it as a glTF file, with its colours: Blender opens it via File
            → Import → glTF. On a vehicle of your own, “⬆ Import a 3D model” takes a .glb (best), a .gltf with its .bin,
            or an .obj with its .mtl (selected together): material and vertex colours come through, not textures; beyond
            30,000 triangles it is brought back down to 30,000; it is centred and sized like a ship. “Turn the bow” and “Stand it
            up” set it the right way before keeping it. In space cinematics, it takes the ship's place. To import onto a
            built-in vehicle, first create one from it.
          </li>
          <li>
            <strong>🪟 The interiors</strong> (6.81). In flight in the Nature (airships, hot-air balloon, plane, starships) and at
            the helm (ships), “Interior” takes you aboard, in first person, while the vehicle keeps on its way. Five
            steampunk interiors, all wood, brass and leather: an airship’s gondola (the control car, the bow windows, the
            lounge, the smoking room, the spiral stairs and the observation gallery), the balloon’s wicker basket (under the
            burner and the envelope), the plane’s cabin (the cockpit, the seats and their portholes, the aisle), a ship’s
            deck (the helm, the forecastle, the bulwarks, the taffrail, the captain’s cabin) and a starship’s bridge (the
            captain’s chair, the helm, the stations, the observatory under its dome). ‹ › move from one viewpoint to the
            next; ◀ ▲ ▼ ▶ (or the keyboard arrows, or a finger on the view) turn your head. Through the windows, the real
            landscape goes by. The spyglass magnifies ×2, ×4 or ×6 (− and + to change). “Leave the interior” brings back the
            piloting view.
          </li>
          <li>
            <strong>⛰ The high-mountain platforms</strong> (6.82). The zeppelin and the Questagolfière now climb up to
            3,000 m above sea level (above 800 m, + and − of the altitude go in 100 m steps; they climb faster for big
            changes). Under the compass: the altitude above sea level and the current class: Ground, Low, Middle, High or
            Very high mountains. “Land” sends a beam downwards: within 250 m of the land, you set down on the ground as before;
            higher up, a mountain range is regenerated below you, at your altitude: first a flat, walkable platform, then
            peaks (rock and snow, some higher than you) and valleys fading into the mist of the heights; the higher you fly,
            the grander the landscape. You set down there, you can disembark and walk on the range; “Take off” brings you back
            above the land, where you left it, at the same altitude. The journal records each platform.
          </li>
          <li>
            <strong>🧗 Bivouac</strong> (6.83), a tribute to Éric Escoffier’s game. Once you have set down on a mountain
            platform (6.82), the ascent is already prepared: “Ascent” opens it. Choose the rope leader (they roll the dice,
            the others belay: +1 per hero, up to +2) and the pace (real time, or fast: one minute for an hour). Then: a walk
            and its three paths (the scree shortcut and its trap, the beast trail and its encounter, the long quiet way that
            rests you); the slope, in 2 to 4 stages; another walk; the rock face, sheer, in 2 to 5 stages; and the summit,
            where a slab hides the entrance to a generated dungeon, harder on the highest mountains. At each climbing stage,
            the mountain decides: one roll (Dexterity or Athletics, your choice) low down, both higher up, rising DCs; a bonus
            or penalty can be added. A failure is a slip (1d6 per stage climbed, halved if the rope holds; fail by 10 and you
            drop back a stage). During climbs: traps (rocks, ice), never monsters. Each stage takes time; at night (8 pm to
            7 am) you pitch the tent and wait for day. Between rolls, the tableau: the mountain through your own eyes, alive,
            where you turn your head and use the spyglass. “Back to the platform” keeps the ascent waiting.
          </li>
          <li>
            <strong>🌌 Space</strong> (6.84). Flying a starship (the USS Questerprise, the Quest of the Stars, the Quest of
            Shadows), “Head into space” goes up through our clouds and there we are in orbit: the stars, the Milky Way, our
            star, and a system of 5 to 9 planets, always the same for a given dungeon (rocky, ocean, ice, desert, volcanic,
            lush, gas giants; moons, rings, asteroid fields). Fly freely (◀ ▶ turn, ▲ ▼ pitch up or down, drag to orbit the
            camera), throttle from 0 to 100 %, and choose the travel time from one planet to the next, 1 to 20 minutes (6.115: from 1 minute to 8 h),
            as the mood takes you. A body is discovered by getting close: it becomes a place of type planet (and the log
            records it); “Destinations” sets course for a discovered body. Up close, a window offers to land (never on a gas
            giant): a platform on terrain in its own colours, as in the mountains (6.82); you can disembark, walk, attempt
            the ascent (6.83); “Take off” brings you back to space (6.117: you now fly over it, and 🌌 takes you back to space). Above our world, “Return” takes you back over the land.
            The interior and the spyglass (6.81) work in space too.
          </li>
          <li>
            <strong>⤢ Full screen</strong> (6.85): the 3D views (aboard the zeppelin, the balloon, the plane, a starship, at
            the helm, in space, walking in nature and at sea, the Bivouac tableaux) have a button at the bottom right that
            opens them full screen, like the travel banner. The vehicle keeps going and dragging still turns the camera; ✕
            (or Escape) puts it back. A window that opens (an encounter, “Land?”) closes it by itself, so you can see it.
          </li>
          <li>
            <strong>♟️ Orbits</strong> (6.86): a board game to relax while travelling, aboard the zeppelin (“♟️ Orbits”
            button, dressed in wood and brass). A round board of three orbits (the heart, then two rings of twelve cells),
            eight creatures drawn at random, four per side, each with its attack, defence and movement. On your turn, two
            mandatory actions: move the full movement, or attack a neighbour; attacks are settled with dice (kill, push,
            counter-push, counter-kill), and when only one creature remains on each side, it is to the death. Against the
            computer, or two players on the same phone; the rules are in the game. A Questaria rule: twenty turns without a
            kill, and the game is a draw.
          </li>
          <li>
            <strong>🌀 Galaxies and hyperspace</strong> (6.87). In space, the “🌀 Hyperspace” button lists eight galaxies,
            always the same for a given dungeon, sorted by distance: two near, two distant, two far, two far, far away. The
            jump happens in real time: 5, 10, 20 or 30 minutes (to come home, the distance you come from); you race down the
            tunnel of light, you can leave and come back, the ship keeps going. And during the journey, Orbits awaits you, in
            holograms. On arrival, another galaxy: its sky, its star, its system of planets to discover and land on; far
            away, ours, a small pale smudge. Discovered bodies become places, as at home; to get back to our world, jump to
            “our galaxy”.
          </li>
          <li>
            <strong>✶ The real sky</strong> (6.88), first step of Quest and Dragon’s “Sky and Meteograph” module. In the 3D
            views (the zeppelin and the plane, the sea at the helm, walking in nature, the Bivouac tableaux), look up: the sky
            is the one you would see outside right now, at your latitude. The real stars (down to magnitude 5, with their
            colours), the moon in its place and phase, the planets, the Milky Way; daylight colours follow the real sun (early
            sunsets in winter, full night when it sinks 18° below the horizon). Clouds, rain and snow hide the stars. In the map
            window, “✶ The sky” opens the sky chart for right now: the zenith at the centre, the horizon at the edge,
            Questaria’s constellations drawn in gold (the Chariot, the Watch Star, the Broken Crown, the Paladin); tap one to
            read its legend and landmark. A box shows the real lines and names of the 88 constellations. In the Settings,
            “The sky”: the real sky (on), and where you watch from (Paris by default, or your location). Along the way: rain
            and snow now fall behind the windows of interiors and while walking, and no longer change from one view to the
            next. Sky data: d3-celestial, © 2015 Olaf Frohn (BSD-3-Clause licence), from Hipparcos and the IAU.
          </li>
          <li>
            <strong>🎈 Flying at sea</strong> (6.89). At a stopover, with the longboat on the beach, “🎈 Take to the air” opens
            the island’s airfield: the zeppelin (or the balloon, a starship) and the plane, as in nature. You fly over the sea
            and its islands, in their real places and with their real shapes; the landscape recentres under the aircraft as you
            fly, and the dashboard shows the nearest island (its distance in miles and its heading). Landing on an island is a
            stopover, just as by ship: the place in the logbook, claim it, mark it on the map. On the ship’s island, “⛵ Rejoin
            the ship” takes you back to the helm.
          </li>
          <li>
            <strong>🏕️ The camp in 3D</strong> (6.90). When the Company sleeps at camp, the full-screen travel banner offers
            “🏕️ The camp in 3D”: the fire in its ring of stones, its dancing flames and rising embers, the cauldron on its
            tripod, three tents in a circle lit by its flickering light, logs to sit on, stacked firewood, the forest all
            around, and the real sky above. The camera slowly circles the fire; drag to turn it, raise it or lower it. The
            ground follows the journey (snow, sand, rock, grass), and the current weather falls on the camp.
          </li>
          <li>
            <strong>🛰️ Stations</strong> (6.91). Every system (ours as well as those of other galaxies) has its docking
            station, in orbit near a planet: a great inhabited wheel slowly turning around its hub, its lit windows, its solar
            panels, and a long docking mast marked with lights. It is listed in “Destinations”. As you approach, a window offers
            to dock: the ship computes its trajectory, approaches on its own and docks at the port, at the end of the mast.
            Once docked, the station serves as camp; “Undock” hands control back.
          </li>
          <li>
            <strong>✶ The Sky tab and the Meteograph</strong> (6.92), Quest and Dragon’s “Sky and Meteograph” module. In the
            Grimoire, the “✶ Sky” tab takes the Questadex’s place (which now opens at the bottom of the Quest tab). There you
            open tonight’s sky, and learn Questaria’s constellations by joining their real stars with your finger: first with
            the model, then from memory, among the neighbouring stars; reviews come back at spaced intervals (1, 3, 7, 14, 30
            days). Five tiers: First glance (the Chariot, the Watch Star), The guides (the Broken Crown, the Paladin), The moon
            (its phase tonight), The sky clock (the Watch Star’s height, your latitude), Master of the sky. One hero of the
            Company is the guide: advantage on Wisdom (Survival) checks to find the way or forecast the weather, under a clear
            sky. The Meteograph is won through a quest: declare it won, and its functions awaken tier after tier (the starry
            sky, the moon and its course, the one-hour forecast, then twelve hours). Progress is in the Statistics, page 3.
          </li>
          <li>
            <strong>🎈 The Questafière’s gondola</strong> (6.93): the Questafière has an interior of its own, all curves and
            glass. Arched ribs, and between them tall windows that rise above your shoulders; overhead, the belly of the
            envelope. At the front, a glass bubble like a cockpit, its struts radiating from a brass hub: sit in the lookout
            and watch the land roll by beneath your feet. At the stern, a great porthole. The Quest of Air keeps its gondola,
            and the Questafière looks the same from outside.
          </li>
          <li>
            <strong>🎻 Docking music</strong> (6.94): as soon as automatic docking at a station begins, the automatic phase
            plays out over classical music, as in Elite. By default, Vivaldi’s Spring (1725): the opening ritornello, stated
            then echoed piano, played by a small orchestra computed in the app (violins, violas, cellos, harpsichord); the final
            chord lands at the dock. In Settings (Journey), you can choose your own music, an audio file kept on the device,
            which replaces Spring and fades out after arrival, or untick the music.
          </li>
          <li>
            <strong>🛰️ A station for every planet, and the Four Seasons</strong> (6.95): every planet now has its own station in
            orbit, each with its own name; within sight of a planet, you can always dock and stay at the dock as long as you
            like, the station serving as a camp. The stations of discovered planets appear in Destinations. The docking music
            follows the world the station watches over: Vivaldi’s Winter near icy planets, Summer near hot ones (desert, lush),
            Autumn near volcanic ones, Spring elsewhere.
          </li>
          <li>
            <strong>🏜 Desert</strong> (6.96, Beta): a new open dungeon, like Nature, but in the desert. Great dunes drawn at
            random, with winding crests (a long windward slope, a steep lee slope, flat corridors between them), a few rocky
            inselbergs, and not a drop of water. You set off on foot from a reg, a gravel plain where the caravan, the airship
            and the plane wait, to the fire at point B. All the flying craft are available there. The desert has its own
            climate (arid), a sand-coloured heat haze, and its map in the Atlas. Two sizes: small (65 × 65 squares, 1.3 km) and
            medium (129 × 129 squares, 2.6 km), on a single level.
          </li>
          <li>
            <strong>📐 3D models at their real size</strong> (6.97): when importing a 3D model, a “Keep the file’s real size (in
            metres)” box. Ticked, the ship keeps the size it has in Blender instead of being reset to the size of a vehicle
            (75 m); its sheet shows its length, next to the Questaberge’s (97 m). In the cinematics, the camera pulls back
            accordingly to show it whole. Since 6.112, for a car or a ship, the box is ticked from the start.
          </li>
          <li>
            <strong>🚪 Your ship’s interior</strong> (6.98): in the Garage, on the sheet of a ship of your own, below its 3D model,
            a “3D interior” imported separately: a second file (.glb, .gltf or .obj), made in Blender in metres, the bow facing
            forward. Each camera in the file becomes a viewpoint, with its name; a transparent material makes a window you see
            space through (stars, a sun, a planet, turning with your head); an emissive material glows by itself (screens,
            lights). “Visit the interior”: ‹ › from one viewpoint to the next, finger or arrows to turn your head, the spyglass,
            full screen. Up to 60,000 triangles. Your ship deserves care, inside and out.
          </li>
          <li>
            <strong>🛸 Your own ship, at the controls</strong> (6.99): at the airfield, after the USS Questerprise and the two
            corsairs, ‹ › offers the Garage ships that have a 3D model (spacecraft family). Board it: it takes off, flies and
            lands like the USS Questerprise, at its own size (the camera pulls back or closes in accordingly), then “Head into
            space”: you fly it there, seen from behind, to the stations and planets. If it has an imported interior,
            “Interior” takes you aboard, in flight as in space; otherwise the button does not appear.
          </li>
          <li>
            <strong>♟️ Orbites everywhere</strong> (6.99.1): the game is no longer just for the zeppelin. You can bring it out in
            every craft (airships, balloon, plane), at the helm of the ship, and in space at any time, not only during jumps: in
            wood and brass, or as holograms aboard the spaceships.
          </li>
          <li>
            <strong>Glowing engines (6.100):</strong> in an imported 3D model, emissive materials (set in Blender with an emission) now glow by themselves, and the engine halos appear on them, in their colour, at take-off, landing and when approaching stations. Without an emissive material, nothing changes: one halo at the middle of the stern.
          </li>
          <li>
            <strong>Real-time journeys (6.101, Beta):</strong> an option in Settings, under Journey. At departure, on the Road, you give a real duration (hours and minutes): the journey really lasts that long, on the device's clock. The banner then shows the Garage vehicle instead of the Company: the ship on the water, the aircraft in the sky, the starship in starry space, with the arrival time. On arrival, it lands and waits. Game time follows its usual rules. Journeys on foot, on horseback or by cart keep the walking Company.
          </li>
          <li>
            <strong>Autonomous ships (6.102):</strong> in the Garage, a spaceship of your own with a 3D model can be marked “autonomous”. It then lives its own life in space: you may come across it near the stations, where it cruises slowly, always in the same places in a given system (three systems out of four), at its real size. Never any combat: an encounter, to bring the universes to life.
          </li>
          <li>
            <strong>The Space dungeon (6.103, Beta):</strong> a new card among the dungeons: infinite space. You choose your ship (the original ones, or your own from the Garage), then set off docked at a station in a first system. You travel from planet to planet and can land on their surface. At the edge of the system, or whenever you like (“Jump” button), a hyperspace jump of 3, 7, 20 or 30 real minutes leads to an unknown system with four to seven planets; the jump goes on even if you leave the app. The “Space map” keeps the systems visited, linked by your jumps: tapping a system shows its planets (unknown until you have approached them, marked once you have landed), and you can go back there. When docked, you can change ship. Nature dungeons do not change.
          </li>
          <li>
            <strong>The cinema camera (6.104):</strong> in space and in flight (airship, plane, starships), the outside view starts as a contemplative cinematic camera: a wide shot from afar, then random shots at 2, 4 or 6 times the usual distance and close orbits, slowly circling the craft and gliding into one another, in a loop. It stops when you drag a finger on the view, pick a camera angle or go aboard; the “🎬 Cinema” button starts it again.
          </li>
          <li>
            <strong>The space duel (6.105, Beta):</strong> in the spirit of the dogfight gamebooks, two fighters face to face (the “⚔️ Space duel” card in the dungeon list). Each turn, each pilot secretly picks one of twenty-six manoeuvres (slow, cruise, fast: turns, slides, pivots, Immelmann, loop, barrel rolls…), each with its letter. Both play out at once in a real 3D space: you watch them fly, then discover the new position from your cockpit (range, where the other is, how you see it), or from outside, behind your fighter. Whoever has the other in their sights fires: 4 damage at short range, 2 at medium, 1 at long, more or less depending on the manoeuvres; if both fire, the more accurate fires first. Two profiles: the shielded fighter (sturdy but held by inertia) and the interceptor (no shields, nimbler, better at dodging). Getting on someone's tail forces them to announce their next direction. Lost from sight, each chooses to seek the fight or flee. Play against the computer (rookie or ace), two on one phone passed around, or each on their own: you then tell each other your letters, and both phones compute the same fight. Everyone flies the 3D ships from their Garage, or the Arrow and the Wasp.
          </li>
          <li>
            <strong>The dogfight (6.106, Beta):</strong> the duel can also be played in the sky, back to the gamebooks' roots. In the setup, choose the setting: space or the sky. In the sky you fly above a sea of clouds with gaps over the countryside, under the sun, with tracer rounds; the rules, the twenty-six manoeuvres and the three ways to play are the same. Two original aircraft are provided, the Biplane and the Triplane, and everyone can fly the 3D aircraft and ships from their Garage (their own kind first). The profiles are then called sturdy fighter (with armour) and nimble fighter.
          </li>
          <li>
            <strong>Aircraft sounds (6.107):</strong> in the Garage, an aircraft now has its propulsion, chosen at the first step of its sheet: propeller, jet or supersonic (with no choice, it's the propeller). It gives the aircraft its sounds, made without any file: the pulsing purr of a piston engine and the wash of the propeller; the great rush and whine of a jet engine; the deep roar and crackle of a supersonic afterburner. In the dogfight you hear your engine and your opponent's (depending on distance), speeding up or slowing down with the manoeuvre, then the bursts of fire (machine guns for propellers, cannon for jets) and the hits; in space, the lasers. The “🔊 Sound” button turns the duel's sound off or on. In flight, the original aircraft lets you hear its engine, which follows its speed.
          </li>
          <li>
            <strong>Changing aircraft on the way (6.108):</strong> in flight, the “🔄 Change aircraft” button swaps what you fly for another of the same type, right there, at the same altitude: airships among themselves (the modern one, the Questafière, the Questagolfière), ships among themselves (including those from the Garage), aircraft among themselves. In space, “🔄 Change ship” does the same, anywhere and no longer only when docked. And the Garage's aircraft with a 3D model finally fly: pick them at the airfield with ‹ ›, next to the original aircraft, or on the way; they fly like it, at their own size, with their imported interior and the sound of their propulsion. At sea, you can already change ship when stopped, at the helm.
          </li>
          <li>
            <strong>Every Garage vehicle can be driven (6.109):</strong> a vehicle added to the Garage with its 3D model can now be piloted, whatever its family. <strong>Airships</strong> are picked at the airfield with ‹ › (before the ships) and fly like the airship. <strong>Ships</strong> are picked at the helm, when stopped, in the list of ships: they sail like the galleon, without sails or flag, with their imported interior. <strong>Land vehicles</strong> drive across the Nature: on foot, “🚙 Take the wheel”, then ↶ ↷ (keep your finger down) to turn and ▲ ▼ for the pace (reverse, stop, 15, 40, 80 km/h); the vehicle follows the terrain, water and rock stop it, and you hear its engine; “Change vehicle” takes another one right there, “Get out” puts you back on foot where you parked. With the aircraft and ships (6.108), no family is left in the Garage any more.
          </li>
          <li>
            <strong>Inside at the wheel, and real trees (6.110):</strong> at the wheel of a Garage vehicle that has its imported interior, “🚪 Interior” seats you inside while it drives: look around with your finger, the road goes by through the windows; “Leave the interior” returns to the outside view. On the Nature, the forests change: from afar they are still light cones, but the trees near you take their real shape, in three species (four since 6.116, with the snowy fir of the heights) (firs on the heights, broadleaf trees lower down, and here and there a golden maple), each one turned and tinted its own way. These trees come from EugeneKiver's “Low-poly foliage” pack, given to the public domain (CC0).
          </li>
          <li>
            <strong>The real journey (6.111, Beta):</strong> in the Garage, a vehicle's sheet now offers “🧭 Travel”: choose where to go (the countryside, the mountains, the desert; the sea for a ship; space for a spaceship) and for how long, in real time (30 min, 1 h, 2 h, 4 h, 8 h or no limit), then “Set off”. You are on board at once, with no dungeon to create: the plane at the end of its runway, the airship moored, the vehicle at the wheel; in the mountains, you start in flight. The world no longer ends: just before the edge of a land (over 5 km across), another of the same terrain opens and you carry on into it, at the same pace and the same height; by car, stopped by a coast near the edge, you also move on to the next one. Under the view: the travel time, the number of the land and what is left; “🏁 End the journey” whenever you like. At the end of the duration, a reminder: carry on for as long again, or stop; the Journal notes the departure and the end. “Leave” takes you back to the Garage, where you resume the journey where you left it. And at last you can fly low: down to 15 m by plane (20 m by airship), above the ground, the water or the treetops, all over the Nature. Without the Beta, “Travel with it” still opens the Road badge.
          </li>
          <li>
            <strong>Cars and ships that look the part, and sails to hoist (6.112):</strong> imported 3D models keep their smooth shading when the file provides it (bodies and hulls are no longer faceted), and sharp edges stay sharp. At the helm of an imported ship, the camera pulls back and rises with its size: you no longer end up stuck against its stern (that is what made the hull look full of holes). Its sails, if the file has any, are hoisted with the pace, like the galleon's: ▲ raises them, rank by rank (the courses and the jib, then the topsails), ▼ lowers them again, and the sails furled on their yards disappear when they are set. In Blender, simply name the objects “Voile.1…”, “Voile.2…” (set) and “Ferlee.1…” (furled), the number being the pace at which they are hoisted; in the Garage, the preview shows the ship at anchor. At the wheel, the camera follows the vehicle closer and lower, at its scale, and the vehicle is found right from the start (it was sometimes not loaded yet, and the camera ended up inside it); you no longer drive through shallow water, and the vehicle always waits on dry land.
          </li>
          <li>
            <strong>A clearer flight interface (6.113):</strong> in flight, the camera no longer shows the name of its angle: “‹ 🎥 ›”, the two arrows swing around the aircraft, the icon brings it back behind; the cinema button is now just 🎬. The options below keep only their icons (🪟 the interior, 🔄 change aircraft, 🗺️ the map, ♟️ Orbits, 🎨 the fin): they speak for themselves. And a new 🔍 button brings the camera halfway closer in the outside view, smoothly, to enjoy the aircraft without going full screen; tap it again to move back. Since 6.113.1, the same goes for space (the “‹ 🎥 ›” camera, 🎬 and 🔍 below the throttle, the options as icons only, once you have cast off), and the options in a car and at the helm keep only their icons too.
          </li>
          <li>
            <strong>The journey goes on without you (6.114, Beta):</strong> a real journey now runs in real time, even when you are not in front of Questaria. With the app closed, another screen open or the iPhone locked (saving the battery), the vehicle keeps going: the plane, the airship and the car straight ahead at their pace, from land to land (the car finds a place where it can drive); the ship with the wind; the starship at its throttle, towards the body or station set on the autopilot (🧭 Destinations, which is kept too), where it stops (in orbit around the body, since 6.115), ready to land or dock, discovering the bodies it passes. When you come back (“Resume the journey” in the Garage, or by waking the iPhone), everything is up to date: the position, the travel time, the land number, and a message tells how long you were away. With a chosen duration, the vehicle goes no further: it waits at the end, with the reminder. Docked or stopped, it stays where it is. For example: a planet 18 minutes away, a 15-minute errand; you come back with 3 minutes left to arrive and land.
          </li>
          <li>
            <strong>In orbit, and travel time up to 8 h (6.115):</strong> in space, the autopilot (🧭 Destinations) no longer stops just above the body it is heading for: on arrival, the starship goes into orbit around it and circles it while waiting for you, with the offer to land. It stays there while the body is set and the throttle is open; an arrow, another destination or the throttle at zero takes it out. If you were away, you find it in orbit, wherever it is in its turns, and the message says so. And the ⏱ setting (the time from one planet to the next) now goes from 1 to 30 minutes, minute by minute, then from 1 h to 8 h, hour by hour: in real time, even with the app closed, you lengthen or shorten the journey as you like.
          </li>
          <li>
            <strong>Snowy firs on the heights (6.116):</strong> in Nature, forests now climb higher, right up to just below the eternal snows, and at the very top grow snowy firs: narrow, in drooping tiers, snow on the branches and almost black needles beneath. From afar they look frosted; up close they take their shape. You see them mostly in the mountains, on a journey or in flight. They are remade after the snowy firs of “Mountain Valley with Clouds” by BMF (Blend Swap no. 60293), given to the public domain (CC0).
          </li>
          <li>
            <strong>Exploring planets, driving on roads (6.117, Beta):</strong> on a planet where you have landed, you can now board your starship again (at the airfield, next to it, after setting off on foot) and take off to fly over it, as in Nature: you go wherever you like and, just before the edge, the neighbouring region opens (always the same one for the same place), endlessly. You land wherever you like; 🌌 “Head into space” takes you back to orbit. And on a real journey by car or lorry, you drive on a road that crosses each land and carries on into the next, without end: the motorway in the countryside (dual carriageway, central reservation, crash barriers, up to 130 km/h), the mountain pass road (narrow, winding, with its white posts, 90 km/h) and the long straight road in the desert. The vehicle follows the road by itself (you only set the speed, and it works from the cab too, or with the app closed); 🛣️ or the arrows to take the wheel, 🛣️ again, near the road, to let it follow the road once more.
          </li>
          <li>
            <strong>Local weather (6.118, Settings → Weather).</strong> Your choice: your quest’s weather, or the real weather where you are (the sky’s place, in Settings). In local mode, Questaria checks it every 5 minutes while the app is open, and each time you come back. It shows in the banners (📍) and makes the sky of car and lorry journeys: clouds, mist, rain or snow on the windscreen. Offline, the last reading stays.
          </li>
          <li>
            <strong>Headlights (6.119, by car and by lorry).</strong> The 💡 button turns the headlights on and off. They light the road ahead for about a hundred metres, and far better at night. If your 3D model has glowing parts (headlights, rear lights), they turn on and off with this button.
          </li>
          <li>
            <strong>Hyperspace, from behind your ship (6.120).</strong> During the jump, you see your ship race through the tunnel of light, from behind and slightly above; your finger can still turn around it. The 🪟 button stays: on the bridge, you see hyperspace through the windows.
          </li>
          <li>
            <strong>The Mountain dungeon (6.121, Beta).</strong> A new map among the dungeons: one great mountain, all of a piece, from the plains up to the ridges and the summit. You choose how long the climb takes (1, 3, 6 or 10 hours of real walking; 20 % slower in the last third) and the mode: Enchanting (nothing but beauty, no fatigue, no danger) or Adventure (fatigue, and dangers where you choose the careful way or the bold one). You walk in first-person view: hold ▲ ▼ and ↶ ↷, and drag on the view to look around; 🥾 follows the path by itself (up to the summit, or down to the valley if you have turned round). You cross the plain, the forest, the alpine pastures, the scree, the snows and the ridge; mountain animals pass by. ⛺ pitches the tent wherever you like (in Adventure you get your strength back there, even with the app closed); 🔦 switches on the head torch. The mountain has its own weather, which changes every half hour, for better or worse, and which altitude transforms: the cold, the wind, rain turning to snow, the clouds you walk through, and the sea of clouds when you rise above them. At the summit: the view, a cairn and your climb in the journal, and the entrance to a dungeon.
          </li>
          <li>
            <strong>The space map on two levels (6.122).</strong> The 🗺 button opens the map of systems; tapped a second time, it shows the system from above: the star in the middle, the orbits, each planet in its place (with its rings, moons and stations), a “?” for those not yet discovered, and us. Tapping a planet of the system you are in sets course for it (even an unknown one). A third tap closes the map. And pale planets (deserts, ice fields) no longer turn into a blank white disc when the sun lights them full on.
          </li>
          <li>
            <strong>The naval duel (6.123, Beta).</strong> In duels, a third setting: 🌊 the sea. The same game as the air duel (twenty-six secret manoeuvres, played at the same time, against the computer, two players on one phone or each on their own), but with ships: the galleon, the Questacorsaire, or your own from the Garage. A ship of the line (heavy, two gun decks, oak reinforcements rebuilt by the carpenters) or a frigate (nimble, it dodges). You fire from the flanks: the port or starboard battery fires when the other ship passes abeam, then reloads for a turn (🟢 loaded, ⏳ reloading). The wind shifts from turn to turn: on a reach you fly; head to wind you crawl. Raking the other ship (from bow or stern) adds two damage. Three views: behind your ship, on deck, and the map from above (firing arcs, ranges, wind). The cannonade roars, the smoke drifts, stray shot raises plumes of water.
          </li>
          <li>
            <strong>Our sky, everywhere outdoors (6.124).</strong> The real sky from Settings (the sun in its place, at night our stars, our constellations, the moon and its phase) is now also in the naval duel (at the current time: a night battle is fought under the stars), in the Questacorsaire and Questanilus crossings (at the time of their scene) and in the space duel (our stars, the whole sphere, instead of made-up ones). It was already at the helm, at the wheel, in flight, in Nature and on the Mountain.
          </li>
          <li>
            <strong>The Mountain: departure time and the map (6.125).</strong> When creating one, you now choose the departure time (real time, or 6:00, 9:00, 12:00, 15:00, 18:00, 22:00); while walking, the 🕐 button changes it at any moment. With a set time, the mountain has its own clock: it starts there and runs while you are on it (the real sky, the night and the tent lantern follow it). And the 🗺 button opens the map of the mountain, like an old atlas: altitude tints, shaded relief, labelled contour lines, forests, the season’s snow, the path in red dashes, cairns, the start, the summit, the tent, and you with an arrow showing where you look. Two scales: the whole mountain, or around you. The summit is at the top of the map. And the little “beep” in the fog (a drop that kept coming back) is now a soft, rare “plop”.
          </li>
          <li>
            <strong>Rest areas and the long rest at the wheel (6.126, Beta).</strong> On the roads of the real journey, every country now has its stop, announced 500 m ahead by a blue “P” sign: on the motorway, a rest area (parking and its bays, picnic tables, toilet block, street lamps lit at night); on mountain passes, a viewpoint at the highest point of the route, on the side of the view (stone wall, benches, orientation table); in the desert, a shelter (a roof, a water tank, a bench). When it is within reach, the “Stop” button parks us there; 🛣️ takes us back onto the road. And anywhere, when stopped (at a rest area or by the roadside), the 🛏️ button starts a long rest: eight real hours, engine off, without being able to drive on (you can close Questaria and get some sleep too). At the end, the quest’s party takes a real long rest (hit points, slots, resources) and the journal notes it; interrupting it gives nothing.
          </li>
          <li>
            <strong>One galaxy for all space journeys (6.127).</strong> The star map is now kept from one journey to the next: the first space journey draws the galaxy, and every following one, with any ship, sets off into the same one. Visited systems stay on the map, discovered bodies stay discovered (with no duplicate place in the Notebook), and those you landed on stay marked. Ending a journey no longer erases anything from the galaxy. It is part of the backup.
          </li>
          <li>
            <strong>The galactic jump (6.128).</strong> The 🌀 Jump button now offers two jumps: the stellar jump (another system, in this galaxy) or the galactic jump (45 min to 6 h of hyperspace). The big jump heads for an unknown galaxy: blank map, everything to discover. You can also go back to a galaxy already travelled, which has kept its map and discoveries. Each galaxy has its name, shown on the 🗺 map, and the next journey sets off in the one you were in. All galaxies are part of the backup.
          </li>
          <li>
            <strong>Afterburner and airbrakes in duels (6.129).</strong> In the sky, jet aircraft now have manoeuvres of their own, on top of the usual twenty-six (propeller aircraft, from the Great War or the Second, are unchanged): an “Afterburner 🔥” row of five manoeuvres (1 to 5): afterburner straight ahead, zoom climb, left or right turn, dive. You go faster and further (190 m per turn instead of 140), you are harder to hit (one more point of evasion), but you shoot less accurately (one point less). Fuel is counted (six turns per duel, shown on the row), two turns in a row at most, and right after an afterburner, no slow manoeuvre. And you feel it: a long flame trembling behind the engine, and the engine roaring. In the same row, manoeuvre 6: airbrakes! The sudden brake (twice per duel): you almost stop, the one on your tail passes below and in front of you… and you end up on his tail. It surprises (one more point of evasion), it ignores inertia, even right after an afterburner, but all speed is lost: next turn, no fast manoeuvre and no afterburner.
          </li>
          <li>
            <strong>Parachute jump, and the duel camera (6.130).</strong> In the duel, the exterior view now sits to the side, a little above, and pulls back as far as needed: both aircraft always stay in frame, even far apart; it keeps its side and glides smoothly. And a new entry (Beta), next to the duel: 🪂 Parachute jump. A pure descent jump, no stunts, to take your time. Choose the land (countryside, mountains, desert), the height (900, 1,800 or 3,200 m) and the plane (Questaria’s or one of yours from the Garage). You stand at the open door, the engine roaring; you jump, and the plane flies on by itself as if nothing happened: you watch it go, you hear it fade. Three seconds of free fall in the wind, the great snap of the opening canopy, then the long, almost silent descent: the wind, nothing else. Hold a side to turn (the canopy dives a little in the turn), the brakes to slow down; slide your finger on the view to look around, down, up at the canopy. The wind carries you. Near the ground, pull the brakes to flare: land like a feather… or a bit harder (in water or trees, too). On the ground: the jump time, the distance covered under canopy, and “Finish the jump”.
          </li>
          <li>
            <strong>The duel flight school (6.131).</strong> In the duel settings, a new button: 🎓 Learn the manoeuvres. Your craft, alone (player 1’s, with its profile), always in sight. Pick a manoeuvre: it flies it, pauses briefly, then starts again by itself, as many times as you need to really get it. Its path is drawn in the sky: the whole figure faint, the part already flown brighter. Three viewpoints: the whole figure (from the side, a little above), behind it (to feel it, the sky tilts with it) and a top view. You can restart, switch to slow motion, or freeze the picture. Beside it, its card: what it is for in a duel, where it leads (heading, altitude, distance, sideways shift, upright or upside down) and the duel rules that apply to it. In the sky, jets also get the afterburner and airbrakes.
          </li>
          <li>
            <strong>Flight school practice sessions (6.132).</strong> The school now has two tabs: the manoeuvres, and 🎯 Practice sessions, the art of air combat. You are placed facing an opponent in eight training situations: on its tail, it runs away, it is at your six, it is glued to you, head-on, crossing from the right, on your left flank, it passes overhead (plus a random situation, as often as you like). You see where it is, what you see of it, who can fire; you pick your manoeuvre among those allowed. It answers like a good pilot, and you watch both craft fly (your trail in blue, theirs in red). Then the correction: excellent, good or needs work; what your manoeuvre gives (where it ends, who is on whose tail, who fires and for how much), against how many of its possible answers you could fire and so could it; the best manoeuvre, explained the same way, which you can watch fly; and the principle to remember. You can try again or move on; your results show on the situation numbers.
          </li>
          <li>
            <strong>Weather on battlemaps (6.133).</strong> In a battlemap’s bar, a new ☁︎ button: the map weather. None, rain, thunderstorm (driving rain and lightning), snow, blizzard, sandstorm, fog, ash (with its embers), windblown leaves, heatwave. It is an animated veil laid over the whole map at its exact size: it zooms and moves with it, and tokens stay on top, easy to read. The weather is kept with the map and also shows when the battlemap goes along with a combat.
          </li>
          <li>
            <strong>Duel replay (6.134).</strong> Just like Gran Turismo: at the end of a duel, 🎬 Replay. Every turn in a row, both manoeuvres then the shots, up to the wreck spinning down in smoke. A director picks shots and cuts at the right moment: behind one or the other, from the side, a fixed camera by the flight path following the passing plane, the cockpit, from above; and when shots are fired, over the shooter’s shoulder. You can also force your own camera (behind either one, side, cockpit, top), and zoom ×3 is always there, tightened on the followed craft. Playback: pause, previous or next turn, speed ×0.5, ×1 or ×2, and a timeline to jump anywhere. If the dogfight is a good one, 🎞️ Film the replay: it plays from the start and is recorded as a video (1280 pixels wide, with a Questaria banner and the turn number; the camera and zoom you pick while filming are kept; sound is not recorded), then 📤 Share or save. The last duel is kept: in the duel settings, 🎬 Watch the last duel.
          </li>
          <li>
            <strong>🌊 Sea</strong> (Beta): walking on the seabed, small (65 × 65 cells, 650 m) or medium
            (129 × 129, 1.3 km), random each time: sand dunes rippled by the swell, rock and coral reefs, swaying
            meadows of seaweed. Everything is computed: the surface seen from below, rippling; light shafts
            swaying; caustics dancing on the sand; plankton and bubbles in parallax; and the water swallowing
            colours in the distance (the deeper you go, the darker it gets). You walk as in Nature, wherever you
            like; only the edge stops you. At the top, the depth; “Map” shows the seabed. “Go back up” returns
            to the surface (noted in the Journal). No monsters for now.
          </li>
          <li>
            <strong>⛵ At the helm</strong> (Beta, 6.59): “Set sail” now opens the endless sea, at the helm of a
            buccaneer galleon drawn in 3D, seen from astern, on a computed sea (swell, sky reflections, foam,
            wake). ↶ and ↷ (held) steer; ▲ makes more sail (courses 2.5 knots, topsails 5, all sails 8: you
            see the sails go up); ▼ takes sail in, and at zero you drop anchor (⚓, you see it go down). The
            keyboard arrows work too. Dragging on the view swings the camera around the ship; it drifts back
            into the wake by itself. The compass is in 3D, tilted forward. The sea is 160 km across and repeats
            forever; there are four sea levels, linked by maelstroms (getting caught leads to the next level).
            Islands are far away: you see them rise over the horizon (the Earth is round) and grow as you
            approach; you anchor off the beach, and “Land” notes the stop in the Journal. Time is real: the ship
            keeps sailing with the app closed (caught up to 30 days); “×10” and “×60” speed it up. Other galleons
            cruise under their flags (England, France, Spain, Dutch Republic, Portugal, pirates, buccaneers);
            within hailing range, “Hail” asks them to follow us: they then follow even into the maelstroms
            (“Let her go” releases them). Our ship’s flag can be chosen. At anchor, “Dive” takes you to the
            seabed; “Go back up” brings you aboard. Requires WebGL.
          </li>
          <li>
            <strong>🏝️ Islands and sea chart</strong> (Beta, 6.60): when creating the sea, you choose 1 to 4 levels.
            Near an island, the ship anchors; “Lower the longboat” rows it to the beach (you watch it go). The
            stop tells the island’s size (small, medium, large) and its master: about one island in three already
            belongs to a nation or to pirates (its flag flies on the beach); a masterless island offers to become
            yours (♛ the Fellowship). The island goes into the places notebook, with the new “island” type (which
            you can also pick when arriving somewhere, with its size). “Mark on the chart” pins it at its exact
            spot on the sea chart: a real pilot’s chart drawn by the app (parchment, compass roses, rhumb lines,
            graduated frame, cartouche), to scale (160 km per level, levels in a square). It lives in the Atlas,
            and full screen at the helm (“Sea chart”, one level at a time, zoom ×1, ×2, ×4). Islands already
            sighted stay drawn. In the Atlas, “Pin my ship” shows it sailing in real time, with its route, the
            arrival time at the marked island ahead of the bow and the ships met. The day’s weather applies at
            sea too: clouds, rain, fog, wind and storm deepen the swell and veil the horizon. The camera follows
            the turns, then settles back behind the ship.
          </li>
          <li>
            <strong>The town</strong> (Beta): an urban dungeon, always on a single
            level, small (21), medium (31) or large (41), at random, drawn or
            in CSV (15 sidewalk, 16 roadway, 17 crosswalk, 18 building, 19 door,
            20 low hedge, 21 bus stop, 22 taxi). You only walk on the sidewalk;
            the roadway can be seen but only crossed on a crosswalk. Trees, low
            hedges and façades line the street. Facing a door, “⌂ Enter”: each
            building has its name and what you do there (in the editor, tap
            the door): look at photos (the Reverie), a film (the editing
            bench), wait for an Encounter badge or a Place badge. Then “↩ Back
            to town” on the Quest takes you back to the door. On a bus stop or
            a taxi rank, you leave for another dungeon: you pay from the purse
            (taxi 5 sp, bus 5 cp) and quest time moves on (taxi 1 h 30, bus
            4 h 30); prices and times are set in the editor. Encounters while
            walking are set as elsewhere. And on the road, you can also travel
            by train, by car or by plane.
          </li>
          <li>
            <strong>Wall sets</strong>: your own walls, to draw (“Wall sets”, at
            the top of the dungeon list). A set gathers the wall, the floor,
            the ceiling, the outdoor hedge, the secret passage and a free wall
            you name (statue, tapestry, grate…). You draw in strokes on a
            12 × 12 grid: tap one point then another, or slide from one to the
            other; bright or dim stroke, eraser, undo. The Dungeon puts each
            drawing in perspective, face on at every distance and on the
            sides, in green or orange depending on the chosen color. For walls,
            you can also redraw the left or right side yourself (the face
            drawing stays dotted as a guide, and one side can start from the
            other, mirrored). The wireframe outline stays around the drawing,
            or goes away if you prefer. A preview shows the set in a corridor
            while you draw. The default set is chosen in Settings or in the
            list of sets; each dungeon can take another one (in the editor, or
            when rolling it at random). On the map, the “Free wall” square
            places your free wall (with no drawing, it bears a diamond). A set
            is exported and imported as a file, and a dungeon exported as CSV
            takes its set along.
          </li>
          <li>
            <strong>Monsters</strong> show up as you walk, more and more likely
            with each step (setting: never, rare, normal, frequent). They come
            from the SRD’s underground (from the forest, under the open sky) or
            from the chosen world, matched to
            your Fellowship. <strong>Populate</strong> (in the list or in the
            editor) picks them from CR… to CR…: only creatures in that range
            come out. If the range is beyond the Fellowship, only one shows up
            at a time, and the encounter is high. A dungeon already populated
            says so, and the app asks before replacing its population. “Fight”
            sends them to the Grimoire’s Combat tab; go back to the Quest tab
            to resume walking. A creature that has its portrait shows it at the
            end of the corridor. You can always <strong>Flee</strong>: the
            fight is offered, never imposed. The “Escapes allowed” setting can
            limit it to 1, 3 or 5 times per descent.
          </li>
          <li>
            <strong>Chests</strong>: three finds, you keep one, which joins the
            inventory. <strong>Traps</strong>: a saving throw and damage to
            roll, matched to the hero. <strong>Stairs</strong>: the next floor,
            larger and trickier (in a drawn dungeon, the level below).
          </li>
          <li>
            <strong>The Fellowship explores</strong>: the heroes of the quest,
            with their sheets, their equipment and their HP, shown under the
            title. Tap a hero to put them in the lead (★): that is who the traps
            target. The dungeon is played by the 5E rules (SRD 5.2.1).
          </li>
          <li>
            <strong>Light</strong>: without a torch or a lantern (in the pack or
            on a hero), and without anyone who sees in the dark (dwarf, elf,
            gnome, orc, tiefling, dragonborn), you only see one square ahead.
          </li>
          <li>
            The Fellowship’s <strong>Passive Perception</strong> (the best one)
            keeps watch at every step: it spots a trap ahead, or feels a draft
            in a wall, against the DC of the secrets (12 on the first floor,
            then more).
          </li>
          <li>
            <strong>A spotted trap</strong> can be disarmed (Dexterity; the
            Rogue with thieves’ tools adds their proficiency; without tools,
            Disadvantage; failed by 5 or more, it goes off) or stepped over
            (Dexterity (Acrobatics) DC 10). <strong>A triggered trap</strong>{" "}
            targets the lead hero: their saving throw, then the damage, half on
            a success, taken from their HP.
          </li>
          <li>
            <strong>The Action button</strong>, like in the adventure games of
            old: choose a verb (Examine, Search, Listen to, Push, Pull, Open,
            Use, Go up, Go down), then an object (the wall ahead, the floor, the
            ceiling, the ladder, or an item from your pack). The sentence is
            written in green: “&gt; PUSH THE WALL AHEAD”. On a keyboard: Enter.
            Each verb has its skill, as a GM would ask for it: Examine,
            Investigation; Search and Listen to, Perception; Push, Pull, Go up,
            Go down, Athletics; Open, Dexterity; Use, Arcana. The hero with the
            best bonus is suggested (★), but you can name another one, or try
            another skill. The crowbar gives Advantage to push or pull, the
            rope to climb or step over. Searching the floor spots the traps
            ahead; listening tells whether something is lurking, and where the
            air from the stairs comes from.
          </li>
          <li>
            <strong>Secret passages</strong> look like walls. Examine or search
            the wall ahead (Wisdom, Perception), or push it (Strength,
            Athletics): the app’s d20 with the hero’s modifier, plus a bonus or
            a malus; or your own dice, then “Success” or “Failure”. Behind it,
            often, a ladder.
          </li>
          <li>
            <strong>Rest</strong>: short (1 hour, with the Hit Dice) or long (8
            hours). The d6 says whether you are disturbed: 1 for a short rest,
            1 or 2 for a long rest, which then only counts as a short rest.
            Disturbed, an encounter shows up.
          </li>
          <li>
            <strong>Ladders and levels</strong>: a dungeon can have several
            levels, one below the other. A ladder links two levels at the same
            spot; on it, the Go up and Go down buttons appear next to Action.
          </li>
          <li>
            <strong>The editor</strong>: tabs Level 1, Level 2… (“+ Level” adds
            one below), the Ladder (⇅) and Secret passage (?) brushes; a pale ⇅
            shows a ladder or stairs just above or below, to line them up. The{" "}
            <strong>! Trigger</strong> brush: tap the square where the hero
            must stand, then describe the rule. Facing which direction (or
            any), which verb, which object; the test: none, a die roll (an
            ability or a skill, and its DC), or an item to have in the pack;
            then what happens on a success, and on a failure: open a secret
            passage, give an item, a treasure, an encounter (a specific
            creature, or a random one), a trap, or nothing, with your text.
            “Only once” removes it after a success. On the grid, a golden “!”
            marks the squares that have one.
          </li>
          <li>
            Under a place of the quest (Place badge, on the spot): “Explore its
            depths” opens that place’s dungeon, the same at each visit. The
            game saves itself, and goes into the backup.
          </li>
          <li>
            <strong>A place and its dungeon</strong>: any place (the cellar of
            an inn, the crypt of a village…) can have one of your drawn or
            imported dungeons. Link them in the place’s sheet (book of places,
            “Its dungeon”), in the editor, or when creating the place on
            arrival. On the spot, the button becomes “Go down:” followed by the
            dungeon’s name. An underground place, ruins, a fortress or a
            sanctuary with no linked dungeon offer your free dungeons, or a
            random dungeon. A place leads to only one entrance.
          </li>
          <li>
            <strong>Several entrances</strong>: a drawn or imported dungeon can
            have several Entrance squares, each linked to its place in the
            editor (“Entrance 2 leads to…”), like Durin’s door and the way out
            after the bridge of Khazad-dûm. You go down by the entrance of the
            place where you are; through the same door as last time, you pick
            up where you were. It is always the same game: what has been seen,
            opened or triggered stays so. On an entrance linked to a place,{" "}
            <strong>Come out at</strong> followed by the place’s name brings
            the Fellowship there: a line in the journal, a visit in the book,
            and the day goes on, on the spot.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "des",
    icone: "des",
    titre: "The dice",
    contenu: (
      <>
        <p>
          The <strong>Dice</strong> tab: tap a die to add it, it gets its own
          line; tap it again to add another. Each line has its −, its + and its
          cross, and the <strong>Bonus</strong> line adds a bonus or a malus to
          the total: that is the app’s golden rule, wherever you choose dice.
          Then <strong>Roll</strong>: “2d6 + 1d4 + 3” in a single gesture, the
          total and the detail of each line.
        </p>
        <p>
          The combination stays after the roll: you reroll with one gesture,
          and the big cross empties it. A single d20 can also be rolled with
          Advantage or Disadvantage. The hourglass <strong>⧗</strong>, discreet
          next to the result, opens the history of the latest rolls.
        </p>
        <p>
          Each die has its shape and its color: d4 green, d6 ivory, d8 blue,
          d10 purple, d12 red, d20 orange, d100 turquoise. A natural 20 shines
          gold, a natural 1 trembles in red.
        </p>
      </>
    ),
  },
  {
    id: "oracle",
    icone: "oracle",
    titre: "The Oracle",
    contenu: (
      <>
        <p>
          Alone at the table, who answers the questions? The Oracle, at the top
          of the <strong>Dice</strong> tab. Ask your question (or keep it in
          mind), choose its likelihood, from <em>Impossible</em> to{" "}
          <em>Certain</em>, then consult. The answer: <strong>yes</strong> or{" "}
          <strong>no</strong>, sometimes nuanced — “yes, but”, “no, and”…
        </p>
        <p>
          <strong>Chaos</strong> (from 1 to 9, 5 at the start) tips the scales
          towards yes as it rises, and brings up{" "}
          <strong>twists of fate</strong>: a double on the d100 (11, 22, 33…)
          whose digit doesn’t exceed the chaos. Fate first draws on your books
          — an open thread, an NPC, a place, a hero — then gives you two words
          to interpret.
        </p>
        <p>
          Each quest has its own chaos. Set it with − and +, or at{" "}
          <strong>Dusk</strong>: a day under control, it goes down; out of
          control, it goes up.
        </p>
        <p>
          The <strong>inspiration</strong> buttons draw words when you’re
          stuck: an action and a subject, two descriptors, a character, a place
          and its mood. The tables are original, written for Questaria.
        </p>
      </>
    ),
  },
  {
    id: "questadex",
    icone: "questadex",
    titre: "The Questadex",
    contenu: (
      <>
        <p>
          Questaria’s collection: Grimoire, <strong>❖ Questadex</strong> tab.
          You fill it your own way, whenever you like: nothing requires a
          photo, at any moment.
        </p>
        <ul>
          <li>
            <strong>Creatures</strong>, numbered world by world (No. 001, No.
            002…, in alphabetical order). Those that have their photo are
            shown, their name in the color of their category; the others stay
            as a “???” silhouette. A counter per world and per category (“7 /
            64 rare”), and All, Seen or To see. Tap a square to open the sheet,
            where the golden frame awaits its photo.
          </li>
          <li>
            <strong>The albums</strong>: Heroes, NPCs, Places, Magic items,
            Halts and events, Dungeons, Adventures, Quests. Each album says
            where its golden frame is.
          </li>
          <li>
            <strong>Where the frames are</strong>: on the sheet of a hero
            (Fellowship), of an NPC (book of NPCs), of a place (book of places,
            and on the spot with the Place badge), of a magic item (Inventory
            and Rules: the same item keeps the same photo), on a Road halt or
            an event (in the journal), and in the lists of Dungeons, Adventures
            and quests.
          </li>
          <li>
            All these photos feed <strong>the Reverie</strong> and go into your
            backup.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "songe",
    icone: "songe",
    titre: "The Reverie",
    contenu: (
      <>
        <p>
          Questaria’s screensaver, the old-fashioned way: Dice tab, then{" "}
          <strong>✦ Reverie</strong>. The photos of your Questadex scroll by
          as animated tableaux, full screen, and the screen stays on. Put on
          your music, start it, and let yourself be carried away.
        </p>
        <ul>
          <li>
            <strong>It awakens at 25 photos</strong>, all chosen families
            together: a gauge counts them. Each image added to your Questadex,
            whenever and however you like, brings it closer to waking up.
          </li>
          <li>
            <strong>Eleven tableaux</strong>: Slow drift (the portrait glides
            through gold dust), Embers (by the fireside), Mist (the monster
            comes out of the fog), Stained glass (seven vertical panes set in
            gold), Phosphor (green on black, the Dungeon’s screen),
            Constellation (a gold medallion under the stars, turned towards the
            top of the portrait, where the face is, and sometimes a shooting
            star), Shutters (seven horizontal slats that slide in turn), Mosaic
            (36 tesserae laid at random), Spiral (the tesserae are born in the
            center and coil up), Storm (in the rain, each lightning flash
            reveals the monster) and Parchment (a vellum that unrolls, the
            portrait in sepia ink).
          </li>
          <li>
            <strong>The caption</strong>: the name (for a creature, in the color
            of its category: grey, green, blue, purple, gold), then its detail:
            a creature’s CR, type and world, a hero’s species and class, a
            place’s type…
          </li>
          <li>
            <strong>Waking up</strong>: tap the screen, then Pause, Next or
            Wake up. On a keyboard: Space to pause, right arrow for the next,
            Escape to leave.
          </li>
          <li>
            <strong>The editor</strong>: “New” creates your own reverie. Choose
            its tableaux, how many seconds per portrait (5 to 20), the order
            (random, A to Z, from common to legendary), the caption, the dust,
            embers and stars (none to many), the time in a corner, the photo
            families it draws on (creatures, heroes, NPCs, places, magic items,
            halts and events, dungeons, adventures, quests) and, for creatures,
            only certain worlds or certain categories. It also needs 25 photos
            with those choices. “The Questaria Reverie” is always there, with
            everything.
          </li>
          <li>
            <strong>Universes</strong>: tap a universe to exclude it (struck
            through, ✕), tap it again to bring it back. Tick “A single
            universe” and pick it: the Reverie then shows only its creatures,
            photos and videos.
          </li>
          <li>
            <strong>Videos</strong>: a sheet with a short video plays it in the
            tableaux that show the whole portrait (slow drift, embers, mist,
            phosphor, storm, parchment); in the others, you see its first frame.
          </li>
          <li>
            <strong>The editing bench</strong>: below the reveries, edit your
            photos and videos, just for you. “New montage”, then “Add shots”:
            tap the photos and videos in the order you want (▶ marks a video).
            Each photo gets a Reverie tableau and a duration (2 to 30 s); each
            video, a number of loops (×1 to ×20), played with its own loop. ↑ ↓
            reorder, ✕ removes. Each shot’s name at the bottom, and starting
            again at the end, if you like. “Play” projects it full screen; tap
            the screen to pause, go to the previous or next shot, or quit.
            Montages go into your backup.
          </li>
          <li>
            <strong>Two media in one shot</strong>: “＋ Second media” adds a
            second one, photo or video. Four splits: along either diagonal,
            down the middle top to bottom, or in two across, with a thin line
            on the cut. The shot lasts as long as its first media.
          </li>
          <li>
            <strong>HUB effect</strong>: a filter, shot by shot, as a tribute to
            2000s game opening credits. The picture becomes a comic panel (ink
            shadows, one bold colour with halftone dots, a cream light, inked
            outlines). It fills the screen and drifts slowly behind a black
            plane cut with slanted panels: masks that open one after another
            to reveal it, then close before the next shot. Each shot takes its
            own colour and layout (one large panel, two, three strips, a panel
            and an inset, two columns), in turn.
          </li>
          <li>
            <strong>Music</strong>: “Load music” sets music on the montage (MP3, m4a, AAC or WAV). On
            iPhone, the file must be in the Files app (iCloud Drive or On My
            iPhone): songs from the Music app are not available to websites. It
            fades in, starts again if the montage loops, and fades out with
            “The End”. It goes into your backup with the montage.
          </li>
          <li>
            <strong>Opening card</strong>: “＋ Presented by, performed by…” offers
            three lines; change the roles as you like, add or remove lines.
            Only lines with a name are shown. When played, they fade in slowly
            over the first shot, one after another, long enough to read; the
            first shot lasts as long as needed.
          </li>
          <li>
            <strong>The film</strong>: “⤓ Film”, in the list of montages, turns
            the montage into a video, MP4 when the phone can write it, with the
            card, splits, HUB effect, fades and music. It runs in real time:
            keep the screen on and Questaria open. Then “Save or share” (on
            iPhone, “Save Video” puts it in Photos) or “Download”. In the film,
            single photos glide in a slow drift, whatever their tableau.
          </li>
          <li>
            <strong>Démo Quest</strong>: another effect, shot by shot, a tribute to
            8-bit computer demos. Top and bottom, two borders where raster bars
            ripple, one colour per line; in the bottom one, your text scrolls in
            chunky pixels. Write it under the button; come back whenever you like
            to change or fix it. A shot takes the HUB effect or Démo Quest, not
            both; the film keeps them.
          </li>
          <li>
            <strong>Transitions</strong>: each shot has, at the top, its way
            in (↘ In) and, at the bottom, its way out (↗ Out). None by default.
            Pick from fade to black, fade to white, wipe, iris, zoom or blinds.
            The way in opens the shot at its start, the way out closes it at
            its end, in one second (less for a very short shot); the film
            keeps them.
          </li>
          <li>
            <strong>Cut, copy, paste</strong>: “✂ Cut, copy, paste” opens the
            editing bar. Tick one or more shots, then “✂ Cut” (they leave the
            montage) or “⧉ Copy”; “⤵ Paste here” buttons appear between the
            shots, at the start and at the end. A pasted shot keeps everything
            (duration, split, HUB, Démo Quest, transitions). The clipboard
            stays while Questaria is open: you can paste into another montage.
            “↶ Undo” goes back, one edit at a time.
          </li>
          <li>
            <strong>Subtitles</strong>: “💬 Subtitles” on a shot opens its
            timeline (the video’s length × its passes, or the photo’s
            duration), with a preview of the shot at the cursor. Slide the
            cursor (to the tenth of a second, −0.1 / +0.1), then “＋ Here”: the
            subtitle starts there and stays until the next one (the last, until
            the end of the shot); an empty subtitle makes a silence. Up to 600
            characters each. The old one fades out, then the new one fades in.
            “▶ Play” checks the timing. They show in Questaria’s font, in the
            screening as in the film, and follow the shot when you copy or move
            it.
          </li>
          <li>
            <strong>Living battles</strong> (Beta): below the bench’s films, “⚔ New
            living battle” opens the Questamatic on the battle set up in the
            Grimoire’s Combat tab (add the fighters first), with the “🎬 Living
            battle” box ticked; you can also tick it directly in the
            Questamatic. The battle plays as usual (dice, golden rule, heroes
            played by hand), but it stops after each action: attack, spell,
            death save (with the fall it causes). “Sequence or photo” adds one
            or more media in a row, in the order you tap them: the shots of the
            bench’s films, with all their settings (split, filter, subtitles,
            transitions), or the photos and videos of the sheets: only those of the battle’s sheets (heroes, antagonists, creatures); “Show all” opens everything; ✕ removes
            one. Under each sequence, − and + set how many times it loops (once
            at first, twenty at most). “💬 Subtitles for these shots”: “+ Text”
            adds a subtitle, then another, and so on (✕ removes one); they
            share, equally and in order, the whole length of the action’s
            shots, loops included, and replace the subtitles those shots had
            in their film. An action without media shows them on its card,
            which lasts long enough to read them. “Continue” moves on to the next fighter, “Let it finish alone”
            stops pausing. The battle is kept at every step, below the films:
            “Replay” projects it like a film (each action overlaid on its
            media, alone on black when it has none), “⤓ Film” turns it into a
            video, “Rename”, “Erase”. The backup keeps it.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "stats",
    icone: "des",
    titre: "Statistics",
    contenu: (
      <>
        <p>
          Dice tab, then <strong>∿ Stats</strong>: a long page you scroll, in
          the style of the iPhone Weather app. To begin with, one section:
          <strong> fights</strong>. Big numbers count up, curves draw
          themselves, bars grow.
        </p>
        <ul>
          <li>
            <strong>The fight chronicle</strong>: during a fight, every d20,
            every applied hit (who, on whom, how much, with what bonus,
            critical or not), every heal and every fall is recorded, round
            after round, also when the Questamatic plays. At the end, the
            summary goes with the recorded fight. A free fight does not count.
          </li>
          <li>
            <strong>The cards</strong>: the last fight round by round (damage
            dealt and taken), the curve of HP lost by the Fellowship, the
            heroes (dealt, taken, criticals), criticals, the biggest hit, the
            damage bonus, the d20 average on its gauge, victories, XP, healing,
            real time, accuracy, rounds and HP fight after fight, the twenty
            faces of the d20, the most fought opponents.
          </li>
          <li>
            <strong>This quest or all</strong>: one tap changes the scope.
            Fights from before 6.28 already give their rounds, HP lost, XP and
            opponents; hit details come with the next ones.
          </li>
          <li>
            <strong>The pages</strong>: at the top, “1 · Battles” (everything
            above) and “2 · Bestiary”. Page 2: how many sheets the Bestiary
            holds, monsters and antagonists (heroes and creatures); the record
            of every quest’s fights, a yellow ring that fills with green
            (victories, enemies fleeing included), orange (the Fellowship
            fleeing) and red (defeats); each world’s share; the sheets by CR, in
            columns: tap a column (or ‹ ›) to see its sheets from A to Z; and
            the encountered creatures, the ones faced in battle, most faced
            first. Tapping a name opens its sheet in the Bestiary, and “Back”
            returns to Stats, on the same page.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "reglages",
    icone: "reglages",
    titre: "Settings",
    contenu: (
      <>
        <p>
          The <strong>Settings</strong> button, at the very bottom of the Quest
          tab, gathers the app’s small settings. They stay in this phone.
        </p>
        <ul>
          <li>
            <strong>Language</strong>: Français, English, Español or 日本語. The SRD
            rules and bestiary follow the chosen language; your worlds, your
            journal and your notes stay as you wrote them. Japanese is brand
            new: the interface is translated, but there is no Japanese SRD, so
            the SRD sheets (rules, spells, monsters) and this handbook read in
            English there for now.
          </li>
          <li>
            <strong>Grimoire mode</strong>: on a tablet held sideways, or on a
            computer, as soon as the screen is wide enough, the three tabs open
            side by side like a GM screen: the Grimoire on the left, the Quest
            in the middle, the Dice on the right. Each column scrolls on its
            own, and a roll made from a sheet shows at once in the Dice column,
            with its damage ready to roll. During a fight, the fight is played
            in the middle (a “✦ Quest” tab takes you back to your day) and a
            combatant’s sheet, monster or hero, opens on the left in the
            Grimoire: you read its attacks without losing sight of the turn
            order. The fight’s “▦ Battle map” chip picks one of
            your battle maps, or makes one: it opens on the right, in the
            Dice’s “▦ Map” tab. Your combatants are offered there: tap a name,
            then the map, and its token is placed, at its size and in its side.
            It lies down by itself when it drops to 0 HP, and the map’s round
            follows the fight’s. When the fight ends, the tab goes away; the
            battle map keeps its tokens (↺ to clear them all). Turn the tablet back to portrait and
            the tabs return at the bottom. On by default; untick it to keep the
            tabs.
          </li>
          <li>
            <strong>Proofreader mode</strong>: adds the <strong>Lexicon</strong>{" "}
            to the Grimoire’s books (§). Search for a sentence as you saw it on
            screen, or a glossary term, tap it and correct it in the app’s
            language. Items in braces ({"{nom}"}, {"{n}"}…) must stay: the app
            refuses a correction that loses them. The original is never
            touched: “Restore the original” for one sentence, “Restore
            everything” for the language, and the “Only my corrections” box to
            review them. Your corrections stay on this device and go into your
            backup. Off by default.
          </li>
          <li>
            <strong>Screen backgrounds</strong>: tick “A photo behind the
            essential screens”, then pick a photo for each: the Quest, the
            Fellowship, the Bestiary, the Questadex, the Atlas, Spells, Combat,
            Rules, Dice. It is veiled so everything stays readable; the journey
            landscape keeps its place at the top of the Quest. It is kept larger
            than the screen: with “The background drifts gently to and fro”, it
            sways slowly, across and up and down, at two different rhythms. Still
            by default, unticked by default; in grimoire mode, the Quest’s
            background is used. Backgrounds go into your backup.
          </li>
          <li>
            <strong>See the welcome again</strong>: the five first-launch
            screens (“… the World of Worlds”), to see again whenever you like,
            for instance to show someone.
          </li>
          <li>
            <strong>Dice sound</strong> (also under the dice).
          </li>
          <li>
            <strong>Journal open on arrival</strong>: the home screen’s journal
            unfolded or folded.
          </li>
          <li>
            <strong>The journey landscape</strong>: shown or hidden at the top
            of the quest, its sounds in waves on the home screen (unticked by
            default), the journey song (ticked by default), its life in real time (the sun, moon and stars of your clock,
            the snow creeping down the mountains hour after hour: set your
            phone down at camp and watch; unticked by default), and its drawing: layered hills (by default)
            or wireframe, in the Dungeon’s color.
          </li>
          <li>
            <strong>Folded sheets</strong>: on a creature’s sheet, Traits,
            Actions and the rest closed at first (by default).
          </li>
          <li>
            <strong>Journey</strong>: <strong>rations</strong> (one ration
            eaten each night in camp) and the <strong>forced march</strong>{" "}
            (beyond 8 hours on the road, a Constitution saving throw per hour,
            or a level of Exhaustion). Both are on by default; untick them if
            your table doesn’t play them.
          </li>
          <li>
            <strong>Maps</strong>: map dressing (compass rose, cartouche and
            scale).
          </li>
          <li>
            <strong>Dungeon</strong>: the position and direction shown, the
            default wall set (the Classic, or a drawn set), the wireframe color (green, or orange like the Bull Micral), how often
            monsters show up as you walk, and the escapes allowed per descent
            (no limit by default, or 1, 3, 5), and the weathers allowed under
            the open sky (all ticked by default), and their sounds. “Dungeons in
            colour” (unticked by default) paints dungeons instead of the
            wireframe: underground, coursed stone, flagstones and vault, a
            flickering torch and darkness beyond; outdoors, grass, trees (dead
            in the marsh), rocks, leafy hedges, marsh reeds, rippling water
            (frozen under snow), and a sky that follows the phone’s clock with
            its clouds or stars, veiled by the weather; in town, the road,
            crossings, pavements, stops, facades and their windows (lit in the
            evening). Haze swallows the distance. Drawn wall sets stay for the
            wireframe.
          </li>
          <li>
            <strong>Beta</strong>: the “Beta: show the features being tested” box, at the very bottom.
            Unticked (the default), the features still being tested stay hidden: city dungeons (creating them
            and the ones already made), living battles (the Questamatic box and their section in the editing
            bench), the Marsh style and the Nature and Sea dungeons. Nothing is erased: tick it again and everything
            comes back.
          </li>
          <li>
            <strong>The badges</strong> have moved to Quest, in “The Celestial Inspiration”, just before the Journal.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "sauvegarde",
    icone: "sauvegarde",
    titre: "Backing up and tidying up",
    contenu: (
      <>
        <p>
          Your game lives only in this phone. The <strong>Backup</strong> tile
          on the home screen creates a file: keep it in Files or iCloud. The
          app reminds you at Dusk when the last one is getting old.
        </p>
        <p>
          <strong>Restore</strong> replaces the whole game with the one in the
          file: the app asks for confirmation first.
        </p>
        <p>
          <strong>Tidy up</strong>, on the same screen, erases a test quest or
          an adventure you no longer want: its journal, its fights, its photos,
          its threads, clues and items, and the places or NPCs met only there.{" "}
          <strong>Start afresh</strong> erases all the quests, the books and the
          purse at once.
        </p>
        <p>
          In both cases, your heroes stay as they are: same sheet, same level,
          same XP. Your worlds, creatures, spells and maps too. The app shows
          what will go before erasing; it is final, so back up first.
        </p>
      </>
    ),
  },
  {
    id: "souci",
    icone: "relancer",
    titre: "If something goes wrong",
    contenu: (
      <ul>
        <li>
          <strong>Black screen on a badge</strong>: close Safari completely
          (swipe it up in the app switcher), then tap the badge again. It is
          most often an old version left in memory.
        </li>
        <li>
          <strong>“Oops” frame</strong>: take a screenshot of the frame and
          send it, then tap Try again.
        </li>
        <li>
          <strong>“The archive had fallen asleep”</strong>: Safari sometimes
          cuts the link with your data when the app stays asleep for a long
          time. Nothing is lost: Questaria reopens the archive on its own (and
          as soon as you come back to the app after 30 seconds away); tap
          Resume to reload the screen.
        </li>
        <li>
          <strong>“Recording the badge isn’t finishing”</strong>: close the app
          and Safari, reopen, tap again.
        </li>
        <li>
          <strong>Badge with no reaction</strong>: airplane mode cuts NFC
          reading on iPhone. Turn off Wi-Fi and mobile data instead.
        </li>
        <li>
          <strong>“New version” banner</strong>: tap it, the app reloads. Then
          close Safari.
        </li>
      </ul>
    ),
  },
  {
    id: "publier",
    icone: "partager",
    titre: "Appendix · Publishing an update",
    contenu: (
      <>
        <p>
          Claude sends a .patch file. In the cmd console, in the project
          folder:
        </p>
        <pre class="notice-code">
          {[
            "git branch",
            "git am %USERPROFILE%\\Downloads\\PATCH-NAME.patch",
            "git push",
            "git switch main",
            "git merge v1",
            "git push",
            "git switch v1",
          ].join("\n")}
        </pre>
        <ol>
          <li>
            <code>git branch</code>: the star must be in front of{" "}
            <strong>v1</strong>.
          </li>
          <li>
            <code>git am</code> applies the patch: “Applying: …” with no error.
          </li>
          <li>
            The two pushes publish v1 then main; you go back to v1 at the end.
          </li>
          <li>
            On GitHub, <strong>Actions</strong> tab: wait for the green tick.
          </li>
          <li>
            On the phone: open the app, tap “New version”, then{" "}
            <strong>close Safari completely</strong>.
          </li>
        </ol>
      </>
    ),
  },
  {
    id: "credits",
    icone: "notice",
    titre: "Credits",
    contenu: (
      <>
        <ul class="credits">
          <li>
            <strong>Original concept</strong> - Emmanuel Perez
          </li>
          <li>
            <strong>Design and project managing</strong>: Emmanuel Perez
          </li>
          <li>
            <strong>Code</strong>: <span class="credits-noms"><span>Claude AI</span><span>Emmanuel Perez</span></span>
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
    titre: "Acknowledgements",
    contenu: (
      <PageMerci
        dedicace="To MJ. Who better than you has grasped the importance of holding on to one’s childhood."
        paragraphes={[
          "I thank my parents for their patience and all their support.",
          "My eldest daughter, for always being there, for her love and her unwavering support.",
          "My son, for annoying his mother by loving video games as one should.",
          "My youngest, for starting this beautiful project without knowing it.",
          "My brother, my sister-in-law and my nephews, for their precious help.",
          "The rest of my family, for accepting me as I am.",
          "To all of you, thank you, and I don’t forget to tell you that I love you.",
          <>
            And finally, <em>last but not least</em>…
            <br />
            I thank Claude for everything we have accomplished and built together.
          </>,
        ]}
        envoi="To all of you, happy questing!"
        signature="Emmanuel"
        credits={{
          titre: "Credits",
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
