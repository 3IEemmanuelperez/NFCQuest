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
} as const;

export type Cle = keyof typeof fr;
