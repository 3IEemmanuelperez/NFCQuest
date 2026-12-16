// The English dictionary: the same keys as fr.ts. A missing key falls back to French.
// Terms follow the validated lexicon (Fellowship, Quest, Dawn, Dusk…) and the English SRD 5.2.1.
import type { Dictionnaire } from './index';

export const en: Dictionnaire = {
  // ---------------------------------------------------------------- the bottom bar
  'onglet.grimoire': 'Grimoire',
  'onglet.quete': 'Quest',
  'onglet.des': 'Dice',

  // ---------------------------------------------------------------- common
  'commun.termine': 'Done',

  // ---------------------------------------------------------------- Settings
  'reglages.titre': 'Settings',
  'reglages.langue': 'Language',
  'reglages.langue.aide': 'The SRD rules and bestiary follow the chosen language; your worlds, your journal and your notes stay as you wrote them.',
  'reglages.des': 'Dice',
  'reglages.son': 'Dice sound',
  'reglages.quete': 'Quest',
  'reglages.journalOuvert': 'Journal open on arrival',
  'reglages.voyage': 'Journey',
  'reglages.rations': 'Rations: one ration eaten each night in camp',
  'reglages.marcheForcee': 'Forced March: a Constitution save for each hour beyond 8 hours of travel',
  'reglages.bestiaire': 'Bestiary',
  'reglages.ficheRepliee': 'Folded sheets: Traits, Actions and the rest closed at first',
  'reglages.cartes': 'Maps',
  'reglages.carteHabillage': 'Map dressing: compass rose, cartouche and scale',
  'reglages.donjon': 'Dungeon',
  'reglages.donjonPosition': 'Show position and direction (Pos 12/07 · Dir North)',
  'reglages.couleur': 'Wireframe color',
  'reglages.couleur.vert': 'Green',
  'reglages.couleur.orange': 'Orange',
  'reglages.rencontres': 'Wandering monsters',
  'reglages.rencontres.jamais': 'Never',
  'reglages.rencontres.rares': 'Rare',
  'reglages.rencontres.normales': 'Normal',
  'reglages.rencontres.frequentes': 'Frequent',
  'reglages.essais': 'Testing without NFC',
  'reglages.simuler': 'Simulate a badge',

  // ---------------------------------------------------------------- Oops: errors
  'oups.reveil.titre': 'The archive had fallen asleep.',
  'oups.reveil.texte': 'Safari sometimes cuts the link to your data when the app stays asleep for a long time. Nothing is lost: the archive has been reopened; tap “Resume” to reload the screen.',
  'oups.reprendre': 'Resume',
  'oups.titre': 'Oops, this screen ran into an error.',
  'oups.capture': 'Take a screenshot of this box and send it: it shows where to look.',
  'oups.reessayer': 'Try again',
  'oups.attente.titre': 'Recording the badge isn’t finishing.',
  'oups.attente.texte': 'Version {version}. Close the app completely (and any other tabs open on Questaria), then reopen it. If it happens again, send a screenshot of this message.',

  // ---------------------------------------------------------------- App status (Settings)
  'statut.verification': 'checking…',
  'statut.accorde': 'protected against erasure',
  'statut.refuse': 'not guaranteed by the browser',
  'statut.indisponible': 'not available in this browser',
  'statut.reseau': 'Network',
  'statut.enLigne': 'online',
  'statut.horsLigne': 'offline',
  'statut.sansReseau': 'Without network',
  'statut.pret': 'ready',
  'statut.prochainLancement': 'at next launch',
  'statut.stockage': 'Storage',
  'statut.version': 'Version',
  'statut.notice': 'Read the handbook',

  // ---------------------------------------------------------------- Startup
  'demarrage.entrer': 'Enter Questaria',
  'demarrage.version': 'Version: {version}',
  'demarrage.toucher': 'tap to enter',

  // ---------------------------------------------------------------- Backup
  'sauvegarde.jamais': 'never',
  'sauvegarde.aujourdhui': 'today',
  'sauvegarde.hier': 'yesterday',
  'sauvegarde.ilYa': '{n} days ago',
  'sauvegarde.faite': 'Backup done. Keep this file in Files or iCloud Drive.',
  'sauvegarde.illisible': 'This file can’t be read.',
  'sauvegarde.restauree': 'Restore complete: the app is back to the state of the backup.',
  'sauvegarde.restaurer.titre': 'Restore?',
  'sauvegarde.du': 'Backup from {date}',
  'sauvegarde.quetes.un': '{n} quest',
  'sauvegarde.quetes.plusieurs': '{n} quests',
  'sauvegarde.journees.un': '{n} day',
  'sauvegarde.journees.plusieurs': '{n} days',
  'sauvegarde.entrees.un': '{n} journal entry',
  'sauvegarde.entrees.plusieurs': '{n} journal entries',
  'sauvegarde.remplacer': 'It will **replace everything** the app holds right now.',
  'sauvegarde.remplacerAvec': 'It will **replace everything** the app holds right now ({entrees}).',
  'sauvegarde.restaurerCette': 'Restore this backup',
  'sauvegarde.annuler': 'Cancel',
  'sauvegarde.titre': 'Backup',
  'sauvegarde.derniere': 'Last backup: {quand}.',
  'sauvegarde.sauvegarder': 'Back up',
  'sauvegarde.sauvegarder.aide': 'Your whole game in a single file. In the menu that opens, choose “Save to Files”, then iCloud Drive.',
  'sauvegarde.maintenant': 'Back up now',
  'sauvegarde.restaurer': 'Restore',
  'sauvegarde.restaurer.aide': 'Resume a game from a backup file, on this phone or another.',
  'sauvegarde.choisir': 'Choose a backup file…',
  'sauvegarde.retour': 'Back',
  'sauvegarde.rappel': 'Last backup: {quand}. A backup file protects your game.',

  // ---------------------------------------------------------------- Common
  'commun.jour': 'day {n}',
  'commun.horsQuete': 'outside a quest',
  'commun.momentFort': 'Highlight',
  'commun.modifier': 'Edit: {quoi}',

  // ---------------------------------------------------------------- Times of day, modes and outcomes
  'moment.matin': 'morning',
  'moment.apres-midi': 'afternoon',
  'moment.soir': 'evening',
  'moment.nuit': 'night',

  // ---------------------------------------------------------------- Modes, links and quest outcomes
  'mode.en-route': 'on the road',
  'mode.sur-place': 'staying',
  'lien.separation': 'the fellowship split up',
  'lien.rencontre': 'born of an encounter',
  'lien.suite': 'sequel to',
  'issue.accomplie': 'accomplished',
  'issue.heroique': 'heroically accomplished',
  'issue.echouee': 'failed',
  'issue.abandonnee': 'abandoned',

  // ---------------------------------------------------------------- Badges
  'badge.aube': 'Dawn',
  'badge.crepuscule': 'Dusk',
  'badge.memoire': 'Memory',
  'badge.route': 'Road',
  'badge.lieu': 'Place',
  'badge.rencontre': 'Encounter',
  'badge.combat': 'Combat',
  'badge.trouvaille': 'Find',
  'badge.fil': 'Thread',
  'badge.bestiaire': 'Bestiary',
  'badge.evenement': 'Event',
};
