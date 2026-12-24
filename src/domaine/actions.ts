// Le bouton Action du Donjon (3.2) : comme dans les jeux d'aventure d'autrefois, on compose une
// phrase, un verbe puis un complément (« Pousser le mur d'en face »). Si l'éditeur a posé un
// déclencheur à cette place pour cette phrase, il joue : un test (jet de dé ou objet possédé),
// puis ce qui arrive en cas de réussite ou d'échec. Sinon, le donjon répond de lui-même : on
// peut toujours chercher un passage secret, monter une échelle, ouvrir un coffre, écouter.
import { CARACS, NOMS_CARACS_LONGS, type Carac } from './bestiaire';
import { caseBrute, ddSecret, descend, devant, directionDe, indice, lienIci, passages, relative, type Cap, type Donjon } from './donjon';
import { choisir, type Hasard } from './hasard';
import { COMPETENCES, nomCompetence } from './heros';
import { cleNom } from './lieux';
import { nommes, t, table, type Cle } from '../i18n';

export type Verbe = 'examiner' | 'fouiller' | 'pousser' | 'tirer' | 'ouvrir' | 'utiliser' | 'monter' | 'descendre' | 'ecouter';

const IDS_VERBES: Verbe[] = ['examiner', 'fouiller', 'ecouter', 'pousser', 'tirer', 'ouvrir', 'utiliser', 'monter', 'descendre'];
export const VERBES = nommes(IDS_VERBES.map((v) => ({ v, cle: `verbe.${v}` as Cle })));
export const NOMS_VERBES = table<Verbe>(Object.fromEntries(IDS_VERBES.map((v) => [v, `verbe.${v}`])) as Record<Verbe, Cle>);

export type Complement = 'mur' | 'mur-gauche' | 'mur-droite' | 'sol' | 'plafond' | 'coffre' | 'echelle' | 'escalier' | 'objet';

export const NOMS_COMPLEMENTS = table<Complement>({
  'mur': 'complement.mur',
  'mur-gauche': 'complement.mur-gauche',
  'mur-droite': 'complement.mur-droite',
  'sol': 'complement.sol',
  'plafond': 'complement.plafond',
  'coffre': 'complement.coffre',
  'echelle': 'complement.echelle',
  'escalier': 'complement.escalier',
  'objet': 'complement.objet',
});

/** Le test : rien (le bon geste suffit), un jet de dé contre un DD, ou un objet dans le sac. */
export type Test = { type: 'aucun' } | { type: 'jet'; quoi: string; dd: number } | { type: 'objet'; nom: string };

export type Effet =
  | { type: 'rien' }
  /** Ouvrir un passage secret : `cible` (indice de case), sinon le plus proche du déclencheur. */
  | { type: 'ouvrir'; cible?: number }
  | { type: 'objet'; nom: string }
  /** Un trésor : trois trouvailles, on en garde une, comme dans un coffre. */
  | { type: 'tresor' }
  /** Une rencontre : une créature précise (par son nom), sinon au hasard. */
  | { type: 'rencontre'; creature?: string }
  | { type: 'piege' }
  /** Repérer les pièges cachés tout proches. */
  | { type: 'reperer' };

export const NOMS_EFFETS = table<Effet['type']>({
  rien: 'effetDecl.rien',
  reperer: 'effetDecl.reperer',
  ouvrir: 'effetDecl.ouvrir',
  objet: 'effetDecl.objet',
  tresor: 'effetDecl.tresor',
  rencontre: 'effetDecl.rencontre',
  piege: 'effetDecl.piege',
});

export interface Issue {
  texte?: string;
  effet: Effet;
}

/** « Si Pos == bonne pos && action == XXX && résultat == 1/0 alors… » */
export interface Declencheur {
  id: string;
  x: number;
  y: number;
  z: number;
  /** La direction où il faut regarder (absente : n'importe laquelle). */
  cap?: Cap;
  verbe: Verbe;
  complement: Complement;
  /** Pour « un objet du sac » : lequel (son nom, ou un morceau). */
  objet?: string;
  test: Test;
  reussite: Issue;
  echec?: Issue;
  /** Ne joue qu'une fois (après une réussite). */
  unique: boolean;
}

export function nouveauDeclencheur(x: number, y: number, z: number): Declencheur {
  return {
    id: crypto.randomUUID(),
    x,
    y,
    z,
    verbe: 'pousser',
    complement: 'mur',
    test: { type: 'aucun' },
    reussite: { effet: { type: 'ouvrir' } },
    unique: true,
  };
}

// ---------------------------------------------------------------- les jets

