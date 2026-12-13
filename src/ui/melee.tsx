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
import { calculer, type Heros } from "../domaine/heros";
import { combatDepuisBestiaire, lireEtat } from "../domaine/jeu";
import type { Id } from "../domaine/types";
import { base } from "../donnees/base";
import { FicheCreature, surModifBestiaire } from "./bestiaire";
import { Bouton } from "./commun";
import { FicheHeros, signalerHeros, surModifHeros } from "./compagnie";
import { allerA } from "./navigation";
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
/** Une fiche de héros (héros ou antagoniste) : les PV vivent sur la fiche, pas dans le combat. */
const surFiche = (c: Combattant) => Boolean(c.herosId);

/** État de santé d'un héros à 0 PV, en mots. */
export function libelleAgonie(h: Heros): string | undefined {
  if (h.pv.actuels > 0) return undefined;
  switch (h.agonie?.etat) {
    case "mort":
      return "Mort";
    case "stabilise":
      return "Stabilisé, inconscient";
    default:
      return "À terre : jets contre la mort";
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
        <p class="alerte">Vaincu</p>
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
        <span>réussites</span> {pastilles(a.succes, "reussie")}
        <span>échecs</span> {pastilles(a.echecs, "ratee")}
      </p>
      {a.etat === "en-peril" && (
        <button
          class="choix actif"
          onClick={async () => {
            const l = jeterD20(`${h.nom} : jet contre la mort`, 0);
            const d = l.des.find((x) => x.garde)!.valeur;
            const r = await jeterContreLaMort(base, h.id, d);
            setTexte(r?.texte ?? "");
            signalerHeros();
            onChange();
          }}
        >
          Jet contre la mort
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
    setMode("degats");
    if (l && !l.libelle.includes("Concentration")) setRappel(undefined);
  }, [l?.le]);
  // Le jet de Constitution d'un héros concentré se lance sous le jet de dés qui l'a touché.
  if (rappel && l?.libelle.includes("Concentration")) {
    return (
      <div class="appliquer">
        <p class="contexte">{rappel.texte}</p>
      </div>
    );
  }
  if (!l || !cs.length || l.des.some((d) => d.faces === 20)) return null;

  const montant = mode === "moitie" ? Math.floor(l.total / 2) : l.total;
  const deja = faits.le === l.le ? faits.cibles : {};
  const appliquer = async (c: Combattant) => {
    const delta = mode === "soins" ? montant : -montant;
    if (surFiche(c)) {
      const h = await changerPv(
        base,
        c.herosId!,
        delta,
        l.libelle.includes("critique"),
      );
      signalerHeros();
      setHeros(new Map((await fichesDuCombat()).map((x) => [x.id, x])));
      if (h && delta < 0 && h.grimoire.concentration)
        setRappel({ h, dd: ddConcentration(-delta) });
    } else {
      publier(
        combat.map((x) =>
          x.cle === c.cle
            ? { ...x, pv: Math.max(0, Math.min(x.pvMax, x.pv + delta)) }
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
              `${r.h.nom} : Concentration (JS Con, DD ${r.dd})`,
              calculer(r.h).js.con,
            );
            if (jet.total < r.dd) {
              await base.heros.put(finirConcentration(r.h));
              signalerHeros();
              setRappel({
                ...r,
                texte: `${jet.total} : raté, ${r.h.nom} perd sa concentration.`,
              });
            } else
              setRappel({
                ...r,
                texte: `${jet.total} : réussi, ${r.h.nom} garde sa concentration.`,
              });
          }}
        >
          {rappel.h.nom} se concentre : JS de Constitution, DD {rappel.dd}
        </button>
      )}
      <div class="grille-choix trois">
        {(["degats", "moitie", "soins"] as const).map((m) => (
          <button
            key={m}
            class={mode === m ? "choix actif" : "choix"}
            onClick={() => setMode(m)}
          >
            {
              {
                degats: `−${l.total} PV`,
                moitie: `moitié (−${Math.floor(l.total / 2)})`,
                soins: `soins (+${l.total})`,
              }[m]
            }
          </button>
        ))}
      </div>
      <div class="cibles">
        {cs.map((c) => {
          const h = c.herosId ? heros.get(c.herosId) : undefined;
          const hors = h
            ? h.antagoniste
              ? h.pv.actuels <= 0 && mode !== "soins"
              : h.agonie?.etat === "mort"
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

const ETATS = [
  "À terre",
  "Agrippé",
  "Assourdi",
  "Aveuglé",
  "Charmé",
  "Effrayé",
  "Empoisonné",
  "Entravé",
  "Étourdi",
  "Inconscient",
  "Invisible",
  "Neutralisé",
  "Paralysé",
  "Pétrifié",
];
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

function publier(c: Combattant[]) {
  // Le dernier combattant retiré d'un combat libre : on remet les fiches, comme à la fin.
  if (reglage.libre && combat.length && !c.length) void finirCombatLibre();
  // Plus personne : le compteur de rounds repart de zéro.
  if (!c.length && tour) publierTour(undefined);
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

// ---------------------------------------------------------------- l'onglet Combat

type Vue =
  | { type: "suivi" }
  /** La fiche d'une créature, et le combattant précis (« Kobold 2 ») qu'on regarde. */
  | { type: "creature"; c: Creature; cle: string }
  | { type: "heros"; id: string };

export function OngletCombat({
  onCombatNote,
}: {
  onCombatNote: (entreeId: Id) => void;
}) {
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
  if (!b) return <p class="contexte">Ouverture du bestiaire…</p>;

  const parHeros = new Map(heros.map((h) => [h.id, h]));

  // La barre des fiches : passer du combat à chaque combattant, et revenir.
  const barre = cs.length > 0 && (
    <div class="barre-fiches" role="tablist">
      <button
        class={vue.type === "suivi" ? "puce actif" : "puce"}
        onClick={() => setVue({ type: "suivi" })}
      >
        Combat
      </button>
      {cs.map((c) => {
        const actif =
          (vue.type === "heros" && vue.id === c.herosId) ||
          (vue.type === "creature" && c.cle === vue.cle);
        const ouvrir = () =>
          surFiche(c)
            ? setVue({ type: "heros", id: c.herosId! })
            : setVue({ type: "creature", c: b.parId.get(c.creatureId!)!, cle: c.cle });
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
          retour="Retour au combat"
        />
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
        onOuvrir={(c) =>
          surFiche(c)
            ? setVue({ type: "heros", id: c.herosId! })
            : setVue({ type: "creature", c: b.parId.get(c.creatureId!)!, cle: c.cle })
        }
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
  const changer = (delta: number) =>
    publier(combat.map((x) => (x.cle === cle ? { ...x, pv: Math.max(0, Math.min(x.pvMax, x.pv + delta)) } : x)));
  return (
    <div class={`carte combattant bandeau-combattant ${avecToi(c) ? "heros" : ""} ${ko ? "ko" : ""}`} aria-live="polite">
      <div class="combattant-tete">
        <span class="ligne-resume">{c.nom}</span>
        <span class="pv">
          {c.pv} / {c.pvMax} pv · CA {ca}
        </span>
      </div>
      <div class="barre">
        <div class="barre-pleine pv-barre" style={{ width: `${c.pvMax ? Math.max(0, (c.pv / c.pvMax) * 100) : 0}%` }} />
      </div>
      {ko && <p class="hors-combat">☠ Hors de combat</p>}
      {c.etats.length > 0 && <p class="contexte">{c.etats.join(", ")}</p>}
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
  const libre = useCombatLibre();
  const t = useTour();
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
            <strong>Combat libre</strong> : pour s'entraîner ou opposer des
            monstres. Rien ne compte : pas de journal, pas d'XP, et à la fin les
            fiches reviennent comme avant.
          </span>
        </label>
        <p class="contexte">
          {libre
            ? "Depuis le Bestiaire, touche « Combattre » sur chaque créature ou antagoniste ; la Compagnie n’entre pas d’office : ajoute qui tu veux."
            : "Aucun combat en cours. Depuis une fiche ou une rencontre du Bestiaire, touche « Combattre » : la Compagnie entre en lice avec les créatures."}
        </p>
        <Bouton discret onClick={() => allerA({ haut: "bestiaire" })}>
          Aller au Bestiaire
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
      await changerPv(base, c.herosId!, delta);
      signalerHeros();
      onRafraichir();
    } else {
      maj(c.cle, (x) => ({
        ...x,
        pv: Math.max(0, Math.min(x.pvMax, x.pv + delta)),
      }));
    }
  };
  /** Hors combat : une créature (ou un antagoniste) à 0 PV, un héros mort. Un héros à terre joue encore. */
  const horsCombat = (c: Combattant) => {
    const h = c.herosId ? heros.get(c.herosId) : undefined;
    if (h) return h.antagoniste ? h.pv.actuels <= 0 : h.agonie?.etat === "mort";
    return c.pv <= 0;
  };
  const commencer = () => {
    const premier = cs.find((c) => !horsCombat(c));
    if (premier) publierTour({ round: 1, cle: premier.cle });
  };
  const suivant = () => t && publierTour(tourSuivant(cs, t, horsCombat));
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
    const rounds = t?.round;
    publier([]); // en combat libre, c'est ici que les fiches sont remises
    if (libre || !noter || !groupes.length) return;
    const id = await combatDepuisBestiaire(base, groupes, new Date(), {
      ...(herosIds.length ? { herosIds } : {}),
      ...(pertes.length
        ? { pvPerdus: pertes.reduce((s, p) => s + p.perdu, 0) }
        : {}),
      ...(pertes.length > 1
        ? {
            ressources: `PV perdus : ${pertes.map((p) => `${p.nom} ${p.perdu}`).join(", ")}`,
          }
        : {}),
      ...(rounds ? { rounds } : {}),
    });
    if (id) onCombatNote(id);
  };

  return (
    <>
      {libre && (
        <p class="combat-libre-bandeau">
          <Ico n="combat" />
          Combat libre : rien ne compte. À la fin, les fiches reviennent comme
          avant.
        </p>
      )}
      <div class="rangee">
        <Bouton discret onClick={initiatives}>
          Initiative de tous
        </Bouton>
      </div>
      {t ? (
        <div class="carte tour-combat" aria-live="polite">
          <p class="tour-round">Round {t.round}</p>
          <p class="tour-qui">
            Au tour de <strong>{cs.find((c) => c.cle === t.cle)?.nom ?? "…"}</strong>
          </p>
          <Bouton onClick={suivant}>Tour suivant</Bouton>
          <button class="lien-discret" onClick={() => publierTour(undefined)}>
            Remettre le compteur à zéro
          </button>
        </div>
      ) : (
        <Bouton onClick={commencer}>Commencer le round 1</Bouton>
      )}
      {cs.map((c) => {
        const { pv, max, ca, tmp } = pvDe(c);
        const h = c.herosId ? heros.get(c.herosId) : undefined;
        const ko = h
          ? h.antagoniste
            ? h.pv.actuels <= 0
            : h.agonie?.etat === "mort"
          : pv <= 0;
        return (
          <div
            key={c.cle}
            class={`carte combattant ${avecToi(c) ? "heros" : ""} ${ko ? "ko" : ""} ${t?.cle === c.cle ? "a-son-tour" : ""}`}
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
                    aria-label={avecToi(c) ? "camp ◆" : "camp ◇"}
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
                  <span class="camp-allie">allié</span>
                )}
              </span>
              <span class="pv">
                {pv}
                {tmp ? `+${tmp}` : ""} / {max} pv · CA {ca}
              </span>
            </div>
            <div class="barre">
              <div
                class="barre-pleine pv-barre"
                style={{ width: `${max ? Math.max(0, (pv / max) * 100) : 0}%` }}
              />
            </div>
            {ko && !c.herosId && <p class="hors-combat">☠ Hors de combat</p>}
            {c.etats.length > 0 && <p class="contexte">{c.etats.join(", ")}</p>}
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
                    aria-label="Points de vie à retirer ou rendre"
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
                      {e}
                    </button>
                  ))}
                </div>
                <div class="rangee">
                  <Bouton discret onClick={() => onOuvrir(c)}>
                    Fiche
                  </Bouton>
                  {peutChangerDeCamp(c) && (
                    <Bouton discret onClick={() => changerDeCamp(c)}>
                      {libre
                        ? avecToi(c)
                          ? "⇄ Camp ◇"
                          : "⇄ Camp ◆"
                        : avecToi(c)
                          ? "⇄ Contre toi"
                          : "⇄ Avec toi"}
                    </Bouton>
                  )}
                  <Bouton
                    discret
                    onClick={() => publier(cs.filter((x) => x.cle !== c.cle))}
                  >
                    Retirer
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
        Des créatures
      </Bouton>
      {libre ? (
        <>
          <p class="contexte">
            Camp ◆ : {cs.filter((c) => avecToi(c) && debout(c)).length} debout
            sur {cs.filter(avecToi).length} · Camp ◇ :{" "}
            {creatures.filter(debout).length} debout sur {creatures.length}
          </p>
          <Bouton icone="relancer" onClick={() => fin(false)}>
            Fin du combat libre · tout remis
          </Bouton>
        </>
      ) : (
        <>
          <p class="contexte">
            {creatures.filter(debout).length} adversaire(s) debout sur{" "}
            {creatures.length} · total{" "}
            {creatures.reduce((s, c) => s + xpDe(c), 0).toLocaleString("fr-FR")}{" "}
            PX
            {allies.length > 0 &&
              ` · ${allies.length} allié${allies.length > 1 ? "s" : ""}, sans XP`}
          </p>
          {quete && creatures.length > 0 ? (
            <Bouton icone="noter" onClick={() => fin(true)}>
              Fin du combat · au journal
            </Bouton>
          ) : (
            <p class="contexte">
              {quete
                ? "Aucun adversaire : rien à noter au journal."
                : "Pas de quête en cours : le combat ne sera pas noté au journal."}
            </p>
          )}
          <Bouton
            discret
            icone={quete ? "annuler" : "valider"}
            onClick={() => fin(false)}
          >
            {quete ? "Sans noter" : "Fin du combat"}
          </Bouton>
        </>
      )}
    </>
  );
}
