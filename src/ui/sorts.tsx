// Les sorts : le recueil du SRD (onglet Sorts du Grimoire), la fiche de sort vivante,
// le choix des sorts d'un héros et le bloc Magie de sa fiche.
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS } from '../domaine/bestiaire';
import { calculer, CLASSES, type Heros } from '../domaine/heros';
import {
  CHANGEMENT,
  chercherSorts,
  CLASSES_LANCEURS,
  demandeAttaque,
  ECOLES,
  emplacementsPossibles,
  finirConcentration,
  effetDuSort,
  modArmeDe,
  sortArme,
  peutCopier,
  plafondsDuLivre,
  regleDuLivre,
  lancerSort,
  libelleNiveau,
  limites,
  pagesDuLivre,
  REGLE_CHANGEMENT,
  RE_FORMULE,
  sauvegardeDemandee,
  type Grimoire,
  type ProfilSort,
  type Sort,
} from '../domaine/sorts';
import {
  chargerGrimoireComplet,
  ecrireUniversSorts,
  effacerSort,
  estSortPerso,
  herosQuiConnaissent,
  lireUniversSorts,
  universDuSort,
} from '../domaine/sortsPerso';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { sectionsParLettre } from './bestiaire';
import { Bouton } from './commun';
import { EditionSort } from './editionSort';
import { GestionUnivers, Pastille } from './creatures';
import { jeterAttaque, jeterD20, jeterDegats, jeterFormule, Jet } from './des';
import { Termes } from './regles';

const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

/** Le grimoire tel que l'app le montre : le SRD, les sorts du joueur, et leurs univers (nom, couleur). */
export type GrimoireVu = Grimoire & { univers: Map<string, Univers> };

const ecouteursSorts = new Set<() => void>();
/** Un sort a été créé, modifié ou effacé : tous les écrans qui montrent des sorts se relisent. */
export function signalerSorts() {
  for (const f of ecouteursSorts) f();
}

export function useSorts(): GrimoireVu | undefined {
  const [g, setG] = useState<GrimoireVu>();
  useEffect(() => {
    const lire = async () => {
      const [gr, u] = await Promise.all([chargerGrimoireComplet(base), listerUnivers(base)]);
      setG({ ...gr, univers: new Map(u.map((x) => [x.id, x])) });
    };
    void lire();
    ecouteursSorts.add(lire);
    return () => {
      ecouteursSorts.delete(lire);
    };
  }, []);
  return g;
}

/** L'univers d'un sort créé par le joueur (le SRD n'a pas de marque : c'est la base). */
const universPerso = (g: GrimoireVu | undefined, s: Sort) => (g && estSortPerso(s) ? g.univers.get(universDuSort(s)) : undefined);

function Marques({ s }: { s: Sort }) {
  return (
    <>
      {s.concentration && (
        <span class="marque-sort" title="Concentration">
          C
        </span>
      )}
      {s.rituel && (
        <span class="marque-sort" title="Rituel">
          R
        </span>
      )}
    </>
  );
}

/** Un bout de texte où chaque formule de dés se lance d'un toucher. */
function AvecDes({ texte, libelle }: { texte: string; libelle: string }) {
  const morceaux: preact.ComponentChildren[] = [];
  let dernier = 0;
  for (const m of texte.matchAll(RE_FORMULE)) {
    const f = m[0];
    morceaux.push(<Termes key={`t${dernier}`} texte={texte.slice(dernier, m.index)} />);
    morceaux.push(
      <Jet key={m.index} titre={`Lancer ${f}`} onJet={() => jeterFormule(libelle, f.replace(/\s+/g, ' '))}>
        {f}
      </Jet>,
    );
    dernier = m.index! + f.length;
  }
  morceaux.push(<Termes key={`t${dernier}`} texte={texte.slice(dernier)} />);
  return <>{morceaux}</>;
}

/**
 * Un paragraphe de sort : chaque formule de dés se lance d'un toucher,
 * et le nom d'un profil de jeu (« monture d’outre-monde ») ouvre sa fiche.
 */
