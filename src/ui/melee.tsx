// Le Combat : héros et monstres dans un même suivi, chacun avec sa fiche à un toucher.
// L'état du combat survit à la fermeture de l'app (localStorage), comme avant.
import { useEffect, useState } from "preact/hooks";
import type { Bestiaire, Creature } from "../domaine/bestiaire";
import { chargerBestiaireComplet, ecrirePvAntagoniste, estAntagonisteCreature, lirePvAntagonistes } from "../domaine/univers";
import { xpDuFp, type Fp } from "../domaine/combat";
import {
  changerPv,
  herosPresents,
  jeterContreLaMort,
  listerAntagonistes,
  listerHeros,
} from "../domaine/compagnie";
import { calculer, estMort, type Heros } from "../domaine/heros";
import { combatDepuisBestiaire, lireEtat } from "../domaine/jeu";
import type { Id } from "../domaine/types";
import { base } from "../donnees/base";
import { FicheCreature, surModifBestiaire } from "./bestiaire";
import { Bouton, Gras } from "./commun";
import { locale, t, table, tp } from "../i18n";
import { FicheHeros, signalerHeros, surModifHeros } from "./compagnie";
import { allerA, useNavigation } from "./navigation";
import { ddConcentration, finirConcentration } from "../domaine/sorts";
import {
  campDe,
  prendreInstantane,
  restaurerInstantanes,
  type Camp,
  type Instantane,
} from "../domaine/arene";
import { Ico } from "./icones";
import { jeterD20, useDes } from "./des";
import { Questamatique } from "./questamatique";
import { estBataille, listerCartes, parTerrain, type Carte } from "../domaine/cartes";
import { auteurCourant, bilanCombat, fermerChronique, noter, ouvrirChronique, roundChronique, type EnLice } from "../domaine/chronique";
import { vivantDemande } from "../domaine/combatVivant";

export interface Combattant {
  cle: string;
  /** Absent dans les combats commencés avant la 0.14 : c'était forcément une créature. */
  sorte?: "creature" | "heros" | "antagoniste";
  creatureId?: string;
  herosId?: string;
  nom: string; // « Loup 2 », « Aldric »
  pvMax: number; // créatures seulement ; héros et antagonistes gardent leurs PV sur leur fiche
  pv: number;
  pvDepart?: number; // héros : PV au début du combat, pour le bilan
  etats: string[];
  initiative?: number;
  /** 1.5 : le camp choisi à la main (sinon : héros avec toi, le reste contre toi). */
  camp?: Camp;
  /** 2.4 : un antagoniste-créature, dont les PV se gardent d'un combat à l'autre. */
  persistant?: boolean;
}

/** Un héros de la Compagnie. */
const estHeros = (c: Combattant) => c.sorte === "heros";
/** Avec toi (Compagnie et alliés), ou le camp ◆ en combat libre. */
const avecToi = (c: Combattant) => campDe(c) === "nous";
/** Toutes les fiches qu'un combat peut toucher : la Compagnie et les antagonistes. */
const fichesDuCombat = async () => [
  ...(await listerHeros(base)),
  ...(await listerAntagonistes(base)),
];
/** 6.21 : les mêmes fiches, pour la battlemap du combat. */
export const fichesEnLice = () => fichesDuCombat();
/** Une fiche de héros (héros ou antagoniste) : les PV vivent sur la fiche, pas dans le combat. */
const surFiche = (c: Combattant) => Boolean(c.herosId);

/** État de santé d'un héros à 0 PV, en mots. */
export function libelleAgonie(h: Heros): string | undefined {
  if (h.pv.actuels > 0) return undefined;
  switch (h.agonie?.etat) {
    case "mort":
      return t("melee.mort");
    case "stabilise":
      return t("melee.stabilise");
    default:
      return t("melee.aTerre");
  }
}

