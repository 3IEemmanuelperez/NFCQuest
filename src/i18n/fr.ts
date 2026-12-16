// Le dictionnaire de référence : toutes les clés de l'interface, en français.
// Rangé par écran ; les espaces insécables de la typographie française sont dans les textes.
export const fr = {
  // ---------------------------------------------------------------- la barre du bas
  'onglet.grimoire': 'Grimoire',
  'onglet.quete': 'Quête',
  'onglet.des': 'Dés',

  // ---------------------------------------------------------------- commun
  'commun.termine': 'Terminé',

  // ---------------------------------------------------------------- Réglages
  'reglages.titre': 'Réglages',
  'reglages.langue': 'Langue',
  'reglages.langue.aide': 'Les règles et le bestiaire du SRD suivent la langue choisie ; tes univers, ton journal et tes notes restent tels que tu les as écrits.',
  'reglages.des': 'Les dés',
  'reglages.son': 'Bruit des dés',
  'reglages.quete': 'Quête',
  'reglages.journalOuvert': 'Journal ouvert à l’arrivée',
  'reglages.voyage': 'Voyage',
  'reglages.rations': 'Rations : une ration mangée à chaque nuit au camp',
  'reglages.marcheForcee': 'Marche forcée : un jet de Constitution par heure au-delà de 8 h de route',
  'reglages.bestiaire': 'Bestiaire',
  'reglages.ficheRepliee': 'Fiches repliées : Traits, Actions et la suite fermés au départ',
  'reglages.cartes': 'Cartes',
  'reglages.carteHabillage': 'Habillage : rose des vents, cartouche et échelle',
  'reglages.donjon': 'Donjon',
  'reglages.donjonPosition': 'Afficher la position et la direction (Pos 12/07 · Dir Nord)',
  'reglages.couleur': 'Couleur du fil de fer',
  'reglages.couleur.vert': 'Vert',
  'reglages.couleur.orange': 'Orange',
  'reglages.rencontres': 'Monstres qui surgissent en marchant',
  'reglages.rencontres.jamais': 'Jamais',
  'reglages.rencontres.rares': 'Rares',
  'reglages.rencontres.normales': 'Normales',
  'reglages.rencontres.frequentes': 'Fréquentes',
  'reglages.essais': 'Essais sans NFC',
  'reglages.simuler': 'Simuler un badge',

  // ---------------------------------------------------------------- Oups : les erreurs
  'oups.reveil.titre': 'La base s’était endormie.',
  'oups.reveil.texte': 'Safari coupe parfois le lien avec tes données quand l’app reste longtemps en veille. Rien n’est perdu : la base est rouverte, touche « Reprendre » pour recharger l’écran.',
  'oups.reprendre': 'Reprendre',
  'oups.titre': 'Oups, cet écran a rencontré une erreur.',
  'oups.capture': 'Fais une capture d’écran de ce cadre et envoie-la : elle dit où chercher.',
  'oups.reessayer': 'Réessayer',
  'oups.attente.titre': 'L’enregistrement du badge ne se termine pas.',
  'oups.attente.texte': 'Version {version}. Ferme complètement l’app (et les autres onglets ouverts sur Questaria), puis rouvre-la. Si cela recommence, envoie une capture de ce message.',

  // ---------------------------------------------------------------- L’état de l’app (Réglages)
  'statut.verification': 'vérification…',
  'statut.accorde': 'protégé contre l’effacement',
  'statut.refuse': 'non garanti par le navigateur',
  'statut.indisponible': 'non disponible sur ce navigateur',
  'statut.reseau': 'Réseau',
  'statut.enLigne': 'en ligne',
  'statut.horsLigne': 'hors ligne',
  'statut.sansReseau': 'Sans réseau',
  'statut.pret': 'prêt',
  'statut.prochainLancement': 'au prochain lancement',
  'statut.stockage': 'Stockage',
  'statut.version': 'Version',
  'statut.notice': 'Lire la notice',

  // ---------------------------------------------------------------- Le démarrage
  'demarrage.entrer': 'Entrer dans Questaria',
  'demarrage.version': 'Version : {version}',
  'demarrage.toucher': 'touche pour entrer',

  // ---------------------------------------------------------------- Sauvegarde
  'sauvegarde.jamais': 'jamais',
  'sauvegarde.aujourdhui': 'aujourd’hui',
  'sauvegarde.hier': 'hier',
  'sauvegarde.ilYa': 'il y a {n} jours',
  'sauvegarde.faite': 'Sauvegarde faite. Garde ce fichier dans Fichiers ou iCloud Drive.',
  'sauvegarde.illisible': 'Impossible de lire ce fichier.',
  'sauvegarde.restauree': 'Restauration terminée : l’app est revenue à l’état de la sauvegarde.',
  'sauvegarde.restaurer.titre': 'Restaurer ?',
  'sauvegarde.du': 'Sauvegarde du {date}',
  'sauvegarde.quetes.un': '{n} quête',
  'sauvegarde.quetes.plusieurs': '{n} quêtes',
  'sauvegarde.journees.un': '{n} journée',
  'sauvegarde.journees.plusieurs': '{n} journées',
  'sauvegarde.entrees.un': '{n} entrée de journal',
  'sauvegarde.entrees.plusieurs': '{n} entrées de journal',
  'sauvegarde.remplacer': 'Elle va **remplacer tout** ce que l’app contient en ce moment.',
  'sauvegarde.remplacerAvec': 'Elle va **remplacer tout** ce que l’app contient en ce moment ({entrees}).',
  'sauvegarde.restaurerCette': 'Restaurer cette sauvegarde',
  'sauvegarde.annuler': 'Annuler',
  'sauvegarde.titre': 'Sauvegarde',
  'sauvegarde.derniere': 'Dernière sauvegarde : {quand}.',
  'sauvegarde.sauvegarder': 'Sauvegarder',
  'sauvegarde.sauvegarder.aide': 'Toute ta partie dans un seul fichier. Dans le menu qui s’ouvre, choisis « Enregistrer dans Fichiers », puis iCloud Drive.',
  'sauvegarde.maintenant': 'Sauvegarder maintenant',
  'sauvegarde.restaurer': 'Restaurer',
  'sauvegarde.restaurer.aide': 'Reprendre une partie depuis un fichier de sauvegarde, sur ce téléphone ou un autre.',
  'sauvegarde.choisir': 'Choisir un fichier de sauvegarde…',
  'sauvegarde.retour': 'Retour',
  'sauvegarde.rappel': 'Dernière sauvegarde : {quand}. Un fichier de sauvegarde protège ta partie.',

  // ---------------------------------------------------------------- Commun
  'commun.jour': 'jour {n}',
  'commun.horsQuete': 'hors quête',
  'commun.momentFort': 'Moment fort',
  'commun.modifier': 'Modifier : {quoi}',

  // ---------------------------------------------------------------- Moments, modes et issues
  'moment.matin': 'matin',
  'moment.apres-midi': 'après-midi',
  'moment.soir': 'soir',
  'moment.nuit': 'nuit',

  // ---------------------------------------------------------------- Modes, liens et issues des quêtes
  'mode.en-route': 'en route',
  'mode.sur-place': 'sur place',
  'lien.separation': 'le groupe s’est séparé',
  'lien.rencontre': 'née d’une rencontre',
  'lien.suite': 'suite de',
  'issue.accomplie': 'accomplie',
  'issue.heroique': 'accomplie de façon héroïque',
  'issue.echouee': 'échouée',
  'issue.abandonnee': 'abandonnée',

  // ---------------------------------------------------------------- Les badges
  'badge.aube': 'Aube',
  'badge.crepuscule': 'Crépuscule',
  'badge.memoire': 'Mémoire',
  'badge.route': 'Route',
  'badge.lieu': 'Lieu',
  'badge.rencontre': 'Rencontre',
  'badge.combat': 'Combat',
  'badge.trouvaille': 'Trouvaille',
  'badge.fil': 'Fil',
  'badge.bestiaire': 'Bestiaire',
  'badge.evenement': 'Événement',
} as const;

export type Cle = keyof typeof fr;
