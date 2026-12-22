// Dés : lancers, et repérage des jets dans le texte d'un profil (attaques, dégâts, recharge).
import type { Hasard } from './hasard';
import { t } from '../i18n';

export type ModeD20 = 'normal' | 'avantage' | 'desavantage';

export interface Lancer {
  libelle: string; // « Morsure : toucher », « Dégâts », « Initiative »…
  formule: string; // « d20 + 5 », « 2d6 + 3 »
  des: { faces: number; valeur: number; garde: boolean }[];
  mod: number;
  total: number;
  critique?: 'reussite' | 'echec'; // 20 ou 1 naturel sur un d20 gardé
  detail?: string; // « 7 contondant + 4 foudre » quand les dégâts sont de plusieurs types
  /** Les dés libres lancés ligne par ligne : le détail de chaque ligne. */
  parLigne?: { formule: string; valeurs: number[]; somme: number }[];
  le: number;
  /** 6.18 : hors combat, un jet se pose sur un héros ; false pour ceux qui ne s'appliquent à personne (4d6). */
  aAppliquer?: boolean;
  /** 6.18 : un sort de soin : la cible regagne des PV (le mode « Soins » est choisi d'office). */
  soins?: boolean;
}

const signe = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);
const de = (faces: number, h: Hasard) => 1 + Math.floor(h() * faces);

export function lancerD20(libelle: string, mod: number, mode: ModeD20, h: Hasard, maintenant = Date.now()): Lancer {
  const a = de(20, h);
  if (mode === 'normal') {
    return {
      libelle,
      formule: mod ? `d20 ${signe(mod)}` : 'd20',
      des: [{ faces: 20, valeur: a, garde: true }],
      mod,
      total: a + mod,
      ...(a === 20 ? { critique: 'reussite' as const } : a === 1 ? { critique: 'echec' as const } : {}),
      le: maintenant,
    };
  }
  const b = de(20, h);
  const garde = mode === 'avantage' ? Math.max(a, b) : Math.min(a, b);
  const premier = garde === a;
  return {
    libelle,
    formule: `d20 ${mode === 'avantage' ? t('jet.avantage') : t('jet.desavantage')}${mod ? ` ${signe(mod)}` : ''}`,
    des: [
      { faces: 20, valeur: a, garde: premier },
      { faces: 20, valeur: b, garde: !premier },
    ],
    mod,
    total: garde + mod,
    ...(garde === 20 ? { critique: 'reussite' as const } : garde === 1 ? { critique: 'echec' as const } : {}),
    le: maintenant,
  };
}

const FORMULE = /^\s*(\d*)d(\d+)\s*(?:([+−–-])\s*(\d+))?\s*$/;

/** « 2d6 + 3 » ; critique = dés doublés (règle des coups critiques). */
export function lancerFormule(libelle: string, formule: string, h: Hasard, critique = false, maintenant = Date.now()): Lancer {
  const m = FORMULE.exec(formule.replace(/ /g, ' '));
  if (!m) throw new Error(t('des.formuleIllisible', { formule }));
  const n = (Number(m[1]) || 1) * (critique ? 2 : 1);
  const faces = Number(m[2]);
  const mod = m[4] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0;
  const des = Array.from({ length: n }, () => ({ faces, valeur: de(faces, h), garde: true }));
  return {
    libelle: critique ? t('jet.critique', { libelle }) : libelle,
    formule: `${n}d${faces}${mod ? ` ${signe(mod)}` : ''}`,
    des,
    mod,
    total: Math.max(0, des.reduce((s, d) => s + d.valeur, 0) + mod),
    le: maintenant,
  };
}

/** Plusieurs lignes de dégâts lancées d'un coup (« 1d8 + 3 contondant » + « 1d6 foudre »). */
export function lancerDegats(
  libelle: string,
  lignes: { formule: string; type: string }[],
  h: Hasard,
  critique = false,
  maintenant = Date.now(),
): Lancer {
  const parts = lignes.map((l) => ({
    // « 1 » : des dégâts fixes, sans dé (la sarbacane)
    l: /^\s*\d+\s*$/.test(l.formule)
      ? { formule: l.formule.trim(), des: [], mod: Number(l.formule), total: Number(l.formule) }
      : lancerFormule(libelle, l.formule, h, critique, maintenant),
    type: l.type,
  }));
  const total = parts.reduce((s, p) => s + p.l.total, 0);
  return {
    libelle: critique ? t('jet.critique', { libelle }) : libelle,
    formule: parts.map((p) => `${p.l.formule}${p.type ? ` ${p.type}` : ''}`).join(' + '),
    des: parts.flatMap((p) => p.l.des),
    mod: parts.reduce((s, p) => s + p.l.mod, 0),
    total,
    ...(parts.length > 1 ? { detail: parts.map((p) => `${p.l.total} ${p.type}`.trim()).join(' + ') } : {}),
    le: maintenant,
  };
}

