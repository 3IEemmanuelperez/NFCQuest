// L'onglet § Règles du Grimoire : le PHB et le DMG dans la poche (SRD 5.2.1). Chapitres, recherche,
// marque-pages, objets magiques, et les termes du glossaire touchables partout dans l'app.
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import {
  basculerMarquePage,
  chargerGlossaire,
  chargerRegles,
  chercherRegles,
  liensGlossaire,
  lireMarquePages,
  nomDuTerme,
  normaliser,
  sousSections,
  trouver,
  type Bloc,
  type Chapitre,
  type ObjetMagique,
  type Regles,
  type Section,
  type TermeGlossaire,
} from "../domaine/regles";
import { RE_FORMULE } from "../domaine/sorts";
import { base } from "../donnees/base";
import { Bouton } from "./commun";
import { langue, t, tp, type Langue } from "../i18n";
import { jeterFormule, Jet } from "./des";
import { allerA, useNavigation } from "./navigation";
import { PortraitDe } from "./portrait";
import { sectionsParLettre } from "./bestiaire";
import {
  avecObjetsPerso,
  listerObjetsPerso,
  universDeLObjet,
} from "../domaine/objetsPerso";
import {
  importerUnivers,
  listerUnivers,
  lireFichierUnivers,
  SRD,
  UniversInvalide,
  type Univers,
} from "../domaine/univers";
import { cleObjet } from "../domaine/images";
import { NotesFiche } from "./notes";
import { defilerA } from "./grimoireOuvert";
import { abonnerLexique, versionLexique } from "../domaine/lexique";
import { EcranLexique } from "./lexique";
import { useReglages } from "./reglages";

// ---------------------------------------------------------------- le glossaire, partout

let glossaire: { langue: Langue; g: TermeGlossaire[]; v: number } | undefined;
const attenteGlossaire = new Set<() => void>();

/** Le glossaire, chargé une fois à la première demande (par langue, 5.32) ; undefined tant qu'il arrive. */
export function useGlossaire(): TermeGlossaire[] | undefined {
  const [, setN] = useState(0);
  const l = langue();
  // 6.13 : une correction du lexique redessine les définitions.
  const [v, setV] = useState(versionLexique());
  useEffect(() => abonnerLexique(() => setV(versionLexique())), []);
  useEffect(() => {
    if (glossaire?.langue === l && glossaire.v === v) return;
    const f = () => setN((n) => n + 1);
    attenteGlossaire.add(f);
    chargerGlossaire().then((g) => {
      glossaire = { langue: l, g, v };
      attenteGlossaire.forEach((x) => x());
      attenteGlossaire.clear();
    });
    return () => {
      attenteGlossaire.delete(f);
    };
  }, [l, v]);
  return glossaire?.langue === l ? glossaire?.g : undefined;
}

// La définition ouverte par-dessus l'écran.
let termeOuvert: string | undefined;
const abonnesTerme = new Set<(id: string | undefined) => void>();
export function ouvrirTerme(id: string | undefined) {
  termeOuvert = id;
  abonnesTerme.forEach((f) => f(id));
}
export function useTermeOuvert(): string | undefined {
  const [id, setId] = useState(termeOuvert);
  useEffect(() => {
    abonnesTerme.add(setId);
    return () => {
      abonnesTerme.delete(setId);
    };
  }, []);
  return id;
}

/** Du texte simple, dont les termes du glossaire (Agrippé, Repos long…) se touchent. */
export function Termes({ texte }: { texte: string }) {
  const g = useGlossaire();
  if (!g || !texte) return <>{texte}</>;
  const liens = liensGlossaire(texte, g);
  if (!liens.length) return <>{texte}</>;
  const out: ComponentChildren[] = [];
  let dernier = 0;
  for (const l of liens) {
    out.push(texte.slice(dernier, l.debut));
    out.push(
      <button
        key={l.debut}
        class="terme"
        onClick={(e) => (e.stopPropagation(), ouvrirTerme(l.id))}
      >
        {texte.slice(l.debut, l.fin)}
      </button>,
    );
    dernier = l.fin;
  }
  out.push(texte.slice(dernier));
  return <>{out}</>;
}

