// Manipuler le journal (2.2) : effacer une entrée et ce qu'elle a créé, la faire monter ou descendre.
import type { BaseQuete } from '../donnees/base';
import type { Entree, Id, Trace } from './types';
import { t } from '../i18n';

/** Aube et Crépuscule bornent la journée : ils ne s'effacent ni ne se déplacent. */
const BORNES = new Set<string>(['aube', 'crepuscule']);
export const estBorne = (e: Entree) => BORNES.has(e.badge);

// ---------------------------------------------------------------- effacer

export interface BilanEffacementEntree {
  /** Pourquoi on ne peut pas l'effacer, le cas échéant. */
  interdit?: string;
  /** Ce qui part avec elle, en mots. */
  lignes: string[];
  /** Ce qui reste, à faire à la main. */
  avis: string[];
}

export async function bilanEffacementEntree(db: BaseQuete, id: Id): Promise<BilanEffacementEntree> {
  const e = await db.entrees.get(id);
  if (!e) return { interdit: t('journalE.nExistePlus'), lignes: [], avis: [] };
  if (estBorne(e)) {
    return {
      interdit: e.badge === 'aube' ? t('journalE.borneAube') : t('journalE.borneCrepuscule'),
      lignes: [],
      avis: [],
    };
  }
  const lignes: string[] = [];
  const avis: string[] = [];
  const combats = await db.combats.where('entreeId').equals(id).toArray();
  for (const c of combats) lignes.push(c.xp ? t('journalE.combatXp', { xp: c.xp }) : t('journalE.combat'));
  for (const tr of e.traces ?? []) {
    switch (tr.sorte) {
      case 'lieu': {
        const l = await db.lieux.get(tr.id);
        if (!l) break;
        if (tr.cree && l.visites.length <= 1) lignes.push(t('journalE.lieu', { nom: l.nom }));
        else if (tr.le) lignes.push(t('journalE.visite', { nom: l.nom }));
        break;
      }
      case 'pnj': {
        const p = await db.pnjs.get(tr.id);
        if (!p) break;
        lignes.push(tr.cree && p.rencontres.length <= 1 ? t('journalE.pnj', { nom: p.nom }) : t('journalE.rencontre', { nom: p.nom }));
        break;
      }
      case 'objet': {
        const o = await db.objets.get(tr.id);
        if (o) lignes.push(tr.cree ? t('journalE.objet', { nom: o.nom }) : t('journalE.objets', { n: tr.quantite, nom: o.nom }));
        break;
      }
      case 'indice': {
        const i = await db.indices.get(tr.id);
        if (i) lignes.push(t('journalE.indice', { texte: i.texte }));
        break;
      }
      case 'pieces':
        lignes.push(t('journalE.bourse', { pieces: [tr.po && t('avs.po', { n: tr.po }), tr.pa && t('journalE.pa', { n: tr.pa }), tr.pc && t('journalE.pc', { n: tr.pc })].filter(Boolean).join(', ') }));
        break;
      case 'fil': {
        const f = await db.fils.get(tr.id);
        if (f) lignes.push(t('journalE.fil', { titre: f.titre }));
        break;
      }
      case 'evolution': {
        const f = await db.fils.get(tr.filId);
        if (f) lignes.push(t('journalE.etape', { titre: f.titre }));
        break;
      }
    }
  }
  if (!e.traces && ['lieu', 'rencontre', 'trouvaille', 'fil'].includes(e.badge)) {
    avis.push(t('journalE.avant22'));
  }
  if (e.badge === 'route' && /départ|reprise|halte|setting out|resuming|halt|salida|reanuda|alto/.test(e.resume)) {
    avis.push(t('journalE.voyage'));
  }
  return { lignes, avis };
}

const moins = (a: number, b: number) => Math.max(0, a - b);

/** Défait une trace (dans une transaction ouverte sur les carnets). */
async function defaire(db: BaseQuete, t: Trace): Promise<void> {
  switch (t.sorte) {
    case 'lieu': {
      const l = await db.lieux.get(t.id);
      if (!l) return;
      const visites = t.le ? l.visites.filter((v) => v.le !== t.le) : l.visites;
      if (t.cree && visites.length === 0) {
        await db.lieux.delete(l.id);
        await db.journees
          .filter((j) => j.lieuId === l.id)
          .modify((j) => {
            delete j.lieuId;
          });
        await db.pnjs.where('lieuId').equals(l.id).modify((p) => {
          delete p.lieuId;
        });
        // 5.6 : son donjon redevient libre.
        await db.donjons.toCollection().modify((d) => {
          if (d.lieuId === l.id) delete d.lieuId;
          if (d.portes) d.portes = Object.fromEntries(Object.entries(d.portes).filter(([, v]) => v !== l.id));
        });
        await db.fils.toCollection().modify((f) => {
          f.lieuIds = f.lieuIds.filter((x) => x !== l.id);
        });
      } else await db.lieux.update(l.id, { visites });
      return;
    }
    case 'pnj': {
      const p = await db.pnjs.get(t.id);
      if (!p) return;
      const rencontres = p.rencontres.filter((r) => r.le !== t.le);
      if (t.cree && rencontres.length === 0) {
        await db.pnjs.delete(p.id);
        await db.fils.toCollection().modify((f) => {
          f.pnjIds = f.pnjIds.filter((x) => x !== p.id);
        });
      } else await db.pnjs.update(p.id, { rencontres });
      return;
    }
    case 'objet': {
      const o = await db.objets.get(t.id);
      if (!o) return;
      if (t.cree) await db.objets.delete(o.id);
      else {
        const quantite = moins(o.quantite, t.quantite);
        await db.objets.update(o.id, quantite ? { quantite } : { quantite, epuise: true });
      }
      return;
    }
    case 'indice':
      await db.indices.delete(t.id);
      await db.fils.toCollection().modify((f) => {
        f.indiceIds = f.indiceIds.filter((x) => x !== t.id);
      });
      return;
    case 'pieces': {
      const b = ((await db.meta.get('bourse'))?.valeur as { po: number; pa: number; pc: number } | undefined) ?? { po: 0, pa: 0, pc: 0 };
      await db.meta.put({ cle: 'bourse', valeur: { po: moins(b.po, t.po), pa: moins(b.pa, t.pa), pc: moins(b.pc, t.pc) } });
      return;
    }
    case 'fil':
      await db.fils.delete(t.id);
      await db.indices.where('filId').equals(t.id).modify((i) => {
        delete i.filId;
      });
      return;
    case 'evolution': {
      const f = await db.fils.get(t.filId);
      if (!f) return;
      const ev = f.evolutions.find((x) => x.le === t.le);
      if (!ev) return;
      f.evolutions = f.evolutions.filter((x) => x !== ev);
      if (ev.sorte === 'complication' && f.horloge && f.horloge.remplis > 0) f.horloge.remplis--;
      if (ev.sorte === 'resolution' || ev.sorte === 'abandon') f.statut = 'ouvert';
      await db.fils.put(f);
      return;
    }
  }
}

