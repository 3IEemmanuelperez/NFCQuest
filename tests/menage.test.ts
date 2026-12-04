import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { enregistrerHeros, xpDesHeros } from "../src/domaine/compagnie";
import { nouveauHeros } from "../src/domaine/heros";
import {
  bilanEffacement,
  effacerQuete,
  repartirANeuf,
} from "../src/domaine/menage";
import type { Quete } from "../src/domaine/types";
import { BaseQuete } from "../src/donnees/base";

const bases: BaseQuete[] = [];
let n = 0;
afterEach(async () => {
  await Promise.all(bases.splice(0).map((db) => db.delete()));
});

const LE = "2026-12-04T10:00:00.000Z";
const quete = (id: string, extra: Partial<Quete> = {}) =>
  ({
    id,
    titre: id,
    objectif: "",
    statut: "pause",
    jourCourant: 2,
    creeLe: LE,
    ...extra,
  }) as unknown as Quete;

/** Deux quêtes : A (à effacer) et B, qui partagent un lieu et un PNJ. */
async function monde() {
  const db = new BaseQuete(`menage-${n++}`);
  await db.open();
  bases.push(db);
  const aldric = await enregistrerHeros(db, {
    ...nouveauHeros("a", new Date(LE)),
    nom: "Aldric",
  });
  await db.quetes.bulkAdd([
    quete("A", { statut: "active" }),
    quete("B", { lien: { queteId: "A", nature: "suite" } }),
  ]);
  await db.journees.bulkAdd([
    { id: "jA", queteId: "A", numero: 1 } as never,
    { id: "jB", queteId: "B", numero: 1 } as never,
  ]);
  await db.entrees.bulkAdd([
    { id: "eA", queteId: "A", journeeId: "jA", creeLe: LE } as never,
    { id: "eB", queteId: "B", journeeId: "jB", creeLe: LE } as never,
  ]);
  await db.photos.add({ journeeId: "jA" } as never);
  await db.combats.bulkAdd([
    {
      id: "cA",
      queteId: "A",
      entreeId: "eA",
      jour: 1,
      adversaires: [],
      issue: "victoire",
      xp: 300,
      le: LE,
    } as never,
    {
      id: "cB",
      queteId: "B",
      entreeId: "eB",
      jour: 1,
      adversaires: [],
      issue: "victoire",
      xp: 100,
      le: LE,
    } as never,
  ]);
  await db.xpBonus.add({ id: "bA", montant: 50, queteId: "A", le: LE });
  await db.lieux.bulkAdd([
    {
      id: "seulA",
      nom: "Tour",
      type: "ruine",
      eau: false,
      visites: [{ queteId: "A", jour: 1, le: LE }],
      creeLe: LE,
    } as never,
    {
      id: "commun",
      nom: "Village",
      type: "village",
      eau: true,
      visites: [
        { queteId: "A", jour: 1, le: LE },
        { queteId: "B", jour: 1, le: LE },
      ],
      creeLe: LE,
    } as never,
  ]);
  await db.pnjs.bulkAdd([
    {
      id: "pA",
      nom: "Corvin",
      lieuId: "seulA",
      rencontres: [{ queteId: "A", jour: 1, le: LE }],
      creeLe: LE,
    },
    {
      id: "pAB",
      nom: "Berthe",
      lieuId: "seulA",
      rencontres: [
        { queteId: "A", jour: 1, le: LE },
        { queteId: "B", jour: 1, le: LE },
      ],
      creeLe: LE,
    },
  ]);
  await db.fils.bulkAdd([
    {
      id: "fA",
      titre: "Le messager",
      nature: "mystere",
      statut: "ouvert",
      pnjIds: [],
      lieuIds: [],
      indiceIds: ["iF"],
      evolutions: [],
      queteId: "A",
      creeLe: LE,
    },
    {
      id: "fB",
      titre: "La tour",
      nature: "menace",
      statut: "ouvert",
      pnjIds: ["pA", "pAB"],
      lieuIds: ["seulA", "commun"],
      indiceIds: ["iA"],
      evolutions: [],
      queteId: "B",
      creeLe: LE,
    },
  ]);
  await db.indices.bulkAdd([
    { id: "iA", texte: "Un sceau", origine: { queteId: "A" }, creeLe: LE },
    { id: "iF", texte: "Une plume", filId: "fA", creeLe: LE },
    { id: "iB", texte: "Une clé", origine: { queteId: "B" }, creeLe: LE },
  ]);
  await db.objets.bulkAdd([
    {
      id: "oA",
      nom: "Corde",
      quantite: 1,
      sorte: "equipement",
      origine: { queteId: "A" },
      creeLe: LE,
    } as never,
    {
      id: "oB",
      nom: "Torche",
      quantite: 1,
      sorte: "equipement",
      origine: { queteId: "B" },
      creeLe: LE,
    } as never,
  ]);
  await db.meta.put({ cle: "bourse", valeur: { po: 12, pa: 0, pc: 0 } });
  return { db, aldric };
}