/** Une ligne balisée (**gras**, _italique_) : formules de dés lançables et termes touchables. */
export function TexteRegle({
  texte,
  libelle,
}: {
  texte: string;
  libelle: string;
}) {
  const out: ComponentChildren[] = [];
  const re = /\*\*(.+?)\*\*|_([^_]+)_/g;
  let dernier = 0;
  const simple = (texte: string, cle: string) => {
    let d = 0;
    const morceaux: ComponentChildren[] = [];
    for (const m of texte.matchAll(new RegExp(RE_FORMULE.source, "g"))) {
      morceaux.push(<Termes key={`${cle}t${d}`} texte={texte.slice(d, m.index)} />);
      const f = m[0];
      morceaux.push(
        <Jet
          key={`${cle}j${m.index}`}
          titre={t("jet.lancer", { f })}
          onJet={() => jeterFormule(libelle, f.replace(/\s+/g, " "))}
        >
          {f}
        </Jet>,
      );
      d = m.index! + f.length;
    }
    morceaux.push(<Termes key={`${cle}t${d}`} texte={texte.slice(d)} />);
    return morceaux;
  };
  for (const m of texte.matchAll(re)) {
    out.push(...simple(texte.slice(dernier, m.index), `a${m.index}`));
    if (m[1] !== undefined)
      out.push(
        <strong key={`b${m.index}`}>{simple(m[1], `b${m.index}`)}</strong>,
      );
    else out.push(<em key={`i${m.index}`}>{simple(m[2]!, `i${m.index}`)}</em>);
    dernier = m.index! + m[0].length;
  }
  out.push(...simple(texte.slice(dernier), "z"));
  return <>{out}</>;
}

