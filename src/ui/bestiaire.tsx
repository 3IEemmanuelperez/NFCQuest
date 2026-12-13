// Bestiaire : le Monster Manual de poche (SRD 5.2.1), ses fiches vivantes, le générateur et le mode combat.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  CARACS,
  chercher,
  DIFFICULTES,
  NOMS_CARACS,
  NOMS_CARACS_LONGS,
  NOMS_DIFFICULTES,
  NOMS_TAILLES,
  proposerRencontres,
  surpriseRencontre,
  TAILLES,
  typesPresents,
  type Bestiaire,
  type ContexteBestiaire,
  type Creature,
  type Rencontre,
  categorieCreature,
  CATEGORIES,
} from "../domaine/bestiaire";
import { libelleFp, type Fp } from "../domaine/combat";
import { degatsDuTexte, segmenter } from "../domaine/des";
import {
  contexteRencontre,
  creaturesAffrontees,
  lireEtat,
} from "../domaine/jeu";
import {
  creerAntagoniste,
  listerAntagonistes,
  niveauxCompagnie,
} from "../domaine/compagnie";
import { calculer, nomClasse, type Heros } from "../domaine/heros";
import { nomTypeLieu } from "../domaine/lieux";
import { NOMS_MOMENTS } from "../domaine/types";
import { nomTerrain } from "../domaine/voyage";
import { base } from "../donnees/base";
import { Bouton } from "./commun";
import { jeterAttaque, jeterD20, jeterFormule, jeterRecharge, Jet } from "./des";
import { choisirCombatLibre, engagerCreature, useCombat } from "./melee";
import { tirerCreature } from "../domaine/tirage";
import { FPS } from "../domaine/combat";
import { EditionCreature, GestionUnivers, Pastille } from "./creatures";
import { PortraitCreature, useAvecPortrait } from "./portrait";
import { Edition, FicheHeros, surModifHeros, type Etape } from "./compagnie";
import {
  chargerBestiaireComplet,
  ecrirePvAntagoniste,
  effacerCreature,
  estAntagonisteCreature,
  estPerso,
  lirePvAntagonistes,
  nouvelleSaisie,
  saisieDepuisCreature,
  SRD,
  universDe,
  type SaisieCreature,
  type Univers,
} from "../domaine/univers";
import { Termes } from "./regles";
import { useReglages } from "./reglages";

type Onglet = "chercher" | "rencontre";

type BestiaireComplet = Bestiaire & { univers: Univers[] };

