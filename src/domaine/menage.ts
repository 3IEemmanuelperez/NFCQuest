// Faire le ménage : effacer une quête et tout ce qu'elle a créé, ou repartir à neuf.
// Les héros restent tels quels : l'XP qu'ils ont gagné dans une quête effacée
// passe dans leur XP de départ, pour que rien ne bouge sur leur fiche.
import type { BaseQuete } from "../donnees/base";
import { listerHeros } from "./compagnie";
import type { Id } from "./types";

/** Ce qu'emporterait l'effacement d'une quête. */
export interface Bilan {
  journees: number;
  entrees: number;
  combats: number;
  fils: number;
  pnjs: number;
  lieux: number;
  objets: number;
  indices: number;
  photos: number;
}

/** Les ids que l'effacement d'une quête retirerait (ou corrigerait, pour lieux et PNJ). */
async function cibles(db: BaseQuete, queteId: Id) {
  const journees = await db.journees.where("queteId").equals(queteId).toArray();
  const entrees = await db.entrees
    .where("queteId")
    .equals(queteId)
    .primaryKeys();
  const combats = await db.combats.where("queteId").equals(queteId).toArray();
  const xpBonus = (await db.xpBonus.toArray()).filter(
    (b) => b.queteId === queteId,
  );
  const fils = (await db.fils.toArray()).filter((f) => f.queteId === queteId);
  const filIds = new Set(fils.map((f) => f.id));
  const indices = (await db.indices.toArray()).filter(
    (i) => i.origine?.queteId === queteId || (i.filId && filIds.has(i.filId)),
  );
  const objets = (await db.objets.toArray()).filter(
    (o) => o.origine?.queteId === queteId,
  );
  const photos = await db.photos
    .where("journeeId")
    .anyOf(journees.map((j) => j.id))
    .primaryKeys();
  // Un lieu ou un PNJ vu seulement dans cette quête disparaît ; vu ailleurs aussi, il perd ses passages ici.
  const lieux = (await db.lieux.toArray()).filter((l) =>
    l.visites.some((v) => v.queteId === queteId),
  );
  const pnjs = (await db.pnjs.toArray()).filter((p) =>
    p.rencontres.some((r) => r.queteId === queteId),
  );
  const lieuxPartis = lieux.filter((l) =>
    l.visites.every((v) => v.queteId === queteId),
  );
  const pnjsPartis = pnjs.filter((p) =>
    p.rencontres.every((r) => r.queteId === queteId),
  );
  return {
    journees,
    entrees,
    combats,
    xpBonus,
    fils,
    indices,
    objets,
    photos,
    lieux,
    pnjs,
    lieuxPartis,
    pnjsPartis,
  };
}

export async function bilanEffacement(
  db: BaseQuete,
  queteId: Id,
): Promise<Bilan> {
  const c = await cibles(db, queteId);
  return {
    journees: c.journees.length,
    entrees: c.entrees.length,
    combats: c.combats.length,
    fils: c.fils.length,
    pnjs: c.pnjsPartis.length,
    lieux: c.lieuxPartis.length,
    objets: c.objets.length,
    indices: c.indices.length,
    photos: c.photos.length,
  };
}

/** L'XP gagné par chaque héros grâce à ces combats et bonus (même partage que la Compagnie). */
async function xpGagne(
  db: BaseQuete,
  combats: { xp: number; herosIds?: string[] }[],
  bonus: { montant: number; herosIds?: string[] }[],
) {
  const heros = await listerHeros(db);
  const actifs = heros.filter((h) => h.actif).map((h) => h.id);
  const gain = new Map(heros.map((h) => [h.id, 0]));
  const partager = (montant: number, ids: string[] | undefined) => {
    const qui = (ids?.length ? ids : actifs).filter((id) => gain.has(id));
    if (!qui.length) return;
    const part = Math.floor(montant / qui.length);
    for (const id of qui) gain.set(id, gain.get(id)! + part);
  };
  for (const c of combats) partager(c.xp, c.herosIds);
  for (const b of bonus) partager(b.montant, b.herosIds);
  return gain;
}

/** Garde l'XP des héros intact, avant que ses combats et bonus ne disparaissent. */
async function garderXp(db: BaseQuete, gain: Map<string, number>) {
  for (const [id, xp] of gain) {
    if (!xp) continue;
    const h = await db.heros.get(id);
    if (h) await db.heros.update(id, { xpDepart: (h.xpDepart ?? 0) + xp });
  }
}