/** Les pastilles des jets contre la mort, et le bouton pour en lancer un. */
export function AgonieHeros({
  h,
  onChange,
}: {
  h: Heros;
  onChange: () => void;
}) {
  const [texte, setTexte] = useState("");
  if (h.pv.actuels > 0) return null;
  // Un antagoniste tombe comme un monstre : vaincu à 0 PV, sans jets contre la mort.
  if (h.antagoniste) {
    return (
      <div class="agonie">
        <p class="alerte">{t("melee.vaincu")}</p>
      </div>
    );
  }
  const a = h.agonie ?? { succes: 0, echecs: 0, etat: "en-peril" as const };
  const pastilles = (n: number, classe: string) =>
    Array.from({ length: 3 }, (_, i) => (
      <span
        key={i}
        class={i < n ? `mort-pastille ${classe}` : "mort-pastille"}
      />
    ));
  return (
    <div class="agonie">
      <p class={a.etat === "mort" ? "alerte" : "agonie-etat"}>
        {libelleAgonie(h)}
      </p>
      <p class="agonie-ligne">
        <span>{t("melee.reussites")}</span> {pastilles(a.succes, "reussie")}
        <span>{t("melee.echecs")}</span> {pastilles(a.echecs, "ratee")}
      </p>
      {a.etat === "en-peril" && (
        <button
          class="choix actif"
          onClick={async () => {
            const l = jeterD20(t("melee.jetMortLibelle", { nom: h.nom }), 0);
            const d = l.des.find((x) => x.garde)!.valeur;
            const r = await jeterContreLaMort(base, h.id, d);
            setTexte(r?.texte ?? "");
            signalerHeros();
            onChange();
          }}
        >
          {t("melee.jetMort")}
        </button>
      )}
      {texte && <p class="contexte">{texte}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- appliquer un jet aux PV

type ModeApplication = "degats" | "moitie" | "soins";

/**
 * Sous le résultat d'un jet de dégâts, pendant un combat : à qui l'appliquer ?
 * On choisit soi-même la cible (ou plusieurs, pour une boule de feu).
 */
export function AppliquerJet() {
  const des = useDes();
  const cs = useCombat();
  const l = des.historique[0];
  const [mode, setMode] = useState<ModeApplication>("degats");
  const [faits, setFaits] = useState<{
    le: number;
    cibles: Record<string, string>;
  }>({ le: 0, cibles: {} });
  const [heros, setHeros] = useState<Map<string, Heros>>(new Map());
  const [rappel, setRappel] = useState<{
    h: Heros;
    dd: number;
    texte?: string;
  }>();
  useEffect(() => {
    fichesDuCombat().then((hs) => setHeros(new Map(hs.map((h) => [h.id, h]))));
  }, [l?.le, cs.length]);
  useEffect(() => {
    setMode(l?.soins ? "soins" : "degats");
    if (l && !l.libelle.includes(t("melee.motConcentration"))) setRappel(undefined);
  }, [l?.le]);
  // 6.18 : hors combat, les héros actifs de la Compagnie sont les cibles.
  const [compagnie, setCompagnie] = useState<Heros[]>([]);
  useEffect(() => {
    if (!cs.length && l && l.aAppliquer !== false) void listerHeros(base).then((hs) => setCompagnie(hs.filter((h) => h.actif)));
  }, [l?.le, cs.length]);
  // Le jet de Constitution d'un héros concentré se lance sous le jet de dés qui l'a touché.
  if (rappel && l?.libelle.includes(t("melee.motConcentration"))) {
    return (
      <div class="appliquer">
        <p class="contexte">{rappel.texte}</p>
      </div>
    );
  }
  if (!l || l.des.some((d) => d.faces === 20)) return null;
  if (!cs.length && (l.aAppliquer === false || !compagnie.length)) return null;

  const montant = mode === "moitie" ? Math.floor(l.total / 2) : l.total;
  const deja = faits.le === l.le ? faits.cibles : {};
  const choixDuMode = (
    <div class="grille-choix trois">
      {(["degats", "moitie", "soins"] as const).map((m) => (
        <button key={m} class={mode === m ? "choix actif" : "choix"} onClick={() => setMode(m)}>
          {
            {
              degats: t("melee.degatsPv", { n: l.total }),
              moitie: t("melee.moitie", { n: Math.floor(l.total / 2) }),
              soins: t("melee.soins", { n: l.total }),
            }[m]
          }
        </button>
      ))}
    </div>
  );
  // 6.18 : hors combat, le jet se pose sur un héros de la Compagnie (Soins du Paladin sur Safa…).
  if (!cs.length) {
    const appliquerHeros = async (h: Heros) => {
      const delta = mode === "soins" ? montant : -montant;
      await changerPv(base, h.id, delta, l.libelle.includes(t("melee.motCritique")));
      signalerHeros();
      setCompagnie((await listerHeros(base)).filter((x) => x.actif));
      setFaits({ le: l.le, cibles: { ...deja, [h.id]: `${mode === "soins" ? "+" : "−"}${montant}` } });
    };
    return (
      <div class="appliquer">
        <p class="contexte">{t("melee.surQui")}</p>
        {choixDuMode}
        <div class="cibles">
          {compagnie.map((h) => (
            <button
              key={h.id}
              class={`puce heros ${deja[h.id] ? "actif" : ""}`}
              disabled={Boolean(deja[h.id]) || (estMort(h) && mode !== "soins")}
              onClick={() => appliquerHeros(h)}
            >
              {h.nom} · {h.pv.actuels}/{calculer(h).pvMax} {deja[h.id] ? `✓ ${deja[h.id]}` : ""}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const appliquer = async (c: Combattant) => {
    const delta = mode === "soins" ? montant : -montant;
    // 6.28 : la chronique note le coup (ou le soin) : qui, sur qui, combien, avec quel bonus.
    const info = {
      ...(auteurCourant(l.libelle) ? { auteur: auteurCourant(l.libelle)! } : {}),
      ...(mode !== "soins" && l.mod ? { bonus: mode === "moitie" ? Math.floor(l.mod / 2) : l.mod } : {}),
      ...(l.critique === "reussite" || l.libelle.includes(t("melee.motCritique")) ? { critique: true } : {}),
    };
    if (surFiche(c)) {
      const v = heros.get(c.herosId!);
      const h = await changerPv(
        base,
        c.herosId!,
        delta,
        l.libelle.includes(t("melee.motCritique")),
      );
      if (v && h) noterPv(c, v.pv.actuels + (v.pv.temporaires ?? 0), h.pv.actuels + (h.pv.temporaires ?? 0), h.pv.actuels, info);
      signalerHeros();
      setHeros(new Map((await fichesDuCombat()).map((x) => [x.id, x])));
      if (h && delta < 0 && h.grimoire.concentration)
        setRappel({ h, dd: ddConcentration(-delta) });
    } else {
      const avant = combat.find((x) => x.cle === c.cle)?.pv ?? c.pv;
      const apres = Math.max(0, Math.min(c.pvMax, avant + delta));
      noterPv(c, avant, apres, apres, info);
      publier(
        combat.map((x) =>
          x.cle === c.cle
            ? { ...x, pv: apres }
            : x,
        ),
      );
    }
    setFaits({
      le: l.le,
      cibles: { ...deja, [c.cle]: `${mode === "soins" ? "+" : "−"}${montant}` },
    });
  };
  return (
    <div class="appliquer">
      {rappel && (
        <button
          class="choix actif concentration-jet"
          onClick={async () => {
            const r = rappel;
            const jet = jeterD20(
              t("melee.concentrationLibelle", { nom: r.h.nom, dd: r.dd }),
              calculer(r.h).js.con,
            );
            if (jet.total < r.dd) {
              await base.heros.put(finirConcentration(r.h));
              signalerHeros();
              setRappel({
                ...r,
                texte: t("melee.concentrationRate", { total: jet.total, nom: r.h.nom }),
              });
            } else
              setRappel({
                ...r,
                texte: t("melee.concentrationReussi", { total: jet.total, nom: r.h.nom }),
              });
          }}
        >
          {t("melee.seConcentre", { nom: rappel.h.nom, dd: rappel.dd })}
        </button>
      )}
      {choixDuMode}
      <div class="cibles">
        {cs.map((c) => {
          const h = c.herosId ? heros.get(c.herosId) : undefined;
          const hors = h
            ? h.antagoniste
              ? h.pv.actuels <= 0 && mode !== "soins"
              : estMort(h)
            : c.pv <= 0 && mode !== "soins";
          return (
            <button
              key={c.cle}
              class={`puce ${avecToi(c) ? "heros" : ""} ${deja[c.cle] ? "actif" : ""}`}
              disabled={hors || Boolean(deja[c.cle])}
              onClick={() => appliquer(c)}
            >
              {c.nom} {deja[c.cle] ? `✓ ${deja[c.cle]}` : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const ETATS = ["aTerre", "agrippe", "assourdi", "aveugle", "charme", "effraye", "empoisonne", "entrave", "etourdi", "inconscient", "invisible", "neutralise", "paralyse", "petrifie"] as const;
const NOMS_ETATS = table<(typeof ETATS)[number]>({
  aTerre: "etat.aTerre",
  agrippe: "etat.agrippe",
  assourdi: "etat.assourdi",
  aveugle: "etat.aveugle",
  charme: "etat.charme",
  effraye: "etat.effraye",
  empoisonne: "etat.empoisonne",
  entrave: "etat.entrave",
  etourdi: "etat.etourdi",
  inconscient: "etat.inconscient",
  invisible: "etat.invisible",
  neutralise: "etat.neutralise",
  paralyse: "etat.paralyse",
  petrifie: "etat.petrifie",
});
/** Le nom d’un état ; un état noté avant la 5.21 garde son libellé d’origine. */
const nomEtat = (e: string): string => (NOMS_ETATS as Record<string, string | undefined>)[e] ?? e;
const CLE_COMBAT = "nfcquest.combatEnCours";

// ---------------------------------------------------------------- le magasin du combat

let combat: Combattant[] = lire();
const abonnes = new Set<(c: Combattant[]) => void>();

// Le combat libre : rien ne compte. Les fiches entrées en lice sont photographiées, puis remises.
const CLE_LIBRE = "nfcquest.combatLibre";

// ---------------------------------------------------------------- le tour (2.3)
// Le round en cours et le combattant dont c'est le tour. Remis à zéro quand le combat s'arrête.
const CLE_TOUR = "nfcquest.tourCombat";
export interface Tour {
  round: number;
  cle: string;
}
let tour: Tour | undefined = (() => {
  try {
    return (JSON.parse(localStorage.getItem(CLE_TOUR) ?? "null") as Tour | null) ?? undefined;
  } catch {
    return undefined;
  }
})();
const abonnesTour = new Set<(t: Tour | undefined) => void>();
function publierTour(t: Tour | undefined) {
  tour = t;
  if (t) roundChronique(t.round);
  try {
    if (t) localStorage.setItem(CLE_TOUR, JSON.stringify(t));
    else localStorage.removeItem(CLE_TOUR);
  } catch {
    /* rien */
  }
  for (const f of abonnesTour) f(t);
}
export function useTour(): Tour | undefined {
  const [t, setT] = useState(tour);
  useEffect(() => {
    abonnesTour.add(setT);
    return () => {
      abonnesTour.delete(setT);
    };
  }, []);
  return t;
}

/**
 * Le suivant dans l'ordre de la liste (l'initiative la trie) : on saute qui est hors combat,
 * sauf un héros à terre, qui joue encore ses jets contre la mort. Au bout de la liste, un nouveau round.
 */
export function tourSuivant(cs: Combattant[], t: Tour, horsCombat: (c: Combattant) => boolean): Tour {
  if (!cs.length) return t;
  const i = cs.findIndex((c) => c.cle === t.cle); // −1 : son tour a quitté le combat, on repart du haut
  for (let pas = 1; pas <= cs.length; pas++) {
    const j = i + pas;
    const c = cs[j % cs.length]!;
    if (!horsCombat(c)) return { round: t.round + Math.floor(j / cs.length), cle: c.cle };
  }
  return t;
}
interface Reglage {
  libre: boolean;
  instantanes: Record<string, Instantane>;
}
let reglage: Reglage = lireReglage();
const abonnesReglage = new Set<(r: Reglage) => void>();

function lireReglage(): Reglage {
  try {
    const r = JSON.parse(
      localStorage.getItem(CLE_LIBRE) ?? "null",
    ) as Reglage | null;
    return r
      ? { libre: Boolean(r.libre), instantanes: r.instantanes ?? {} }
      : { libre: false, instantanes: {} };
  } catch {
    return { libre: false, instantanes: {} };
  }
}

function publierReglage(r: Reglage) {
  reglage = r;
  try {
    localStorage.setItem(CLE_LIBRE, JSON.stringify(r));
  } catch {
    /* rien */
  }
  for (const f of abonnesReglage) f(r);
}

export function useCombatLibre(): boolean {
  const [r, setR] = useState(reglage);
  useEffect(() => {
    abonnesReglage.add(setR);
    return () => {
      abonnesReglage.delete(setR);
    };
  }, []);
  return r.libre;
}

/** L'interrupteur : seulement avant le premier combattant. */
export function choisirCombatLibre(libre: boolean) {
  if (combat.length) return;
  publierReglage({ libre, instantanes: {} });
}

/** En combat libre : photographier une fiche à son entrée en lice (une fois). */
function noterInstantane(h: Heros) {
  if (!reglage.libre || reglage.instantanes[h.id]) return;
  publierReglage({
    ...reglage,
    instantanes: { ...reglage.instantanes, [h.id]: prendreInstantane(h) },
  });
}

/** Fin d'un combat libre : les fiches reviennent comme avant, et l'interrupteur se remet sur « vrai combat ». */
async function finirCombatLibre() {
  const { instantanes } = reglage;
  publierReglage({ libre: false, instantanes: {} });
  if (Object.keys(instantanes).length) {
    await restaurerInstantanes(base, instantanes);
    signalerHeros();
  }
}

function lire(): Combattant[] {
  try {
    return JSON.parse(localStorage.getItem(CLE_COMBAT) ?? "[]") as Combattant[];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------- 6.21 : la battlemap du combat
/**
 * En mode grimoire, le combat peut s'adjoindre une battlemap, montrée à droite avec les Dés.
 * « nouvelle » : on est en train d'en créer une. Oubliée quand le combat s'arrête (ses pions restent).
 */
const CLE_BATTLEMAP = "nfcquest.battlemapCombat";
export type BattlemapCombat = string | "nouvelle" | undefined;
let battlemap: BattlemapCombat = (() => {
  try {
    return localStorage.getItem(CLE_BATTLEMAP) ?? undefined;
  } catch {
    return undefined;
  }
})();
const abonnesBattlemap = new Set<(b: BattlemapCombat) => void>();
export function choisirBattlemapCombat(b: BattlemapCombat) {
  if (b === battlemap) return;
  battlemap = b;
  try {
    if (b) localStorage.setItem(CLE_BATTLEMAP, b);
    else localStorage.removeItem(CLE_BATTLEMAP);
  } catch {
    /* rien */
  }
  for (const f of abonnesBattlemap) f(b);
}
export function useBattlemapCombat(): BattlemapCombat {
  const [b, setB] = useState(battlemap);
  useEffect(() => {
    abonnesBattlemap.add(setB);
    return () => void abonnesBattlemap.delete(setB);
  }, []);
  return b;
}

/** Choisir la battlemap du combat : les tiennes, par terrain, ou une nouvelle. */
function ChoixBattlemap({ onFini }: { onFini: () => void }) {
  const actuelle = useBattlemapCombat();
  const [cartes, setCartes] = useState<Carte[]>();
  useEffect(() => {
    listerCartes(base).then((cs) => setCartes(cs.filter(estBataille)));
  }, []);
  const choisir = (b: BattlemapCombat) => (choisirBattlemapCombat(b), onFini());
  return (
    <div class="choix-battlemap">
      <h2>{t("melee.bmTitre")}</h2>
      <p class="contexte">{t("melee.bmIntro")}</p>
      {!cartes ? (
        <p class="contexte">{t("melee.ouverture")}</p>
      ) : (
        parTerrain(cartes).map((g) => (
          <div key={g.terrain.id}>
            <h3 class="bm-terrain">
              <span aria-hidden="true">{g.terrain.signe}</span> {g.terrain.nom}
            </h3>
            <div class="bm-tuiles">
              {g.cartes.map((c) => (
                <button key={c.id} class={c.id === actuelle ? "bm-tuile actif" : "bm-tuile"} aria-pressed={c.id === actuelle} onClick={() => choisir(c.id)}>
                  {c.vignette ? <img src={c.vignette} alt="" /> : <span class="bm-vide" aria-hidden="true">▦</span>}
                  <span>{c.nom}</span>
                </button>
              ))}
            </div>
          </div>
        ))
      )}
      {cartes && !cartes.length && <p class="contexte">{t("melee.bmAucune")}</p>}
      <div class="rangee">
        <Bouton icone="ajouter" onClick={() => choisir("nouvelle")}>
          {t("melee.bmNouvelle")}
        </Bouton>
        {actuelle && (
          <Bouton discret onClick={() => choisir(undefined)}>
            {t("melee.bmRetirer")}
          </Bouton>
        )}
        <Bouton discret onClick={onFini}>
          {t("melee.retour")}
        </Bouton>
      </div>
    </div>
  );
}

/**
 * 6.28 : noter dans la chronique ce qu'un changement de PV a fait. `avant` et `apres` comptent les PV
 * temporaires (un coup qu'ils absorbent est un vrai coup) ; `pvApres` dit si la cible est tombée.
 */
function noterPv(
  c: Combattant,
  avant: number,
  apres: number,
  pvApres: number,
  info: { auteur?: string; bonus?: number; critique?: boolean; manuel?: boolean } = {},
) {
  const campCible = campDe(c);
  const herosCible = estHeros(c) && avecToi(c);
  if (apres < avant) noter({ s: "coup", cible: c.nom, campCible, herosCible, degats: avant - apres, pvApres, ...info });
  else if (apres > avant) {
    const { auteur, manuel } = info;
    noter({ s: "soin", cible: c.nom, campCible, herosCible, montant: apres - avant, ...(auteur ? { auteur } : {}), ...(manuel ? { manuel } : {}) });
  }
}

/** 6.28 : les combattants en lice, pour la chronique (qui est qui, de quel camp). */
const liceDe = (c: Combattant[]): EnLice[] => c.map((x) => ({ nom: x.nom, camp: campDe(x), heros: estHeros(x) && avecToi(x) }));

function publier(c: Combattant[]) {
  // 6.28 : la chronique s'ouvre avec le combat, suit les arrivées, et s'oublie s'il s'arrête sans être noté.
  if (c.length) ouvrirChronique(liceDe(c));
  else if (combat.length) fermerChronique();
  // Le dernier combattant retiré d'un combat libre : on remet les fiches, comme à la fin.
  if (reglage.libre && combat.length && !c.length) void finirCombatLibre();
  // Plus personne : le compteur de rounds repart de zéro, et la battlemap est oubliée (ses pions restent).
  if (!c.length && tour) publierTour(undefined);
  if (!c.length) choisirBattlemapCombat(undefined);
  // Un antagoniste-créature garde ses blessures (sauf en combat libre, où tout revient).
  if (!reglage.libre) {
    for (const x of c) {
      if (!x.persistant || !x.creatureId) continue;
      const avant = combat.find((y) => y.cle === x.cle);
      if (!avant || avant.pv !== x.pv) void ecrirePvAntagoniste(base, x.creatureId, x.pv >= x.pvMax ? undefined : x.pv);
    }
  }
  combat = c;
  try {
    localStorage.setItem(CLE_COMBAT, JSON.stringify(c));
  } catch {
    /* rien */
  }
  for (const f of abonnes) f(c);
}

/** 6.9 : le Questamatique écrit les PV des créatures dans le combat, coup après coup. */
export function ecrirePvCombat(pv: Record<string, number>) {
  if (!Object.keys(pv).length) return;
  publier(combat.map((c) => (c.cle in pv ? { ...c, pv: Math.max(0, Math.min(c.pvMax, pv[c.cle]!)) } : c)));
}
/** 6.9 : le combat tel qu'il est maintenant (après ce que tu as joué à la main). */
export const combatActuel = () => combat;
/** 6.9 : le round et le tour, pour que le suivi reprenne là où le Questamatique s'arrête. */
export function ecrireTour(round: number, cle: string) {
  publierTour({ round, cle });
}

/**
 * Les cibles d'un monstre (5.1.1) : les héros de la Compagnie engagés dans le combat, avec leur CA.
 * Hors combat (ou sans héros en lice), aucune : les dégâts sont toujours proposés.
 */
export async function ciblesDuCombat(): Promise<{ nom: string; ca: number }[] | undefined> {
  const heros = combat.filter((c) => estHeros(c) && avecToi(c) && c.herosId);
  if (!heros.length) return undefined;
  const fiches = await fichesDuCombat();
  const out = heros.flatMap((c) => {
    const h = fiches.find((f) => f.id === c.herosId);
    return h ? [{ nom: h.nom, ca: calculer(h).ca }] : [];
  });
  return out.length ? out : undefined;
}

export function useCombat(): Combattant[] {
  const [c, setC] = useState(combat);
  useEffect(() => {
    abonnes.add(setC);
    return () => {
      abonnes.delete(setC);
    };
  }, []);
  return c;
}

/** Depuis une fiche ou une rencontre : les créatures entrent en lice, et la Compagnie avec elles. */
export async function engagerCreature(c: Creature, n: number) {
  // Un antagoniste-créature est unique : il entre seul, avec les PV qu'il avait en partant.
  if (estAntagonisteCreature(c)) {
    if (!combat.some((x) => x.creatureId === c.id)) {
      const pv = (await lirePvAntagonistes(base))[c.id];
      const lui: Combattant = {
        cle: `${c.id}-${Date.now()}`,
        sorte: "creature",
        creatureId: c.id,
        nom: c.nom,
        pvMax: c.pv.moyenne,
        pv: reglage.libre ? c.pv.moyenne : Math.min(c.pv.moyenne, pv ?? c.pv.moyenne),
        etats: [],
        persistant: true,
      };
      const compagnie = await compagnieQuiEntre();
      publier([...compagnie, ...combat, lui]);
    }
    allerA({ onglet: "grimoire", haut: "combat" });
    return;
  }
  const deja = combat.filter((x) => x.creatureId === c.id).length;
  const nouveaux: Combattant[] = Array.from({ length: n }, (_, i) => ({
    cle: `${c.id}-${Date.now()}-${i}`,
    sorte: "creature",
    creatureId: c.id,
    nom: n + deja > 1 ? `${c.nom} ${deja + i + 1}` : c.nom,
    pvMax: c.pv.moyenne,
    pv: c.pv.moyenne,
    etats: [],
  }));
  const compagnie = await compagnieQuiEntre();
  publier([...compagnie, ...combat, ...nouveaux]);
  allerA({ onglet: "grimoire", haut: "combat" });
}

/** Depuis sa fiche : un antagoniste entre en lice (une seule fois), et la Compagnie avec lui. */
export async function engagerAntagoniste(h: Heros) {
  const deja = combat.some((x) => x.herosId === h.id);
  if (!deja) noterInstantane(h);
  const lui: Combattant[] = deja
    ? []
    : [
        {
          cle: `antagoniste-${h.id}`,
          sorte: "antagoniste",
          herosId: h.id,
          nom: h.nom,
          pvMax: 0,
          pv: 0,
          pvDepart: h.pv.actuels,
          etats: [],
        },
      ];
  const compagnie = await compagnieQuiEntre();
  publier([...compagnie, ...combat, ...lui]);
  allerA({ onglet: "grimoire", haut: "combat" });
}

/** Un vrai combat commence : la Compagnie présente entre en lice. Pas en combat libre (on choisit qui joue). */
async function compagnieQuiEntre(): Promise<Combattant[]> {
  if (reglage.libre || combat.some(estHeros)) return [];
  return (await herosPresents(base)).map(combattantHeros);
}

function combattantHeros(h: Heros): Combattant {
  noterInstantane(h);
  return {
    cle: `heros-${h.id}`,
    sorte: "heros",
    herosId: h.id,
    nom: h.nom,
    pvMax: 0,
    pv: 0,
    pvDepart: h.pv.actuels,
    etats: [],
  };
}

// ---------------------------------------------------------------- 6.20 : la fiche à côté du combat

/**
 * En mode grimoire (tablette en paysage), le combat se joue au centre et la fiche d'un combattant
 * s'ouvre à gauche, dans le Grimoire : on lit le monstre sans perdre le combat de vue.
 */
export type FicheLaterale = { type: "creature"; c: Creature; cle: string } | { type: "heros"; id: string };
let ficheLaterale: FicheLaterale | undefined;
const abonnesFiche = new Set<(f: FicheLaterale | undefined) => void>();
export function ouvrirFicheLaterale(f: FicheLaterale | undefined) {
  ficheLaterale = f;
  abonnesFiche.forEach((x) => x(f));
}
export function useFicheLaterale(): FicheLaterale | undefined {
  const [f, setF] = useState(ficheLaterale);
  useEffect(() => {
    abonnesFiche.add(setF);
    return () => void abonnesFiche.delete(setF);
  }, []);
  return f;
}

/** La fiche ouverte depuis le combat, dans la colonne du Grimoire. */
export function FicheACote({ f }: { f: FicheLaterale }) {
  const fermer = () => ouvrirFicheLaterale(undefined);
  return f.type === "creature" ? (
    <>
      <BandeauCombattant cle={f.cle} ca={f.c.ca.split(" ")[0] ?? "?"} />
      <FicheCreature key={f.cle} c={f.c} onRetour={fermer} retour={t("melee.fermerFiche")} />
    </>
  ) : (
    <FicheHeros key={f.id} id={f.id} enCombat onRetour={fermer} />
  );
}

// ---------------------------------------------------------------- l'onglet Combat

type Vue =
  | { type: "suivi" }
  /** La fiche d'une créature, et le combattant précis (« Kobold 2 ») qu'on regarde. */
  | { type: "creature"; c: Creature; cle: string }
  | { type: "heros"; id: string }
  /** 6.21 : en mode grimoire, choisir la battlemap montrée à droite. */
  | { type: "battlemap" };

export function OngletCombat({
  onCombatNote,
  lateral = false,
}: {
  onCombatNote: (entreeId: Id) => void;
  /** 6.20 : le combat au centre ; les fiches s'ouvrent à côté, dans le Grimoire. */
  lateral?: boolean;
}) {
  const aCote = useFicheLaterale();
  const cs = useCombat();
  const [b, setB] = useState<Bestiaire>();
  const [heros, setHeros] = useState<Heros[]>([]);
  const [vue, setVue] = useState<Vue>({ type: "suivi" });
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const lire = () => chargerBestiaireComplet(base).then(setB);
    lire();
    return surModifBestiaire(lire);
  }, []);
  useEffect(() => {
    fichesDuCombat().then(setHeros);
  }, [rev, vue.type, cs.length]);
  useEffect(() => surModifHeros(() => setRev((r) => r + 1)), []);
  if (!b) return <p class="contexte">{t("melee.ouverture")}</p>;

  const parHeros = new Map(heros.map((h) => [h.id, h]));
  const ouvrirFiche = (c: Combattant) => {
    if (lateral) {
      ouvrirFicheLaterale(
        surFiche(c) ? { type: "heros", id: c.herosId! } : { type: "creature", c: b.parId.get(c.creatureId!)!, cle: c.cle },
      );
      return;
    }
    if (surFiche(c)) setVue({ type: "heros", id: c.herosId! });
    else setVue({ type: "creature", c: b.parId.get(c.creatureId!)!, cle: c.cle });
  };

  // La barre des fiches : passer du combat à chaque combattant, et revenir.
  const barre = cs.length > 0 && (
    <div class="barre-fiches" role="tablist">
      <button
        class={(lateral ? !aCote && vue.type === "suivi" : vue.type === "suivi") ? "puce actif" : "puce"}
        onClick={() => (lateral && ouvrirFicheLaterale(undefined), setVue({ type: "suivi" }))}
      >
        {t("melee.combat")}
      </button>
      {lateral && (
        <button
          class={vue.type === "battlemap" ? "puce actif puce-battlemap" : "puce puce-battlemap"}
          onClick={() => setVue(vue.type === "battlemap" ? { type: "suivi" } : { type: "battlemap" })}
        >
          {t("melee.bmPuce")}
        </button>
      )}
      {cs.map((c) => {
        const actif = lateral
          ? (aCote?.type === "heros" && aCote.id === c.herosId) || (aCote?.type === "creature" && aCote.cle === c.cle)
          : (vue.type === "heros" && vue.id === c.herosId) ||
            (vue.type === "creature" && c.cle === vue.cle);
        const ouvrir = () => ouvrirFiche(c);
        return (
          <button
            key={c.cle}
            class={`puce ${avecToi(c) ? "heros" : ""} ${actif ? "actif" : ""}`}
            onClick={ouvrir}
          >
            {c.nom}
          </button>
        );
      })}
    </div>
  );

  if (vue.type === "creature") {
    return (
      <>
        {barre}
        <BandeauCombattant cle={vue.cle} ca={vue.c.ca.split(" ")[0] ?? "?"} />
        <FicheCreature
          c={vue.c}
          onRetour={() => setVue({ type: "suivi" })}
          retour={t("melee.retour")}
        />
      </>
    );
  }
  if (vue.type === "battlemap") {
    return (
      <>
        {barre}
        <ChoixBattlemap onFini={() => setVue({ type: "suivi" })} />
      </>
    );
  }
  if (vue.type === "heros") {
    return (
      <>
        {barre}
        <FicheHeros
          id={vue.id}
          enCombat
          onRetour={() => setVue({ type: "suivi" })}
        />
      </>
    );
  }
  return (
    <>
      {barre}
      <Suivi
        b={b}
        cs={cs}
        heros={parHeros}
        tous={heros}
        onRafraichir={() => setRev((r) => r + 1)}
        onOuvrir={ouvrirFiche}
        onCombatNote={onCombatNote}
      />
    </>
  );
}

/**
 * En haut de la fiche d'une créature, pendant un combat (4.3.1) : CE combattant-là (« Kobold 2 »),
 * ses PV de l'instant, qui suivent chaque coup, et « hors de combat » quand il tombe.
 */
function BandeauCombattant({ cle, ca }: { cle: string; ca: string }) {
  const cs = useCombat();
  const c = cs.find((x) => x.cle === cle);
  if (!c) return null;
  const ko = c.pv <= 0;
  const changer = (delta: number) => {
    const apres = Math.max(0, Math.min(c.pvMax, c.pv + delta));
    noterPv(c, c.pv, apres, apres, { manuel: true });
    publier(combat.map((x) => (x.cle === cle ? { ...x, pv: apres } : x)));
  };
  return (
    <div class={`carte combattant bandeau-combattant ${avecToi(c) ? "heros" : ""} ${ko ? "ko" : ""}`} aria-live="polite">
      <div class="combattant-tete">
        <span class="ligne-resume">{c.nom}</span>
        <span class="pv">
          {t("melee.pvCa", { pv: c.pv, max: c.pvMax, ca })}
        </span>
      </div>
      <div class="barre">
        <div class="barre-pleine pv-barre" style={{ width: `${c.pvMax ? Math.max(0, (c.pv / c.pvMax) * 100) : 0}%` }} />
      </div>
      {ko && <p class="hors-combat">{t("melee.horsCombat")}</p>}
      {c.etats.length > 0 && <p class="contexte">{c.etats.map(nomEtat).join(", ")}</p>}
      <div class="rangee pv-boutons">
        {[-5, -1, 1, 5].map((d) => (
          <button key={d} class="choix" onClick={() => changer(d)}>
            {d > 0 ? `+ ${d}` : `− ${-d}`}
          </button>
        ))}
      </div>
    </div>
  );
}

function Suivi({
  b,
  cs,
  heros,
  tous,
  onRafraichir,
  onOuvrir,
  onCombatNote,
}: {
  b: Bestiaire;
  cs: Combattant[];
  heros: Map<string, Heros>;
  tous: Heros[];
  onRafraichir: () => void;
  onOuvrir: (c: Combattant) => void;
  onCombatNote: (entreeId: Id) => void;
}) {
  const [ouvert, setOuvert] = useState<string>();
  const [quantite, setQuantite] = useState(5);
  const [quete, setQuete] = useState(false);
  /** 6.9 : le Questamatique ouvert. */
  const [auto, setAuto] = useState(false);
  const libre = useCombatLibre();
  // 6.53 : le banc de montage demande un combat vivant : le Questamatique s'ouvre (s'il y a de quoi combattre).
  const nav = useNavigation();
  useEffect(() => {
    if (vivantDemande() && cs.length) setAuto(true);
  }, [nav.jeton]);
  const tour = useTour();
  useEffect(() => {
    lireEtat(base).then((e) => setQuete(e.etat !== "E0"));
  }, []);

  const absents = tous.filter(
    (h) => h.actif && !cs.some((c) => c.herosId === h.id),
  );
  if (!cs.length) {
    return (
      <>
        <label class="case combat-libre-case">
          <input
            type="checkbox"
            checked={libre}
            onChange={(e) =>
              choisirCombatLibre((e.target as HTMLInputElement).checked)
            }
          />
          <span>
            <Gras texte={t("melee.libre")} />
          </span>
        </label>
        <p class="contexte">
          {libre
            ? t("melee.libreAide")
            : t("melee.aucun")}
        </p>
        <Bouton discret onClick={() => allerA({ haut: "bestiaire" })}>
          {t("melee.allerBestiaire")}
        </Bouton>
      </>
    );
  }

  const maj = (cle: string, f: (c: Combattant) => Combattant) =>
    publier(cs.map((c) => (c.cle === cle ? f(c) : c)));
  const pvDe = (c: Combattant) => {
    const h = c.herosId ? heros.get(c.herosId) : undefined;
    return h
      ? {
          pv: h.pv.actuels,
          max: calculer(h).pvMax,
          ca: String(calculer(h).ca),
          tmp: h.pv.temporaires,
        }
      : {
          pv: c.pv,
          max: c.pvMax,
          ca: b.parId.get(c.creatureId!)?.ca.split(" ")[0] ?? "?",
          tmp: 0,
        };
  };
  const pvChanger = async (c: Combattant, delta: number) => {
    if (surFiche(c)) {
      const v = heros.get(c.herosId!);
      const h = await changerPv(base, c.herosId!, delta);
      if (v && h) noterPv(c, v.pv.actuels + (v.pv.temporaires ?? 0), h.pv.actuels + (h.pv.temporaires ?? 0), h.pv.actuels, { manuel: true });
      signalerHeros();
      onRafraichir();
    } else {
      const apres = Math.max(0, Math.min(c.pvMax, c.pv + delta));
      noterPv(c, c.pv, apres, apres, { manuel: true });
      maj(c.cle, (x) => ({
        ...x,
        pv: apres,
      }));
    }
  };
  /** Hors combat : une créature (ou un antagoniste) à 0 PV, un héros mort. Un héros à terre joue encore. */
  const horsCombat = (c: Combattant) => {
    const h = c.herosId ? heros.get(c.herosId) : undefined;
    if (h) return h.antagoniste ? h.pv.actuels <= 0 : estMort(h);
    return c.pv <= 0;
  };
  const commencer = () => {
    const premier = cs.find((c) => !horsCombat(c));
    if (premier) publierTour({ round: 1, cle: premier.cle });
  };
  const suivant = () => tour && publierTour(tourSuivant(cs, tour, horsCombat));
  const initiatives = () =>
    publier(
      cs
        .map((c) => {
          const h = c.herosId ? heros.get(c.herosId) : undefined;
          const mod = h
            ? calculer(h).initiative
            : (b.parId.get(c.creatureId!)?.initiative.mod ?? 0);
          return { ...c, initiative: 1 + Math.floor(Math.random() * 20) + mod };
        })
        .sort((x, y) => (y.initiative ?? 0) - (x.initiative ?? 0)),
    );

  // Les adversaires : tout ce qui est contre toi (créatures, antagonistes). Les alliés ne rapportent rien.
  const creatures = cs.filter((c) => !avecToi(c));
  const allies = cs.filter((c) => avecToi(c) && !estHeros(c));
  // Changer de camp : un allié qui t'aide, ou deux dragons face à face. Un héros reste avec toi, sauf en combat libre.
  const peutChangerDeCamp = (c: Combattant) => libre || !estHeros(c);
  const changerDeCamp = (c: Combattant) =>
    maj(c.cle, (x) => ({ ...x, camp: avecToi(x) ? "eux" : "nous" }));
  const debout = (c: Combattant) =>
    surFiche(c) ? (heros.get(c.herosId!)?.pv.actuels ?? 0) > 0 : c.pv > 0;
  const xpDe = (c: Combattant) => {
    const a = c.herosId ? heros.get(c.herosId)?.antagoniste : undefined;
    return a ? xpDuFp(a.fp) : (b.parId.get(c.creatureId!)?.xp ?? 0);
  };
  const fin = async (noter: boolean) => {
    const parId = new Map<string, number>();
    for (const c of creatures)
      if (c.creatureId)
        parId.set(c.creatureId, (parId.get(c.creatureId) ?? 0) + 1);
    const groupes = [
      ...[...parId].map(([id, nombre]) => {
        const cr = b.parId.get(id)!;
        return { nom: cr.nom, fp: cr.fp as Fp, nombre, creatureId: id };
      }),
      ...creatures.flatMap((c) => {
        const h = c.herosId ? heros.get(c.herosId) : undefined;
        return h?.antagoniste
          ? [
              {
                nom: h.nom,
                fp: h.antagoniste.fp,
                nombre: 1,
                antagonisteId: h.id,
              },
            ]
          : [];
      }),
    ];
    const pertes = cs.flatMap((c) => {
      const h =
        estHeros(c) && avecToi(c) && c.herosId
          ? heros.get(c.herosId)
          : undefined;
      if (!h || c.pvDepart === undefined) return [];
      const perdu = Math.max(0, c.pvDepart - h.pv.actuels);
      return perdu ? [{ nom: h.nom, perdu }] : [];
    });
    const herosIds = cs.flatMap((c) =>
      estHeros(c) && avecToi(c) && c.herosId ? [c.herosId] : [],
    );
    const rounds = tour?.round;
    // 6.28 : la chronique se ferme avant que le combat ne se vide ; son bilan part avec le combat noté.
    const chronique = fermerChronique();
    publier([]); // en combat libre, c'est ici que les fiches sont remises
    if (libre || !noter || !groupes.length) return;
    const bilan = chronique ? bilanCombat(chronique, Date.now(), rounds) : undefined;
    const id = await combatDepuisBestiaire(base, groupes, new Date(), {
      ...(herosIds.length ? { herosIds } : {}),
      ...(pertes.length
        ? { pvPerdus: pertes.reduce((s, p) => s + p.perdu, 0) }
        : {}),
      ...(pertes.length > 1
        ? {
            ressources: t("melee.pvPerdus", { liste: pertes.map((p) => `${p.nom} ${p.perdu}`).join(", ") }),
          }
        : {}),
      ...(rounds ? { rounds } : {}),
      ...(bilan ? { bilan } : {}),
      ...(chronique ? { chronique } : {}),
    });
    if (id) onCombatNote(id);
  };

  if (auto)
    return (
      <Questamatique
        cs={cs}
        b={b}
        fiches={heros}
        libre={libre}
        onFermer={() => {
          setAuto(false);
          onRafraichir();
        }}
        onTerminer={(noter) => {
          setAuto(false);
          void fin(noter);
        }}
      />
    );

  return (
    <>
      {libre && (
        <p class="combat-libre-bandeau">
          <Ico n="combat" />
          {t("melee.bandeauLibre")}
        </p>
      )}
      <div class="rangee">
        <Bouton discret onClick={initiatives}>
          {t("melee.initiative")}
        </Bouton>
        {/* 6.9 : le combat qui se joue tout seul. */}
        <Bouton icone="combat" onClick={() => setAuto(true)}>
          {t("auto.titre")}
        </Bouton>
      </div>
      {tour ? (
        <div class="carte tour-combat" aria-live="polite">
          <p class="tour-round">{t("melee.round", { n: tour.round })}</p>
          <p class="tour-qui">
            <Gras texte={t("melee.auTourDe", { nom: cs.find((c) => c.cle === tour.cle)?.nom ?? "…" })} />
          </p>
          <Bouton onClick={suivant}>{t("melee.tourSuivant")}</Bouton>
          <button class="lien-discret" onClick={() => publierTour(undefined)}>
            {t("melee.remettre")}
          </button>
        </div>
      ) : (
        <Bouton onClick={commencer}>{t("melee.commencer")}</Bouton>
      )}
      {cs.map((c) => {
        const { pv, max, ca, tmp } = pvDe(c);
        const h = c.herosId ? heros.get(c.herosId) : undefined;
        const ko = h
          ? h.antagoniste
            ? h.pv.actuels <= 0
            : estMort(h)
          : pv <= 0;
        return (
          <div
            key={c.cle}
            class={`carte combattant ${avecToi(c) ? "heros" : ""} ${ko ? "ko" : ""} ${tour?.cle === c.cle ? "a-son-tour" : ""}`}
          >
            <div
              class="combattant-tete"
              onClick={() => setOuvert(ouvert === c.cle ? undefined : c.cle)}
            >
              <span class="ligne-resume">
                {c.initiative !== undefined ? (
                  <span class="init">{c.initiative}</span>
                ) : null}
                {libre ? (
                  <span
                    class={avecToi(c) ? "camp-marque nous" : "camp-marque"}
                    aria-label={t("melee.campAria", { signe: avecToi(c) ? "◆" : "◇" })}
                  >
                    {avecToi(c) ? "◆" : "◇"}
                  </span>
                ) : (
                  estHeros(c) && (
                    <span class="pastille b-compagnie" aria-hidden="true" />
                  )
                )}
                {c.nom}
                {!libre && avecToi(c) && !estHeros(c) && (
                  <span class="camp-allie">{t("melee.allie")}</span>
                )}
              </span>
              <span class="pv">
                {t("melee.pvCa", { pv: `${pv}${tmp ? `+${tmp}` : ""}`, max, ca })}
              </span>
            </div>
            <div class="barre">
              <div
                class="barre-pleine pv-barre"
                style={{ width: `${max ? Math.max(0, (pv / max) * 100) : 0}%` }}
              />
            </div>
            {ko && !c.herosId && <p class="hors-combat">{t("melee.horsCombat")}</p>}
            {c.etats.length > 0 && <p class="contexte">{c.etats.map(nomEtat).join(", ")}</p>}
            {c.herosId && heros.get(c.herosId) && (
              <AgonieHeros h={heros.get(c.herosId)!} onChange={onRafraichir} />
            )}
            {ouvert === c.cle && (
              <>
                <div class="rangee pv-boutons">
                  <button class="choix" onClick={() => pvChanger(c, -quantite)}>
                    − {quantite}
                  </button>
                  <input
                    class="saisie"
                    inputMode="numeric"
                    value={String(quantite)}
                    onInput={(e) =>
                      setQuantite(
                        Number(
                          (e.target as HTMLInputElement).value.replace(
                            /\D/g,
                            "",
                          ),
                        ) || 0,
                      )
                    }
                    aria-label={t("melee.pvAide")}
                  />
                  <button class="choix" onClick={() => pvChanger(c, quantite)}>
                    + {quantite}
                  </button>
                </div>
                <div class="etats">
                  {ETATS.map((e) => (
                    <button
                      key={e}
                      class={c.etats.includes(e) ? "choix actif" : "choix"}
                      onClick={() =>
                        maj(c.cle, (x) => ({
                          ...x,
                          etats: x.etats.includes(e)
                            ? x.etats.filter((y) => y !== e)
                            : [...x.etats, e],
                        }))
                      }
                    >
                      {nomEtat(e)}
                    </button>
                  ))}
                </div>
                <div class="rangee">
                  <Bouton discret onClick={() => onOuvrir(c)}>
                    {t("melee.fiche")}
                  </Bouton>
                  {peutChangerDeCamp(c) && (
                    <Bouton discret onClick={() => changerDeCamp(c)}>
                      {libre
                        ? avecToi(c)
                          ? t("melee.campEux")
                          : t("melee.campNous")
                        : avecToi(c)
                          ? t("melee.contreToi")
                          : t("melee.avecToi")}
                    </Bouton>
                  )}
                  <Bouton
                    discret
                    onClick={() => publier(cs.filter((x) => x.cle !== c.cle))}
                  >
                    {t("melee.retirer")}
                  </Bouton>
                </div>
              </>
            )}
          </div>
        );
      })}
      {absents.length > 0 && (
        <div class="rangee">
          {absents.map((h) => (
            <Bouton
              key={h.id}
              discret
              onClick={() => publier([...cs, combattantHeros(h)])}
            >
              + {h.nom}
            </Bouton>
          ))}
        </div>
      )}
      <Bouton
        discret
        icone="ajouter"
        onClick={() => allerA({ haut: "bestiaire" })}
      >
        {t("melee.desCreatures")}
      </Bouton>
      {libre ? (
        <>
          <p class="contexte">
            {t("melee.camps", {
              a: cs.filter((c) => avecToi(c) && debout(c)).length,
              na: cs.filter(avecToi).length,
              b: creatures.filter(debout).length,
              nb: creatures.length,
            })}
          </p>
          <Bouton icone="relancer" onClick={() => fin(false)}>
            {t("melee.finLibre")}
          </Bouton>
        </>
      ) : (
        <>
          <p class="contexte">
            {t("melee.debout", {
              n: creatures.filter(debout).length,
              total: creatures.length,
              xp: creatures.reduce((s, c) => s + xpDe(c), 0).toLocaleString(locale()),
            })}
            {allies.length > 0 && tp("melee.allies", allies.length)}
          </p>
          {quete && creatures.length > 0 ? (
            <Bouton icone="noter" onClick={() => fin(true)}>
              {t("melee.finJournal")}
            </Bouton>
          ) : (
            <p class="contexte">
              {quete
                ? t("melee.aucunAdversaire")
                : t("melee.pasDeQuete")}
            </p>
          )}
          <Bouton
            discret
            icone={quete ? "annuler" : "valider"}
            onClick={() => fin(false)}
          >
            {quete ? t("melee.sansNoter") : t("melee.fin")}
          </Bouton>
        </>
      )}
    </>
  );
}