/** Le Bestiaire, dans le Grimoire : chercher une créature ou en faire surgir une. */
export function EcranBestiaire({
  depart = "chercher",
  jeton = 0,
}: {
  depart?: Onglet;
  jeton?: number;
}) {
  const [b, setB] = useState<BestiaireComplet>();
  const [onglet, setOnglet] = useState<Onglet>(depart);
  const [fiche, setFiche] = useState<Creature>();
  const [edition, setEdition] = useState<{
    id?: string;
    saisie?: SaisieCreature;
    univers?: string;
  }>();
  const [gestion, setGestion] = useState(false);
  const [effacer, setEffacer] = useState(false);
  // Les antagonistes : une fiche de héros ouverte, ou en cours de saisie.
  const [antagoniste, setAntagoniste] = useState<
    | { type: "fiche"; id: string }
    | { type: "edition"; h: Heros; etape: Etape; creation: boolean }
  >();

  // Ouvrir une fiche garde la liste derrière elle, et l'endroit où l'on était (4.2) : au retour,
  // on retrouve sa recherche, son univers, ses sections ouvertes et sa position.
  const defile = useRef(0);
  const ouvrir = (c: Creature) => {
    defile.current = window.scrollY;
    setEffacer(false);
    setFiche(c);
    window.scrollTo(0, 0);
  };
  const aRestaurer = useRef<number | undefined>(undefined);
  const fermer = () => {
    aRestaurer.current = defile.current;
    setFiche(undefined);
  };
  // Une fois la liste revenue à l'écran, on retourne là où l'on était.
  useEffect(() => {
    if (fiche || aRestaurer.current === undefined) return;
    const y = aRestaurer.current;
    aRestaurer.current = undefined;
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [fiche]);

  const relire = () => chargerBestiaireComplet(base).then(setB);
  useEffect(() => {
    relire();
  }, []);
  // Un tap sur le badge Bestiaire ramène au générateur, même si une fiche était ouverte.
  useEffect(() => {
    setOnglet(depart);
    setFiche(undefined);
    setAntagoniste(undefined);
  }, [jeton]);

  if (!b) return <p class="contexte">Ouverture du bestiaire…</p>;

  // libre : défini quand le combat est vide (choix « combat de quête » ou « combat libre »).
  const engager = (c: Creature, n: number, libre?: boolean) => {
    setFiche(undefined);
    if (libre !== undefined) choisirCombatLibre(libre);
    void engagerCreature(c, n);
  };

  if (antagoniste?.type === "edition") {
    return (
      <Edition
        initial={antagoniste.h}
        etape={antagoniste.etape}
        creation={antagoniste.creation}
        onFini={(h) =>
          setAntagoniste(h ? { type: "fiche", id: h.id } : undefined)
        }
      />
    );
  }
  if (antagoniste?.type === "fiche") {
    return (
      <FicheHeros
        key={antagoniste.id}
        id={antagoniste.id}
        onModifier={(h, etape) =>
          setAntagoniste({ type: "edition", h, etape, creation: false })
        }
        onRetour={() => setAntagoniste(undefined)}
      />
    );
  }

  if (edition) {
    return (
      <EditionCreature
        {...(edition.id ? { id: edition.id } : {})}
        {...(edition.saisie ? { initiale: edition.saisie } : {})}
        {...(edition.univers ? { universDepart: edition.univers } : {})}
        onFini={async (id) => {
          setEdition(undefined);
          const nb = await chargerBestiaireComplet(base);
          setB(nb);
          setFiche(id ? nb.parId.get(id) : fiche && nb.parId.get(fiche.id));
          signalerBestiaire();
        }}
      />
    );
  }
  if (gestion) {
    return (
      <GestionUnivers
        creatures={b.creatures}
        onRetour={() => setGestion(false)}
        onChange={() => (relire(), signalerBestiaire())}
      />
    );
  }

  let vueFiche: preact.JSX.Element | null = null;
  if (fiche) {
    const u = b.univers.find((x) => x.id === universDe(fiche));
    vueFiche = (
      <>
        <FicheCreature
          c={fiche}
          univers={u}
          onRetour={fermer}
          onCombattre={(n, libre) => engager(fiche, n, libre)}
        />
        {estAntagonisteCreature(fiche) && <PvAntagoniste c={fiche} />}
        {!estAntagonisteCreature(fiche) && (
          <Bouton
            discret
            onClick={() =>
              setEdition({
                saisie: {
                  ...saisieDepuisCreature(
                    fiche,
                    estPerso(fiche) ? fiche.universId : "",
                  ),
                  antagoniste: true,
                },
              })
            }
          >
            En faire un antagoniste
          </Bouton>
        )}
        {estPerso(fiche) && (
          <div class="rangee">
            <Bouton
              discret
              onClick={() => setEdition({ id: fiche.id, saisie: fiche.saisie })}
            >
              Modifier
            </Bouton>
            {effacer ? (
              <Bouton
                onClick={async () => {
                  await effacerCreature(base, fiche.id);
                  setEffacer(false);
                  setFiche(undefined);
                  relire();
                  signalerBestiaire();
                }}
              >
                Oui, l'effacer
              </Bouton>
            ) : (
              <Bouton discret onClick={() => setEffacer(true)}>
                Effacer
              </Bouton>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {vueFiche}
      <div hidden={!!fiche}>
        <div class="grille-choix">
          {(["chercher", "rencontre"] as const).map((o) => (
            <button
              key={o}
              class={o === onglet ? "choix actif" : "choix"}
              onClick={() => setOnglet(o)}
            >
              {{ chercher: "chercher", rencontre: "rencontre" }[o]}
            </button>
          ))}
        </div>
        {onglet === "chercher" && (
          <Recherche
            b={b}
            onOuvrir={ouvrir}
            onOuvrirAntagoniste={(id) => setAntagoniste({ type: "fiche", id })}
            onAjouter={(univers) => setEdition(univers ? { univers } : {})}
            onAjouterAntagoniste={(univers) =>
              setAntagoniste({
                type: "edition",
                h: creerAntagoniste(univers),
                etape: "identite",
                creation: true,
              })
            }
            onAjouterAntagonisteCreature={(univers) =>
              setEdition({
                saisie: { ...nouvelleSaisie(univers ?? ""), antagoniste: true },
              })
            }
            onGerer={() => setGestion(true)}
          />
        )}
        {onglet === "rencontre" && (
          <Generateur b={b} onOuvrir={ouvrir} onCombattre={engager} />
        )}
      </div>
      <p class="attribution">{b.attribution}</p>
    </>
  );
}

// Les autres écrans qui lisent le Bestiaire (Combat, badge Combat) se relisent quand il change.
const ecouteursBestiaire = new Set<() => void>();
export function signalerBestiaire() {
  for (const f of ecouteursBestiaire) f();
}
export function surModifBestiaire(f: () => void) {
  ecouteursBestiaire.add(f);
  return () => {
    ecouteursBestiaire.delete(f);
  };
}

// ---------------------------------------------------------------- recherche

const FP_PALIERS: [string, number, number][] = [
  ["tous", 0, 30],
  ["0 à ½", 0, 0.5],
  ["1 à 4", 1, 4],
  ["5 à 10", 5, 10],
  ["11 à 16", 11, 16],
  ["17 et plus", 17, 30],
];

function Recherche({
  b,
  onOuvrir,
  onOuvrirAntagoniste,
  onAjouter,
  onAjouterAntagoniste,
  onAjouterAntagonisteCreature,
  onGerer,
}: {
  b: BestiaireComplet;
  onOuvrir: (c: Creature) => void;
  onOuvrirAntagoniste: (id: string) => void;
  onAjouter: (universId?: string) => void;
  onAjouterAntagoniste: (universId: string) => void;
  onAjouterAntagonisteCreature: (universId?: string) => void;
  onGerer: () => void;
}) {
  const photos = useAvecPortrait();
  const [antagonistes, setAntagonistes] = useState<Heros[]>([]);
  const [ajout, setAjout] = useState(false);
  const [formeAntagoniste, setFormeAntagoniste] = useState(false);
  const [tirage, setTirage] = useState(false);
  useEffect(() => {
    const lire = () => listerAntagonistes(base).then(setAntagonistes);
    lire();
    return surModifHeros(lire);
  }, []);
  const [texte, setTexte] = useState("");
  // L'univers choisi est retenu : le Bestiaire se rouvre dessus (4.2).
  const [univers, choisirUnivers] = useState(() => {
    const u = lireMemoire(CLE_UNIVERS) ?? "";
    return b.univers.some((x) => x.id === u) ? u : "";
  });
  const setUnivers = (u: string) => {
    choisirUnivers(u);
    ecrireMemoire(CLE_UNIVERS, u);
  };
  // Les sections par lettre : toutes fermées au départ, et celles qu'on ouvre le restent.
  const [ouvertes, setOuvertes] = useState<Set<string>>(
    () => new Set(JSON.parse(lireMemoire(CLE_SECTIONS) ?? "[]") as string[]),
  );
  const basculer = (l: string) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      ecrireMemoire(CLE_SECTIONS, JSON.stringify([...n]));
      return n;
    });
  const [fp, setFp] = useState(0);
  const [type, setType] = useState("");
  const [taille, setTaille] = useState("");
  const [deja, setDeja] = useState<Set<string>>();
  const [seulementDeja, setSeulementDeja] = useState(false);
  useEffect(() => {
    creaturesAffrontees(base).then(setDeja);
  }, []);
  const types = useMemo(() => typesPresents(b.creatures), [b]);
  const [, min, max] = FP_PALIERS[fp]!;
  const couleurs = new Map(b.univers.map((u) => [u.id, u.couleur]));
  const liste = chercher(
    univers ? b.creatures.filter((c) => universDe(c) === univers) : b.creatures,
    {
      texte,
      fpMin: min,
      fpMax: max,
      ...(type ? { type } : {}),
      ...(taille ? { taille } : {}),
      ...(seulementDeja && deja ? { ids: deja } : {}),
    },
  );
  // Les antagonistes-créatures (2.4) rejoignent les antagonistes, au-dessus des créatures.
  const antaCreatures = liste.filter(estAntagonisteCreature);
  const creaturesSeules = liste.filter((c) => !estAntagonisteCreature(c));
  const sections = sectionsParLettre(creaturesSeules);
  // Une recherche par le nom, ou une liste courte : tout s'affiche, sans rien à ouvrir.
  const toutOuvert = texte.trim() !== "" || creaturesSeules.length <= 15;
  // Les antagonistes suivent le texte, l'univers et le FP ; les filtres de créature (type, taille…) les écartent.
  const normal = (t: string) =>
    t
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const fpNum = (f: string) =>
    f.includes("/") ? 1 / Number(f.split("/")[1]) : Number(f);
  const leurs =
    type || taille || seulementDeja
      ? []
      : antagonistes.filter(
          (h) =>
            (!univers || h.antagoniste!.universId === univers) &&
            normal(`${h.nom} ${nomClasse(h)} ${h.espece}`).includes(
              normal(texte.trim()),
            ) &&
            fpNum(h.antagoniste!.fp) >= min &&
            fpNum(h.antagoniste!.fp) <= max,
        );

  return (
    <>
      <input
        class="saisie"
        type="search"
        placeholder="Nom, groupe, type…"
        value={texte}
        onInput={(e) => setTexte((e.target as HTMLInputElement).value)}
      />
      <div class="rangee">
        <select
          class="saisie"
          value={fp}
          onChange={(e) => setFp(Number((e.target as HTMLSelectElement).value))}
        >
          {FP_PALIERS.map(([l], i) => (
            <option key={l} value={i}>
              FP {l}
            </option>
          ))}
        </select>
        <select
          class="saisie"
          value={type}
          onChange={(e) => setType((e.target as HTMLSelectElement).value)}
        >
          <option value="">tous les types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div class="rangee">
        <select
          class="saisie"
          value={taille}
          onChange={(e) => setTaille((e.target as HTMLSelectElement).value)}
        >
          <option value="">toutes les tailles</option>
          {TAILLES.map((t) => (
            <option key={t} value={t}>
              {NOMS_TAILLES[t]}
            </option>
          ))}
        </select>
        <label class="case">
          <input
            type="checkbox"
            checked={seulementDeja}
            onChange={(e) =>
              setSeulementDeja((e.target as HTMLInputElement).checked)
            }
          />
          déjà affrontées
        </label>
      </div>
      {b.univers.length > 1 && (
        <div class="univers-filtre">
          <button
            class={!univers ? "puce actif" : "puce"}
            onClick={() => setUnivers("")}
          >
            tous
          </button>
          {b.univers.map((u) => (
            <button
              key={u.id}
              class={univers === u.id ? "puce actif" : "puce"}
              onClick={() => setUnivers(u.id)}
            >
              <Pastille couleur={u.couleur} /> {u.nom}
            </button>
          ))}
        </div>
      )}
      <div class="compte-creatures">
        <p class="contexte">
          {creaturesSeules.length} créature
          {creaturesSeules.length > 1 ? "s" : ""}
        </p>
        <button class="choix" onClick={onGerer}>
          Univers
        </button>
        <button
          class={tirage ? "choix actif ajouter" : "choix ajouter"}
          aria-label="Tirage au hasard"
          aria-expanded={tirage}
          onClick={() => setTirage(!tirage)}
        >
          ⚄︎
        </button>
        <button
          class={ajout ? "choix ajouter" : "choix actif ajouter"}
          aria-label="Ajouter"
          aria-expanded={ajout}
          onClick={() => setAjout(!ajout)}
        >
          {ajout ? "×" : "+"}
        </button>
      </div>
      {tirage && <TirageHasard b={b} onOuvrir={onOuvrir} />}
      {ajout && (
        <div class="grille-choix">
          <button
            class="choix"
            onClick={() =>
              onAjouter(univers && univers !== SRD.id ? univers : undefined)
            }
          >
            <span class="ico" aria-hidden="true">
              ♞︎
            </span>
            Une créature
          </button>
          <button
            class={formeAntagoniste ? "choix actif" : "choix"}
            onClick={() => setFormeAntagoniste(!formeAntagoniste)}
          >
            <span class="ico" aria-hidden="true">
              ⚜︎
            </span>
            Un antagoniste
          </button>
        </div>
      )}
      {ajout && formeAntagoniste && (
        <div class="carte">
          <p class="champ-titre">Un antagoniste, mais lequel ?</p>
          <button
            class="proposition"
            onClick={() =>
              onAjouterAntagoniste(univers || (b.univers.at(-1) ?? SRD).id)
            }
          >
            <span class="proposition-titre">Comme un héros</span>
            <span class="proposition-texte">
              Une race, une classe, un niveau : la sorcière, le chevalier noir.
            </span>
          </button>
          <button
            class="proposition"
            onClick={() =>
              onAjouterAntagonisteCreature(
                univers && univers !== SRD.id ? univers : undefined,
              )
            }
          >
            <span class="proposition-titre">Comme une créature</span>
            <span class="proposition-texte">
              Un profil de monstre, au besoin à partir d’un existant : Smaug,
              d’après le dragon rouge vénérable.
            </span>
          </button>
        </div>
      )}
      {leurs.length + antaCreatures.length > 0 && (
        <>
          <p class="champ-titre">Antagonistes</p>
          <div class="bloc">
            {antaCreatures.map((c) => (
              <button key={c.id} class="ligne" onClick={() => onOuvrir(c)}>
                <Pastille couleur={couleurs.get(universDe(c)) ?? SRD.couleur} />
                <span class="ligne-texte">
                  <span
                    class={
                      photos.has(c.id)
                        ? "ligne-resume avec-portrait"
                        : "ligne-resume"
                    }
                  >
                    <span class="ico" aria-hidden="true">
                      ⚜︎
                    </span>
                    {c.nom}
                  </span>
                  <span class="ligne-joueur">
                    {c.type} · {c.taille}
                  </span>
                </span>
                <span class="ligne-heure">FP {libelleFp(c.fp as Fp)}</span>
              </button>
            ))}
            {leurs.map((h) => (
              <button
                key={h.id}
                class="ligne"
                onClick={() => onOuvrirAntagoniste(h.id)}
              >
                <Pastille
                  couleur={
                    couleurs.get(h.antagoniste!.universId) ?? SRD.couleur
                  }
                />
                <span class="ligne-texte">
                  <span class="ligne-resume">
                    <span class="ico" aria-hidden="true">
                      ⚜︎
                    </span>
                    {h.nom}
                  </span>
                  <span class="ligne-joueur">
                    {[h.espece, `${nomClasse(h)} ${h.niveau}`]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    · CA {calculer(h).ca}
                  </span>
                </span>
                <span class="ligne-heure">
                  FP {libelleFp(h.antagoniste!.fp)}
                </span>
              </button>
            ))}
          </div>
          <p class="champ-titre">Créatures</p>
        </>
      )}
      {sections.map(([lettre, l]) => {
        const ouverte = toutOuvert || ouvertes.has(lettre);
        return (
          <div key={lettre} class="section-lettre">
            <button
              class={ouverte ? "lettre-entete ouverte" : "lettre-entete"}
              aria-expanded={ouverte}
              disabled={toutOuvert}
              onClick={() => basculer(lettre)}
            >
              <span class="lettre">{lettre}</span>
              <span class="lettre-filet" aria-hidden="true" />
              <span class="lettre-compte">{l.length}</span>
              {!toutOuvert && (
                <span class="lettre-chevron" aria-hidden="true">
                  ▸
                </span>
              )}
            </button>
            {ouverte && (
              <div class="bloc">
                {l.map((c) => (
                  <button key={c.id} class="ligne" onClick={() => onOuvrir(c)}>
                    <Pastille
                      couleur={couleurs.get(universDe(c)) ?? SRD.couleur}
                    />
                    <span class="ligne-texte">
                      <span
                        class={
                          photos.has(c.id)
                            ? "ligne-resume avec-portrait"
                            : "ligne-resume"
                        }
                      >
                        {c.nom}
                      </span>
                      <span class="ligne-joueur">
                        {c.type} · {c.taille}
                      </span>
                    </span>
                    <span class="ligne-heure">FP {libelleFp(c.fp as Fp)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

const CLE_UNIVERS = "nfcquest.bestiaire.univers";
const CLE_SECTIONS = "nfcquest.bestiaire.sections";
function lireMemoire(cle: string): string | undefined {
  try {
    return localStorage.getItem(cle) ?? undefined;
  } catch {
    return undefined;
  }
}
function ecrireMemoire(cle: string, v: string) {
  try {
    localStorage.setItem(cle, v);
  } catch {
    /* rien */
  }
}

/** La lettre d'une créature : sa première lettre sans accent ; « # » pour un chiffre ou un signe. */
export function lettreDe(nom: string): string {
  const l = nom
    .trim()
    .replace(/[œŒ]/g, "O")
    .replace(/[æÆ]/g, "A")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(l) ? l : "#";
}

/** Les créatures rangées par lettre, de A à Z, puis « # » (chiffres et signes). */
export function sectionsParLettre<T extends { nom: string }>(
  l: T[],
): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const c of l) {
    const k = lettreDe(c.nom);
    m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m].sort(([a], [b]) =>
    a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b),
  );
}

// ---------------------------------------------------------------- la fiche vivante

function Texte({ texte, libelle }: { texte: string; libelle: string }) {
  const segs = segmenter(texte);
  // L'attaque d'une créature propose ses dégâts, comme celle d'un héros (4.3.1), doublés en cas
  // de coup critique. En combat (5.1.1), seulement si elle atteint la CA d'un héros engagé : le
  // plateau dit qui est touché.
  const degats = degatsDuTexte(segs);
  return (
    <>
      {segs.map((s, i) => {
        switch (s.type) {
          case "texte":
            return (
              <span key={i}>
                <Termes texte={s.t} />
              </span>
            );
          case "toucher":
            return (
              <Jet
                key={i}
                titre={`Lancer l'attaque ${libelle}`}
                onJet={async () =>
                  jeterAttaque(
                    libelle,
                    s.mod,
                    degats,
                    await (await import("./melee")).ciblesDuCombat(),
                  )
                }
              >
                {s.t}
              </Jet>
            );
          case "degats":
            return (
              <Jet
                key={i}
                titre={`Lancer les dégâts ${s.formule}`}
                onJet={() => jeterFormule(`${libelle} : dégâts`, s.formule)}
              >
                {s.t}
              </Jet>
            );
          case "recharge":
            return (
              <Jet
                key={i}
                titre="Lancer la recharge"
                onJet={() => jeterRecharge(libelle, s.min)}
              >
                {s.t}
              </Jet>
            );
        }
      })}
    </>
  );
}

/** « Histoire +12, Perception +10 » : chaque bonus se lance. */
function ListeBonus({ texte, nom }: { texte: string; nom: string }) {
  const morceaux = texte.split(/(,\s*)/);
  return (
    <>
      {morceaux.map((m, i) => {
        const x = /^(.+?)\s*([+−-]\d+)$/.exec(m.trim());
        if (!x) return <span key={i}>{m}</span>;
        const mod = Number(x[2]!.replace("−", "-"));
        return (
          <span key={i}>
            {x[1]}{" "}
            <Jet
              titre={`Test de ${x[1]}`}
              onJet={() => jeterD20(`${nom} : ${x[1]}`, mod)}
            >
              {x[2]}
            </Jet>
          </span>
        );
      })}
    </>
  );
}

export function FicheCreature({
  c,
  onRetour,
  onCombattre,
  retour = "Retour",
  univers,
}: {
  c: Creature;
  onRetour: () => void;
  onCombattre?: (n: number, libre?: boolean) => void;
  retour?: string;
  univers?: Univers | undefined;
}) {
  const enCours = useCombat().length > 0;
  const repliee = useReglages().ficheRepliee;
  // L'univers de la créature, SRD compris (4.0.2) : toutes les fiches ont la même ligne, d'où
  // qu'on les ouvre (Bestiaire, Questadex, Donjon, Combat).
  const [universLu, setUniversLu] = useState<Univers>();
  useEffect(() => {
    if (univers || universDe(c) === SRD.id) return;
    void base.univers.get(universDe(c)).then(setUniversLu);
  }, [c.id, univers]);
  const ficheUnivers = univers ?? (universDe(c) === SRD.id ? SRD : universLu);
  const [n, setN] = useState(1);
  const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);
  return (
    <section class="ecran fiche">
      <div class="fiche-tete">
        <div class="fiche-tete-texte">
          <h1
            class={`rang-${categorieCreature(c)}`}
            title={`Catégorie : ${CATEGORIES[categorieCreature(c)]}`}
          >
            {c.nom}
          </h1>
          <p class="fiche-type">
            {c.type} de taille {c.taille}, {c.alignement}
          </p>
          {ficheUnivers && (
            <p class="fiche-univers">
              <Pastille couleur={ficheUnivers.couleur} /> {ficheUnivers.nom}
            </p>
          )}
        </div>
        <PortraitCreature creatureId={c.id} nom={c.nom} />
      </div>
      <div class="fiche-bloc">
        <p>
          <strong>CA</strong> {c.ca}
          <span class="fiche-sep" />
          <strong>Initiative</strong>{" "}
          <Jet
            titre="Lancer l'initiative"
            onJet={() => jeterD20(`${c.nom} : initiative`, c.initiative.mod)}
          >
            {signe(c.initiative.mod)}
          </Jet>{" "}
          ({c.initiative.score})
        </p>
        <p>
          <strong>Pv</strong> {c.pv.moyenne}
          {c.pv.formule && (
            <>
              {" ("}
              <Jet
                titre="Tirer les points de vie"
                onJet={() =>
                  jeterFormule(`${c.nom} : points de vie`, c.pv.formule!)
                }
              >
                {c.pv.formule}
              </Jet>
              {")"}
            </>
          )}
        </p>
        <p>
          <strong>Vitesse</strong> {c.vitesse}
        </p>
      </div>
      <table class="caracs">
        <thead>
          <tr>
            <th />
            <th />
            <th>mod</th>
            <th>JS</th>
          </tr>
        </thead>
        <tbody>
          {CARACS.map((k) => (
            <tr key={k}>
              <th>{NOMS_CARACS[k]}</th>
              <td>{c.carac[k].valeur}</td>
              <td>
                <Jet
                  titre={`Test de ${NOMS_CARACS_LONGS[k]}`}
                  onJet={() =>
                    jeterD20(
                      `${c.nom} : ${NOMS_CARACS_LONGS[k]}`,
                      c.carac[k].mod,
                    )
                  }
                >
                  {signe(c.carac[k].mod)}
                </Jet>
              </td>
              <td>
                <Jet
                  titre={`Jet de sauvegarde de ${NOMS_CARACS_LONGS[k]}`}
                  onJet={() =>
                    jeterD20(
                      `${c.nom} : JS ${NOMS_CARACS_LONGS[k]}`,
                      c.carac[k].js,
                    )
                  }
                >
                  {signe(c.carac[k].js)}
                </Jet>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div class="fiche-bloc">
        {c.competences && (
          <p>
            <strong>Compétences</strong>{" "}
            <ListeBonus texte={c.competences} nom={c.nom} />
          </p>
        )}
        {c.vulnerabilites && (
          <p>
            <strong>Vulnérabilités</strong> {c.vulnerabilites}
          </p>
        )}
        {c.resistances && (
          <p>
            <strong>Résistances</strong> {c.resistances}
          </p>
        )}
        {c.immunites && (
          <p>
            <strong>Immunités</strong> {c.immunites}
          </p>
        )}
        {c.equipement && (
          <p>
            <strong>Équipement</strong> {c.equipement}
          </p>
        )}
        {c.sens && (
          <p>
            <strong>Sens</strong> {c.sens}
          </p>
        )}
        {c.langues && (
          <p>
            <strong>Langues</strong> {c.langues}
          </p>
        )}
        <p>
          <strong>FP</strong> {c.fpTexte}
        </p>
      </div>
      {c.sections.map((s) => (
        <details
          key={s.titre}
          class="fiche-section"
          open={
            !repliee &&
            (s.titre !== "Actions Légendaires" || c.sections.length < 4)
          }
        >
          <summary>{s.titre}</summary>
          {s.intro && <p class="fiche-intro">{s.intro}</p>}
          {s.entrees.map((e) => (
            <p key={e.nom} class="fiche-entree">
              <strong>
                <em>{e.nom}.</em>
              </strong>{" "}
              <Texte texte={e.texte} libelle={`${c.nom} : ${e.nom}`} />
            </p>
          ))}
        </details>
      ))}
      <p class="contexte">
        Touche un nombre souligné pour le lancer. SRD 5.2.1, p. {c.page}.
      </p>
      {onCombattre && (
        <div class="combattre">
          <div class="compteur">
            <button
              class="choix"
              onClick={() => setN((x) => Math.max(1, x - 1))}
              aria-label="Un de moins"
            >
              −
            </button>
            <span>{n}</span>
            <button
              class="choix"
              onClick={() => setN((x) => x + 1)}
              aria-label="Un de plus"
            >
              +
            </button>
          </div>
          {enCours ? (
            <Bouton icone="combat" onClick={() => onCombattre(n)}>
              Rejoindre le combat
            </Bouton>
          ) : (
            <div class="combattre-modes">
              <Bouton icone="combat" onClick={() => onCombattre(n, false)}>
                Combat de quête
              </Bouton>
              <Bouton
                discret
                icone="relancer"
                onClick={() => onCombattre(n, true)}
              >
                Combat libre
              </Bouton>
            </div>
          )}
        </div>
      )}
      <Bouton discret onClick={onRetour}>
        {retour}
      </Bouton>
    </section>
  );
}

// ---------------------------------------------------------------- générateur

function Generateur({
  b,
  onOuvrir,
  onCombattre,
}: {
  b: Bestiaire;
  onOuvrir: (c: Creature) => void;
  onCombattre: (c: Creature, n: number) => void;
}) {
  const [ctx, setCtx] = useState<ContexteBestiaire & { ou: string }>();
  const [vue, setVue] = useState<
    | { type: "base" }
    | { type: "liste"; l: Rencontre[] }
    | { type: "signe"; r: Rencontre }
    | { type: "revele"; r: Rencontre }
    | { type: "personne" }
  >({ type: "base" });

  useEffect(() => {
    (async () => {
      const c = await contexteRencontre(base);
      const { journee } = await lireEtat(base);
      const niveaux = await niveauxCompagnie(base);
      const ou = c.lieu
        ? `${c.lieu.nom} (${nomTypeLieu(c.lieu.type)})`
        : c.terrain
          ? `en chemin, ${nomTerrain(c.terrain)}`
          : "partout";
      setCtx({
        niveaux,
        ou,
        ...(c.typeLieu ? { typeLieu: c.typeLieu } : {}),
        ...(c.terrain ? { terrain: c.terrain } : {}),
        ...(journee ? { moment: journee.moment } : {}),
      });
    })();
  }, []);
  if (!ctx) return null;

  const carte = (r: Rencontre) => (
    <div class="carte rencontre-b" key={r.creature.id + r.nombre}>
      <p class="meteo-titre">
        {r.nombre > 1 ? `${r.nombre} × ` : ""}
        {r.creature.nom}
      </p>
      <p class="contexte">
        FP {libelleFp(r.creature.fp as Fp)} · {r.xp} PX · difficulté{" "}
        {NOMS_DIFFICULTES[r.difficulte]}
      </p>
      <div class="rangee">
        <Bouton discret onClick={() => onOuvrir(r.creature)}>
          Voir la fiche
        </Bouton>
        <Bouton onClick={() => onCombattre(r.creature, r.nombre)}>
          Combattre
        </Bouton>
      </div>
    </div>
  );

  return (
    <>
      <p class="contexte">
        {ctx.ou}
        {ctx.moment ? ` · ${NOMS_MOMENTS[ctx.moment]}` : ""} ·{" "}
        {ctx.niveaux.length > 1
          ? `Compagnie de ${ctx.niveaux.length} (niveaux ${ctx.niveaux.join(", ")})`
          : `héros de niveau ${ctx.niveaux[0]}`}
      </p>
      {vue.type === "base" && (
        <div class="rangee">
          <Bouton
            discret
            onClick={() =>
              setVue({
                type: "liste",
                l: proposerRencontres(b, ctx, Math.random),
              })
            }
          >
            3 propositions
          </Bouton>
          <Bouton
            discret
            onClick={() => {
              const r = surpriseRencontre(b, ctx, Math.random);
              setVue(r ? { type: "signe", r } : { type: "personne" });
            }}
          >
            Surprise
          </Bouton>
        </div>
      )}
      {vue.type === "liste" && (
        <>
          {vue.l.map((r) => (
            <div key={r.difficulte}>
              <h3>Difficulté {NOMS_DIFFICULTES[r.difficulte]}</h3>
              {carte(r)}
            </div>
          ))}
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            Autre chose
          </Bouton>
        </>
      )}
      {vue.type === "signe" && (
        <div class="carte">
          <p class="presage">{vue.r.signe}</p>
          <div class="rangee">
            <Bouton onClick={() => setVue({ type: "revele", r: vue.r })}>
              S'approcher
            </Bouton>
            <Bouton discret onClick={() => setVue({ type: "base" })}>
              S'éloigner
            </Bouton>
          </div>
        </div>
      )}
      {vue.type === "revele" && (
        <>
          {carte(vue.r)}
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            Autre chose
          </Bouton>
        </>
      )}
      {vue.type === "personne" && (
        <>
          <p class="presage">Rien ne rôde ici à ta mesure.</p>
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            Retour
          </Bouton>
        </>
      )}
      <p class="contexte">
        Difficulté selon le budget de PX de 2024, additionné pour chaque héros (
        {DIFFICULTES.map((d) => NOMS_DIFFICULTES[d]).join(", ")}).
      </p>
    </>
  );
}

/** Le tirage au hasard : un FP, les univers voulus (le SRD seul par défaut), et le dé décide. */
function TirageHasard({
  b,
  onOuvrir,
}: {
  b: BestiaireComplet;
  onOuvrir: (c: Creature) => void;
}) {
  const [fp, setFp] = useState("1");
  const [univers, setUnivers] = useState<string[]>([SRD.id]);
  const [sortie, setSortie] = useState<Creature | null>();
  const tirer = () =>
    setSortie(tirerCreature(b.creatures, fp, univers, sortie?.id) ?? null);
  return (
    <div class="carte tirage">
      <label class="champ">
        Facteur de puissance
        <select
          class="saisie"
          value={fp}
          onChange={(e) => (
            setFp((e.target as HTMLSelectElement).value),
            setSortie(undefined)
          )}
        >
          <option value="">Tous les FP</option>
          {FPS.map((f) => (
            <option key={f} value={f}>
              FP {libelleFp(f)}
            </option>
          ))}
        </select>
      </label>
      <p class="champ-titre">Univers</p>
      {b.univers.map((u) => (
        <label key={u.id} class="case">
          <input
            type="checkbox"
            checked={univers.includes(u.id)}
            onChange={(e) => {
              const oui = (e.target as HTMLInputElement).checked;
              setUnivers((l) =>
                oui ? [...l, u.id] : l.filter((x) => x !== u.id),
              );
              setSortie(undefined);
            }}
          />
          <Pastille couleur={u.couleur} /> {u.nom}
        </label>
      ))}
      <Bouton icone="des" desactive={!univers.length} onClick={tirer}>
        {sortie ? "Relancer" : "Tirer au hasard"}
      </Bouton>
      {sortie === null && (
        <p class="contexte">Aucune créature de ce FP dans ces univers.</p>
      )}
      {sortie && (
        <button class="ligne tirage-sortie" onClick={() => onOuvrir(sortie)}>
          <span class="ligne-texte">
            <span class="ligne-resume">⚄︎ {sortie.nom}</span>
            <span class="ligne-joueur">
              {sortie.type}, {sortie.taille} · touche pour la fiche et le combat
            </span>
          </span>
          <span class="ligne-heure">FP {libelleFp(sortie.fp as Fp)}</span>
        </button>
      )}
    </div>
  );
}

/** Un antagoniste-créature : ses PV d'aujourd'hui, gardés d'un combat à l'autre. */
function PvAntagoniste({ c }: { c: Creature }) {
  const [pv, setPv] = useState<number>();
  const relire = () =>
    void lirePvAntagonistes(base).then((t) => setPv(t[c.id] ?? c.pv.moyenne));
  useEffect(relire, [c.id]);
  if (pv === undefined) return null;
  return (
    <div class="carte pv-antagoniste">
      <p>
        <strong>Antagoniste</strong> · {pv} / {c.pv.moyenne} PV
        {pv <= 0 ? " · vaincu" : pv < c.pv.moyenne ? " · blessé" : ""}
      </p>
      <p class="contexte">
        Il garde ses blessures d’un combat à l’autre, et n’est jamais tiré au
        hasard.
      </p>
      {pv < c.pv.moyenne && (
        <Bouton
          discret
          onClick={async () => {
            await ecrirePvAntagoniste(base, c.id, undefined);
            relire();
          }}
        >
          Il s’est remis : PV au maximum
        </Bouton>
      )}
    </div>
  );
}