/**
 * La compétence de chaque verbe, comme un MJ la demanderait (on peut toujours en proposer une autre) :
 * examiner, c'est raisonner sur ce qu'on voit (Investigation) ; fouiller et écouter, c'est remarquer
 * (Perception) ; pousser, tirer, grimper, c'est l'Athlétisme ; ouvrir une serrure, la Dextérité
 * (avec des outils de voleur) ; utiliser un objet étrange, l'Arcane.
 */
export const COMPETENCE_VERBE: Record<Verbe, string> = {
  examiner: 'Investigation',
  fouiller: 'Perception',
  ecouter: 'Perception',
  pousser: 'Athlétisme',
  tirer: 'Athlétisme',
  ouvrir: 'dex',
  utiliser: 'Arcanes',
  monter: 'Athlétisme',
  descendre: 'Athlétisme',
};

// ---------------------------------------------------------------- l'équipement

export interface Equipement {
  /** La lumière qu'on porte (une torche, une lanterne…), s'il y en a une. */
  lumiere?: string;
  /** Les héros qui voient dans le noir. */
  visionNoir: string[];
  outils: boolean;
  corde: boolean;
  levier: boolean;
}

/** Les espèces du SRD 5.2.1 qui voient dans le noir. */
// 5.31 : les espèces à vision dans le noir, écrites en français, en anglais ou en espagnol.
const VISION_NOIR = /drak|dracon|dragonborn|elf|gnom|nain|dwarf|enano|orc|tieffelin|tiefling|tiflin/;

/** Ce que la Compagnie a sur elle : le sac de la quête, et les possessions des héros. */
export function equipement(sac: string[], heros: { nom: string; espece: string; possessions: { nom: string }[]; pv: { actuels: number } }[]): Equipement {
  const tout = [...sac, ...heros.flatMap((h) => h.possessions.map((p) => p.nom))];
  const a = (re: RegExp) => tout.find((o) => re.test(cleNom(o)));
  const lumiere = a(/torche|lanterne|lampe|bougie|chandelle|pierre eternelle|lumiere/);
  return {
    ...(lumiere ? { lumiere } : {}),
    visionNoir: heros.filter((h) => h.pv.actuels > 0 && VISION_NOIR.test(cleNom(h.espece))).map((h) => h.nom),
    outils: !!a(/outils de voleur|outil de voleur|crochets?/),
    corde: !!a(/corde|grappin/),
    levier: !!a(/pied de biche|levier/),
  };
}

/** Jusqu'où l'on voit : 5 cases avec une lumière ou la vision dans le noir, sinon une seule. */
export const porteeVue = (e: Equipement) => (e.lumiere || e.visionNoir.length ? 5 : 1);

export type Mode = 'normal' | 'avantage' | 'desavantage';

/** L'avantage (ou le désavantage) que donne l'équipement, avec sa raison. */
export function modeDuJet(quoi: string, verbe: Verbe | 'desamorcer' | 'enjamber' | 'nager' | 'glace', e: Equipement): { mode: Mode; raison?: string } {
  if ((verbe === 'pousser' || verbe === 'tirer') && quoi === 'Athlétisme' && e.levier) return { mode: 'avantage', raison: t('action.piedDeBiche') };
  if ((verbe === 'monter' || verbe === 'descendre' || verbe === 'enjamber') && e.corde) return { mode: 'avantage', raison: t('action.corde') };
  if ((verbe === 'desamorcer' || verbe === 'ouvrir') && quoi === 'dex' && !e.outils) return { mode: 'desavantage', raison: t('action.sansOutils') };
  return { mode: 'normal' };
}

/** Ce qu'on peut tester : les six caractéristiques, puis les compétences. */
export const QUOI_JETS: { quoi: string; readonly nom: string }[] = [
  ...CARACS.map((c) => ({
    quoi: c,
    get nom() {
      return NOMS_CARACS_LONGS[c];
    },
  })),
  ...COMPETENCES.map((c) => ({
    quoi: c.nom,
    get nom() {
      return t('action.caracCompetence', { carac: NOMS_CARACS_LONGS[c.carac], competence: nomCompetence(c.nom) });
    },
  })),
];

/** « Sagesse (Perception) », « Force ». */
export function nomJet(quoi: string): string {
  return QUOI_JETS.find((q) => q.quoi === quoi)?.nom ?? quoi;
}

/** Le modificateur d'un héros pour ce jet (caractéristique, ou compétence). */
export function modJet(quoi: string, v: { mod: Record<Carac, number>; comp: Record<string, number> }): number {
  if ((CARACS as string[]).includes(quoi)) return v.mod[quoi as Carac];
  const c = COMPETENCES.find((x) => x.nom === quoi);
  return v.comp[quoi] ?? (c ? v.mod[c.carac] : 0);
}