export function Paragraphe({ texte, libelle, lien }: { texte: string; libelle: string; lien?: { mots: string; onOuvrir: () => void } | undefined }) {
  const intitule = /^(Emplacement de niveau supérieur|Amélioration de sort mineur)\.\s*/.exec(texte);
  const corps = intitule ? texte.slice(intitule[0].length) : texte;
  const i = lien ? corps.toLowerCase().indexOf(lien.mots.toLowerCase()) : -1;
  return (
    <p class="fiche-entree">
      {intitule && (
        <strong>
          <em>{intitule[1]}. </em>
        </strong>
      )}
      {i < 0 || !lien ? (
        <AvecDes texte={corps} libelle={libelle} />
      ) : (
        <>
          <AvecDes texte={corps.slice(0, i)} libelle={libelle} />
          <button class="lien-profil" onClick={lien.onOuvrir}>
            {corps.slice(i, i + lien.mots.length)}
          </button>
          <AvecDes texte={corps.slice(i + lien.mots.length)} libelle={libelle} />
        </>
      )}
    </p>
  );
}

const signeProfil = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

/** Le profil de jeu d'une créature de sort, comme une fiche du Bestiaire : tout se lance d'un toucher. */
function FicheProfil({ p, sort, onRetour }: { p: ProfilSort; sort: Sort; onRetour: () => void }) {
  return (
    <section class="ecran fiche">
      <h1>{p.nom}</h1>
      <p class="fiche-type">{p.type}</p>
      <p class="fiche-univers">
        Profil de jeu du sort <strong>{sort.nom}</strong>
      </p>
      <div class="fiche-bloc">
        <p>
          <strong>CA</strong> {p.ca}
        </p>
        <p>
          <strong>Pv</strong> {p.pv}
        </p>
        <p>
          <strong>Vitesse</strong> {p.vitesse}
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
          {CARACS.map((k) => {
            const [valeur, mod, js] = p.caracs[k];
            return (
              <tr key={k}>
                <th>{NOMS_CARACS[k]}</th>
                <td>{valeur}</td>
                <td>
                  <Jet titre={`Test de ${NOMS_CARACS_LONGS[k]}`} onJet={() => jeterD20(`${p.nom} : ${NOMS_CARACS_LONGS[k]}`, mod)}>
                    {signeProfil(mod)}
                  </Jet>
                </td>
                <td>
                  <Jet titre={`Jet de sauvegarde de ${NOMS_CARACS_LONGS[k]}`} onJet={() => jeterD20(`${p.nom} : JS ${NOMS_CARACS_LONGS[k]}`, js)}>
                    {signeProfil(js)}
                  </Jet>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div class="fiche-bloc">
        {p.details.map(([t, v]) => (
          <p key={t}>
            <strong>{t}</strong> {v}
          </p>
        ))}
      </div>
      {p.sections.map(([titre, entrees]) => (
        <details key={titre} class="fiche-section" open>
          <summary>{titre}</summary>
          {entrees.map(([nom, texte]) => (
            <p key={nom} class="fiche-entree">
              <strong>
                <em>{nom}. </em>
              </strong>
              <AvecDes texte={texte} libelle={`${p.nom} · ${nom}`} />
            </p>
          ))}
        </details>
      ))}
      <p class="contexte">Les valeurs suivent le niveau du sort lancé. Touche une formule pour la lancer.</p>
      <Bouton discret onClick={onRetour}>
        Retour au sort {sort.nom}
      </Bouton>
    </section>
  );
}

const NOMS_CLASSES = (ids: string[]) => ids.map((c) => CLASSES[c]?.nom ?? c).join(', ');

/** La fiche d'un sort. Ouverte depuis un héros, elle permet de le lancer et dépense l'emplacement. */
export function FicheSort({
  s,
  h,
  onRetour,
  onChange,
  retour = 'Retour',
  onModifier,
  onDepuis,
  onEfface,
}: {
  s: Sort;
  h?: Heros | undefined;
  onRetour: () => void;
  onChange?: (h: Heros) => void;
  retour?: string;
  /** Depuis le recueil : modifier un sort à soi, en créer un à partir de celui-ci, l'effacer. */
  onModifier?: () => void;
  onDepuis?: () => void;
  onEfface?: () => void;
}) {
  const [lance, setLance] = useState<number | 'rituel' | 'mineur'>();
  const g = useSorts();
  const u = universPerso(g, s);
  const [effacer, setEffacer] = useState<string[]>();
  const [profil, setProfil] = useState(false);
  const v = h && calculer(h);
  const modInc = h && v ? v.mod[h.caracSorts] : 0;
  const modArme = v ? modArmeDe(v.mod) : 0;
  const prepare = h ? h.grimoire.prepares.includes(s.id) || h.grimoire.mineurs.includes(s.id) : false;
  const ritualPossible = h && s.rituel && (prepare || (h.classe === 'magicien' && h.grimoire.livre.includes(s.id)));
  const possibles = h ? emplacementsPossibles(h, s) : [];
  const niveauLance = typeof lance === 'number' ? lance : s.niveau;
  const effet = h ? effetDuSort(s, niveauLance, h.niveau, modInc, modArme) : undefined;
  const sauvegarde = sauvegardeDemandee(s);

  const lancer = async (e: number | 'rituel' | 'mineur') => {
    if (!h) return;
    const apres = lancerSort(h, s, e);
    await base.heros.put(apres);
    onChange?.(apres);
    setLance(e);
  };

  if (profil && s.profil) return <FicheProfil p={s.profil} sort={s} onRetour={() => setProfil(false)} />;
  const lien = s.profil && { mots: s.profil.lien, onOuvrir: () => setProfil(true) };

  return (
    <section class="ecran fiche fiche-sort">
      <h1>{s.nom}</h1>
      <p class="fiche-type">
        {libelleNiveau(s.niveau)} · {s.ecole} <Marques s={s} />
      </p>
      {u && (
        <p class="fiche-univers">
          <span class="pastille" style={{ background: u.couleur }} aria-hidden="true" /> {u.nom}
        </p>
      )}
      <div class="fiche-bloc">
        <p>
          <strong>Incantation</strong> {s.incantation}
        </p>
        <p>
          <strong>Portée</strong> {s.portee}
        </p>
        <p>
          <strong>Composantes</strong> {s.composantes}
        </p>
        <p>
          <strong>Durée</strong> {s.duree}
        </p>
        <p class="contexte">{NOMS_CLASSES(s.classes)}</p>
      </div>

      {h && v && (
        <div class="carte lancer-sort">
          {lance === undefined ? (
            <>
              {s.niveau === 0 ? (
                <Bouton icone="sort" onClick={() => lancer('mineur')}>
                  Lancer{effet ? ` · ${effet.libelle}` : ''}
                </Bouton>
              ) : possibles.length ? (
                <>
                  <p class="champ-titre">Lancer avec un emplacement</p>
                  <div class="bloc">
                    {possibles.map((e) => {
                      const ef = effetDuSort(s, e.niveau, h.niveau, modInc, modArme);
                      return (
                        <button key={e.niveau} class="ligne" onClick={() => lancer(e.niveau)}>
                          <span class="ligne-texte">
                            <span class="ligne-resume">Niveau {e.niveau}</span>
                            {ef && <span class="ligne-joueur">{ef.libelle}</span>}
                          </span>
                          <span class="ligne-heure">
                            {e.restants} emplacement{e.restants > 1 ? 's' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p class="alerte">Plus d'emplacement de niveau {s.niveau} ou plus.</p>
              )}
              {ritualPossible && (
                <Bouton discret onClick={() => lancer('rituel')}>
                  En rituel · +10 min, sans emplacement
                </Bouton>
              )}
              {!prepare && s.niveau > 0 && !ritualPossible && <p class="contexte">Ce sort n'est pas préparé.</p>}
            </>
          ) : (
            <>
              <p>
                <strong>{h.nom}</strong> lance {s.nom}
                {typeof lance === 'number' && lance > s.niveau ? ` au niveau ${lance}` : ''}
                {lance === 'rituel' ? ' en rituel' : ''}.{s.concentration ? ' Concentration.' : ''}
              </p>
              <div class="rangee">
                {sortArme(s) && (
                  <Bouton
                    onClick={() =>
                      // 5.3.0 : une arme de magie, maniée avec la maîtrise et le meilleur de Force ou de Dextérité.
                      effet && effet.fois === 1
                        ? jeterAttaque(`${h.nom} · ${s.nom}`, v.maitrise + modArme, effet.lignes)
                        : jeterD20(`${h.nom} · ${s.nom} : attaque`, v.maitrise + modArme)
                    }
                  >
                    Attaque {signe(v.maitrise + modArme)}
                  </Bouton>
                )}
                {!sortArme(s) && demandeAttaque(s) && (
                  <Bouton
                    onClick={() =>
                      // Une seule attaque (4.3.1) : ses dégâts sont proposés juste après, doublés sur un critique.
                      effet && effet.fois === 1
                        ? jeterAttaque(`${h.nom} · ${s.nom}`, v.attaqueSorts, effet.lignes)
                        : jeterD20(`${h.nom} · ${s.nom} : attaque`, v.attaqueSorts)
                    }
                  >
                    Attaque {signe(v.attaqueSorts)}
                  </Bouton>
                )}
                {effet && (
                  <Bouton
                    onClick={() =>
                      jeterDegats(
                        `${h.nom} · ${s.nom}${typeof lance === 'number' && lance > s.niveau ? ` (niv. ${lance})` : ''}`,
                        Array.from({ length: effet.fois }, () => effet.lignes).flat(),
                      )
                    }
                  >
                    {effet.libelle}
                  </Bouton>
                )}
              </div>
              {effet && effet.fois > 1 && (
                <p class="contexte">
                  {effet.fois} {s.id === 'projectile-magique' ? 'traits' : 'rayons'} : le plateau donne chacun et le total.
                </p>
              )}
              {!effet && <p class="contexte">Les dés du sort se lancent depuis son texte, plus bas.</p>}
              {sauvegarde && (
                <p class="contexte">
                  Les cibles font un jet de sauvegarde de {sauvegarde}, DD {v.ddSorts}.
                </p>
              )}
              <Bouton discret onClick={() => setLance(undefined)}>
                Relancer
              </Bouton>
            </>
          )}
        </div>
      )}

      {s.texte.map((t, i) => (
        <Paragraphe key={i} texte={t} libelle={s.nom} lien={lien} />
      ))}
      {s.superieur && <Paragraphe texte={s.superieur} libelle={s.nom} />}
      {s.profil && (
        <button class="ligne ligne-profil" onClick={() => setProfil(true)}>
          <span class="pastille b-bestiaire" aria-hidden="true" />
          <span class="ligne-texte">
            <span class="ligne-resume">{s.profil.nom}</span>
            <span class="ligne-joueur">Profil de jeu · {s.profil.type}</span>
          </span>
        </button>
      )}
      {!h && (onModifier || onDepuis) && (
        <div class="actions-sort">
          {onModifier && estSortPerso(s) && (
            <Bouton icone="modifier" onClick={onModifier}>
              Modifier ce sort
            </Bouton>
          )}
          {onDepuis && (
            <Bouton discret icone="ajouter" onClick={onDepuis}>
              Créer un sort à partir de celui-ci
            </Bouton>
          )}
          {onEfface && estSortPerso(s) && !effacer && (
            <Bouton discret onClick={async () => setEffacer(await herosQuiConnaissent(base, s.id))}>
              Effacer ce sort
            </Bouton>
          )}
          {effacer && (
            <div class="carte">
              <p>
                Effacer « {s.nom} » ?
                {effacer.length > 0 && ` ${effacer.join(', ')} ${effacer.length > 1 ? 'le connaissent' : 'le connaît'} : il quittera ${effacer.length > 1 ? 'leurs' : 'son'} grimoire${effacer.length > 1 ? 's' : ''}.`}
              </p>
              <div class="rangee">
                <Bouton
                  onClick={async () => {
                    await effacerSort(base, s.id);
                    signalerSorts();
                    onEfface?.();
                  }}
                >
                  Effacer
                </Bouton>
                <Bouton discret onClick={() => setEffacer(undefined)}>
                  Garder
                </Bouton>
              </div>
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

// ---------------------------------------------------------------- le recueil (onglet Sorts)

export function RecueilSorts() {
  const g = useSorts();
  const [texte, setTexte] = useState('');
  const [classe, setClasse] = useState('');
  const [niveau, setNiveau] = useState<number>();
  const [ecole, setEcole] = useState('');
  const [concentration, setConcentration] = useState(false);
  const [rituel, setRituel] = useState(false);
  // L'univers choisi et les sections ouvertes sont gardés d'une visite à l'autre (5.1), comme au Bestiaire.
  const [univers, choisirUnivers] = useState(() => lireMemoire(CLE_UNIVERS) ?? '');
  const setUnivers = (u: string) => {
    choisirUnivers(u);
    ecrireMemoire(CLE_UNIVERS, u);
  };
  const [ouvertes, setOuvertes] = useState<Set<string>>(() => new Set(JSON.parse(lireMemoire(CLE_SECTIONS) ?? '[]') as string[]));
  const basculer = (l: string) =>
    setOuvertes((o) => {
      const n = new Set(o);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      ecrireMemoire(CLE_SECTIONS, JSON.stringify([...n]));
      return n;
    });
  const [ficheId, setFicheId] = useState<string>();
  // Ouvrir une fiche garde la liste derrière elle, et l'endroit où l'on était.
  const defile = useRef(0);
  const aRestaurer = useRef<number | undefined>(undefined);
  const ouvrir = (id: string) => {
    defile.current = window.scrollY;
    setFicheId(id);
    window.scrollTo(0, 0);
  };
  const fermer = () => {
    aRestaurer.current = defile.current;
    setFicheId(undefined);
  };
  useEffect(() => {
    if (ficheId || aRestaurer.current === undefined) return;
    const y = aRestaurer.current;
    aRestaurer.current = undefined;
    window.scrollTo(0, y);
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [ficheId]);
  const [edition, setEdition] = useState<{ s?: Sort; depuis?: Sort }>();
  const [gerer, setGerer] = useState(false);
  const [ajout, setAjout] = useState(false);
  if (!g) return <p class="contexte">Ouverture du recueil de sorts…</p>;
  if (gerer)
    // Le même écran que dans le Bestiaire : renommer, partager, importer, effacer un univers.
    return <GestionUnivers onRetour={() => setGerer(false)} onChange={signalerSorts} retour="Retour aux sorts" />;
  if (edition)
    return (
      <EditionSort
        initial={edition.s}
        depuis={edition.depuis}
        universDepart={univers && univers !== SRD.id ? univers : undefined}
        onFini={(id) => {
          setEdition(undefined);
          if (id) setFicheId(id);
        }}
      />
    );
  const fiche = ficheId ? g.parId.get(ficheId) : undefined;
  const universAvecSorts = [...g.univers.values()].filter((u) => u.id !== SRD.id && g.sorts.some((x) => universDuSort(x) === u.id));
  // Un univers gardé en mémoire qui n'a plus de sorts : on revient à « tous ».
  const universVu = univers && (univers === SRD.id || universAvecSorts.some((u) => u.id === univers)) ? univers : '';
  const liste = chercherSorts(universVu ? g.sorts.filter((x) => universDuSort(x) === universVu) : g.sorts, {
    texte,
    ...(classe ? { classe } : {}),
    ...(niveau !== undefined ? { niveau } : {}),
    ...(ecole ? { ecole } : {}),
    concentration,
    rituel,
  });
  const sections = sectionsParLettre(liste);
  // Une recherche par le nom, ou une liste courte : tout s'affiche, sans rien à ouvrir.
  const toutOuvert = texte.trim() !== '' || liste.length <= 15;
  return (
    <>
      {fiche && (
        <FicheSort
          s={fiche}
          onRetour={fermer}
          onModifier={() => setEdition({ s: fiche })}
          onDepuis={() => setEdition({ depuis: fiche })}
          onEfface={() => setFicheId(undefined)}
        />
      )}
      <div hidden={!!fiche}>
        <input
          class="saisie"
          type="search"
          placeholder="Chercher un sort : boule de feu, soins…"
          value={texte}
          onInput={(e) => setTexte((e.target as HTMLInputElement).value)}
        />
        <div class="rangee filtres">
          <select class="saisie" value={classe} onChange={(e) => setClasse((e.target as HTMLSelectElement).value)} aria-label="Classe">
            <option value="">toutes les classes</option>
            {CLASSES_LANCEURS.map((c) => (
              <option key={c} value={c}>
                {CLASSES[c]!.nom}
              </option>
            ))}
          </select>
          <select class="saisie" value={ecole} onChange={(e) => setEcole((e.target as HTMLSelectElement).value)} aria-label="École">
            <option value="">toutes les écoles</option>
            {ECOLES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {universAvecSorts.length > 0 && (
          <div class="univers-filtre">
            <button class={universVu === '' ? 'puce actif' : 'puce'} onClick={() => setUnivers('')}>
              tous
            </button>
            {[g.univers.get(SRD.id) ?? SRD, ...universAvecSorts].map((u) => (
              <button key={u.id} class={universVu === u.id ? 'puce actif' : 'puce'} onClick={() => setUnivers(u.id)}>
                <Pastille couleur={u.couleur} /> {u.nom}
              </button>
            ))}
          </div>
        )}
        <div class="niveaux-sorts">
          <button class={niveau === undefined ? 'puce actif' : 'puce'} onClick={() => setNiveau(undefined)}>
            tous
          </button>
          {Array.from({ length: 10 }, (_, n) => (
            <button key={n} class={niveau === n ? 'puce actif' : 'puce'} onClick={() => setNiveau(n)}>
              {n === 0 ? 'mineurs' : n}
            </button>
          ))}
        </div>
        <div class="rangee">
          <label class="case">
            <input type="checkbox" checked={concentration} onChange={() => setConcentration(!concentration)} />
            Concentration
          </label>
          <label class="case">
            <input type="checkbox" checked={rituel} onChange={() => setRituel(!rituel)} />
            Rituel
          </label>
        </div>
        <div class="compte-creatures">
          <p class="contexte">
            {liste.length} sort{liste.length > 1 ? 's' : ''}
          </p>
          <button class="choix" onClick={() => setGerer(true)}>
            Univers
          </button>
          <button class={ajout ? 'choix ajouter' : 'choix actif ajouter'} aria-label="Ajouter" aria-expanded={ajout} onClick={() => setAjout(!ajout)}>
            {ajout ? '×' : '+'}
          </button>
        </div>
        {ajout && (
          <div class="grille-choix">
            <button class="choix" onClick={() => setEdition({})}>
              <span class="ico" aria-hidden="true">
                ✧︎
              </span>
              Un sort
            </button>
            <button class="choix" onClick={() => setGerer(true)}>
              <span class="ico" aria-hidden="true">
                ❦︎
              </span>
              Un livre de sorts (fichier)
            </button>
          </div>
        )}
        {sections.map(([lettre, l]) => {
          const ouverte = toutOuvert || ouvertes.has(lettre);
          return (
            <div key={lettre} class="section-lettre">
              <button
                class={ouverte ? 'lettre-entete ouverte' : 'lettre-entete'}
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
                  {l.map((s) => (
                    <LigneSort key={s.id} s={s} u={universPerso(g, s)} onClick={() => ouvrir(s.id)} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <p class="attribution">{g.attribution}</p>
      </div>
    </>
  );
}

function LigneSort({ s, u, onClick, droite }: { s: Sort; u?: Univers | undefined; onClick: () => void; droite?: preact.ComponentChildren }) {
  return (
    <button class="ligne" onClick={onClick}>
      {u ? <span class="pastille" style={{ background: u.couleur }} aria-hidden="true" /> : <span class="pastille b-fil" aria-hidden="true" />}
      <span class="ligne-texte">
        <span class="ligne-resume">
          {s.nom} <Marques s={s} />
        </span>
        <span class="ligne-joueur">
          {s.niveau === 0 ? 'mineur' : `niv. ${s.niveau}`} · {s.ecole}
          {u && <span class="origine-sort"> · {u.nom}</span>}
        </span>
      </span>
      {droite}
    </button>
  );
}

// ---------------------------------------------------------------- choisir ses sorts

type Partie = 'mineurs' | 'prepares' | 'livre';

export function ChoixSorts({ h, onFini }: { h: Heros; onFini: (h: Heros) => void }) {
  const g = useSorts();
  const [x, setX] = useState(h);
  const [partie, setPartie] = useState<Partie>(h.classe === 'magicien' && !h.grimoire.livre.length ? 'livre' : 'prepares');
  const [niveau, setNiveau] = useState<number>();
  const [texte, setTexte] = useState('');
  const [lu, setLu] = useState<Sort>();
  const [ouverts, setOuverts] = useState<string[]>();
  useEffect(() => {
    lireUniversSorts(base).then(setOuverts);
  }, []);
  if (!g || !ouverts) return <p class="contexte">Ouverture du recueil de sorts…</p>;
  if (lu) return <FicheSort s={lu} onRetour={() => setLu(undefined)} retour="Retour au choix des sorts" />;
  const universAvecSorts = [...g.univers.values()].filter((u) => u.id !== SRD.id && g.sorts.some((y) => universDuSort(y) === u.id));
  const basculerUnivers = (id: string) => {
    const n = ouverts.includes(id) ? ouverts.filter((y) => y !== id) : [...ouverts, id];
    setOuverts(n);
    void ecrireUniversSorts(base, n);
  };
  const l = limites(x);
  const livre = x.grimoire.livre.map((id) => g.parId.get(id)).filter(Boolean) as Sort[];
  const magicien = x.classe === 'magicien';
  const max = partie === 'mineurs' ? l.mineurs : partie === 'prepares' ? l.prepares : pagesDuLivre(x.niveau);
  const choisis = x.grimoire[partie];
  const candidats = chercherSorts(g.sorts, { classe: x.classe, texte, ...(niveau !== undefined ? { niveau } : {}) }).filter((s) =>
    // Seuls les univers ouverts sont proposés ; un sort déjà choisi reste visible pour pouvoir le retirer.
    (ouverts.includes(universDuSort(s)) || choisis.includes(s.id)) &&
    (partie === 'mineurs'
      ? s.niveau === 0
      : s.niveau >= 1 && s.niveau <= l.niveauMax && (partie !== 'prepares' || !magicien || x.grimoire.livre.includes(s.id))),
  );
  const permis = (sort: Sort) => partie !== 'livre' || peutCopier(x, sort, livre);
  const basculer = (id: string) => {
    const deja = choisis.includes(id);
    if (!deja && (choisis.length >= max || !permis(g.parId.get(id)!))) return;
    const liste = deja ? choisis.filter((y) => y !== id) : [...choisis, id];
    // Retirer un sort du livre le retire aussi des sorts préparés.
    const prepares = partie === 'livre' && deja ? x.grimoire.prepares.filter((y) => y !== id) : x.grimoire.prepares;
    setX({ ...x, grimoire: { ...x.grimoire, prepares, [partie]: liste } });
  };
  const parties: Partie[] = magicien ? ['livre', 'prepares', 'mineurs'] : l.mineurs ? ['prepares', 'mineurs'] : ['prepares'];
  const noms: Record<Partie, string> = { livre: 'Grimoire', prepares: 'Préparés', mineurs: 'Mineurs' };
  return (
    <section class="ecran">
      <h1>Sorts de {x.nom}</h1>
      <p class="contexte">{REGLE_CHANGEMENT[CHANGEMENT[x.classe] ?? 'tous']}</p>
      <div class={`grille-choix ${parties.length === 3 ? 'trois' : ''}`}>
        {parties.map((p) => (
          <button key={p} class={partie === p ? 'choix actif' : 'choix'} onClick={() => setPartie(p)}>
            {noms[p]} {x.grimoire[p].length}/{p === 'mineurs' ? l.mineurs : p === 'prepares' ? l.prepares : pagesDuLivre(x.niveau)}
          </button>
        ))}
      </div>
      {partie === 'livre' && (
        <p class="contexte">
          Ton grimoire : six sorts du 1er niveau au départ, puis deux à chaque niveau gagné, d'un niveau que tu pouvais lancer
          à ce moment-là. Au niveau {x.niveau} : {regleDuLivre(x)}
        </p>
      )}
      {partie === 'livre' && livreTropPlein(x, livre) && (
        <p class="alerte">Ton grimoire dépasse ce que la règle permet : retire quelques sorts de haut niveau.</p>
      )}
      {partie === 'prepares' && (
        <p class="contexte">Tu prépares les sorts de ton choix, de n'importe quel niveau que tu peux lancer.</p>
      )}
      {partie === 'prepares' && magicien && <p class="contexte">Le Magicien prépare ses sorts parmi ceux de son grimoire.</p>}
      {universAvecSorts.length > 0 && (
        <>
          <p class="champ-titre">Univers dont {x.nom || 'ce héros'} peut apprendre les sorts</p>
          <div class="niveaux-sorts univers-sorts">
            {[SRD, ...universAvecSorts].map((u) => (
              <button key={u.id} class={ouverts.includes(u.id) ? 'puce actif' : 'puce'} aria-pressed={ouverts.includes(u.id)} onClick={() => basculerUnivers(u.id)}>
                <span class="pastille" style={{ background: u.couleur }} aria-hidden="true" /> {u.id === SRD.id ? 'SRD' : u.nom}
              </button>
            ))}
          </div>
        </>
      )}
      <input class="saisie" type="search" placeholder="Chercher…" value={texte} onInput={(e) => setTexte((e.target as HTMLInputElement).value)} />
      {partie !== 'mineurs' && (
        <div class="niveaux-sorts">
          <button class={niveau === undefined ? 'puce actif' : 'puce'} onClick={() => setNiveau(undefined)}>
            tous
          </button>
          {Array.from({ length: l.niveauMax }, (_, n) => (
            <button key={n} class={niveau === n + 1 ? 'puce actif' : 'puce'} onClick={() => setNiveau(n + 1)}>
              {n + 1}
            </button>
          ))}
        </div>
      )}
      <div class="bloc">
        {candidats.map((s) => {
          const coche = choisis.includes(s.id);
          return (
            <div key={s.id} class={coche ? 'sort-choix coche' : 'sort-choix'}>
              <input
                type="checkbox"
                aria-label={`Choisir ${s.nom}`}
                checked={coche}
                disabled={!coche && (choisis.length >= max || !permis(s))}
                onChange={() => basculer(s.id)}
              />
              <button class="sort-nom" onClick={() => setLu(s)}>
                {s.nom}
              </button>
              <span class="sort-droite">
                {universPerso(g, s) && <span class="pastille" style={{ background: universPerso(g, s)!.couleur }} title={universPerso(g, s)!.nom} />}
                {s.niveau === 0 ? 'mineur' : `niv. ${s.niveau}`} <Marques s={s} />
              </span>
            </div>
          );
        })}
        {candidats.length === 0 && (
          <p class="contexte">{partie === 'prepares' && magicien ? 'Copie d’abord des sorts dans ton grimoire.' : 'Aucun sort.'}</p>
        )}
      </div>
      <Bouton
        onClick={async () => {
          await base.heros.put(x);
          onFini(x);
        }}
      >
        Enregistrer
      </Bouton>
      <Bouton discret onClick={() => onFini(h)}>
        Annuler
      </Bouton>
    </section>
  );
}

function livreTropPlein(h: Heros, livre: Sort[]): boolean {
  const p = plafondsDuLivre(h);
  return p.some((max, k) => k > 0 && livre.filter((x) => x.niveau >= k).length > max);
}

// ---------------------------------------------------------------- le bloc Magie de la fiche

export function BlocMagie({
  h,
  garder,
  onSort,
  onChoisir,
  lien,
}: {
  h: Heros;
  garder: (h: Heros) => void;
  onSort: (s: Sort) => void;
  onChoisir: () => void;
  lien: preact.ComponentChildren;
}) {
  const g = useSorts();
  const v = calculer(h);
  const l = limites(h);
  const nom = h.nom || 'Héros';
  const conc = h.grimoire.concentration && g?.parId.get(h.grimoire.concentration);
  const prepares = (g ? h.grimoire.prepares.map((id) => g.parId.get(id)).filter(Boolean) : []) as Sort[];
  const mineurs = (g ? h.grimoire.mineurs.map((id) => g.parId.get(id)).filter(Boolean) : []) as Sort[];
  const parNiveau = new Map<number, Sort[]>();
  for (const s of prepares) parNiveau.set(s.niveau, [...(parNiveau.get(s.niveau) ?? []), s]);
  return (
    <>
      <p>
        <strong>DD des sorts</strong> {v.ddSorts}
        <span class="fiche-sep" />
        <strong>Attaque</strong>{' '}
        <Jet titre="Attaque de sort" onJet={() => jeterD20(`${nom} : attaque de sort`, v.attaqueSorts)}>
          {signe(v.attaqueSorts)}
        </Jet>{' '}
        <span class="contexte">({NOMS_CARACS[h.caracSorts]})</span>
      </p>
      {conc && (
        <div class="concentration">
          <span>
            Concentration : <strong>{conc.nom}</strong>
          </span>
          <button class="choix" onClick={() => garder(finirConcentration(h))}>
            Terminer
          </button>
        </div>
      )}
      {v.emplacements.map((n, i) =>
        n > 0 ? (
          <div key={i} class="emplacements">
            <span>Niv. {i + 1}</span>
            {Array.from({ length: n }, (_, k) => {
              const utilises = h.emplacementsUtilises[i] ?? 0;
              const plein = k >= utilises;
              return (
                <button
                  key={k}
                  class={plein ? 'emplacement' : 'emplacement vide'}
                  aria-label={plein ? `Dépenser un emplacement de niveau ${i + 1}` : `Récupérer un emplacement de niveau ${i + 1}`}
                  onClick={() => {
                    const u = [...h.emplacementsUtilises];
                    u[i] = Math.max(0, Math.min(n, utilises + (plein ? 1 : -1)));
                    garder({ ...h, emplacementsUtilises: u });
                  }}
                />
              );
            })}
          </div>
        ) : null,
      )}
      {mineurs.length > 0 && (
        <>
          <p class="champ-titre">Sorts mineurs</p>
          <div class="bloc">
            {mineurs.map((s) => (
              <LigneSort key={s.id} s={s} u={universPerso(g, s)} onClick={() => onSort(s)} />
            ))}
          </div>
        </>
      )}
      {[...parNiveau.keys()]
        .sort((a, b) => a - b)
        .map((n) => (
          <div key={n}>
            <p class="champ-titre">Niveau {n}</p>
            <div class="bloc">
              {parNiveau.get(n)!.map((s) => (
                <LigneSort
                  key={s.id}
                  s={s}
                  u={universPerso(g, s)}
                  onClick={() => onSort(s)}
                  droite={emplacementsPossibles(h, s).length === 0 ? <span class="ligne-heure">plus d'emplacement</span> : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      <Bouton discret icone="sort" onClick={onChoisir}>
        Mes sorts ({h.grimoire.prepares.length}/{l.prepares} préparés{l.mineurs ? `, ${h.grimoire.mineurs.length}/${l.mineurs} mineurs` : ''})
      </Bouton>
      <p class="fiche-lien">Touche un sort pour le lire et le lancer. {lien}</p>
    </>
  );
}

const CLE_UNIVERS = 'nfcquest.sorts.univers';
const CLE_SECTIONS = 'nfcquest.sorts.sections';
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
    /* stockage indisponible : la mémoire vit le temps de la page */
  }
}
