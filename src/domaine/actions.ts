// Le bouton Action du Donjon (3.2) : comme dans les jeux d'aventure d'autrefois, on compose une
// phrase, un verbe puis un complément (« Pousser le mur d'en face »). Si l'éditeur a posé un
// déclencheur à cette place pour cette phrase, il joue : un test (jet de dé ou objet possédé),
// puis ce qui arrive en cas de réussite ou d'échec. Sinon, le donjon répond de lui-même : on
// peut toujours chercher un passage secret, monter une échelle, ouvrir un coffre, écouter.
import { CARACS, NOMS_CARACS_LONGS, type Carac } from './bestiaire';
import { caseBrute, ddSecret, devant, directionDe, indice, passages, relative, type Cap, type Donjon } from './donjon';
import { choisir, type Hasard } from './hasard';
import { COMPETENCES } from './heros';
import { cleNom } from './lieux';

export type Verbe = 'examiner' | 'fouiller' | 'pousser' | 'tirer' | 'ouvrir' | 'utiliser' | 'monter' | 'descendre' | 'ecouter';

export const VERBES: { v: Verbe; nom: string }[] = [
  { v: 'examiner', nom: 'Examiner' },
  { v: 'fouiller', nom: 'Fouiller' },
  { v: 'ecouter', nom: 'Écouter' },
  { v: 'pousser', nom: 'Pousser' },
  { v: 'tirer', nom: 'Tirer' },
  { v: 'ouvrir', nom: 'Ouvrir' },
  { v: 'utiliser', nom: 'Utiliser' },
  { v: 'monter', nom: 'Monter' },
  { v: 'descendre', nom: 'Descendre' },
];
export const NOMS_VERBES = Object.fromEntries(VERBES.map((x) => [x.v, x.nom])) as Record<Verbe, string>;

export type Complement = 'mur' | 'mur-gauche' | 'mur-droite' | 'sol' | 'plafond' | 'coffre' | 'echelle' | 'escalier' | 'objet';

export const NOMS_COMPLEMENTS: Record<Complement, string> = {
  mur: 'le mur d’en face',
  'mur-gauche': 'le mur de gauche',
  'mur-droite': 'le mur de droite',
  sol: 'le sol',
  plafond: 'le plafond',
  coffre: 'le coffre',
  echelle: 'l’échelle',
  escalier: 'l’escalier',
  objet: 'un objet du sac',
};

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

export const NOMS_EFFETS: Record<Effet['type'], string> = {
  rien: 'Rien (le texte seul)',
  reperer: 'Repérer les pièges proches',
  ouvrir: 'Ouvrir un passage secret',
  objet: 'Donner un objet',
  tresor: 'Un trésor (3 trouvailles)',
  rencontre: 'Une rencontre',
  piege: 'Un piège',
};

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
const VISION_NOIR = /drak|elfe|gnome|nain|orc|tieffelin|tiefling/;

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
export function modeDuJet(quoi: string, verbe: Verbe | 'desamorcer' | 'enjamber', e: Equipement): { mode: Mode; raison?: string } {
  if ((verbe === 'pousser' || verbe === 'tirer') && quoi === 'Athlétisme' && e.levier) return { mode: 'avantage', raison: 'le pied-de-biche' };
  if ((verbe === 'monter' || verbe === 'descendre' || verbe === 'enjamber') && e.corde) return { mode: 'avantage', raison: 'la corde' };
  if ((verbe === 'desamorcer' || verbe === 'ouvrir') && quoi === 'dex' && !e.outils) return { mode: 'desavantage', raison: 'sans outils de voleur' };
  return { mode: 'normal' };
}

/** Ce qu'on peut tester : les six caractéristiques, puis les compétences. */
export const QUOI_JETS: { quoi: string; nom: string }[] = [
  ...CARACS.map((c) => ({ quoi: c, nom: NOMS_CARACS_LONGS[c] })),
  ...COMPETENCES.map((c) => ({ quoi: c.nom, nom: `${NOMS_CARACS_LONGS[c.carac]} (${c.nom})` })),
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
  if (ici === 'S' || (z > 0 && caseBrute(d, d.x, d.y, z - 1) === 'S')) pose('escalier');
  for (const o of [...new Set(sac)]) l.push({ cle: 'objet', nom: o, objet: o });
  return l;
}

