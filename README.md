# Questaria — Quest everywhere, your way

Compagnon de quête NFC pour D&D 2024 en solo. Le dépôt garde son nom d'origine, NFCQuest.

Compagnon de route pour jouer à D&D 2024 en solo : des badges NFC rythment la quête,
une web app mobile (PWA, hors ligne) tient la mémoire à la place du joueur.

- **Site** : https://3ieemmanuelperez.github.io/NFCQuest/
- **Source de vérité** : le document de game design et sa Spécification technique
  (https://claude.ai/artifact/MtVAKkCRL7otLL2LpbLBYH)

## Adresses des badges

Chaque badge NTAG215 contient une seule URL :

```
https://3ieemmanuelperez.github.io/NFCQuest/?b=<badge>&v=1
```

`<badge>` : `aube`, `crepuscule`, `memoire`, `route`, `lieu`, `rencontre`, `combat`,
`trouvaille`, `fil`, `bestiaire`. Ne verrouiller les badges qu'une fois l'adresse définitive.

## Développement

```
npm install
npm run dev      # serveur local
npm test         # tests (Vitest)
npm run build    # vérification des types + site dans dist/
```

Chaque envoi sur `main` lance les tests puis publie le site sur GitHub Pages
(`.github/workflows/deploy.yml`).

## Publier une mise à jour

Claude envoie un fichier `.patch`. Dans la console cmd, dans le dossier du projet :

```
git branch
git am %USERPROFILE%\Downloads\NOM-DU-PATCH.patch
git push
git switch main
git merge v1
git push
git switch v1
```

1. `git branch` : l'étoile doit être devant `v1` (sinon `git switch v1`).
2. `git am` : « Applying: … » sans erreur.
3. Sur GitHub, onglet **Actions** : attendre la coche verte.
4. Sur le téléphone : ouvrir l'app, toucher « Nouvelle version », puis **fermer complètement Safari**
   (sinon un badge peut ouvrir l'ancienne version et donner un écran noir).

La notice complète est dans l'app : accueil, tout en bas, « Lire la notice ».

## État

- [x] V0 · étape 1 — squelette, mise en ligne automatique, page « Bonjour »
- [x] V0 · étape 2 — base locale, machine à états, badges Aube, Crépuscule, Mémoire, journal brut
- [x] V0 · étape 3 — encodage de trois badges, essais réels
- [x] V0 · étape 4 — export et import de sauvegarde
- [x] V0 · étape 5 — une semaine de jeu réel
- [x] V1 — les dix badges : Aube, Route, Lieu, Rencontre, Combat, Trouvaille, Fil, Crépuscule, Mémoire, Bestiaire (onze avec Événement, en 2.1)
- [x] 1.0.0 — Grimoire (Compagnie, Bestiaire, Sorts, Combat), plusieurs quêtes, notice dans l'app
- [x] 1.1.0 — antagonistes (fiches de héros rangées au Bestiaire, avec FP), repartir de nuit au second Crépuscule
- [x] 1.2.0 — cartes du monde (images choisies dans le téléphone, jamais dans le dépôt), lieux épinglés, « tu es ici »
- [x] 1.3.0 — photo du jour en bandeau (Aube, départ de nuit), journal repliable
- [x] 1.4.0 — écran de démarrage (NFCQuest, version, auteurs), crédits complétés
- [x] 1.5.0 — camps (alliés sans XP) et combat libre (entraînement, monstre contre monstre, fiches remises)
- [x] 1.6.0 — § Règles : le SRD (règles, glossaire, équipement, boîte à outils du MJ, objets magiques), recherche, marque-pages, termes touchables partout
- [x] 1.7.0 — tirage au hasard d'une créature par FP et par univers ; combat de quête ou libre depuis la fiche
- [x] 1.8.0 — l'Oracle dans l'onglet Dés : probabilité, chaos par quête réglé au Crépuscule, coups du destin tirés des carnets, tables d'inspiration originales
- [x] 1.8.1 — chaque nouvelle page s'ouvre tout en haut ; plus aucun glissement horizontal de l'écran
- [x] 1.8.2 — notice : « NFCQuest en pratique », une partie racontée badge par badge
- [x] 1.8.3 — une quête part toujours avec au moins un héros : « Personne pour partir » mène à la création, puis ramène à la quête
- [x] 1.9.0 — faire le ménage (écran Sauvegarde) : effacer une quête et tout ce qu'elle a créé, ou repartir à neuf ; les héros restent tels quels
- [x] 1.9.1 — le panneau des dés en gris chiné, détaché du fond de page
- [x] 1.10.0 — l'application s'appelle désormais Questaria, devise « Quest everywhere, as you want » (le dépôt et l'adresse restent NFCQuest)
- [x] 1.10.1 — chaque dé dessiné avec sa silhouette et sa couleur : d4 vert, d6 ivoire, d8 bleu, d10 violet, d12 rouge, d20 orange, d100 turquoise
- [x] 2.0.0 — les Aventures : écrire des quêtes à l'avance (chapitres, embranchements, déclencheurs, carnets préparés, rencontres, trésors, cartes, prétirés), les jouer avec les badges, les lire en MJ, les partager en fichier .questaria ; aventure d'exemple « La dette du passeur »
- [x] 2.0.1 — un journal par quête sur l'accueil (la quête suivie par défaut, les autres à un geste)
- [x] 2.1.0 — le badge Événement (`?b=evenement&v=1`, aussi en bouton au-dessus du journal) : idées, moment fort ★, fil à faire avancer, dernière réponse de l'Oracle
- [x] 2.2.0 — le journal se manipule : monter ou descendre une entrée dans sa journée, effacer une entrée et ce qu'elle a créé (traces par entrée ; Aube et Crépuscule protégés)
- [x] 2.2.1 — les fils ouverts sont ceux de la quête suivie et des quêtes qui lui sont liées (Crépuscule, Mémoire, Événement, badge Fil, Oracle)
- [x] 2.3.0 — la mêlée compte les rounds : combattant dont c'est le tour, Tour suivant (passer son tour), durée notée au journal
- [x] 2.3.1 — notice complétée : programmer les badges (adresse et liste des onze), jouer sans badge, page de garde, bouton « Noter un événement », dés dessinés
- [x] 2.4.0 — créer une créature « à partir de » une autre (Smaug d’après le Dragon rouge vénérable) ; un monstre peut être un antagoniste : unique, il garde ses blessures d’un combat à l’autre ; nouvelle devise « Quest everywhere, your way »
- [x] 2.4.1 — dans les titres, les morceaux sont séparés par une barre orange au lieu d’un point médian
- [x] 2.5.0 — créer ses sorts, rangés dans ses univers (« à partir de » un autre, dés et aperçu vivant) ; filtre et pastille d’univers dans le recueil ; les héros apprennent les sorts des univers ouverts
- [x] 2.5.1 — les profils de jeu des sorts (monture d’outre-monde, esprit draconique, insecte géant, objet animé) ne sont plus collés au texte : leur nom ouvre leur fiche
- [x] 2.6.0 — le portrait des créatures : un cadre doré sur la fiche, une photo carrée, en grand d’un toucher
- [x] 2.7.0 — les sorts se manipulent comme le Bestiaire : puces d’univers, bouton « Univers », « + » (un sort, un livre de sorts) ; un fichier n’apporte que ce qu’il contient (des sorts sans toucher aux créatures, et inversement)
- [x] 2.8.0 — ✦ un objet magique légendaire né avec Questaria : « Le carnet de Questaria » (§ Règles, objets magiques)
- [x] 2.9.0 — les créatures qui ont leur portrait portent leur nom en orange ; le contenu aléatoire multiplié (12 thèmes d’événements, Oracle, PNJ, lieux, nuits, rêves, présages, trouvailles, voyage…)
- [x] 2.10.0 — la catégorie des monstres colore leur nom sur la fiche (gris, vert, bleu, violet, or) ; l’orange du portrait reste dans la liste
- [x] 3.0.0 — ⌗ le Donjon : un dungeon crawler en fil de fer vert, à l’ancienne (au hasard, en CSV du PicoCalc, ou dessiné) ; rencontres, coffres, pièges et escaliers passent par le Bestiaire, le Combat, l’inventaire et les dés ; « Explorer ses profondeurs » depuis le badge Lieu
- [x] 3.1.0 — ⚙ la page Réglages en bas de Quête (dés, journal, fiches repliées, Donjon, badges simulés) ; « Pos 12/07 · Dir Nord » dans le Donjon ; les sections de la fiche d’une créature repliées au départ
- [x] 3.2.0 — ⌗ le bouton Action (verbe + complément, façon jeux d’aventure), les passages secrets, les échelles et les donjons sur plusieurs niveaux ; dans l’éditeur, des déclencheurs : à cette place, cette phrase, ce test (jet de dé ou objet), et ce qui arrive ; un caveau secret dans les donjons au hasard ; CSV 6 échelle, 7 passage secret, « --- » entre deux niveaux
- [x] 3.3.0 — ⌗ le Donjon selon les règles 5E : la Compagnie explore (héros de tête, PV), chaque verbe sa compétence (au choix du MJ), le meilleur bonus proposé, avantage par l’équipement (pied-de-biche, corde, outils de voleur), la lumière et la vision dans le noir, la Perception passive, les pièges repérés (désamorcer, enjamber) ou déclenchés (JS du héros, dégâts sur ses PV), le repos court et long dans le donjon
- [x] 3.4.0 — ✦ le Songe : l’économiseur d’écran de Questaria (onglet Dés), à partir de 25 portraits de monstres ; six tableaux animés (lente dérive, braises, brume, vitrail, phosphore, constellation), poussière d’or, braises et étoiles, la légende aux couleurs des catégories, l’écran qui reste allumé ; un éditeur de songes (tableaux, durée, ordre, légende, filtres)
- [x] 4.0.0 — ❖ le Questadex, notre Pokédex : les créatures numérotées univers par univers (vues ou en silhouette, compteurs par catégorie) et un album par famille ; des photos pour les héros, PNJ, lieux, objets magiques, haltes et événements, donjons, aventures et quêtes ; le Songe puise dans les familles choisies (25 photos en tout)
- [x] 4.0.1 — correctif : le cadre doré d’une fiche sans univers (le Couatl du SRD) ne touche plus le trait du dessous
- [x] 4.0.2 — correctif : toutes les fiches de créature montrent leur univers, SRD compris, d’où qu’on les ouvre (Bestiaire, Questadex, Donjon, Combat)
- [x] 4.1.0 — ✦ le Songe : cinq tableaux de plus (Persiennes, Mosaïque, Spirale, Orage avec sa pluie, Parchemin) ; le médaillon de Constellation montre le haut du portrait, là où est le visage
- [x] 4.2.0 — le logo « QUESTARIA™ » sur la page de garde (le Q de Cinzel devenu lune dans un soleil) ; le Bestiaire en sections par lettre qu’on ouvre et ferme, qui retient son univers et retrouve sa position au retour d’une fiche
- [x] 4.3.0 — l’icône Q-soleil pour l’écran d’accueil (iPhone et Android) ; la notice explique pas à pas l’ajout à l’écran d’accueil et le passage des données de Safari à l’app installée
- [x] 4.3.1 — correctifs du combat : l’attaque d’un monstre (et d’un sort) propose toujours ses dégâts, typés, doublés sur un critique ; la fiche d’un combattant montre ses PV de l’instant et la barre ne surligne que lui ; « ☠ Hors de combat » à 0 PV

## Crédits

- Original concept - Emmanuel Perez
- Design and project managing : Emmanuel Perez
- Code : Claude AI
- Police du titre : [Cinzel](https://fonts.google.com/specimen/Cinzel), Natanael Gama, SIL Open Font License 1.1

## Bestiaire, sorts et licence du SRD

Le Bestiaire (`data/bestiaire.json`) est extrait du PDF officiel français du SRD 5.2.1 par
`scripts/extraire_bestiaire.py`.

Les sorts (`data/sorts.json`), les tables de classe (`data/classes.json`), les armes et les armures
viennent du même PDF : `scripts/extraire_sorts.py`, `scripts/extraire_tables_classes.py` et
`scripts/extraire_aptitudes.py` (aptitudes de classe et de sous-classe). Les règles, le glossaire et les objets
magiques (`data/regles.json`, `data/glossaire.json`) viennent de `scripts/extraire_regles.py`. Les effets chiffrés des sorts
(`data/sorts-effets.json`) sont écrits à la main dans `scripts/effets_sorts.py`, vérifiés contre le texte.

Ce travail comprend des documents tirés du Document de Référence du Système 5.2.1 (« SRD 5.2.1 »)
par Wizards of the Coast LLC, disponible à l'adresse https://www.dndbeyond.com/srd. Le SRD 5.2.1 est
distribué sous la licence Creative Commons Attribution 4.0 International, disponible à l'adresse
https://creativecommons.org/licenses/by/4.0/legalcode.