describe("effacer une quête", () => {
  it("dit ce qui va partir", async () => {
    const { db } = await monde();
    expect(await bilanEffacement(db, "A")).toEqual({
      journees: 1,
      entrees: 1,
      combats: 1,
      fils: 1,
      pnjs: 1,
      lieux: 1,
      objets: 1,
      indices: 2,
      photos: 1,
    });
  });

  it("emporte tout ce que la quête a créé, et rien d’autre", async () => {
    const { db } = await monde();
    await effacerQuete(db, "A");
    expect(await db.quetes.toCollection().primaryKeys()).toEqual(["B"]);
    expect(await db.journees.toCollection().primaryKeys()).toEqual(["jB"]);
    expect(await db.entrees.toCollection().primaryKeys()).toEqual(["eB"]);
    expect(await db.photos.count()).toBe(0);
    expect(await db.combats.toCollection().primaryKeys()).toEqual(["cB"]);
    expect(await db.xpBonus.count()).toBe(0);
    expect(await db.objets.toCollection().primaryKeys()).toEqual(["oB"]);
    expect(await db.indices.toCollection().primaryKeys()).toEqual(["iB"]);
    // Lieux et PNJ vus aussi ailleurs restent, sans les passages de A.
    expect(await db.lieux.toCollection().primaryKeys()).toEqual(["commun"]);
    expect(
      (await db.lieux.get("commun"))!.visites.map((v) => v.queteId),
    ).toEqual(["B"]);
    const berthe = (await db.pnjs.get("pAB"))!;
    expect(await db.pnjs.count()).toBe(1);
    expect(berthe.rencontres.map((r) => r.queteId)).toEqual(["B"]);
    expect(berthe.lieuId).toBeUndefined(); // sa tour a disparu
    // Le fil de B ne pointe plus vers ce qui a disparu.
    const fB = (await db.fils.get("fB"))!;
    expect(await db.fils.count()).toBe(1);
    expect(fB).toMatchObject({
      pnjIds: ["pAB"],
      lieuIds: ["commun"],
      indiceIds: [],
    });
    // B n'est plus « la suite » d'une quête qui n'existe plus ; la bourse reste.
    expect((await db.quetes.get("B"))!.lien).toBeUndefined();
    expect((await db.meta.get("bourse"))!.valeur).toEqual({
      po: 12,
      pa: 0,
      pc: 0,
    });
  });

  it("les héros gardent leur XP, tels quels", async () => {
    const { db, aldric } = await monde();
    const avant = (await xpDesHeros(db)).get(aldric.id);
    expect(avant).toBe(450);
    await effacerQuete(db, "A");
    expect((await xpDesHeros(db)).get(aldric.id)).toBe(450);
    expect((await db.heros.get(aldric.id))!.xpDepart).toBe(350);
  });
});

describe("repartir à neuf", () => {
  it("plus de quêtes ni de carnets ; héros, XP et univers restent", async () => {
    const { db, aldric } = await monde();
    const univers = await db.univers.count();
    await repartirANeuf(db);
    for (const t of [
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
    ]) {
      expect(await t.count()).toBe(0);
    }
    expect(await db.meta.get("bourse")).toBeUndefined();
    expect(await db.heros.count()).toBe(1);
    expect((await xpDesHeros(db)).get(aldric.id)).toBe(450);
    expect(await db.univers.count()).toBe(univers);
  });
});
