// Les sorts que le joueur ajoute lui-même, rangés dans ses univers (« Dragons », « Héros & Dragons »…),
// comme ses créatures. Ils restent sur son téléphone, dans ses sauvegardes et dans ses univers partagés.
import type { BaseQuete } from '../donnees/base';
import { chargerSorts, effetBrut, type EffetSaisi, type Grimoire, type Sort } from './sorts';
import { SRD } from './univers';
import { t } from '../i18n';

export interface SortPerso {
  id: string;
  universId: string;
  creeLe: string;
  sort: Sort;
}

export const universDuSort = (s: Sort) => s.universId ?? SRD.id;
export const estSortPerso = (s: Sort) => universDuSort(s) !== SRD.id;

export const effetVide = (): EffetSaisi => ({ lignes: [] });

/** Un sort tout neuf : niveau 1, à remplir. */
export function nouveauSort(universId: string): Sort {
  return {
    id: `sort-${crypto.randomUUID()}`,
    nom: '',
    niveau: 1,
    ecole: 'Évocation',
    classes: [],
    incantation: 'action',
    rituel: false,
    portee: t('sortPerso.porteeDefaut'),
    composantes: 'V, S',
    duree: t('sortPerso.dureeDefaut'),
    concentration: false,
    texte: [''],
    universId,
    effet: effetVide(),
  };
}

/** « À partir de… » : une copie à son nom, avec les dés de l'original. L'original ne change pas. */
export function sortDepuis(modele: Sort, universId: string): Sort {
  const e = effetBrut(modele);
  return {
    ...structuredClone(modele),
    id: `sort-${crypto.randomUUID()}`,
    universId,
    effet: e ? structuredClone(e) : effetVide(),
  };
}

/** Ce qu'on garde d'une saisie : les paragraphes vides tombent, les lignes de dés incomplètes aussi. */
export function nettoyerSort(s: Sort): Sort {
  const texte = s.texte.map((t) => t.trim()).filter(Boolean);
  const superieur = s.superieur?.trim();
  const effet = s.effet && { ...s.effet, lignes: s.effet.lignes.filter((l) => /^\d+d\d+$/.test(l.des.trim())).map((l) => ({ ...l, des: l.des.trim(), parNiveau: l.parNiveau.trim() })) };
  const { superieur: _, ...reste } = s;
  return {
    ...reste,
    nom: s.nom.trim(),
    texte: texte.length ? texte : [''],
    ...(superieur ? { superieur } : {}),
    ...(effet ? { effet } : {}),
  };
}

export async function enregistrerSort(db: BaseQuete, s: Sort): Promise<Sort> {
  const propre = nettoyerSort(s);
  const avant = await db.sorts.get(propre.id);
  await db.sorts.put({ id: propre.id, universId: universDuSort(propre), creeLe: avant?.creeLe ?? new Date().toISOString(), sort: propre });
  return propre;
}

/** Effacer un sort le retire aussi des grimoires des héros qui le connaissaient. */
export async function effacerSort(db: BaseQuete, id: string): Promise<void> {
  await db.transaction('rw', [db.sorts, db.heros], async () => {
    await db.sorts.delete(id);
    const touches = await db.heros
      .filter((h) => [...h.grimoire.mineurs, ...h.grimoire.prepares, ...h.grimoire.livre].includes(id) || h.grimoire.concentration === id)
      .toArray();
    for (const h of touches) {
      const { concentration, ...g } = h.grimoire;
      await db.heros.put({
        ...h,
        grimoire: {
          ...g,
          mineurs: g.mineurs.filter((x) => x !== id),
          prepares: g.prepares.filter((x) => x !== id),
          livre: g.livre.filter((x) => x !== id),
          ...(concentration && concentration !== id ? { concentration } : {}),
        },
      });
    }
  });
}

/** Les héros qui connaissent ce sort, pour prévenir avant de l'effacer. */
export async function herosQuiConnaissent(db: BaseQuete, id: string): Promise<string[]> {
  return (await db.heros.filter((h) => [...h.grimoire.mineurs, ...h.grimoire.prepares, ...h.grimoire.livre].includes(id)).toArray()).map((h) => h.nom);
}

/** Les sorts du SRD et ceux du joueur, ensemble. */
export async function chargerGrimoireComplet(db: BaseQuete): Promise<Grimoire> {
  const srd = await chargerSorts();
  const perso = (await db.sorts.toArray()).map((p) => ({ ...p.sort, universId: p.universId }));
  const sorts = [...srd.sorts, ...perso];
  return { sorts, parId: new Map(sorts.map((s) => [s.id, s])), attribution: srd.attribution };
}

// ---------------------------------------------------------------- les univers proposés aux héros

/** Les univers dont les héros peuvent apprendre les sorts : le SRD seul par défaut. */
export async function lireUniversSorts(db: BaseQuete): Promise<string[]> {
  return ((await db.meta.get('universSorts'))?.valeur as string[] | undefined) ?? [SRD.id];
}

export async function ecrireUniversSorts(db: BaseQuete, ids: string[]): Promise<void> {
  await db.meta.put({ cle: 'universSorts', valeur: ids });
}