const TABLES = (db: BaseQuete) => [
  db.quetes,
  db.journees,
  db.entrees,
  db.combats,
  db.xpBonus,
  db.fils,
  db.indices,
  db.objets,
  db.photos,
  db.lieux,
  db.pnjs,
  db.heros,
  db.meta,
];

/** Efface une quête et tout ce qu'elle a créé. Les héros gardent leur XP. */
export async function effacerQuete(db: BaseQuete, queteId: Id): Promise<void> {
  await db.transaction("rw", TABLES(db), async () => {
    const c = await cibles(db, queteId);
    await garderXp(db, await xpGagne(db, c.combats, c.xpBonus));

    const lieuxPartis = new Set(c.lieuxPartis.map((l) => l.id));
    const pnjsPartis = new Set(c.pnjsPartis.map((p) => p.id));
    const indicesPartis = new Set(c.indices.map((i) => i.id));

    await db.journees.bulkDelete(c.journees.map((j) => j.id));
    await db.entrees.bulkDelete(c.entrees);
    await db.combats.bulkDelete(c.combats.map((x) => x.id));
    await db.xpBonus.bulkDelete(c.xpBonus.map((x) => x.id));
    await db.fils.bulkDelete(c.fils.map((f) => f.id));
    await db.indices.bulkDelete([...indicesPartis]);
    await db.objets.bulkDelete(c.objets.map((o) => o.id));
    await db.photos.bulkDelete(c.photos);
    await db.lieux.bulkDelete([...lieuxPartis]);
    await db.pnjs.bulkDelete([...pnjsPartis]);

    // Ce qui reste perd la trace de la quête effacée.
    for (const l of c.lieux)
      if (!lieuxPartis.has(l.id))
        await db.lieux.update(l.id, {
          visites: l.visites.filter((v) => v.queteId !== queteId),
        });
    for (const p of c.pnjs)
      if (!pnjsPartis.has(p.id))
        await db.pnjs.update(p.id, {
          rencontres: p.rencontres.filter((r) => r.queteId !== queteId),
        });
    for (const p of await db.pnjs.toArray())
      if (p.lieuId && lieuxPartis.has(p.lieuId))
        await db.pnjs.update(p.id, { lieuId: undefined });
    for (const f of await db.fils.toArray()) {
      const pnjIds = f.pnjIds.filter((id) => !pnjsPartis.has(id));
      const lieuIds = f.lieuIds.filter((id) => !lieuxPartis.has(id));
      const indiceIds = f.indiceIds.filter((id) => !indicesPartis.has(id));
      if (
        pnjIds.length !== f.pnjIds.length ||
        lieuIds.length !== f.lieuIds.length ||
        indiceIds.length !== f.indiceIds.length
      ) {
        await db.fils.update(f.id, { pnjIds, lieuIds, indiceIds });
      }
    }
    for (const q of await db.quetes.toArray())
      if (q.lien?.queteId === queteId)
        await db.quetes.update(q.id, { lien: undefined });

    const active = (await db.quetes.get(queteId))?.statut === "active";
    await db.quetes.delete(queteId);
    await db.meta.delete("enAttente");
    if (active) await db.meta.bulkDelete(["annoncesAventure", "rencontreAventure"]);
  });
}

/** Repartir à neuf : plus aucune quête ni carnet, bourse vide. Restent les héros (tels quels), univers, créatures et cartes. */
export async function repartirANeuf(db: BaseQuete): Promise<void> {
  await db.transaction("rw", TABLES(db), async () => {
    await garderXp(
      db,
      await xpGagne(db, await db.combats.toArray(), await db.xpBonus.toArray()),
    );
    await Promise.all([
      db.quetes.clear(),
      db.journees.clear(),
      db.entrees.clear(),
      db.combats.clear(),
      db.xpBonus.clear(),
      db.fils.clear(),
      db.indices.clear(),
      db.objets.clear(),
      db.photos.clear(),
      db.lieux.clear(),
      db.pnjs.clear(),
      db.meta.bulkDelete(["bourse", "chaos", "enAttente", "dernierTap", "annoncesAventure", "rencontreAventure"]),
    ]);
  });
}