/** Une poignée de dés libres : « 3d8 », « 1d100 ». */
/** Une ligne des dés libres : combien de dés, et lesquels. */
export interface LigneDes {
  nombre: number;
  faces: number;
}

/** La composition en clair : « 2d6 + 1d4 + 3 ». */
export function formuleComposition(lignes: LigneDes[], bonus: number): string {
  const des = lignes.map((l) => `${l.nombre}d${l.faces}`).join(' + ');
  if (!des) return bonus ? String(bonus) : '';
  return bonus ? `${des} ${signe(bonus)}` : des;
}

/**
 * Les dés libres : plusieurs lignes lancées d'un coup, plus un bonus (la règle d'or).
 * Un d20 seul suit le mode Avantage/Désavantage et garde ses critiques.
 */
export function lancerComposition(lignes: LigneDes[], bonus: number, mode: ModeD20, h: Hasard, maintenant = Date.now()): Lancer {
  const utiles = lignes.filter((l) => l.nombre > 0);
  if (utiles.length === 1 && utiles[0]!.nombre === 1 && utiles[0]!.faces === 20) {
    return lancerD20(t('jet.libresD20'), bonus, mode, h, maintenant);
  }
  const parLigne = utiles.map((l) => {
    const valeurs = Array.from({ length: l.nombre }, () => de(l.faces, h));
    return { formule: `${l.nombre}d${l.faces}`, valeurs, somme: valeurs.reduce((a, b) => a + b, 0) };
  });
  const des = utiles.flatMap((l, i) => parLigne[i]!.valeurs.map((valeur) => ({ faces: l.faces, valeur, garde: true })));
  const formule = formuleComposition(utiles, bonus);
  return {
    libelle: t('jet.libres'),
    formule,
    des,
    mod: bonus,
    total: Math.max(0, parLigne.reduce((s, l) => s + l.somme, 0) + bonus),
    parLigne,
    le: maintenant,
  };
}

/** Ajouter un dé à la composition : la ligne du même dé grossit, sinon une ligne naît. */
export function ajouterDe(lignes: LigneDes[], faces: number): LigneDes[] {
  if (lignes.some((l) => l.faces === faces)) {
    return lignes.map((l) => (l.faces === faces ? { ...l, nombre: Math.min(99, l.nombre + 1) } : l));
  }
  return [...lignes, { nombre: 1, faces }];
}

/** Changer le nombre de dés d'une ligne ; à zéro, la ligne disparaît. */
export function changerNombre(lignes: LigneDes[], index: number, delta: number): LigneDes[] {
  return lignes
    .map((l, i) => (i === index ? { ...l, nombre: Math.min(99, l.nombre + delta) } : l))
    .filter((l) => l.nombre > 0);
}

export const estFormule = (t: string) => FORMULE.test(t.replace(/ /g, ' '));

// ---------------------------------------------------------------- jets dans le texte d'un profil

export type Segment =
  | { type: 'texte'; t: string }
  | { type: 'toucher'; t: string; mod: number }
  | { type: 'degats'; t: string; formule: string }
  | { type: 'recharge'; t: string; min: number };

const MOTIFS: { re: RegExp; fabriquer: (m: RegExpExecArray) => Segment }[] = [
  {
    // « Corps à corps : +9 » ; « À distance : +4 » ; « Corps à corps ou à distance : +9 »
    // 5.30 : « Melee Attack Roll: +9 », « Melee or Ranged Attack Roll: +9 » ;
    // « Tirada de ataque cuerpo a cuerpo: +9 », « … cuerpo a cuerpo o a distancia: +9 ».
    re: /((?:Corps\s?à\s?corps|À\s?distance)(?:\s?ou\s?à\s?distance)?\s*:\s*|(?:Melee|Ranged)(?: or Ranged)?\s?Attack Roll\s*:\s*|Tirada\sde\s?ataque\s?(?:cuerpo\sa\scuerpo|a\sdistancia)(?:\so\sa\sdistancia)?\s*:\s*)([+−–-]\s?\d+)/y,
    fabriquer: (m) => ({ type: 'toucher', t: m[2]!, mod: nombre(m[2]!) }),
  },
  {
    // « 12 (2d6 + 5) » ou « (1d12) »
    re: /(\d+\s?\((\d*d\d+(?:\s?[+−–-]\s?\d+)?)\))/y,
    fabriquer: (m) => ({ type: 'degats', t: m[1]!, formule: m[2]! }),
  },
  {
    re: /((?:recharge|Recharge|recarga)\s?(\d)(?:[–-]6)?)/y,
    fabriquer: (m) => ({ type: 'recharge', t: m[1]!, min: Number(m[2]) }),
  },
];