/** Les blocs d'une règle : paragraphes, encadrés, listes, titres de tableau, tableaux. */
export function Blocs({ blocs, libelle }: { blocs: Bloc[]; libelle: string }) {
  const out: ComponentChildren[] = [];
  let puces: string[] = [];
  const viderPuces = (k: number) => {
    if (!puces.length) return;
    out.push(
      <ul key={`ul${k}`} class="regle-liste">
        {puces.map((x, i) => (
          <li key={i}>
            <TexteRegle texte={x} libelle={libelle} />
          </li>
        ))}
      </ul>,
    );
    puces = [];
  };
  blocs.forEach((b, k) => {
    if (b.t === "li") {
      puces.push(b.x);
      return;
    }
    viderPuces(k);
    if (b.t === "tab") {
      out.push(
        <div key={k} class="regle-tableau">
          <table>
            <thead>
              <tr>
                {b.l[0]!.map((c, i) => (
                  <th key={i}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.l.slice(1).map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>
                      <TexteRegle texte={c} libelle={libelle} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (b.t === "h") {
      out.push(
        <p key={k} class="regle-titre-tableau">
          {b.x}
        </p>,
      );
    } else {
      out.push(
        <p
          key={k}
          class={
            b.t === "n"
              ? "regle-p regle-note"
              : b.t === "ol"
                ? "regle-p regle-etape"
                : "regle-p"
          }
        >
          <TexteRegle texte={b.x} libelle={libelle} />
        </p>,
      );
    }
  });
  viderPuces(blocs.length);
  return <>{out}</>;
}

/** La définition d'un terme, par-dessus l'écran (ouverte depuis n'importe quel texte). */
export function FicheTerme({ id }: { id: string }) {
  const g = useGlossaire();
  const terme = g?.find((x) => x.id === id);
  if (!terme) return null;
  return (
    <div class="feuille-fond" onClick={() => ouvrirTerme(undefined)}>
      <div
        class="feuille"
        role="dialog"
        aria-label={nomDuTerme(terme.terme)}
        onClick={(e) => e.stopPropagation()}
      >
        <p class="feuille-titre">
          <span class="ico" aria-hidden="true">
            §
          </span>
          {terme.terme}
        </p>
        <div class="feuille-corps">
          <Blocs blocs={terme.blocs} libelle={nomDuTerme(terme.terme)} />
        </div>
        <div class="rangee">
          <Bouton
            discret
            onClick={() => {
              ouvrirTerme(undefined);
              allerA({ onglet: "grimoire", haut: "regles", regle: terme.id });
            }}
          >
            {t("regles.dansLesRegles")}
          </Bouton>
          <Bouton
            discret
            icone="annuler"
            onClick={() => ouvrirTerme(undefined)}
          >
            {t("commun.fermer")}
          </Bouton>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- l'onglet

type Vue =
  | { type: "accueil" }
  | { type: "chapitre"; id: string }
  | { type: "section"; id: string }
  | { type: "objets" }
  | { type: "objet"; id: string }
  | { type: "lexique" };

const ICONES_CHAPITRES: Record<string, string> = {
  "comment-jouer": "⚄︎",
  "creation-de-personnage": "⚜︎",
  "origines-des-personnages": "❦",
  dons: "✦",
  equipement: "◈",
  sorts: "✧",
  "glossaire-de-regles": "§",
  "boite-a-outils-ludique": "⚒︎",
  "objets-magiques": "❂",
};

export function OngletRegles() {
  const nav = useNavigation();
  const [r, setR] = useState<Regles>();
  const [univers, setUnivers] = useState<Univers[]>([SRD]);
  const [pile, setPile] = useState<Vue[]>([{ type: "accueil" }]);
  const relecteur = useReglages().relecteur;
  const [requete, setRequete] = useState("");
  const [marques, setMarques] = useState<string[]>([]);
  const vue = pile[pile.length - 1]!;

  useEffect(() => {
    void recharger();
    lireMarquePages(base).then(setMarques);
  }, []);
  // Les objets des univers du joueur (5.5) rejoignent ceux du SRD.
  const recharger = async () => {
    const [regles, perso, u] = await Promise.all([
      chargerRegles(),
      listerObjetsPerso(base),
      listerUnivers(base),
    ]);
    setR(avecObjetsPerso(regles, perso));
    setUnivers(u);
  };
  // Arrivée depuis une définition (« Dans les Règles ») : la section du terme.
  useEffect(() => {
    if (nav.regle && nav.haut === "regles")
      setPile([{ type: "accueil" }, { type: "section", id: nav.regle }]);
  }, [nav.jeton]);

  const aller = (v: Vue) => {
    setPile((p) => [...p, v]);
    defilerA("grimoire", 0);
  };
  const retour = () => {
    setPile((p) => (p.length > 1 ? p.slice(0, -1) : p));
    defilerA("grimoire", 0);
  };
  const ouvrir = (id: string) => {
    const o = r && trouver(r, id);
    if (o)
      aller("objet" in o ? { type: "objet", id } : { type: "section", id });
  };
  const marquer = async (id: string) =>
    setMarques(await basculerMarquePage(base, id));

  if (!r) return <p class="contexte">{t("regles.ouverture")}</p>;

  if (vue.type === "lexique") return <EcranLexique onRetour={retour} />;

  if (vue.type === "chapitre") {
    const c = r.chapitres.find((x) => x.id === vue.id)!;
    return (
      <VueChapitre
        c={c}
        onOuvrir={ouvrir}
        onObjets={() => aller({ type: "objets" })}
        onRetour={retour}
      />
    );
  }
  if (vue.type === "section") {
    const o = trouver(r, vue.id);
    if (!o || "objet" in o) return null;
    return (
      <VueSection
        c={o.chapitre}
        s={o.section}
        marque={marques.includes(vue.id)}
        onMarquer={() => marquer(vue.id)}
        onOuvrir={ouvrir}
        onRetour={retour}
      />
    );
  }
  if (vue.type === "objets")
    return (
      <ListeObjets
        objets={r.objets}
        univers={univers}
        onOuvrir={ouvrir}
        onRetour={retour}
        onImporte={recharger}
      />
    );
  if (vue.type === "objet") {
    const o = r.objets.find((x) => x.id === vue.id)!;
    return (
      <VueObjet
        o={o}
        u={univers.find((x) => x.id === universDeLObjet(o) && x.id !== SRD.id)}
        marque={marques.includes(o.id)}
        onMarquer={() => marquer(o.id)}
        onRetour={retour}
      />
    );
  }

  // L'accueil : la recherche, les marque-pages, les chapitres.
  const trouvees =
    requete.trim().length >= 2 ? chercherRegles(r, requete) : undefined;
  return (
    <>
      <input
        class="saisie"
        type="search"
        placeholder={t("regles.chercher")}
        value={requete}
        onInput={(e) => setRequete((e.target as HTMLInputElement).value)}
      />
      {trouvees ? (
        trouvees.length ? (
          <div class="bloc">
            {trouvees.map((x) => (
              <button
                key={x.id}
                class="ligne regle-trouvee"
                onClick={() => ouvrir(x.id)}
              >
                <span class="ligne-texte">
                  <span class="ligne-resume">{x.titre}</span>
                  <span class="ligne-joueur">{x.lieu}</span>
                  <span class="regle-extrait">{x.extrait}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p class="contexte">{t("regles.rienTrouve", { requete })}</p>
        )
      ) : (
        <>
          {marques.length > 0 && (
            <>
              <p class="champ-titre">{t("regles.marquePages")}</p>
              <div class="bloc">
                {marques.map((id) => {
                  const o = trouver(r, id);
                  if (!o) return null;
                  const titre = "objet" in o ? o.objet.nom : o.section.titre;
                  const lieu =
                    "objet" in o ? t("regles.objetMagique") : o.chapitre.titre;
                  return (
                    <button key={id} class="ligne" onClick={() => ouvrir(id)}>
                      <span class="ligne-texte">
                        <span class="ligne-resume">{titre}</span>
                        <span class="ligne-joueur">{lieu}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <p class="champ-titre">{t("regles.livres")}</p>
          <div class="bloc">
            {r.chapitres.map((c) => (
              <button
                key={c.id}
                class="ligne"
                onClick={() => aller({ type: "chapitre", id: c.id })}
              >
                <span class="regle-icone" aria-hidden="true">
                  {ICONES_CHAPITRES[c.id] ?? "§"}
                </span>
                <span class="ligne-texte">
                  <span class="ligne-resume">{c.titre}</span>
                </span>
              </button>
            ))}
            {/* 6.13 : le Lexique, pour les relecteurs. */}
            {relecteur && (
              <button class="ligne" onClick={() => aller({ type: "lexique" })}>
                <span class="regle-icone" aria-hidden="true">
                  ✎
                </span>
                <span class="ligne-texte">
                  <span class="ligne-resume">{t("lexique.livre")}</span>
                  <span class="ligne-joueur">{t("lexique.livreAide")}</span>
                </span>
              </button>
            )}
          </div>
          <p class="contexte">
            {t("regles.attribution")}
          </p>
        </>
      )}
    </>
  );
}

function Etoile({
  marque,
  onMarquer,
}: {
  marque: boolean;
  onMarquer: () => void;
}) {
  return (
    <button
      class={marque ? "choix etoile actif" : "choix etoile"}
      aria-pressed={marque}
      aria-label={marque ? t("regles.retirerMarque") : t("regles.poserMarque")}
      onClick={onMarquer}
    >
      {marque ? "★" : "☆"}
    </button>
  );
}

function VueChapitre({
  c,
  onOuvrir,
  onObjets,
  onRetour,
}: {
  c: Chapitre;
  onOuvrir: (id: string) => void;
  onObjets: () => void;
  onRetour: () => void;
}) {
  // Le glossaire : la liste de ses termes, de A à Z.
  const entrees = c.id.startsWith("glossaire")
    ? c.sections.filter((s) => s.niveau === 4)
    : c.sections.filter((s) => s.niveau === 2);
  return (
    <>
      <h1>{c.titre}</h1>
      {c.intro.length > 0 && <Blocs blocs={c.intro} libelle={c.titre} />}
      <div class="bloc">
        {entrees.map((s) =>
          /^(Objets magiques de A|Magic Items A|Objetos mágicos de la A)/.test(s.titre) ? (
            <button key={s.id} class="ligne" onClick={onObjets}>
              <span class="ligne-texte">
                <span class="ligne-resume">{t("regles.objetsAZ")}</span>
              </span>
            </button>
          ) : (
            <button key={s.id} class="ligne" onClick={() => onOuvrir(s.id)}>
              <span class="ligne-texte">
                <span class="ligne-resume">{s.titre}</span>
              </span>
            </button>
          ),
        )}
      </div>
      <Bouton discret icone="retour" onClick={onRetour}>
        {t("regles.livres")}
      </Bouton>
    </>
  );
}

function VueSection({
  c,
  s,
  marque,
  onMarquer,
  onOuvrir,
  onRetour,
}: {
  c: Chapitre;
  s: Section;
  marque: boolean;
  onMarquer: () => void;
  onOuvrir: (id: string) => void;
  onRetour: () => void;
}) {
  const dessous = sousSections(c, s.id);
  // Beaucoup de fiches courtes (outils, matériel, termes) : une liste à ouvrir plutôt qu'un long texte.
  const enListe = dessous.length > 20;
  return (
    <>
      <p class="regle-fil">{c.titre}</p>
      <div class="regle-entete">
        <h1>{s.titre}</h1>
        <Etoile marque={marque} onMarquer={onMarquer} />
      </div>
      <Blocs blocs={s.blocs} libelle={s.titre} />
      {enListe ? (
        <div class="bloc">
          {dessous
            .filter(
              (x) => x.niveau === Math.min(...dessous.map((d) => d.niveau)),
            )
            .map((x) => (
              <button key={x.id} class="ligne" onClick={() => onOuvrir(x.id)}>
                <span class="ligne-texte">
                  <span class="ligne-resume">{x.titre}</span>
                </span>
              </button>
            ))}
        </div>
      ) : (
        dessous.map((x) => (
          <div key={x.id} class={`regle-sous n${x.niveau}`}>
            <h2 class="regle-sous-titre">{x.titre}</h2>
            <Blocs blocs={x.blocs} libelle={x.titre} />
          </div>
        ))
      )}
      <Bouton discret icone="retour" onClick={onRetour}>
        {t("regles.retour")}
      </Bouton>
    </>
  );
}

const CLE_OBJ_UNIVERS = "nfcquest.objets.univers";
const CLE_OBJ_SECTIONS = "nfcquest.objets.sections";
function memoire(cle: string): string | undefined {
  try {
    return localStorage.getItem(cle) ?? undefined;
  } catch {
    return undefined;
  }
}
function retenir(cle: string, v: string) {
  try {
    localStorage.setItem(cle, v);
  } catch {
    /* rien */
  }
}

/**
 * Les objets magiques de A à Z (5.5), comme le recueil de sorts : les univers en puces (le SRD, puis les
 * livres ajoutés), les lettres repliables, la recherche et la rareté ; en bas, l'ajout d'un fichier d'objets.
 */
function ListeObjets({
  objets,
  univers,
  onOuvrir,
  onRetour,
  onImporte,
}: {
  objets: ObjetMagique[];
  univers: Univers[];
  onOuvrir: (id: string) => void;
  onRetour: () => void;
  onImporte: () => Promise<void>;
}) {
  const [filtre, setFiltre] = useState("");
  const [rarete, setRarete] = useState("");
  const [choix, choisir] = useState(() => memoire(CLE_OBJ_UNIVERS) ?? "");
  const [ouvertes, setOuvertes] = useState<Set<string>>(
    () => new Set(JSON.parse(memoire(CLE_OBJ_SECTIONS) ?? "[]") as string[]),
  );
  const [message, setMessage] = useState("");
  const RARETES = (["courant", "peuCourant", "rare", "tresRare", "legendaire", "artefact"] as const).map((k) => ({
    k,
    nom: t(`rarete.${k}`),
    motif: t(`rarete.${k}.motif`),
  }));
  const avecObjets = univers.filter(
    (u) => u.id !== SRD.id && objets.some((o) => universDeLObjet(o) === u.id),
  );
  const vu =
    choix && (choix === SRD.id || avecObjets.some((u) => u.id === choix))
      ? choix
      : "";
  const couleur = new Map(univers.map((u) => [u.id, u.couleur]));
  const liste = useMemo(() => {
    const f = normaliser(filtre.trim());
    return objets.filter(
      (o) =>
        (!vu || universDeLObjet(o) === vu) &&
        (!f || normaliser(`${o.nom} ${o.sousTitre}`).includes(f)) &&
        (!rarete ||
          new RegExp(`(^|, )${RARETES.find((x) => x.k === rarete)?.motif ?? rarete}`, "i").test(o.sousTitre.split("(")[0]!)),
    );
  }, [filtre, rarete, objets, vu]);
  const sections = sectionsParLettre(liste);
  const toutOuvert = filtre.trim() !== "" || liste.length <= 15;
  const basculer = (l: string) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      retenir(CLE_OBJ_SECTIONS, JSON.stringify([...n]));
      return n;
    });
  // 6.15 : un ou plusieurs fichiers ; chacun dit ce qu'il a apporté, ou pourquoi il n'a rien apporté.
  const importer = async (fichiers: File[]) => {
    const lignes: string[] = [];
    let dernier: string | undefined;
    for (const fichier of fichiers) {
      const avant = fichiers.length > 1 ? `${fichier.name} : ` : "";
      try {
        const f = lireFichierUnivers(await fichier.text());
        if (!f.objets?.length) {
          lignes.push(avant + t("regles.pasDObjets"));
          continue;
        }
        await importerUnivers(base, f);
        dernier = f.univers.id;
        lignes.push(tp("regles.objetsDans", f.objets.length, { univers: f.univers.nom }));
      } catch (e) {
        lignes.push(avant + (e instanceof UniversInvalide ? e.message : t("regles.illisible")));
      }
    }
    if (dernier) {
      await onImporte();
      retenir(CLE_OBJ_UNIVERS, dernier);
      choisir(dernier);
    }
    setMessage(lignes.join(" "));
  };
  return (
    <>
      <h1>{t("regles.objetsMagiques")}</h1>
      <input
        class="saisie"
        type="search"
        placeholder={t("regles.nomCategorie")}
        value={filtre}
        onInput={(e) => setFiltre((e.target as HTMLInputElement).value)}
      />
      {avecObjets.length > 0 && (
        <div class="univers-filtre">
          <button
            class={vu === "" ? "puce actif" : "puce"}
            onClick={() => (choisir(""), retenir(CLE_OBJ_UNIVERS, ""))}
          >
            {t("regles.tous")}
          </button>
          {[univers.find((u) => u.id === SRD.id) ?? SRD, ...avecObjets].map(
            (u) => (
              <button
                key={u.id}
                class={vu === u.id ? "puce actif" : "puce"}
                onClick={() => (choisir(u.id), retenir(CLE_OBJ_UNIVERS, u.id))}
              >
                <span
                  class="pastille"
                  style={{ background: u.couleur }}
                  aria-hidden="true"
                />{" "}
                {u.nom}
              </button>
            ),
          )}
        </div>
      )}
      <div class="univers-filtre">
        {RARETES.map((x) => (
          <button
            key={x.k}
            class={rarete === x.k ? "puce actif" : "puce"}
            onClick={() => setRarete(rarete === x.k ? "" : x.k)}
          >
            {x.nom}
          </button>
        ))}
      </div>
      <p class="contexte">{tp("regles.nObjets", liste.length)}</p>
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
                {l.map((o) => {
                  const u = universDeLObjet(o);
                  return (
                    <button
                      key={o.id}
                      class="ligne"
                      onClick={() => onOuvrir(o.id)}
                    >
                      {u !== SRD.id ? (
                        <span
                          class="pastille"
                          style={{ background: couleur.get(u) ?? "#888" }}
                          aria-hidden="true"
                        />
                      ) : (
                        <span class="pastille b-fil" aria-hidden="true" />
                      )}
                      <span class="ligne-texte">
                        <span class="ligne-resume">
                          {o.nom}
                          {o.questaria && (
                            <span class="marque-questaria"> ✦ Questaria</span>
                          )}
                        </span>
                        <span class="ligne-joueur">{o.sousTitre}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <label class="bouton discret choix-image">
        {t("regles.ajouterObjets")}
        <input
          type="file"
          accept="application/json,.json"
          multiple
          hidden
          onChange={(e) => {
            const input = e.target as HTMLInputElement;
            const l = [...(input.files ?? [])];
            input.value = "";
            if (l.length) void importer(l);
          }}
        />
      </label>
      {message && <p class="contexte">{message}</p>}
      <Bouton discret icone="retour" onClick={onRetour}>
        {t("regles.retour")}
      </Bouton>
    </>
  );
}

function VueObjet({
  o,
  u,
  marque,
  onMarquer,
  onRetour,
}: {
  o: ObjetMagique;
  u?: Univers | undefined;
  marque: boolean;
  onMarquer: () => void;
  onRetour: () => void;
}) {
  return (
    <>
      <p class="regle-fil">{t("regles.objetMagique")}</p>
      <div class="regle-entete">
        <h1>{o.nom}</h1>
        <Etoile marque={marque} onMarquer={onMarquer} />
        <PortraitDe
          famille="objet"
          cibleId={cleObjet(o.nomFr ?? o.nom)}
          nom={o.nom}
          petit
        />
      </div>
      <p class="sous-titre">
        <em>{o.sousTitre}</em>
        {o.questaria && (
          <span class="marque-questaria">{t("regles.neQuestaria")}</span>
        )}
        {u && (
          <span class="contexte">
            {" "}
            ·{" "}
            <span
              class="pastille"
              style={{ background: u.couleur }}
              aria-hidden="true"
            />{" "}
            {u.nom}
          </span>
        )}
      </p>
      <Blocs blocs={o.blocs} libelle={o.nom} />
      <NotesFiche famille="objet" cibleId={o.id} />
      <Bouton discret icone="retour" onClick={onRetour}>
        {t("regles.retour")}
      </Bouton>
    </>
  );
}
