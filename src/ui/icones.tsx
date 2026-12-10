// Les icônes des boutons : des signes typographiques, pas des emoji.
// Le sélecteur de variante U+FE0E force l'affichage « texte » sur iOS : le signe prend
// alors la couleur du bouton, au lieu d'une image d'emoji colorée.
const T = '︎';

export const ICONES = {
  valider: '✓',
  annuler: '✕',
  retour: '←',
  suivant: '→',
  ajouter: '+',
  modifier: '✎' + T,
  effacer: '✕',
  relancer: '↻',
  surprise: '⚄' + T,
  idees: '⁂',
  des: '⚄' + T,
  combat: '⚔' + T,
  fiche: '☰' + T,
  repos: '☾' + T,
  reposCourt: '◔',
  sauvegarde: '⤓',
  restaurer: '⤒',
  partager: '⇪',
  importer: '⇩',
  quete: '✦',
  reprendre: '▶' + T,
  pause: '‖',
  clore: '⚑' + T,
  plusTard: '↷',
  route: '➵',
  lieu: '⌖',
  pnj: '☺' + T,
  fil: '∿',
  inventaire: '◈',
  sort: '✧',
  notice: '❧',
  carte: '⛰' + T,
  photo: '☼' + T,
  oracle: '☉',
  aventure: '❖',
  noter: '✍' + T,
  soin: '♥' + T,
  temp: '◇',
  donjon: '⌗',
  reglages: '⚙' + T,
  songe: '✦' + T,
  questadex: '❖' + T,
} as const;

export type NomIcone = keyof typeof ICONES;

/** Le signe d'une icône, à poser devant un libellé. */
export function Ico({ n }: { n: NomIcone }) {
  return (
    <span class="ico" aria-hidden="true">
      {ICONES[n]}
    </span>
  );
}

/**
 * Libellés courants qui reçoivent leur icône tout seuls dans <Bouton>.
 * Le texte reste : l'icône aide l'œil, le mot lève le doute.
 */
export const ICONES_AUTO: Record<string, NomIcone> = {
  Annuler: 'annuler',
  Retour: 'retour',
  Précédent: 'retour',
  Suivant: 'suivant',
  Enregistrer: 'valider',
  'Enregistrer maintenant': 'valider',
  Terminé: 'valider',
  Terminer: 'valider',
  Garder: 'valider',
  Noter: 'noter',
  Retirer: 'annuler',
  Effacer: 'effacer',
  'Effacer la fiche': 'effacer',
  'Oui, effacer': 'effacer',
  "Oui, l'effacer": 'effacer',
  Surprise: 'surprise',
  '3 propositions': 'idees',
  'Autre chose': 'relancer',
  Relancer: 'relancer',
  'Relancer (une seule fois)': 'relancer',
  Réessayer: 'relancer',
  Combattre: 'combat',
  'Noter le combat': 'combat',
  Modifier: 'modifier',
  Corriger: 'modifier',
  Renommer: 'modifier',
  Partager: 'partager',
  'Importer un univers': 'importer',
  'Plus tard': 'plusTard',
  Reprendre: 'reprendre',
  'Nouvelle quête': 'quete',
  'Voir la fiche': 'fiche',
  Fiche: 'fiche',
  'Se reposer': 'repos',
  'Repos long': 'repos',
  'Repos court': 'reposCourt',
  'Sauvegarder maintenant': 'sauvegarde',
  'Restaurer cette sauvegarde': 'restaurer',
  'Choisir un fichier de sauvegarde…': 'restaurer',
  Essayer: 'des',
  'Initiative de tous': 'des',
  'Choisir mes sorts': 'sort',
  Soins: 'soin',
  Ajouter: 'ajouter',
  'En route !': 'route',
  "J'y suis": 'lieu',
  'Ouvrir le fil': 'fil',
  'Aller au Bestiaire': 'combat',
  'Retour au Bestiaire': 'retour',
  'Mettre en pause': 'pause',
  'Clore…': 'clore',
  'Continuer demain': 'suivant',
};