function nombre(t: string): number {
  return Number(t.replace(/[\s ]/g, '').replace(/[−–]/, '-'));
}

/**
 * Les dégâts d'une attaque de créature, lus dans son texte (4.3.1) : chaque « 5 (1d6 + 2) dégâts
 * perforants », avec son type, et ceux qu'on y ajoute (« plus 7 (2d6) dégâts de poison »).
 */
export function degatsDuTexte(segs: Segment[]): { formule: string; type: string }[] {
  const l: { formule: string; type: string }[] = [];
  segs.forEach((s, i) => {
    if (s.type !== 'degats') return;
    const avant = segs[i - 1];
    // Après les premiers dégâts, seuls s'ajoutent ceux qu'on annonce par « plus » ou « et » ; une
    // variante (« ou … à deux mains »), des dégâts soumis à un jet de sauvegarde ou une malédiction
    // plus loin dans le texte se lancent à part, d'un toucher sur leur nombre.
    // 5.30 : en anglais « plus » ou « and », en espagnol « más » ou « y ».
    if (l.length && !(avant?.type === 'texte' && /(?:^|[\s,—–])(?:plus|et|and|más|y)\s*$/i.test(avant.t))) return;
    const apres = segs[i + 1];
    l.push({ formule: s.formule, type: apres?.type === 'texte' ? typeApres(apres.t) : '' });
  });
  // « Touché : 1 dégât perforant » : des dégâts fixes, sans dé.
  if (!l.length) {
    const t = segs.map((x) => x.t).join('');
    const m =
      /Touché\s*:\s*(\d+)\s+dégâts?\s+(?:de\s+|d[’'])?([a-zàâçéèêëîïôûù]+)/i.exec(t) ??
      /Hit\s*:\s*(\d+)\s+(\p{L}+)\s+damage/iu.exec(t) ??
      /Acierto\s*:\s*(\d+)\s+de\s+daño\s+(?:de\s+|del\s+)?(\p{L}+)/iu.exec(t);
    if (m) l.push({ formule: m[1]!, type: m[2]! });
  }
  return l;
}

/** Le type de dégâts qui suit une formule : « dégâts perforants », « Piercing damage », « de daño perforante ». */
function typeApres(texte: string): string {
  const m =
    /^\s*(?:points de\s+)?dégâts\s+(?:de\s+|d[’'])?(?!du\b)([a-zàâçéèêëîïôûù]+)/i.exec(texte) ??
    /^\s*(\p{L}+)\s+damage\b/iu.exec(texte) ??
    /^\s*de\s+daño\s+(?:de\s+)?(?!del\b)(\p{L}+)/iu.exec(texte);
  return m?.[1] ?? '';
}

/** Découpe un texte de profil en morceaux, dont certains se lancent d'un toucher. */
export function segmenter(texte: string): Segment[] {
  const out: Segment[] = [];
  let tampon = '';
  let i = 0;
  while (i < texte.length) {
    let trouve = false;
    for (const { re, fabriquer } of MOTIFS) {
      re.lastIndex = i;
      const m = re.exec(texte);
      if (!m) continue;
      const seg = fabriquer(m);
      // Le préfixe (« Corps à corps : ») reste du texte ; seul le nombre devient cliquable.
      const prefixe = m[0].slice(0, m[0].length - seg.t.length);
      tampon += prefixe;
      if (tampon) out.push({ type: 'texte', t: tampon });
      tampon = '';
      out.push(seg);
      i += m[0].length;
      trouve = true;
      break;
    }
    if (!trouve) {
      tampon += texte[i];
      i++;
    }
  }
  if (tampon) out.push({ type: 'texte', t: tampon });
  return out;
}