/** Efface l'entrée et défait ce qu'elle a créé. Aube et Crépuscule ne s'effacent pas. */
export async function effacerEntree(db: BaseQuete, id: Id): Promise<void> {
  await db.transaction('rw', [db.entrees, db.combats, db.lieux, db.pnjs, db.objets, db.indices, db.fils, db.meta, db.journees, db.donjons, db.actionsRecit], async () => {
    const e = await db.entrees.get(id);
    if (!e) return;
    if (estBorne(e)) throw new Error(t('journalE.bornes'));
    await db.combats.where('entreeId').equals(id).delete();
    // 6.19 : effacer l'entrée d'une Action efface l'Action.
    await db.actionsRecit.filter((a) => a.entreeId === id).delete();
    for (const t of [...(e.traces ?? [])].reverse()) await defaire(db, t);
    await db.entrees.delete(id);
    // Un second tap du même badge ne doit pas rouvrir une entrée effacée (5.6).
    const dernier = (await db.meta.get('dernierTap'))?.valeur as { resultat?: { entreeId?: Id } } | undefined;
    if (dernier?.resultat?.entreeId === id) await db.meta.delete('dernierTap');
  });
}

/**
 * « Annuler ce badge » (5.6) : juste après le tap, on efface l'entrée et ce qu'elle a créé,
 * et la journée retrouve le mode et le lieu qu'elle avait avant.
 */
export async function annulerBadge(db: BaseQuete, id: Id): Promise<void> {
  const e = await db.entrees.get(id);
  if (!e) return;
  await effacerEntree(db, id);
  if (!e.avant || !e.journeeId) return;
  const avant = e.avant;
  await db.journees.where('id').equals(e.journeeId).modify((j) => {
    if (!j.ouverte) return;
    j.mode = avant.mode;
    if (avant.lieuId) j.lieuId = avant.lieuId;
    else delete j.lieuId;
  });
}

// ---------------------------------------------------------------- monter, descendre

/** Les entrées de la même journée (même quête, même jour), dans l'ordre du journal. */
async function memeJournee(db: BaseQuete, e: Entree): Promise<Entree[]> {
  const toutes = e.queteId ? await db.entrees.where('queteId').equals(e.queteId).toArray() : (await db.entrees.toArray()).filter((x) => !x.queteId);
  return toutes.filter((x) => x.contexte.jour === e.contexte.jour).sort((a, b) => a.creeLe.localeCompare(b.creeLe) || a.id.localeCompare(b.id));
}

export interface PlaceEntree {
  /** 1 = la première de la journée. */
  rang: number;
  total: number;
  /** Plus tôt dans la journée. */
  peutAvancer: boolean;
  /** Plus tard dans la journée. */
  peutReculer: boolean;
}

export async function placeEntree(db: BaseQuete, id: Id): Promise<PlaceEntree | undefined> {
  const e = await db.entrees.get(id);
  if (!e) return undefined;
  const jour = await memeJournee(db, e);
  const i = jour.findIndex((x) => x.id === id);
  const avant = jour[i - 1];
  const apres = jour[i + 1];
  const mobile = !estBorne(e);
  return { rang: i + 1, total: jour.length, peutAvancer: mobile && !!avant && !estBorne(avant), peutReculer: mobile && !!apres && !estBorne(apres) };
}

/**
 * Échange l'entrée avec sa voisine dans la journée (−1 : plus tôt, +1 : plus tard).
 * Les heures s'échangent aussi : le journal reste dans l'ordre de l'histoire.
 */
export async function deplacerEntree(db: BaseQuete, id: Id, sens: -1 | 1): Promise<boolean> {
  return db.transaction('rw', db.entrees, async () => {
    const e = await db.entrees.get(id);
    if (!e || estBorne(e)) return false;
    const jour = await memeJournee(db, e);
    const i = jour.findIndex((x) => x.id === id);
    const v = jour[i + sens];
    if (!v || estBorne(v)) return false;
    const a = e.creeLe;
    let b = v.creeLe;
    // Même instant (rare) : on les écarte d'une milliseconde pour que l'ordre tienne.
    if (a === b) b = new Date(new Date(a).getTime() + sens).toISOString();
    await db.entrees.update(e.id, { creeLe: b });
    await db.entrees.update(v.id, { creeLe: a });
    return true;
  });
}