/** Le sac contient-il cet objet ? (recherche tolérante : « clé » trouve « Clé de fer rouillée »). */
export function possede(sac: string[], nom: string): boolean {
  const k = cleNom(nom);
  return !!k && sac.some((o) => cleNom(o).includes(k));
}

// ---------------------------------------------------------------- la phrase

export interface ChoixComplement {
  cle: Complement;
  nom: string;
  /** Pour un objet du sac : son nom. */
  objet?: string;
}

/** Les compléments qui ont un sens ici : ce qu'on a devant soi, autour, et ce qu'on porte. */
export function complementsIci(d: Donjon, sac: string[]): ChoixComplement[] {
  const l: ChoixComplement[] = [];
  const pose = (cle: Complement) => l.push({ cle, nom: NOMS_COMPLEMENTS[cle] });
  if (relative(d, 1, 0) === '#') pose('mur');
  if (relative(d, 0, -1) === '#') pose('mur-gauche');
  if (relative(d, 0, 1) === '#') pose('mur-droite');
  pose('sol');
  pose('plafond');
  const ici = caseBrute(d, d.x, d.y);
  const z = d.z ?? 0;
  if (ici === 'C') pose('coffre');
  if (ici === 'E') pose('echelle');
  if (descend(ici) || (z > 0 && descend(caseBrute(d, d.x, d.y, z - 1))) || (ici !== 'E' && lienIci(d))) pose('escalier');
  for (const o of [...new Set(sac)]) l.push({ cle: 'objet', nom: o, objet: o });
  return l;
}

/** La phrase entière : « Pousser le mur d’en face ». */
export function phrase(v: Verbe, c: ChoixComplement): string {
  return t('action.phrase', { verbe: NOMS_VERBES[v], complement: c.cle === 'objet' ? (c.objet ?? t('action.unObjet')) : c.nom });
}

export type Resolution =
  | { type: 'issue'; issue: Issue; decl?: Declencheur }
  | { type: 'test'; test: Exclude<Test, { type: 'aucun' }>; reussite: Issue; echec: Issue; decl?: Declencheur }
  | { type: 'monter' }
  | { type: 'descendre' }
  | { type: 'coffre' };

/** Les déclencheurs posés ici qui répondent à cette phrase. */
export function declencheurPour(d: Donjon, v: Verbe, c: ChoixComplement): Declencheur | undefined {
  const z = d.z ?? 0;
  return d.declencheurs?.find(
    (t) =>
      t.x === d.x &&
      t.y === d.y &&
      t.z === z &&
      (t.cap === undefined || t.cap === d.cap) &&
      t.verbe === v &&
      t.complement === c.cle &&
      (c.cle !== 'objet' || !t.objet || possede([c.objet ?? ''], t.objet)) &&
      !(t.unique && d.joues?.includes(t.id)),
  );
}

const rien = (): Issue => ({ texte: t('action.rien'), effet: { type: 'rien' } });

/** Que se passe-t-il quand on dit cette phrase, ici ? */
export function resoudre(d: Donjon, v: Verbe, c: ChoixComplement, h: Hasard): Resolution {
  const decl = declencheurPour(d, v, c);
  if (decl) {
    if (decl.test.type === 'aucun') return { type: 'issue', issue: decl.reussite, decl };
    return { type: 'test', test: decl.test, reussite: decl.reussite, echec: decl.echec ?? rien(), decl };
  }
  const p = passages(d);
  if ((v === 'monter' || v === 'utiliser') && (c.cle === 'echelle' || c.cle === 'escalier') && p.monter) return { type: 'monter' };
  if ((v === 'descendre' || v === 'utiliser') && (c.cle === 'echelle' || c.cle === 'escalier') && p.descendre) return { type: 'descendre' };
  if (v === 'monter' && (c.cle === 'echelle' || c.cle === 'escalier')) return dire(t(c.cle === 'echelle' ? 'action.echelleHaut' : 'action.marchesHaut'));
  if (v === 'descendre' && (c.cle === 'echelle' || c.cle === 'escalier')) return dire(t(c.cle === 'echelle' ? 'action.echelleBas' : 'action.escalierBas'));
  if (v === 'ouvrir' && c.cle === 'coffre') return d.faits.includes(indice(d, d.x, d.y)) ? dire(t('action.coffreVide')) : { type: 'coffre' };
  // Un passage secret, juste devant : on peut le trouver en cherchant bien.
  const f = devant(d);
  const secret = c.cle === 'mur' && caseBrute(d, f.x, f.y) === 'P' && !d.ouverts?.includes(indice(d, f.x, f.y));
  if (secret && (v === 'examiner' || v === 'fouiller' || v === 'pousser' || v === 'tirer')) {
    const quoi = COMPETENCE_VERBE[v];
    return {
      type: 'test',
      test: { type: 'jet', quoi, dd: ddSecret(d.etage) },
      reussite: {
        texte: t(v === 'pousser' ? 'action.blocCede' : 'action.jointNet'),
        effet: { type: 'ouvrir', cible: indice(d, f.x, f.y) },
      },
      echec: { texte: t(v === 'pousser' ? 'action.murBouge' : 'action.paroiFroide'), effet: { type: 'rien' } },
    };
  }
  // Fouiller le sol (ou l'examiner) : les pièges cachés devant.
  if ((v === 'fouiller' || v === 'examiner') && c.cle === 'sol')
    return {
      type: 'test',
      test: { type: 'jet', quoi: COMPETENCE_VERBE[v], dd: ddSecret(d.etage) },
      reussite: { texte: '', effet: { type: 'reperer' } },
      echec: { texte: reponse(d, v, c, h), effet: { type: 'rien' } },
    };
  // Écouter : ce qui rôde, et d'où vient l'air (l'escalier).
  if (v === 'ecouter')
    return {
      type: 'test',
      test: { type: 'jet', quoi: 'Perception', dd: Math.max(10, ddSecret(d.etage) - 2) },
      reussite: { texte: ecouterBien(d), effet: { type: 'rien' } },
      echec: { texte: reponseCalme(h), effet: { type: 'rien' } },
    };
  return dire(reponse(d, v, c, h));
}

