// Bestiaire : le Monster Manual de poche (SRD 5.2.1), ses fiches vivantes, le générateur et le mode combat.
import { caracCourt, caracLong } from "../domaine/intitules";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { allerA } from "./navigation";
import {
  CARACS,
  chercher,
  DIFFICULTES,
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
  nomAlignement,
  nomSection,
  nomTypeCreature,
  tailleCourte,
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
import { calculer, type Heros, nomClasse, nomEspece } from "../domaine/heros";
import { nomTypeLieu } from "../domaine/lieux";
import { NOMS_MOMENTS } from "../domaine/types";
import { nomTerrain } from "../domaine/voyage";
import { base } from "../donnees/base";
import { Bouton } from "./commun";
import { langue, t, tp } from "../i18n";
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
import { NotesFiche } from "./notes";
import { defilerA, hauteurDefilee } from "./grimoireOuvert";

type Onglet = "chercher" | "rencontre";

type BestiaireComplet = Bestiaire & { univers: Univers[] };

/** Le Bestiaire, dans le Grimoire : chercher une créature ou en faire surgir une. */
export function EcranBestiaire({
  depart = "chercher",
  jeton = 0,
  ficheId,
  antagonisteId,
}: {
  depart?: Onglet;
  jeton?: number;
  /** 6.54 : une fiche demandée par les Stats ; son retour y ramène. */
  ficheId?: string | undefined;
  antagonisteId?: string | undefined;
}) {
  const depuisStats = useRef(false);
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
    defile.current = hauteurDefilee('grimoire');
    setEffacer(false);
    setFiche(c);
    defilerA('grimoire', 0);
  };
  const aRestaurer = useRef<number | undefined>(undefined);
  const fermer = () => {
    aRestaurer.current = defile.current;
    setFiche(undefined);
    if (depuisStats.current) {
      depuisStats.current = false;
      allerA({ onglet: "des", desVue: "stats" });
    }
  };
  // Une fois la liste revenue à l'écran, on retourne là où l'on était.
  useEffect(() => {
    if (fiche || aRestaurer.current === undefined) return;
    const y = aRestaurer.current;
    aRestaurer.current = undefined;
    defilerA('grimoire', y);
    requestAnimationFrame(() => defilerA('grimoire', y));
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
    depuisStats.current = Boolean(ficheId || antagonisteId);
    if (antagonisteId) setAntagoniste({ type: "fiche", id: antagonisteId });
  }, [jeton]);
  // La fiche demandée par les Stats s'ouvre dès que le Bestiaire est chargé.
  useEffect(() => {
    if (!b || !ficheId || !depuisStats.current) return;
    const c = b.parId.get(ficheId);
    if (c) setFiche(c);
  }, [b, jeton]);

  if (!b) return <p class="contexte">{t("bestiaire.ouverture")}</p>;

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
        onRetour={() => {
          setAntagoniste(undefined);
          if (depuisStats.current) {
            depuisStats.current = false;
            allerA({ onglet: "des", desVue: "stats" });
          }
        }}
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
            {t("bestiaire.enFaireAntagoniste")}
          </Bouton>
        )}
        {estPerso(fiche) && (
          <div class="rangee">
            <Bouton
              discret
              onClick={() => setEdition({ id: fiche.id, saisie: fiche.saisie })}
            >
              {t("bestiaire.modifier")}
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
                {t("bestiaire.ouiEffacer")}
              </Bouton>
            ) : (
              <Bouton discret onClick={() => setEffacer(true)}>
                {t("bestiaire.effacer")}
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
              {t(`bestiaire.onglet.${o}`)}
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
  ["0-½", 0, 0.5],
  ["1-4", 1, 4],
  ["5-10", 5, 10],
  ["11-16", 11, 16],
  ["17+", 17, 30],
];

/** Le libellé d'un palier de FP : « tous », « 1 à 4 », « 17 et plus ». */
function palier(l: string): string {
  if (l === "tous") return t("bestiaire.fpTous");
  if (l === "17+") return t("bestiaire.fp17");
  const [a, b] = l.split("-");
  return t("bestiaire.fpDe", { a: a!, b: b! });
}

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
  const antaOuverte = texte.trim() !== "" || ouvertes.has(SECTION_ANTAGONISTES);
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
        placeholder={t("bestiaire.nomGroupe")}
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
              {t("bestiaire.fpN", { fp: palier(l) })}
            </option>
          ))}
        </select>
        <select
          class="saisie"
          value={type}
          onChange={(e) => setType((e.target as HTMLSelectElement).value)}
        >
          <option value="">{t("bestiaire.tousTypes")}</option>
          {types.map((x) => (
            <option key={x} value={x}>
              {nomTypeCreature(x)}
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
          <option value="">{t("bestiaire.toutesTailles")}</option>
          {TAILLES.map((x) => (
            <option key={x} value={x}>
              {NOMS_TAILLES[x]}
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
          {t("bestiaire.dejaAffrontees")}
        </label>
      </div>
      {b.univers.length > 1 && (
        <div class="univers-filtre">
          <button
            class={!univers ? "puce actif" : "puce"}
            onClick={() => setUnivers("")}
          >
            {t("bestiaire.tous")}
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
          {tp("bestiaire.compte", creaturesSeules.length)}
        </p>
        <button class="choix" onClick={onGerer}>
          {t("bestiaire.univers")}
        </button>
        <button
          class={tirage ? "choix actif ajouter" : "choix ajouter"}
          aria-label={t("bestiaire.tirage")}
          aria-expanded={tirage}
          onClick={() => setTirage(!tirage)}
        >
          ⚄︎
        </button>
        <button
          class={ajout ? "choix ajouter" : "choix actif ajouter"}
          aria-label={t("bestiaire.ajouter")}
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
            {t("bestiaire.uneCreature")}
          </button>
          <button
            class={formeAntagoniste ? "choix actif" : "choix"}
            onClick={() => setFormeAntagoniste(!formeAntagoniste)}
          >
            <span class="ico" aria-hidden="true">
              ⚜︎
            </span>
            {t("bestiaire.unAntagoniste")}
          </button>
        </div>
      )}
      {ajout && formeAntagoniste && (
        <div class="carte">
          <p class="champ-titre">{t("bestiaire.lequel")}</p>
          <button
            class="proposition"
            onClick={() =>
              onAjouterAntagoniste(univers || (b.univers.at(-1) ?? SRD).id)
            }
          >
            <span class="proposition-titre">{t("bestiaire.commeHeros")}</span>
            <span class="proposition-texte">{t("bestiaire.commeHerosAide")}</span>
          </button>
          <button
            class="proposition"
            onClick={() =>
              onAjouterAntagonisteCreature(
                univers && univers !== SRD.id ? univers : undefined,
              )
            }
          >
            <span class="proposition-titre">{t("bestiaire.commeCreature")}</span>
            <span class="proposition-texte">{t("bestiaire.commeCreatureAide")}</span>
          </button>
        </div>
      )}
      {leurs.length + antaCreatures.length > 0 && (
        <>
          {/* 6.49 : les antagonistes dans une section qui se déplie, fermée d'abord, comme les lettres ;
              ouverte d'office quand on cherche un nom. */}
          <button
            class={antaOuverte ? "lettre-entete antagonistes-entete ouverte" : "lettre-entete antagonistes-entete"}
            aria-expanded={antaOuverte}
            disabled={texte.trim() !== ""}
            onClick={() => basculer(SECTION_ANTAGONISTES)}
          >
            <span class="lettre" aria-hidden="true">
              ⚜︎
            </span>
            <span class="antagonistes-titre">{t("bestiaire.antagonistes")}</span>
            <span class="lettre-filet" aria-hidden="true" />
            <span class="lettre-compte">{leurs.length + antaCreatures.length}</span>
            {texte.trim() === "" && (
              <span class="lettre-chevron" aria-hidden="true">
                ▸
              </span>
            )}
          </button>
          {antaOuverte &&
            // 6.54 : par lettres, comme les créatures : héros et créatures antagonistes mêlés, de A à Z.
            sectionsParLettre([
              ...antaCreatures.map((c) => ({ nom: c.nom, c })),
              ...leurs.map((h) => ({ nom: h.nom, h })),
            ].sort((x, y) => x.nom.localeCompare(y.nom))).map(([lettre, l]) => {
              const cle = `${SECTION_ANTAGONISTES}${lettre}`;
              const tout = texte.trim() !== "" || leurs.length + antaCreatures.length <= 15;
              const ouverte = tout || ouvertes.has(cle);
              return (
                <div key={cle} class="section-lettre section-anta">
                  <button
                    class={ouverte ? "lettre-entete ouverte" : "lettre-entete"}
                    aria-expanded={ouverte}
                    disabled={tout}
                    onClick={() => basculer(cle)}
                  >
                    <span class="lettre">{lettre}</span>
                    <span class="lettre-filet" aria-hidden="true" />
                    <span class="lettre-compte">{l.length}</span>
                    {!tout && (
                      <span class="lettre-chevron" aria-hidden="true">
                        ▸
                      </span>
                    )}
                  </button>
                  {ouverte && (
                    <div class="bloc">
                      {l.map((x) =>
                        "c" in x ? (
                          <button key={x.c.id} class="ligne" onClick={() => onOuvrir(x.c)}>
                            <Pastille couleur={couleurs.get(universDe(x.c)) ?? SRD.couleur} />
                            <span class="ligne-texte">
                              <span class={photos.has(x.c.id) ? "ligne-resume avec-portrait" : "ligne-resume"}>
                                <span class="ico" aria-hidden="true">
                                  ⚜︎
                                </span>
                                {x.c.nom}
                              </span>
                              <span class="ligne-joueur">
                                {nomTypeCreature(x.c.type)} · {tailleCourte(x.c.taille)}
                              </span>
                            </span>
                            <span class="ligne-heure">{t("bestiaire.fpN", { fp: libelleFp(x.c.fp as Fp) })}</span>
                          </button>
                        ) : (
                          <button key={x.h.id} class="ligne" onClick={() => onOuvrirAntagoniste(x.h.id)}>
                            <Pastille couleur={couleurs.get(x.h.antagoniste!.universId) ?? SRD.couleur} />
                            <span class="ligne-texte">
                              <span class="ligne-resume">
                                <span class="ico" aria-hidden="true">
                                  ⚜︎
                                </span>
                                {x.h.nom}
                              </span>
                              <span class="ligne-joueur">
                                {[nomEspece(x.h.espece, x.h.genre), `${nomClasse(x.h)} ${x.h.niveau}`].filter(Boolean).join(" · ")}{" "}
                                {t("bestiaire.ca", { ca: calculer(x.h).ca })}
                              </span>
                            </span>
                            <span class="ligne-heure">{t("bestiaire.fpN", { fp: libelleFp(x.h.antagoniste!.fp) })}</span>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          <p class="champ-titre">{t("bestiaire.creatures")}</p>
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
                        {nomTypeCreature(c.type)} · {tailleCourte(c.taille)}
                      </span>
                    </span>
                    <span class="ligne-heure">{t("bestiaire.fpN", { fp: libelleFp(c.fp as Fp) })}</span>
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
/** 6.49 : la section des antagonistes, rangée avec les lettres ouvertes. */
const SECTION_ANTAGONISTES = "⚜";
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
                titre={t("bestiaire.lancerAttaque", { libelle })}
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
                titre={t("bestiaire.lancerDegats", { f: s.formule })}
                onJet={() => jeterFormule(t("jet.degats", { libelle }), s.formule)}
              >
                {s.t}
              </Jet>
            );
          case "recharge":
            return (
              <Jet
                key={i}
                titre={t("bestiaire.lancerRecharge")}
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
              titre={t("jet.test", { carac: x[1]! })}
              onJet={() => jeterD20(t("jet.caracDe", { nom, carac: x[1]! }), mod)}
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
  retour,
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
            title={t("bestiaire.categorie", { c: CATEGORIES[categorieCreature(c)] })}
          >
            {c.nom}
          </h1>
          <p class="fiche-type">
            {c.typeTexte ??
              t("bestiaire.typeTaille", {
                type: nomTypeCreature(c.type),
                // En français, la lettre de la taille, comme avant ; ailleurs, son nom (Large, Grande).
                taille: langue() === "fr" ? c.taille : c.taille.split(/\s+ou\s+/).map((x) => NOMS_TAILLES[x] ?? x).join(t("bestiaire.ouTaille")),
                alignement: nomAlignement(c.alignement),
              })}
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
          <strong>{t("sort.ca")}</strong> {c.ca}
          <span class="fiche-sep" />
          <strong>{t("bestiaire.initiative")}</strong>{" "}
          <Jet
            titre={t("bestiaire.lancerInitiative")}
            onJet={() => jeterD20(t("bestiaire.jetInitiative", { nom: c.nom }), c.initiative.mod)}
          >
            {signe(c.initiative.mod)}
          </Jet>{" "}
          ({c.initiative.score})
        </p>
        <p>
          <strong>{t("sort.pv")}</strong> {c.pv.moyenne}
          {c.pv.formule && (
            <>
              {" ("}
              <Jet
                titre={t("bestiaire.tirerPv")}
                onJet={() =>
                  jeterFormule(t("bestiaire.jetPv", { nom: c.nom }), c.pv.formule!)
                }
              >
                {c.pv.formule}
              </Jet>
              {")"}
            </>
          )}
        </p>
        <p>
          <strong>{t("sort.vitesse")}</strong> {c.vitesse}
        </p>
      </div>
      <table class="caracs">
        <thead>
          <tr>
            <th />
            <th />
            <th>{t("sort.mod")}</th>
            <th>{t("sort.js")}</th>
          </tr>
        </thead>
        <tbody>
          {CARACS.map((k) => (
            <tr key={k}>
              <th>{caracCourt(k, c.intitules)}</th>
              <td>{c.carac[k].valeur}</td>
              <td>
                <Jet
                  titre={t("jet.test", { carac: caracLong(k, c.intitules) })}
                  onJet={() =>
                    jeterD20(
                      t("jet.caracDe", { nom: c.nom, carac: caracLong(k, c.intitules) }),
                      c.carac[k].mod,
                    )
                  }
                >
                  {signe(c.carac[k].mod)}
                </Jet>
              </td>
              <td>
                <Jet
                  titre={t("jet.sauvegardeDe", { carac: caracLong(k, c.intitules) })}
                  onJet={() =>
                    jeterD20(
                      t("jet.jsDe", { nom: c.nom, carac: caracLong(k, c.intitules) }),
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
            <strong>{t("bestiaire.competences")}</strong>{" "}
            <ListeBonus texte={c.competences} nom={c.nom} />
          </p>
        )}
        {c.vulnerabilites && (
          <p>
            <strong>{t("bestiaire.vulnerabilites")}</strong> {c.vulnerabilites}
          </p>
        )}
        {c.resistances && (
          <p>
            <strong>{t("bestiaire.resistances")}</strong> {c.resistances}
          </p>
        )}
        {c.immunites && (
          <p>
            <strong>{t("bestiaire.immunites")}</strong> {c.immunites}
          </p>
        )}
        {c.equipement && (
          <p>
            <strong>{t("bestiaire.equipement")}</strong> {c.equipement}
          </p>
        )}
        {c.sens && (
          <p>
            <strong>{t("bestiaire.sens")}</strong> {c.sens}
          </p>
        )}
        {c.langues && (
          <p>
            <strong>{t("bestiaire.langues")}</strong> {c.langues}
          </p>
        )}
        <p>
          <strong>{t("bestiaire.fp")}</strong> {c.fpTexte}
        </p>
      </div>
      {c.description && (
        <details class="fiche-section" open={!repliee}>
          <summary>{t("bestiaire.description")}</summary>
          {c.description
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p, k) => (
              <p key={k} class="fiche-entree">
                {p}
              </p>
            ))}
        </details>
      )}
      {c.sections.map((s) => (
        <details
          key={s.titre}
          class="fiche-section"
          open={
            !repliee &&
            (!/^(Actions légendaires|Legendary Actions|Acciones legendarias)$/i.test(s.titre) || c.sections.length < 4)
          }
        >
          <summary>{nomSection(s.titre)}</summary>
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
      <NotesFiche famille="creature" cibleId={c.id} />
      <p class="contexte">
        {/* 5.30 : la page est celle du SRD français ; une fiche traduite ne la cite pas. */}
        {/* 5.33 : une créature du joueur n'a pas de page dans le SRD. */}
        {c.nomFr ? t("bestiaire.toucheNombreSrd") : c.page ? t("bestiaire.toucheNombre", { page: c.page }) : t("bestiaire.toucheNombreSeul")}
      </p>
      {onCombattre && (
        <div class="combattre">
          <div class="compteur">
            <button
              class="choix"
              onClick={() => setN((x) => Math.max(1, x - 1))}
              aria-label={t("combat.unDeMoins")}
            >
              −
            </button>
            <span>{n}</span>
            <button
              class="choix"
              onClick={() => setN((x) => x + 1)}
              aria-label={t("combat.unDePlus")}
            >
              +
            </button>
          </div>
          {enCours ? (
            <Bouton icone="combat" onClick={() => onCombattre(n)}>
              {t("bestiaire.rejoindre")}
            </Bouton>
          ) : (
            <div class="combattre-modes">
              <Bouton icone="combat" onClick={() => onCombattre(n, false)}>
                {t("bestiaire.combatQuete")}
              </Bouton>
              <Bouton
                discret
                icone="relancer"
                onClick={() => onCombattre(n, true)}
              >
                {t("bestiaire.combatLibre")}
              </Bouton>
            </div>
          )}
        </div>
      )}
      <Bouton discret onClick={onRetour}>
        {retour ?? t("bestiaire.retour")}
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
        ? t("bestiaire.ouLieu", { nom: c.lieu.nom, type: nomTypeLieu(c.lieu.type) })
        : c.terrain
          ? t("bestiaire.enChemin", { terrain: nomTerrain(c.terrain) })
          : t("bestiaire.partout");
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
        {t("bestiaire.carteDetail", { fp: libelleFp(r.creature.fp as Fp), xp: r.xp, d: NOMS_DIFFICULTES[r.difficulte] })}
      </p>
      <div class="rangee">
        <Bouton discret onClick={() => onOuvrir(r.creature)}>
          {t("bestiaire.voirFiche")}
        </Bouton>
        <Bouton onClick={() => onCombattre(r.creature, r.nombre)}>
          {t("bestiaire.combattre")}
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
          ? t("bestiaire.compagnieDe", { n: ctx.niveaux.length, niveaux: ctx.niveaux.join(", ") })
          : t("bestiaire.herosNiveau", { n: ctx.niveaux[0] ?? 1 })}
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
            {t("commun.trois")}
          </Bouton>
          <Bouton
            discret
            onClick={() => {
              const r = surpriseRencontre(b, ctx, Math.random);
              setVue(r ? { type: "signe", r } : { type: "personne" });
            }}
          >
            {t("commun.surprise")}
          </Bouton>
        </div>
      )}
      {vue.type === "liste" && (
        <>
          {vue.l.map((r) => (
            <div key={r.difficulte}>
              <h3>{t("bestiaire.difficulte", { d: NOMS_DIFFICULTES[r.difficulte] })}</h3>
              {carte(r)}
            </div>
          ))}
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            {t("bestiaire.autreChose")}
          </Bouton>
        </>
      )}
      {vue.type === "signe" && (
        <div class="carte">
          <p class="presage">{vue.r.signe}</p>
          <div class="rangee">
            <Bouton onClick={() => setVue({ type: "revele", r: vue.r })}>
              {t("bestiaire.approcher")}
            </Bouton>
            <Bouton discret onClick={() => setVue({ type: "base" })}>
              {t("bestiaire.eloigner")}
            </Bouton>
          </div>
        </div>
      )}
      {vue.type === "revele" && (
        <>
          {carte(vue.r)}
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            {t("bestiaire.autreChose")}
          </Bouton>
        </>
      )}
      {vue.type === "personne" && (
        <>
          <p class="presage">{t("bestiaire.rienNeRode")}</p>
          <Bouton discret onClick={() => setVue({ type: "base" })}>
            {t("bestiaire.retour")}
          </Bouton>
        </>
      )}
      <p class="contexte">
        {t("bestiaire.budget", { liste: DIFFICULTES.map((d) => NOMS_DIFFICULTES[d]).join(", ") })}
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
        {t("bestiaire.facteur")}
        <select
          class="saisie"
          value={fp}
          onChange={(e) => (
            setFp((e.target as HTMLSelectElement).value),
            setSortie(undefined)
          )}
        >
          <option value="">{t("bestiaire.tousFp")}</option>
          {FPS.map((f) => (
            <option key={f} value={f}>
              {t("bestiaire.fpN", { fp: libelleFp(f) })}
            </option>
          ))}
        </select>
      </label>
      <p class="champ-titre">{t("bestiaire.univers")}</p>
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
        {sortie ? t("bestiaire.relancer") : t("bestiaire.tirer")}
      </Bouton>
      {sortie === null && (
        <p class="contexte">{t("bestiaire.aucuneFp")}</p>
      )}
      {sortie && (
        <button class="ligne tirage-sortie" onClick={() => onOuvrir(sortie)}>
          <span class="ligne-texte">
            <span class="ligne-resume">⚄︎ {sortie.nom}</span>
            <span class="ligne-joueur">
              {t("bestiaire.touchePour", { type: sortie.type, taille: sortie.taille })}
            </span>
          </span>
          <span class="ligne-heure">{t("bestiaire.fpN", { fp: libelleFp(sortie.fp as Fp) })}</span>
        </button>
      )}
    </div>
  );
}

/** Un antagoniste-créature : ses PV d'aujourd'hui, gardés d'un combat à l'autre. */
function PvAntagoniste({ c }: { c: Creature }) {
  const [pv, setPv] = useState<number>();
  const relire = () =>
    void lirePvAntagonistes(base).then((pvs) => setPv(pvs[c.id] ?? c.pv.moyenne));
  useEffect(relire, [c.id]);
  if (pv === undefined) return null;
  return (
    <div class="carte pv-antagoniste">
      <p>
        <strong>{t("bestiaire.antagonisteTitre")}</strong> {t("bestiaire.pvSur", { pv, max: c.pv.moyenne })}
        {pv <= 0 ? t("bestiaire.vaincu") : pv < c.pv.moyenne ? t("bestiaire.blesse") : ""}
      </p>
      <p class="contexte">
        {t("bestiaire.garde")}
      </p>
      {pv < c.pv.moyenne && (
        <Bouton
          discret
          onClick={async () => {
            await ecrirePvAntagoniste(base, c.id, undefined);
            relire();
          }}
        >
          {t("bestiaire.remis")}
        </Bouton>
      )}
    </div>
  );
}