/** La phrase entière : « Pousser le mur d’en face ». */
export function phrase(v: Verbe, c: ChoixComplement): string {
  return `${NOMS_VERBES[v]} ${c.cle === 'objet' ? (c.objet ?? 'un objet') : c.nom}`;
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

const RIEN: Issue = { texte: 'Rien ne se passe.', effet: { type: 'rien' } };

/** Que se passe-t-il quand on dit cette phrase, ici ? */
export function resoudre(d: Donjon, v: Verbe, c: ChoixComplement, h: Hasard): Resolution {
  const t = declencheurPour(d, v, c);
  if (t) {
    if (t.test.type === 'aucun') return { type: 'issue', issue: t.reussite, decl: t };
    return { type: 'test', test: t.test, reussite: t.reussite, echec: t.echec ?? RIEN, decl: t };
  }
  const p = passages(d);
  if ((v === 'monter' || v === 'utiliser') && (c.cle === 'echelle' || c.cle === 'escalier') && p.monter) return { type: 'monter' };
  if ((v === 'descendre' || v === 'utiliser') && (c.cle === 'echelle' || c.cle === 'escalier') && p.descendre) return { type: 'descendre' };
  if (v === 'monter' && (c.cle === 'echelle' || c.cle === 'escalier')) return dire(c.cle === 'echelle' ? 'L’échelle bute contre la roche : elle ne monte nulle part.' : 'Ces marches ne mènent pas plus haut.');
  if (v === 'descendre' && (c.cle === 'echelle' || c.cle === 'escalier')) return dire(c.cle === 'echelle' ? 'Sous l’échelle, la roche est pleine.' : 'L’escalier s’arrête sur un éboulis : on ne descend pas plus bas.');
  if (v === 'ouvrir' && c.cle === 'coffre') return d.faits.includes(indice(d, d.x, d.y)) ? dire('Le coffre est vide : tu l’as déjà ouvert.') : { type: 'coffre' };
  // Un passage secret, juste devant : on peut le trouver en cherchant bien.
  const f = devant(d);
  const secret = c.cle === 'mur' && caseBrute(d, f.x, f.y) === 'P' && !d.ouverts?.includes(indice(d, f.x, f.y));
  if (secret && (v === 'examiner' || v === 'fouiller' || v === 'pousser' || v === 'tirer')) {
    const quoi = COMPETENCE_VERBE[v];
    return {
      type: 'test',
      test: { type: 'jet', quoi, dd: ddSecret(d.etage) },
      reussite: {
        texte: v === 'pousser' ? 'Un bloc cède sous ton épaule et pivote dans un grondement : un passage s’ouvre.' : 'Un joint trop net, un courant d’air : une pierre s’enfonce sous tes doigts et le mur pivote.',
        effet: { type: 'ouvrir', cible: indice(d, f.x, f.y) },
      },
      echec: { texte: v === 'pousser' ? 'Le mur ne bouge pas d’un pouce.' : 'Rien qu’une paroi froide et humide… à moins que ?', effet: { type: 'rien' } },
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
      ? 'Des griffes raclent la pierre, tout près : quelque chose approche.'
      : d.pas >= 4
        ? 'Un souffle rauque, loin dans les galeries. Rien de pressé… pour l’instant.'
        : 'Rien ne rôde près d’ici.';
  const plan = d.largeur * d.hauteur;
  const z = d.z ?? 0;
  const s = d.cases.slice(z * plan, (z + 1) * plan).indexOf('S');
  const air = s >= 0 ? ` Un courant d’air froid monte d’un escalier, ${directionDe(d, s % d.largeur, Math.floor(s / d.largeur))}.` : '';
  return rode + air;
}

const reponseCalme = (h: Hasard) =>
  choisir(['Une goutte tombe, quelque part. Puis plus rien.', 'Le vent siffle dans les galeries, loin au-dessus.', 'Le silence, épais comme de la laine.', 'Ton propre souffle, et ton cœur qui bat.'], h);

const dire = (texte: string): Resolution => ({ type: 'issue', issue: { texte, effet: { type: 'rien' } } });

/** Les réponses du donjon quand rien de particulier n'arrive : de quoi rester dans l'ambiance. */
function reponse(d: Donjon, v: Verbe, c: ChoixComplement, h: Hasard): string {
  if (v === 'ecouter')
    return d.pas > 6
      ? choisir(['Des griffes raclent la pierre, pas très loin.', 'Un grognement sourd, quelque part devant.', 'Des pas, qui s’arrêtent quand tu t’arrêtes.'], h)
      : choisir(['Une goutte tombe, quelque part. Puis plus rien.', 'Le vent siffle dans les galeries, loin au-dessus.', 'Le silence, épais comme de la laine.', 'Ton propre souffle, et ton cœur qui bat.'], h);
  if (c.cle === 'objet')
    return v === 'utiliser' ? `Tu brandis ${c.objet ?? 'l’objet'}… Il ne se passe rien ici.` : `${c.objet ?? 'L’objet'} : rien de neuf, tel que dans ton sac.`;
  const table: Partial<Record<Complement, string[]>> = {
    mur: ['De la pierre taillée, couverte de salpêtre.', 'Une paroi grossière ; des marques de pic, anciennes.', 'Des blocs bien jointés. Rien ne bouge.'],
    'mur-gauche': ['La paroi suinte d’humidité.', 'Des traces de suie, à hauteur d’homme.'],
    'mur-droite': ['Une inscription effacée, illisible.', 'Des racines percent entre les pierres.'],
    sol: ['De la poussière, et des traces de pas qui ne sont pas les tiennes.', 'Des dalles inégales ; l’une sonne creux… ou pas.', 'Des os de rat, rongés.'],
    plafond: ['Des stalactites, et des chauves-souris endormies.', 'La voûte est basse ; des toiles d’araignée y pendent.', 'Une fissure laisse passer un mince filet d’air.'],
    coffre: ['Un coffre cerclé de fer.'],
    echelle: ['Des barreaux de fer scellés dans la roche, mangés de rouille.'],
    escalier: ['Des marches usées par des siècles de pas.'],
  };
  if (v === 'pousser' || v === 'tirer') return choisir(['Rien ne cède.', 'Tu forces : rien ne bouge.', 'Ça ne bouge pas.'], h);
  if (v === 'ouvrir' || v === 'utiliser' || v === 'monter' || v === 'descendre') return 'Ça ne s’ouvre pas, ça ne se monte pas : rien à faire ici.';
  if (v === 'fouiller') return choisir(['Tu fouilles avec soin : rien.', 'Rien, sinon de la poussière plein les doigts.', ...(table[c.cle] ?? [])], h);
  return choisir(table[c.cle] ?? ['Rien de particulier.'], h);
}

/** Ce que l'éditeur résume d'un déclencheur : « Pousser le mur d’en face (face au Nord) · Force DD 15 ». */
export function resumeDeclencheur(t: Declencheur, noms: { caps: readonly string[] }): string {
  const c = t.complement === 'objet' ? (t.objet || 'un objet du sac') : NOMS_COMPLEMENTS[t.complement];
  const cap = t.cap !== undefined ? ` (face au ${noms.caps[t.cap]})` : '';
  const test = t.test.type === 'jet' ? ` · ${nomJet(t.test.quoi)} DD ${t.test.dd}` : t.test.type === 'objet' ? ` · avec « ${t.test.nom} »` : '';
  return `${NOMS_VERBES[t.verbe]} ${c}${cap}${test} → ${NOMS_EFFETS[t.reussite.effet.type]}`;
}