/** Une écoute réussie : quelque chose rôde-t-il ? D'où vient le courant d'air ? */
function ecouterBien(d: Donjon): string {
  const rode =
    d.pas >= 8
      ? t('action.griffesProches')
      : d.pas >= 4
        ? t('action.souffleLoin')
        : t('action.rienNeRode');
  const plan = d.largeur * d.hauteur;
  const z = d.z ?? 0;
  const s = d.cases.slice(z * plan, (z + 1) * plan).indexOf('S');
  const air = s >= 0 ? t('action.courantAir', { direction: directionDe(d, s % d.largeur, Math.floor(s / d.largeur)) }) : '';
  return rode + air;
}

/** Une liste de phrases d'ambiance, une par « | » dans le dictionnaire. */
const liste = (cle: Cle): string[] => t(cle).split('|');
const reponseCalme = (h: Hasard) => choisir(liste('action.calme'), h);

const dire = (texte: string): Resolution => ({ type: 'issue', issue: { texte, effet: { type: 'rien' } } });

/** Les réponses du donjon quand rien de particulier n'arrive : de quoi rester dans l'ambiance. */
function reponse(d: Donjon, v: Verbe, c: ChoixComplement, h: Hasard): string {
  if (v === 'ecouter')
    return d.pas > 6
      ? choisir(liste('action.rodeurs'), h)
      : reponseCalme(h);
  if (c.cle === 'objet')
    return v === 'utiliser'
      ? t('action.brandis', { objet: c.objet ?? t('action.lObjet') })
      : t('action.rienDeNeuf', { objet: c.objet ?? t('action.lObjetMaj') });
  const decrits: Complement[] = ['mur', 'mur-gauche', 'mur-droite', 'sol', 'plafond', 'coffre', 'echelle', 'escalier'];
  const table = decrits.includes(c.cle) ? liste(`action.table.${c.cle}` as Cle) : undefined;
  if (v === 'pousser' || v === 'tirer') return choisir(liste('action.forcer'), h);
  if (v === 'ouvrir' || v === 'utiliser' || v === 'monter' || v === 'descendre') return t('action.rienAFaire');
  if (v === 'fouiller') return choisir([...liste('action.fouiller'), ...(table ?? [])], h);
  return choisir(table ?? [t('action.rienParticulier')], h);
}

/** Ce que l'éditeur résume d'un déclencheur : « Pousser le mur d’en face (face au Nord) · Force DD 15 ». */
export function resumeDeclencheur(x: Declencheur, noms: { caps: readonly string[] }): string {
  const d = x;
  const c = d.complement === 'objet' ? d.objet || NOMS_COMPLEMENTS.objet : NOMS_COMPLEMENTS[d.complement];
  const cap = d.cap !== undefined ? t('action.faceAu', { cap: noms.caps[d.cap]! }) : '';
  const test =
    d.test.type === 'jet' ? t('action.jetDd', { jet: nomJet(d.test.quoi), dd: d.test.dd }) : d.test.type === 'objet' ? t('action.avec', { nom: d.test.nom }) : '';
  return `${t('action.phrase', { verbe: NOMS_VERBES[d.verbe], complement: c })}${cap}${test} → ${NOMS_EFFETS[d.reussite.effet.type]}`;
}
