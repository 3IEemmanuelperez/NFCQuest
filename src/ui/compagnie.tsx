// La Compagnie : la liste des héros, leurs fiches vivantes, et la saisie pas à pas.
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARACS } from '../domaine/bestiaire';
import { caracCourt, caracLong, competenceDe } from '../domaine/intitules';
import { QuestionIntitules } from './intitules';
import { exporterHeros, importerHeros, lireFichierHeros, nomFichierHeros } from '../domaine/echangeHeros';
import { changerPv, creerHeros, effacerHeros, enregistrerHeros, lireHeros, listerHeros, reposDeLaCompagnie, reposDeLaNuit, xpDesHeros, herosPresents, type BilanNuit } from '../domaine/compagnie';
import { quetesOuvertes } from '../domaine/jeu';
import type { Quete } from '../domaine/types';
import { FPS, libelleFp, palierDuNiveau, xpDuFp, type Fp } from '../domaine/combat';
import { listerUnivers, type Univers } from '../domaine/univers';
import { JaugeXp } from './combat';
import { AgonieHeros, engagerAntagoniste } from './melee';
import { BlocMagie, ChoixSorts, FicheSort } from './sorts';
import { BlocAptitudes } from './aptitudes';
import { chargerAptitudes, nouvellesAptitudes } from '../domaine/aptitudes';
import { CHANGEMENT, lanceDesSorts, nomDegats, nouveautesDuNiveau, type Sort } from '../domaine/sorts';
import { allerA, useNavigation } from './navigation';
import {
  appliquerClasse,
  estMagique,
  progressionDuHeros,
  calculer,
  CLASSES,
  depenserDeVie,
  COMPETENCES,
  armeDepuisSrd,
  especesSrd,
  nomArmeSrd,
  nomArmureSrd,
  nomEspece,
  nomSousClasse,
  FACES,
  libelleDegats,
  nomClasse,
  nomClasseSrd,
  ORDRE_CLASSES,
  sousClasseSrdDe,
  sansCorrection,
  TYPES_DEGATS,
  type Arme,
  type ArmeSrd,
  type ArmureSrd,
  type Possession,
  NOMS_CATEGORIES,
  possessionArmure,
  possessionBouclier,
  possessionObjet,
  type Capacite,
  type LigneDegats,
  type Carac,
  type Heros,
} from '../domaine/heros';
import { base } from '../donnees/base';
import armesJson from '../../data/armes.json';
import armuresJson from '../../data/armures.json';
import { Bouton, Ecran, Gras } from './commun';
import { jeter4d6, jeterAttaque, jeterD20, jeterDegats, jeterFormule, Jet } from './des';
import { Ico } from './icones';
import { PortraitDe } from './portrait';
import { ChoixGenre } from './ChoixGenre';
import { chargerRegles, type ObjetMagique } from '../domaine/regles';
import { listerObjetsPerso, possessionDepuisObjet, universDeLObjet } from '../domaine/objetsPerso';
import { SRD } from '../domaine/univers';
import { locale, t, table, tp } from '../i18n';

const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

type Vue =
  | { type: 'liste' }
  | { type: 'fiche'; id: string; ouvrirSorts?: boolean; n?: number }
  | { type: 'edition'; h: Heros; etape: Etape; creation: boolean; versQuete?: boolean };

export function EcranCompagnie() {
  const [vue, setVue] = useState<Vue>({ type: 'liste' });
  const nav = useNavigation();
  // Depuis l'Aube : « Changer les sorts préparés de Mira » ouvre directement son choix de sorts.
  useEffect(() => {
    if (nav.herosId) setVue({ type: 'fiche', id: nav.herosId, ouvrirSorts: nav.ouvrirSorts ?? false, n: nav.jeton });
    // Depuis une quête qui n'a personne pour partir : on crée le héros, puis on y retourne.
    if (nav.nouveauHeros) setVue({ type: 'edition', h: creerHeros(), etape: 'identite', creation: true, versQuete: true });
  }, [nav.jeton]);

  if (vue.type === 'edition') {
    return (
      <Edition
        initial={vue.h}
        etape={vue.etape}
        creation={vue.creation}
        onFini={(h) => {
          setVue(h ? { type: 'fiche', id: h.id } : { type: 'liste' });
          if (h && vue.versQuete) allerA({ onglet: 'quete' });
        }}
      />
    );
  }
  if (vue.type === 'fiche') {
    return (
      <FicheHeros
        key={`${vue.id}-${vue.n ?? 0}`}
        id={vue.id}
        ouvrirSorts={vue.ouvrirSorts ?? false}
        onModifier={(h, etape) => setVue({ type: 'edition', h, etape, creation: false })}
        onRetour={() => setVue({ type: 'liste' })}
      />
    );
  }
  return (
    <ListeCompagnie
      onOuvrir={(id) => setVue({ type: 'fiche', id })}
      onNouveau={() => setVue({ type: 'edition', h: creerHeros(), etape: 'identite', creation: true })}
    />
  );
}

// ---------------------------------------------------------------- les fiches changent ailleurs

const ecouteurs = new Set<() => void>();
/** À appeler quand une fiche change hors de la Compagnie (PV en combat, repos…). */
export function signalerHeros() {
  for (const f of ecouteurs) f();
}
export function surModifHeros(f: () => void) {
  ecouteurs.add(f);
  return () => {
    ecouteurs.delete(f);
  };
}

// ---------------------------------------------------------------- la liste

function ListeCompagnie({ onOuvrir, onNouveau }: { onOuvrir: (id: string) => void; onNouveau: () => void }) {
  const [heros, setHeros] = useState<Heros[]>();
  const [quetes, setQuetes] = useState<Quete[]>([]);
  const [presents, setPresents] = useState<string[]>([]);
  /** 5.9 : les héros cochés pour l'export (absent : on n'exporte pas). */
  const [aExporter, setAExporter] = useState<string[]>();
  const [message, setMessage] = useState<string>();
  const choix = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const lire = async () => {
      setHeros(await listerHeros(base));
      setQuetes(await quetesOuvertes(base));
      setPresents((await herosPresents(base)).map((h) => h.id));
    };
    lire();
    return surModifHeros(lire);
  }, []);
  if (!heros) return null;
  const exporter = async (ids: string[]) => {
    const fichier = await exporterHeros(base, ids);
    const f = new File([JSON.stringify(fichier, null, 1)], nomFichierHeros(fichier), { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) navigator.share({ files: [f] }).catch(() => undefined);
    else {
      const url = URL.createObjectURL(f);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    setAExporter(undefined);
  };
  // 6.15 : un ou plusieurs fichiers de héros d'un coup.
  const importer = async (ev: Event) => {
    const input = ev.target as HTMLInputElement;
    const fichiers = [...(input.files ?? [])];
    input.value = '';
    if (!fichiers.length) return;
    const arrives: string[] = [];
    const erreurs: string[] = [];
    for (const f of fichiers) {
      try {
        const faits = await importerHeros(base, lireFichierHeros(await f.text()));
        arrives.push(...faits.map((h) => h.nom || t('compagnie.sansNom')));
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        erreurs.push(fichiers.length > 1 ? `${f.name} : ${m}` : m);
      }
    }
    setMessage([arrives.length ? tp('compagnie.arrivent', arrives.length, { noms: arrives.join(', ') }) : '', ...erreurs].filter(Boolean).join(' '));
    setHeros(await listerHeros(base));
  };
  if (aExporter) {
    const coche = (id: string) => setAExporter(aExporter.includes(id) ? aExporter.filter((x) => x !== id) : [...aExporter, id]);
    return (
      <>
        <h2>{t('compagnie.exporterTitre')}</h2>
        <p class="contexte">{t('compagnie.exporterAide')}</p>
        <div class="bloc">
          {heros.map((h) => (
            <label key={h.id} class="case">
              <input type="checkbox" checked={aExporter.includes(h.id)} onChange={() => coche(h.id)} />
              {h.nom || t('compagnie.sansNom')} · {nomClasse(h)} {h.niveau}
              {h.actif ? '' : t('compagnie.auRepos')}
            </label>
          ))}
        </div>
        <Bouton icone="partager" desactive={!aExporter.length} onClick={() => void exporter(aExporter)}>
          {aExporter.length > 1 ? t('compagnie.exporterCes', { n: aExporter.length }) : t('compagnie.exporterCe')}
        </Bouton>
        <Bouton discret icone="retour" onClick={() => setAExporter(undefined)}>
          {t('commun.annuler')}
        </Bouton>
      </>
    );
  }
  const actifs = heros.filter((h) => h.actif);
  const repos = heros.filter((h) => !h.actif);
  // Avec plusieurs quêtes ouvertes, chaque héros dit laquelle il vit.
  const ouLe = (h: Heros) => (quetes.length > 1 ? quetes.find((q) => q.herosIds?.includes(h.id)) : undefined);
  const ligne = (h: Heros) => {
    const v = calculer(h);
    return (
      <button key={h.id} class="ligne heros-ligne" onClick={() => onOuvrir(h.id)}>
        <span class="pastille b-compagnie" aria-hidden="true" />
        <span class="ligne-texte">
          <span class="ligne-resume">{h.nom || t('compagnie.sansNom')}</span>
          <span class="ligne-joueur">
            {t('compagnie.classeCa', { classe: nomClasse(h), n: h.niveau, ca: v.ca })}
            {ouLe(h) && (ouLe(h)!.statut === 'active' ? t('compagnie.avecToi') : t('compagnie.dans', { titre: ouLe(h)!.titre }))}
          </span>
          <span class="barre">
            <span class="barre-pleine pv-barre" style={{ width: `${Math.min(100, (100 * h.pv.actuels) / v.pvMax)}%` }} />
          </span>
        </span>
        <span class="ligne-heure">
          {h.pv.actuels}/{v.pvMax}
          {h.pv.temporaires ? ` +${h.pv.temporaires}` : ''}
        </span>
      </button>
    );
  };
  return (
    <>
      {actifs.length === 0 ? (
        <p class="contexte">{t('compagnie.personne')}</p>
      ) : (
        <div class="bloc">{actifs.map(ligne)}</div>
      )}
      <Bouton icone="ajouter" onClick={onNouveau}>
        {t('compagnie.nouveau')}
      </Bouton>
      {presents.length > 0 && (
        <Repos heros={actifs.filter((h) => presents.includes(h.id))} onFait={() => listerHeros(base).then(setHeros)} />
      )}
      {repos.length > 0 && (
        <details class="anciens">
          <summary>{t('compagnie.auReposN', { n: repos.length })}</summary>
          <div class="bloc">{repos.map(ligne)}</div>
        </details>
      )}
      {message && <p class="carte info">{message}</p>}
      <div class="rangee">
        {heros.length > 0 && (
          <Bouton discret icone="partager" onClick={() => (setMessage(undefined), setAExporter(actifs.map((h) => h.id)))}>
            {t('compagnie.exporter')}
          </Bouton>
        )}
        <Bouton discret icone="importer" onClick={() => choix.current?.click()}>
          {t('compagnie.importer')}
        </Bouton>
      </div>
      {/* Sans filtre : sur iPhone, une extension inconnue serait grisée dans Fichiers. Le contenu est vérifié. */}
      <input ref={choix} type="file" multiple hidden onChange={importer} />
    </>
  );
}

// ---------------------------------------------------------------- repos

/** À l'Aube : ce que la nuit a rendu à la Compagnie (appliqué une seule fois). */
export function ReposNuit() {
  const [bilan, setBilan] = useState<BilanNuit>();
  useEffect(() => {
    reposDeLaNuit(base).then((b) => {
      setBilan(b);
      if (b.sorte !== 'aucun') signalerHeros();
    });
  }, []);
  if (!bilan || bilan.sorte === 'aucun') return null;
  return (
    <div class="carte repos">
      {bilan.sorte === 'long' ? (
        <p>
          <Gras texte={tp('repos.nuitReparatrice', bilan.heros.length, { noms: bilan.heros.map((h) => h.nom).join(', ') })} />
        </p>
      ) : (
        <p>
          <Gras texte={t('repos.nuitHachee')} />
        </p>
      )}
      {bilan.sorte === 'long' &&
        bilan.heros
          .filter((h) => CHANGEMENT[h.classe] === 'tous' || CHANGEMENT[h.classe] === 'un')
          .map((h) => (
            <Bouton key={h.id} discret icone="sort" onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie', herosId: h.id, ouvrirSorts: true })}>
              {CHANGEMENT[h.classe] === 'tous' ? t('repos.sortsPrepares', { nom: h.nom }) : t('repos.changerSort', { nom: h.nom })}
            </Bouton>
          ))}
    </div>
  );
}

function Repos({ heros, onFait }: { heros: Heros[]; onFait: () => void }) {
  const [vue, setVue] = useState<'' | 'court' | 'long' | 'fait-long' | 'fait-court'>('');
  if (vue === 'court') return <ReposCourt heros={heros} onFini={() => (setVue('fait-court'), onFait())} />;
  return (
    <div class="carte repos">
      {vue === 'long' ? (
        <>
          <p>{t('repos.longAide')}</p>
          <div class="rangee">
            <Bouton
              onClick={async () => {
                await reposDeLaCompagnie(base, 'long');
                signalerHeros();
                setVue('fait-long');
                onFait();
              }}
            >
              {t('repos.seReposer')}
            </Bouton>
            <Bouton discret onClick={() => setVue('')}>
              {t('commun.annuler')}
            </Bouton>
          </div>
        </>
      ) : (
        <>
          {vue === 'fait-long' && <p class="contexte">{t('repos.longFini')}</p>}
          {vue === 'fait-court' && <p class="contexte">{t('repos.courtFini')}</p>}
          <div class="rangee">
            <Bouton discret onClick={() => setVue('court')}>
              {t('repos.court')}
            </Bouton>
            <Bouton discret onClick={() => setVue('long')}>
              {t('repos.long')}
            </Bouton>
          </div>
          <p class="contexte">{t('repos.crepuscule')}</p>
        </>
      )}
    </div>
  );
}

/** Repos court : chacun dépense ses dés de vie, puis les capacités « repos court » reviennent. */
export function ReposCourt({ heros, onFini }: { heros: Heros[]; onFini: () => void }) {
  const [hs, setHs] = useState(heros);
  const [soins, setSoins] = useState<Record<string, number[]>>({});
  return (
    <div class="carte repos">
      <p>{t('repos.courtAide')}</p>
      {hs.map((h) => {
        const v = calculer(h);
        return (
          <div key={h.id} class="repos-heros">
            <p>
              <strong>{h.nom}</strong> {t('repos.etat', { pv: h.pv.actuels, max: v.pvMax, d: v.desDeVieRestants, n: h.niveau })}
              {(soins[h.id] ?? []).length > 0 && <span class="contexte"> · +{soins[h.id]!.join(', +')}</span>}
            </p>
            <button
              class="choix"
              disabled={v.desDeVieRestants < 1 || h.pv.actuels < 1 || h.pv.actuels >= v.pvMax}
              onClick={async () => {
                const l = jeterFormule(t('repos.deDeVieLibelle', { nom: h.nom }), `1d${v.deDeVie}`);
                const r = depenserDeVie(h, l.total);
                await base.heros.put(r.h);
                setHs(hs.map((x) => (x.id === h.id ? r.h : x)));
                setSoins({ ...soins, [h.id]: [...(soins[h.id] ?? []), r.soin] });
                signalerHeros();
              }}
            >
              {t('repos.depenser', { f: v.deDeVie, mod: signe(v.mod.con) })}
            </button>
          </div>
        );
      })}
      <Bouton
        onClick={async () => {
          await reposDeLaCompagnie(base, 'court');
          signalerHeros();
          onFini();
        }}
      >
        {t('repos.finCourt')}
      </Bouton>
    </div>
  );
}

// ---------------------------------------------------------------- la fiche vivante

export function FicheHeros({
  id,
  onModifier,
  onRetour,
  enCombat = false,
  ouvrirSorts = false,
}: {
  id: string;
  ouvrirSorts?: boolean;
  onModifier?: (h: Heros, etape: Etape) => void;
  onRetour: () => void;
  /** Ouverte depuis le Combat : on joue, on ne modifie pas la fiche. */
  enCombat?: boolean;
}) {
  const [h, setH] = useState<Heros>();
  const [xp, setXp] = useState(0);
  const [effacer, setEffacer] = useState(false);
  const [sortOuvert, setSortOuvert] = useState<Sort>();
  const [choix, setChoix] = useState(ouvrirSorts);
  const [nouveautes, setNouveautes] = useState<string[]>();
  useEffect(() => {
    const lire = () => {
      lireHeros(base, id).then(setH);
      xpDesHeros(base).then((m) => setXp(m.get(id) ?? 0));
    };
    lire();
    // Le Grimoire garde ses onglets ouverts : quand le Combat touche aux PV, la fiche se relit.
    return surModifHeros(lire);
  }, [id]);
  if (!h) return null;
  const p = progressionDuHeros(h, xp);
  if (choix) {
    return (
      <ChoixSorts
        h={h}
        onFini={(x) => {
          setH(x);
          setChoix(false);
          signalerHeros();
        }}
      />
    );
  }
  if (sortOuvert) {
    return (
      <FicheSort
        s={sortOuvert}
        h={h}
        onChange={(x) => {
          setH(x);
          signalerHeros();
        }}
        onRetour={() => setSortOuvert(undefined)}
        retour={t('fiche.retourA', { nom: h.nom || t('fiche.laFiche') })}
      />
    );
  }

  const v = calculer(h);
  const garder = async (suivant: Heros) => {
    setH(suivant);
    await base.heros.put(suivant);
    signalerHeros();
  };
  const lien = (etape: Etape) =>
    onModifier && !enCombat ? (
      <button class="modifier-lien" onClick={() => onModifier(h, etape)}>
        {t('fiche.modifier')}
      </button>
    ) : null;
  const nom = h.nom || t('compagnie.sansNom');

  return (
    <section class="ecran fiche fiche-heros">
      <div class="fiche-tete">
        <div class="fiche-tete-texte">
          <h1>{nom}</h1>
          <p class="fiche-type">
            {[nomEspece(h.espece, h.genre), t('fiche.classeNiveau', { classe: nomClasse(h), n: h.niveau })].filter(Boolean).join(', ')}
            {h.antagoniste &&
              t('fiche.antagoniste', { fp: libelleFp(h.antagoniste.fp), xp: xpDuFp(h.antagoniste.fp).toLocaleString(locale()) })}{' '}
            {lien('identite')}
          </p>
        </div>
        <PortraitDe famille="heros" cibleId={h.id} nom={nom} />
      </div>

      <PointsDeVie h={h} pvMax={v.pvMax} onChange={setH} />

      {!h.antagoniste && <JaugeXp p={p} />}
      {p.peutMonter && !enCombat && !h.antagoniste && (
        <Bouton
          onClick={async () => {
            const suivant = await enregistrerHeros(base, { ...h, niveau: h.niveau + 1 });
            setH(suivant);
            const apt = nouvellesAptitudes(suivant, await chargerAptitudes()).map((x) => x.nom);
            setNouveautes([...(apt.length ? [t('fiche.nouvellesAptitudes', { liste: apt.join(', ') })] : []), ...nouveautesDuNiveau(suivant)]);
            signalerHeros();
          }}
        >
          {t('fiche.passerNiveau', { n: h.niveau + 1 })}
        </Bouton>
      )}
      {nouveautes && nouveautes.length > 0 && (
        <div class="carte nouveautes">
          <p>
            <Gras texte={t('fiche.niveauAtteint', { n: h.niveau, liste: nouveautes.join(' ; ') })} />
          </p>
          <div class="rangee">
            {lanceDesSorts(h) && <Bouton onClick={() => (setNouveautes(undefined), setChoix(true))}>{t('fiche.choisirSorts')}</Bouton>}
            <Bouton discret onClick={() => setNouveautes(undefined)}>
              {t('fiche.plusTard')}
            </Bouton>
          </div>
        </div>
      )}

      <div class="fiche-bloc">
        <p>
          <strong>{t('sort.ca')}</strong> {v.ca}
          <span class="fiche-sep" />
          <strong>{t('bestiaire.initiative')}</strong>{' '}
          <Jet titre={t('bestiaire.lancerInitiative')} onJet={() => jeterD20(t('bestiaire.jetInitiative', { nom }), v.initiative)}>
            {signe(v.initiative)}
          </Jet>
          <span class="fiche-sep" />
          <strong>{t('sort.vitesse')}</strong> {h.vitesse}
        </p>
        <p>
          <strong>{t('fiche.desDeVie')}</strong> {v.desDeVieRestants}/{h.niveau} (d{v.deDeVie})
          <span class="fiche-sep" />
          <strong>{t('fiche.maitrise')}</strong> {signe(v.maitrise)}
          <span class="fiche-sep" />
          <strong>{t('fiche.perceptionPassive')}</strong> {v.perceptionPassive} {lien('combat')}
        </p>
        <label class="case">
          <input type="checkbox" checked={h.inspiration} onChange={() => garder({ ...h, inspiration: !h.inspiration })} />
          {t('fiche.inspiration')}
        </label>
      </div>

      <table class="caracs">
        <thead>
          <tr>
            <th />
            <th />
            <th>{t('sort.mod')}</th>
            <th>{t('sort.js')}</th>
          </tr>
        </thead>
        <tbody>
          {CARACS.map((k) => (
            <tr key={k}>
              <th>{caracCourt(k, h.intitules)}</th>
              <td>{h.carac[k]}</td>
              <td>
                <Jet titre={t('jet.test', { carac: caracLong(k, h.intitules) })} onJet={() => jeterD20(t('jet.caracDe', { nom, carac: caracLong(k, h.intitules) }), v.mod[k])}>
                  {signe(v.mod[k])}
                </Jet>
              </td>
              <td>
                <Jet titre={t('jet.sauvegardeDe', { carac: caracLong(k, h.intitules) })} onJet={() => jeterD20(t('jet.jsDe', { nom, carac: caracLong(k, h.intitules) }), v.js[k])}>
                  {signe(v.js[k])}
                </Jet>
                {h.jsMaitrise.includes(k) && (
                  <span class="marque" title={t('fiche.maitriseTitre')}>
                    ●
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="fiche-lien">{lien('caracs')}</p>

      <details class="fiche-section">
        <summary>{t('fiche.competences')}</summary>
        <div class="competences">
          {COMPETENCES.map(({ nom: c }) => (
            <span key={c} class={h.competences[c] ? 'competence maitrisee' : 'competence'}>
              <span>
                {competenceDe(c, h.intitules)}
                {h.competences[c] === 2 ? ' ◆' : h.competences[c] ? ' ●' : ''}
              </span>
              <Jet titre={t('jet.test', { carac: competenceDe(c, h.intitules) })} onJet={() => jeterD20(t('jet.caracDe', { nom, carac: competenceDe(c, h.intitules) }), v.comp[c]!)}>
                {signe(v.comp[c]!)}
              </Jet>
            </span>
          ))}
        </div>
        <p class="fiche-lien">
          {t('fiche.legendeMaitrise')} {lien('maitrises')}
        </p>
      </details>

      <details class="fiche-section">
        <summary>{t('fiche.armes')}</summary>
        {h.armes.length === 0 && <p class="contexte">{t('fiche.aucuneArme')}</p>}
        {h.armes.map((a) => {
          const va = v.armes[a.id]!;
          return (
            <p key={a.id} class="fiche-entree">
              <strong>
                <em>{a.nom || t('fiche.arme')}.</em>
              </strong>{' '}
              {va.magique && <span class="magique">{t('fiche.magique')}</span>}
              <Jet
                titre={t('fiche.attaqueDe', { nom: a.nom })}
                onJet={() => jeterAttaque(`${nom} · ${a.nom}${va.magique ? t('fiche.magiqueParenthese') : ''}`, va.toucher, va.lignes)}
              >
                {signe(va.toucher)}
              </Jet>{' '}
              · <Jet titre={t('fiche.degatsDe', { nom: a.nom })} onJet={() => jeterDegats(`${nom} · ${a.nom}${va.magique ? t('fiche.magiqueParenthese') : ''}`, va.lignes)}>
                {libelleDegats(va.lignes)}
              </Jet>
              {a.notes && <span class="ligne-joueur"> {a.notes}</span>}
            </p>
          );
        })}
        <p class="fiche-lien">
          {t('fiche.toucheBonus')} {lien('armes')}
        </p>
      </details>

      {lanceDesSorts(h) && (
        <details class="fiche-section">
          <summary>{t('fiche.magie')}</summary>
          <BlocMagie h={h} garder={garder} onSort={setSortOuvert} onChoisir={() => setChoix(true)} lien={lien('magie')} />
        </details>
      )}
      {h.sorts && !lanceDesSorts(h) && (
        <details class="fiche-section">
          <summary>{t('fiche.magie')}</summary>
          <p>
            <strong>{t('sort.dd')}</strong> {v.ddSorts}
            <span class="fiche-sep" />
            <strong>{t('sort.attaqueTitre')}</strong>{' '}
            <Jet titre={t('sort.attaqueDeSort')} onJet={() => jeterD20(t('jet.attaqueSort', { nom }), v.attaqueSorts)}>
              {signe(v.attaqueSorts)}
            </Jet>{' '}
            <span class="contexte">({caracCourt(h.caracSorts, h.intitules)})</span>
          </p>
          {v.emplacements.map((n, i) =>
            n > 0 ? (
              <div key={i} class="emplacements">
                <span>{t('sort.nivCourt', { n: i + 1 })}</span>
                {Array.from({ length: n }, (_, k) => {
                  const utilises = h.emplacementsUtilises[i] ?? 0;
                  const plein = k >= utilises;
                  return (
                    <button
                      key={k}
                      class={plein ? 'emplacement' : 'emplacement vide'}
                      aria-label={plein ? t('sort.depenser', { n: i + 1 }) : t('sort.recuperer', { n: i + 1 })}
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
          <p class="fiche-lien">
            {t('fiche.pastille')} {lien('magie')}
          </p>
        </details>
      )}

      {CLASSES[h.classe] && (
        <details class="fiche-section">
          <summary>{t('fiche.aptitudes')}</summary>
          <BlocAptitudes h={h} garder={garder} />
        </details>
      )}

      <details class="fiche-section">
        <summary>{t('fiche.autresCapacites')}</summary>
        {h.capacites.length === 0 && <p class="contexte">{t('fiche.capacitesAide')}</p>}
        {h.capacites.map((c) => (
          <div key={c.id} class="capacite">
            <span>
              {c.nom}
              <span class="contexte">{c.recup === 'court' ? t('fiche.recupCourt') : t('fiche.recupLong')}</span>
            </span>
            <div class="compteur">
              <button
                class="choix"
                aria-label={t('fiche.utiliser', { nom: c.nom })}
                onClick={() => garder(majCapacite(h, c.id, Math.max(0, c.restant - 1)))}
              >
                −
              </button>
              <span>
                {c.restant}/{c.max}
              </span>
              <button
                class="choix"
                aria-label={t('fiche.recuperer', { nom: c.nom })}
                onClick={() => garder(majCapacite(h, c.id, Math.min(c.max, c.restant + 1)))}
              >
                +
              </button>
            </div>
          </div>
        ))}
        <p class="fiche-lien">{lien('magie')}</p>
      </details>

      <details class="fiche-section">
        <summary>{t('fiche.equipement')}</summary>
        <p class="contexte">{t('fiche.caDetail', { ca: v.ca, detail: v.caDetail.join(' + ') })}</p>
        {v.alertes.map((a) => (
          <p key={a} class="alerte">
            {a}
          </p>
        ))}
        {h.possessions.length === 0 && <p class="contexte">{t('fiche.rien')}</p>}
        {h.possessions.map((p) => (
          <label key={p.id} class="case possession">
            <input
              type="checkbox"
              checked={p.equipe}
              onChange={() => garder({ ...h, possessions: h.possessions.map((x) => (x.id === p.id ? { ...x, equipe: !x.equipe } : x)) })}
            />
            <span>
              {p.quantite > 1 ? `${p.quantite} × ` : ''}
              {p.nom || t('fiche.objet')}
              {p.magique && <span class="magique"> ✦</span>}
              <span class="contexte"> {resumePossession(p)}</span>
            </span>
          </label>
        ))}
        {h.equipement && <p class="fiche-entree">{h.equipement}</p>}
        <p class="fiche-lien">
          {t('fiche.coche')} {lien('equipement')}
        </p>
      </details>

      <details class="fiche-section">
        <summary>{t('fiche.notes')}</summary>
        {h.notes ? <p class="fiche-entree">{h.notes}</p> : <p class="contexte">{t('fiche.aucuneNote')}</p>}
        <p class="fiche-lien">{lien('notes')}</p>
      </details>

      {h.antagoniste && !enCombat && (
        <Bouton icone="combat" onClick={() => void engagerAntagoniste(h)}>
          {t('fiche.combattre', { nom })}
        </Bouton>
      )}
      <Bouton discret icone="retour" onClick={onRetour}>
        {enCombat ? t('fiche.retourCombat') : h.antagoniste ? t('fiche.retourBestiaire') : t('fiche.retourCompagnie')}
      </Bouton>
      {!enCombat && (
      <div class="rangee">
        {!h.antagoniste && (
          <Bouton
            discret
            onClick={async () => {
              await garder({ ...h, actif: !h.actif });
            }}
          >
            {h.actif ? t('fiche.mettreRepos') : t('fiche.rappeler')}
          </Bouton>
        )}
        {effacer ? (
          <Bouton
            onClick={async () => {
              await effacerHeros(base, h.id);
              onRetour();
            }}
          >
            <Ico n="effacer" />
            {t('fiche.ouiEffacer', { nom })}
          </Bouton>
        ) : (
          <Bouton discret onClick={() => setEffacer(true)}>
            {t('fiche.effacer')}
          </Bouton>
        )}
      </div>
      )}
    </section>
  );
}

function majCapacite(h: Heros, id: string, restant: number): Heros {
  return { ...h, capacites: h.capacites.map((c) => (c.id === id ? { ...c, restant } : c)) };
}

function PointsDeVie({ h, pvMax, onChange }: { h: Heros; pvMax: number; onChange: (h: Heros) => void }) {
  const [n, setN] = useState('');
  const valeur = Math.max(0, Math.floor(Number(n)) || 0);
  const appliquer = async (delta: number) => {
    const suivant = await changerPv(base, h.id, delta);
    if (suivant) onChange(suivant);
    setN('');
    signalerHeros();
  };
  const temporaires = async () => {
    const suivant = { ...h, pv: { ...h.pv, temporaires: valeur } };
    await base.heros.put(suivant);
    onChange(suivant);
    setN('');
    signalerHeros();
  };
  return (
    <div class={h.pv.actuels === 0 ? 'carte pv-carte a-terre' : 'carte pv-carte'}>
      <p class="pv-total">
        <strong>{h.pv.actuels}</strong> {t('fiche.pv', { max: pvMax })}
        {h.pv.temporaires > 0 && <span class="pv-temp">{t('fiche.temporaires', { n: h.pv.temporaires })}</span>}
      </p>
      <div class="barre">
        <span class="barre-pleine pv-barre" style={{ width: `${Math.min(100, (100 * h.pv.actuels) / pvMax)}%` }} />
      </div>
      <AgonieHeros h={h} onChange={async () => onChange((await lireHeros(base, h.id)) ?? h)} />
      <div class="pv-saisie">
        <input
          class="saisie"
          type="number"
          inputMode="numeric"
          min="0"
          placeholder={t('fiche.pvPlaceholder')}
          value={n}
          onInput={(e) => setN((e.target as HTMLInputElement).value)}
          aria-label={t('fiche.pvAria')}
        />
        <button class="choix" disabled={!valeur} onClick={() => appliquer(-valeur)}>
          {t('fiche.degats')}
        </button>
        <button class="choix" disabled={!valeur} onClick={() => appliquer(valeur)}>
          {t('fiche.soins')}
        </button>
        <button class="choix" disabled={!n} onClick={temporaires}>
          {t('fiche.temp')}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- la saisie, une étape par écran

export type Etape = 'identite' | 'caracs' | 'maitrises' | 'equipement' | 'combat' | 'armes' | 'magie' | 'notes';
const ETAPES: Etape[] = ['identite', 'caracs', 'maitrises', 'equipement', 'combat', 'armes', 'magie', 'notes'];
const TITRES = table<Etape>({
  identite: 'etape.identite',
  caracs: 'etape.caracs',
  maitrises: 'etape.maitrises',
  equipement: 'etape.equipement',
  combat: 'etape.combat',
  armes: 'etape.armes',
  magie: 'etape.magie',
  notes: 'etape.notes',
});

export function Edition({
  initial,
  etape: depart,
  creation,
  onFini,
}: {
  initial: Heros;
  etape: Etape;
  creation: boolean;
  onFini: (h?: Heros) => void;
}) {
  const [h, setH] = useState(initial);
  const [etape, setEtape] = useState(depart);
  const i = ETAPES.indexOf(etape);
  const enregistrer = async () => {
    const fiche = await enregistrerHeros(base, h);
    signalerHeros();
    onFini(fiche);
  };
  const nomManquant = !h.nom.trim();

  return (
    <Ecran titre={t('edition.titre', { nom: h.nom.trim() || (h.antagoniste ? t('edition.nouvelAntagoniste') : t('compagnie.nouveau')), etape: TITRES[etape] })}>
      {creation && (
        <p class="contexte">
          {t('edition.etapeSur', { i: i + 1, n: ETAPES.length })}
        </p>
      )}
      {etape === 'identite' && <EtapeIdentite h={h} setH={setH} />}
      {etape === 'caracs' && <EtapeCaracs h={h} setH={setH} />}
      {etape === 'maitrises' && <EtapeMaitrises h={h} setH={setH} />}
      {etape === 'equipement' && <EtapeEquipement h={h} setH={setH} />}
      {etape === 'combat' && <EtapeCombat h={h} setH={setH} />}
      {etape === 'armes' && <EtapeArmes h={h} setH={setH} />}
      {etape === 'magie' && <EtapeMagie h={h} setH={setH} />}
      {etape === 'notes' && <EtapeNotes h={h} setH={setH} />}

      {creation ? (
        <>
          {nomManquant && etape === 'identite' && <p class="contexte">{t('edition.nomManquant')}</p>}
          {i < ETAPES.length - 1 ? (
            <Bouton desactive={nomManquant} onClick={() => setEtape(ETAPES[i + 1]!)}>
              {t('edition.suivant')}
            </Bouton>
          ) : (
            <Bouton desactive={nomManquant} icone="valider" onClick={enregistrer}>
              {h.antagoniste ? t('edition.ranger', { nom: h.nom }) : t('edition.accueillir', { nom: h.nom })}
            </Bouton>
          )}
          {i > 0 ? (
            <Bouton discret onClick={() => setEtape(ETAPES[i - 1]!)}>
              {t('edition.precedent')}
            </Bouton>
          ) : (
            <Bouton discret onClick={() => onFini()}>
              {t('edition.abandonner')}
            </Bouton>
          )}
        </>
      ) : (
        <>
          <Bouton desactive={nomManquant} onClick={enregistrer}>
            {t('edition.enregistrer')}
          </Bouton>
          <Bouton discret onClick={() => onFini(initial)}>
            {t('commun.annuler')}
          </Bouton>
        </>
      )}
    </Ecran>
  );
}

interface PropsEtape {
  h: Heros;
  setH: (h: Heros) => void;
}

export function Nombre({
  valeur,
  onChange,
  libelle,
  min = 0,
  max = 99,
}: {
  valeur: number;
  onChange: (n: number) => void;
  libelle: string;
  min?: number;
  max?: number;
}) {
  return (
    <input
      class="saisie nombre"
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={valeur}
      aria-label={libelle}
      onInput={(e) => {
        const texte = (e.target as HTMLInputElement).value;
        if (texte === '') return;
        onChange(Math.max(min, Math.min(max, Math.floor(Number(texte)) || 0)));
      }}
    />
  );
}

/** Un nombre calculé que l'on peut corriger : vide = le calcul, sinon la valeur imposée. */
export function Corrigeable({ h, setH, cle, libelle }: PropsEtape & { cle: string; libelle: string }) {
  const calcule = sansCorrection(h, cle) ?? 0;
  const corrige = h.corrections[cle];
  const changer = (texte: string) => {
    const { [cle]: _, ...reste } = h.corrections;
    const n = Number(texte.replace('−', '-'));
    setH({ ...h, corrections: texte.trim() === '' || Number.isNaN(n) ? reste : { ...reste, [cle]: Math.floor(n) } });
  };
  return (
    <label class="corrigeable">
      <span>{libelle}</span>
      <input
        class="saisie nombre"
        type="text"
        inputMode="numeric"
        placeholder={String(calcule)}
        value={corrige ?? ''}
        onInput={(e) => changer((e.target as HTMLInputElement).value)}
      />
      <span class="contexte">{corrige === undefined ? t('edition.calcule') : t('edition.calcul', { n: calcule })}</span>
    </label>
  );
}

function EtapeIdentite({ h, setH }: PropsEtape) {
  return (
    <>
      <label class="champ">
        {t('edition.nom')}
        <input class="saisie" value={h.nom} onInput={(e) => setH({ ...h, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <ChoixGenre
        valeur={h.genre}
        aide
        onChoix={(genre) => {
          const { genre: _, ...reste } = h;
          setH(genre ? { ...reste, genre } : reste);
        }}
      />
      <ChoixOuAutre
        titre={t('edition.espece')}
        options={especesSrd(h.genre)}
        valeur={nomEspece(h.espece, h.genre)}
        exemple={t('edition.exempleEspece')}
        onChange={(espece) => setH({ ...h, espece })}
      />
      <p class="champ-titre">{t('edition.classe')}</p>
      <div class="grille-choix trois">
        {ORDRE_CLASSES.map((c) => (
          <button key={c} class={h.classe === c ? 'choix actif' : 'choix'} onClick={() => setH(appliquerClasse(h, c))}>
            {nomClasseSrd(c, h.genre)}
          </button>
        ))}
      </div>
      <ChoixOuAutre
        titre={t('edition.sousClasse')}
        options={CLASSES[h.classe] ? [sousClasseSrdDe(h.classe, h.genre)] : []}
        valeur={nomSousClasse(h.classe, h.sousClasse, h.genre)}
        exemple={t('edition.exempleSousClasse')}
        aucune
        onChange={(x) => {
          const { sousClasse: _, ...reste } = h;
          setH(x ? { ...reste, sousClasse: x } : reste);
        }}
      />
      <p class="champ-titre">{t('edition.niveau')}</p>
      <div class="compteur">
        <button class="choix" onClick={() => setH(changerNiveau(h, h.niveau - 1))} aria-label={t('edition.niveauMoins')}>
          −
        </button>
        <span>{h.niveau}</span>
        <button class="choix" onClick={() => setH(changerNiveau(h, h.niveau + 1))} aria-label={t('edition.niveauPlus')}>
          +
        </button>
      </div>
      {h.antagoniste ? (
        <ChoixAntagoniste h={h} setH={setH} />
      ) : (
        <label class="corrigeable">
          <span>{t('edition.xpAcquis')}</span>
          <Nombre valeur={h.xpDepart} max={355000} libelle={t('edition.xpAcquis')} onChange={(xpDepart) => setH({ ...h, xpDepart })} />
          <span class="contexte">{t('edition.xpAide')}</span>
        </label>
      )}
      <p class="contexte">{t('edition.classeRegle')}</p>
    </>
  );
}

/** Un antagoniste : son univers du Bestiaire et son FP (celui de l'aventure publiée). */
function ChoixAntagoniste({ h, setH }: PropsEtape) {
  const [univers, setUnivers] = useState<Univers[]>([]);
  useEffect(() => {
    listerUnivers(base).then(setUnivers);
  }, []);
  const a = h.antagoniste!;
  return (
    <>
      <p class="champ-titre">{t('edition.univers')}</p>
      <div class="univers-filtre">
        {univers.map((u) => (
          <button
            key={u.id}
            class={a.universId === u.id ? 'puce actif' : 'puce'}
            onClick={() => setH({ ...h, antagoniste: { ...a, universId: u.id } })}
          >
            <span class="pastille" style={{ background: u.couleur }} aria-hidden="true" /> {u.nom}
          </button>
        ))}
      </div>
      <label class="champ">
        {t('bestiaire.facteur')}
        <select
          class="saisie"
          value={a.fp}
          onChange={(e) => setH({ ...h, antagoniste: { ...a, fp: (e.target as HTMLSelectElement).value as Fp } })}
        >
          {FPS.map((f) => (
            <option key={f} value={f}>
              {t('edition.fpOption', { fp: libelleFp(f), xp: xpDuFp(f).toLocaleString(locale()) })}
            </option>
          ))}
        </select>
      </label>
      <p class="contexte">{t('edition.fpAide')}</p>
    </>
  );
}

/** Le niveau change : les XP de départ suivent s'ils étaient au palier (cas d'une création). */
function changerNiveau(h: Heros, niveau: number): Heros {
  const n = Math.max(1, Math.min(20, niveau));
  const auPalier = h.xpDepart === palierDuNiveau(h.niveau);
  return { ...h, niveau: n, ...(auPalier ? { xpDepart: palierDuNiveau(n) } : {}) };
}

/** Une liste de choix tirée des règles, plus « Autre… » pour ce qui vient d'ailleurs. */
export function ChoixOuAutre({
  titre,
  options,
  valeur,
  exemple,
  aucune = false,
  onChange,
}: {
  titre: string;
  options: string[];
  valeur: string;
  exemple: string;
  aucune?: boolean;
  onChange: (t: string) => void;
}) {
  const [autre, setAutre] = useState(Boolean(valeur) && !options.includes(valeur));
  return (
    <>
      <p class="champ-titre">{titre}</p>
      <div class="grille-choix trois">
        {aucune && (
          <button class={!valeur && !autre ? 'choix actif' : 'choix'} onClick={() => (setAutre(false), onChange(''))}>
            {t('edition.aucune')}
          </button>
        )}
        {options.map((o) => (
          <button key={o} class={valeur === o && !autre ? 'choix actif' : 'choix'} onClick={() => (setAutre(false), onChange(o))}>
            {o}
          </button>
        ))}
        <button class={autre ? 'choix actif' : 'choix'} onClick={() => (setAutre(true), onChange(''))}>
          {t('edition.autre')}
        </button>
      </div>
      {autre && (
        <input
          class="saisie"
          placeholder={exemple}
          value={valeur}
          aria-label={titre}
          onInput={(e) => onChange((e.target as HTMLInputElement).value)}
        />
      )}
    </>
  );
}

function EtapeCaracs({ h, setH }: PropsEtape) {
  return (
    <>
      {/* 6.39 : garder les noms habituels, ou les renommer (seuls les noms changent). */}
      <QuestionIntitules
        intitules={h.intitules}
        onChange={(i) => {
          const { intitules: _, ...reste } = h;
          setH(i ? { ...reste, intitules: i } : reste);
        }}
      />
      <div class="grille-caracs">
        {CARACS.map((k) => (
          <label key={k} class="carac-saisie">
            <span>{caracLong(k, h.intitules)}</span>
            <Nombre
              valeur={h.carac[k]}
              min={1}
              max={30}
              libelle={caracLong(k, h.intitules)}
              onChange={(n) => setH({ ...h, carac: { ...h.carac, [k]: n } })}
            />
            <strong>{signe(Math.floor((h.carac[k] - 10) / 2))}</strong>
            <button
              class="choix tirer"
              aria-label={t('edition.tirerAria', { carac: caracLong(k, h.intitules) })}
              onClick={() => setH({ ...h, carac: { ...h.carac, [k]: jeter4d6(caracLong(k, h.intitules)) } })}
            >
              {t('edition.tirer')}
            </button>
          </label>
        ))}
      </div>
      <p class="contexte">{t('edition.caracsAide')}</p>
    </>
  );
}

function EtapeMaitrises({ h, setH }: PropsEtape) {
  const v = calculer(h);
  const basculerJs = (k: Carac) =>
    setH({ ...h, jsMaitrise: h.jsMaitrise.includes(k) ? h.jsMaitrise.filter((x) => x !== k) : [...h.jsMaitrise, k] });
  const basculerComp = (c: string) => {
    const { [c]: niveau, ...reste } = h.competences;
    setH({ ...h, competences: niveau === 2 ? reste : { ...reste, [c]: niveau === 1 ? 2 : 1 } });
  };
  return (
    <>
      <p class="champ-titre">{t('edition.js')}</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button key={k} class={h.jsMaitrise.includes(k) ? 'choix actif' : 'choix'} onClick={() => basculerJs(k)}>
            {caracCourt(k, h.intitules)} {signe(v.js[k])}
          </button>
        ))}
      </div>
      <p class="champ-titre">{t('edition.competences')}</p>
      <p class="contexte">{t('edition.competencesAide')}</p>
      <div class="grille-choix deux">
        {COMPETENCES.map(({ nom }) => (
          <button key={nom} class={h.competences[nom] ? 'choix actif' : 'choix'} onClick={() => basculerComp(nom)}>
            {competenceDe(nom, h.intitules)} {h.competences[nom] === 2 ? '◆' : h.competences[nom] ? '●' : ''} {signe(v.comp[nom]!)}
          </button>
        ))}
      </div>
      <details class="anciens">
        <summary>{t('edition.corriger')}</summary>
        {CARACS.map((k) => (
          <Corrigeable key={k} h={h} setH={setH} cle={`js.${k}`} libelle={t('edition.jsDe', { carac: caracLong(k, h.intitules) })} />
        ))}
        {COMPETENCES.map(({ nom }) => (
          <Corrigeable key={nom} h={h} setH={setH} cle={`comp.${nom}`} libelle={competenceDe(nom, h.intitules)} />
        ))}
      </details>
    </>
  );
}

function EtapeCombat({ h, setH }: PropsEtape) {
  return (
    <>
      <Corrigeable h={h} setH={setH} cle="ca" libelle={t('edition.ca')} />
      <p class="contexte ca-detail">{calculer(h).caDetail.join(' + ')}</p>
      <label class="champ">
        {t('edition.vitesse')}
        <input class="saisie" value={h.vitesse} onInput={(e) => setH({ ...h, vitesse: (e.target as HTMLInputElement).value })} />
      </label>
      <Corrigeable h={h} setH={setH} cle="pvMax" libelle={t('edition.pvMax')} />
      <Corrigeable h={h} setH={setH} cle="initiative" libelle={t('edition.initiative')} />
      <Corrigeable h={h} setH={setH} cle="perceptionPassive" libelle={t('edition.perception')} />
      <p class="contexte">{t('edition.combatAide')}</p>
    </>
  );
}

// ---------------------------------------------------------------- armes

function EtapeArmes({ h, setH }: PropsEtape) {
  const [ouverte, setOuverte] = useState<string | undefined>(h.armes.at(-1)?.id);
  const maj = (a: Arme) => setH({ ...h, armes: h.armes.map((x) => (x.id === a.id ? a : x)) });
  const ajouter = () => {
    const a: Arme = {
      id: crypto.randomUUID(),
      nom: '',
      carac: 'for',
      maitrise: true,
      magique: 0,
      degats: [{ nombre: 1, faces: 8, bonus: 0, type: 'tranchant', plusMod: true }],
    };
    setH({ ...h, armes: [...h.armes, a] });
    setOuverte(a.id);
  };
  const v = calculer(h);
  return (
    <>
      {h.armes.map((a) =>
        ouverte === a.id ? (
          <EditeurArme
            key={a.id}
            a={a}
            h={h}
            setH={setH}
            onChange={maj}
            onFermer={() => setOuverte(undefined)}
            onRetirer={() => setH({ ...h, armes: h.armes.filter((x) => x.id !== a.id) })}
          />
        ) : (
          <button key={a.id} class="ligne" onClick={() => setOuverte(a.id)}>
            <span class="ligne-texte">
              <span class="ligne-resume">{a.nom || t('arme.sansNom')}</span>
              <span class="ligne-joueur">
                {signe(v.armes[a.id]!.toucher)} · {libelleDegats(v.armes[a.id]!.lignes)}
              </span>
            </span>
          </button>
        ),
      )}
      <Bouton discret icone="ajouter" onClick={ajouter}>
        {t('arme.uneArme')}
      </Bouton>
    </>
  );
}

function EditeurArme({
  a,
  h,
  setH,
  onChange,
  onFermer,
  onRetirer,
}: PropsEtape & { a: Arme; onChange: (a: Arme) => void; onFermer: () => void; onRetirer: () => void }) {
  const v = calculer(h);
  const va = v.armes[a.id]!;
  const ligne = (i: number, modif: Partial<LigneDegats>) =>
    onChange({ ...a, degats: a.degats.map((l, k) => (k === i ? { ...l, ...modif } : l)) });
  const nbre = (x: string) => Number(x.replace('−', '-'));
  return (
    <div class="carte arme">
      <label class="champ">
        {t('arme.choisirSrd')}
        <select
          class="saisie"
          value=""
          onChange={(e) => {
            const choisie = ARMES_SRD.find((x) => x.nom === (e.target as HTMLSelectElement).value);
            if (choisie) onChange({ ...armeDepuisSrd(choisie, h, a.id), magique: a.magique });
          }}
        >
          <option value="">{t('arme.option')}</option>
          {(['courante', 'guerre'] as const).map((cat) => (
            <optgroup key={cat} label={cat === 'courante' ? t('arme.courantes') : t('arme.guerre')}>
              {ARMES_SRD.filter((x) => x.categorie === cat).map((x) => (
                <option key={x.nom} value={x.nom}>
                  {nomArmeSrd(x.nom)} ({x.des} {nomDegats(x.type)})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label class="champ">
        {t('edition.nom')}
        <input
          class="saisie"
          placeholder={t('arme.exempleNom')}
          value={a.nom}
          onInput={(e) => onChange({ ...a, nom: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">{t('arme.caracAttaque')}</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button key={k} class={a.carac === k ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, carac: k })}>
            {caracCourt(k, h.intitules)} {signe(v.mod[k])}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={a.maitrise} onChange={() => onChange({ ...a, maitrise: !a.maitrise })} />
        {t('arme.maitrisee', { n: v.maitrise })}
      </label>
      <div class="rangee arme-options">
        <label class="case">
          <input
            type="checkbox"
            checked={estMagique(a)}
            onChange={() => onChange(estMagique(a) ? { ...a, estMagique: false, magique: 0 } : { ...a, estMagique: true })}
          />
          {t('arme.magique')}
        </label>
        {estMagique(a) && (
          <label class="champ">
            {t('arme.bonus')}
            <select
              class="saisie"
              value={a.magique}
              onChange={(e) => onChange({ ...a, estMagique: true, magique: Number((e.target as HTMLSelectElement).value) })}
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n ? `+${n}` : t('arme.aucun')}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {estMagique(a) && (
        <p class="contexte">{t('arme.magiqueAide')}</p>
      )}

      <p class="champ-titre">{t('arme.degats')}</p>
      {a.degats.map((l, i) => (
        <div key={i} class="ligne-degats">
          <select class="saisie" value={l.nombre} aria-label={t('editSort.nombreDes')} onChange={(e) => ligne(i, { nombre: Number((e.target as HTMLSelectElement).value) })}>
            {NOMBRES_DES.map((n) => (
              <option key={n} value={n}>
                {n || '—'}
              </option>
            ))}
          </select>
          <select class="saisie" value={l.faces} aria-label={t('editSort.de')} disabled={!l.nombre} onChange={(e) => ligne(i, { faces: Number((e.target as HTMLSelectElement).value) })}>
            {FACES.map((f) => (
              <option key={f} value={f}>
                d{f}
              </option>
            ))}
          </select>
          <select class="saisie" value={l.bonus} aria-label={t('arme.bonus')} onChange={(e) => ligne(i, { bonus: nbre((e.target as HTMLSelectElement).value) })}>
            {BONUS.map((n) => (
              <option key={n} value={n}>
                {n >= 0 ? `+ ${n}` : `− ${-n}`}
              </option>
            ))}
          </select>
          <select class="saisie type" value={l.type} aria-label={t('editSort.typeDegats')} onChange={(e) => ligne(i, { type: (e.target as HTMLSelectElement).value })}>
            {TYPES_DEGATS.map((x) => (
              <option key={x} value={x}>
                {nomDegats(x)}
              </option>
            ))}
          </select>
          <label class="case petite">
            <input type="checkbox" checked={l.plusMod} onChange={() => ligne(i, { plusMod: !l.plusMod })} />
            {t('arme.ajouterMod', { carac: caracCourt(a.carac, h.intitules), mod: signe(v.mod[a.carac]) })}
          </label>
          {i > 0 && (
            <button class="choix retirer" aria-label={t('arme.retirerDegats')} onClick={() => onChange({ ...a, degats: a.degats.filter((_, k) => k !== i) })}>
              ×
            </button>
          )}
        </div>
      ))}
      <Bouton
        discret
        onClick={() => onChange({ ...a, degats: [...a.degats, { nombre: 1, faces: 6, bonus: 0, type: 'foudre', plusMod: false }] })}
      >
        {t('arme.ajouterDegats')}
      </Bouton>

      <div class="apercu">
        <p>
          <strong>
            <em>{a.nom || t('fiche.arme')}.</em>
          </strong>{' '}
          {signe(va.toucher)} · {libelleDegats(va.lignes)}
        </p>
        <button class="choix actif" onClick={() => jeterAttaque(`${h.nom || t('arme.heros')} · ${a.nom || t('arme.armeMin')}`, va.toucher, va.lignes)}>
          {t('arme.essayer')}
        </button>
      </div>

      <details class="anciens">
        <summary>{t('arme.noteToucher')}</summary>
        <label class="champ">
          {t('arme.note')}
          <input
            class="saisie"
            placeholder={t('arme.exempleNote')}
            value={a.notes ?? ''}
            onInput={(e) => {
              const x = (e.target as HTMLInputElement).value;
              const { notes: _, ...reste } = a;
              onChange(x ? { ...reste, notes: x } : reste);
            }}
          />
        </label>
        <Corrigeable h={h} setH={setH} cle={`arme.${a.id}.toucher`} libelle={t('arme.bonusToucher')} />
      </details>

      <div class="rangee">
        <Bouton onClick={onFermer}>{t('arme.ranger')}</Bouton>
        <Bouton discret onClick={onRetirer}>
          {t('arme.retirer')}
        </Bouton>
      </div>
    </div>
  );
}

const NOMBRES_DES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const BONUS = Array.from({ length: 21 }, (_, i) => i - 5);
const ARMES_SRD = (armesJson as { armes: ArmeSrd[] }).armes;

// ---------------------------------------------------------------- magie et capacités

function EtapeMagie({ h, setH }: PropsEtape) {
  const v = calculer(h);
  const majCap = (c: Capacite) => setH({ ...h, capacites: h.capacites.map((x) => (x.id === c.id ? c : x)) });
  return (
    <>
      <label class="case">
        <input type="checkbox" checked={h.sorts} onChange={() => setH({ ...h, sorts: !h.sorts })} />
        {t('magie.lanceSorts')}
      </label>
      {h.sorts && (
        <>
          <p class="champ-titre">{t('magie.caracIncantation')}</p>
          <div class="grille-choix trois">
            {CARACS.map((k) => (
              <button key={k} class={h.caracSorts === k ? 'choix actif' : 'choix'} onClick={() => setH({ ...h, caracSorts: k })}>
                {caracCourt(k, h.intitules)}
              </button>
            ))}
          </div>
          <Corrigeable h={h} setH={setH} cle="ddSorts" libelle={t('sort.dd')} />
          <Corrigeable h={h} setH={setH} cle="attaqueSorts" libelle={t('sort.attaqueDeSort')} />
          <p class="champ-titre">{t('magie.emplacements')}</p>
          {Array.from({ length: Math.max(v.emplacements.length, 1) }, (_, i) => (
            <Corrigeable key={i} h={h} setH={setH} cle={`emp.${i}`} libelle={t('sort.niveauN', { n: i + 1 })} />
          ))}
          {v.emplacements.length < 9 && (
            <Bouton
              discret
              onClick={() => setH({ ...h, corrections: { ...h.corrections, [`emp.${v.emplacements.length}`]: 1 } })}
            >
              {t('magie.niveauDePlus')}
            </Bouton>
          )}
          <p class="contexte">{t('magie.emplacementsAide')}</p>
        </>
      )}

      <p class="champ-titre">{t('magie.capacites')}</p>
      {h.capacites.map((c) => (
        <div key={c.id} class="carte capacite-saisie">
          <input
            class="saisie"
            placeholder={t('magie.exempleCapacite')}
            value={c.nom}
            onInput={(e) => majCap({ ...c, nom: (e.target as HTMLInputElement).value })}
          />
          <div class="rangee">
            <label class="corrigeable">
              <span>{t('magie.usages')}</span>
              <Nombre valeur={c.max} min={1} max={99} libelle={t('magie.usages')} onChange={(max) => majCap({ ...c, max, restant: max })} />
            </label>
            <div class="grille-choix deux">
              {(['long', 'court'] as const).map((r) => (
                <button key={r} class={c.recup === r ? 'choix actif' : 'choix'} onClick={() => majCap({ ...c, recup: r })}>
                  {t(`magie.repos.${r}`)}
                </button>
              ))}
            </div>
          </div>
          <Bouton discret onClick={() => setH({ ...h, capacites: h.capacites.filter((x) => x.id !== c.id) })}>
            {t('magie.retirer')}
          </Bouton>
        </div>
      ))}
      <Bouton
        discret
        onClick={() =>
          setH({ ...h, capacites: [...h.capacites, { id: crypto.randomUUID(), nom: '', max: 1, restant: 1, recup: 'long' }] })
        }
      >
        {t('magie.ajouterCapacite')}
      </Bouton>
    </>
  );
}

// ---------------------------------------------------------------- armure et équipement

const ARMURES_SRD = (armuresJson as { armures: ArmureSrd[] }).armures;

function resumePossession(p: Possession): string {
  const morceaux: string[] = [];
  if (p.armure) morceaux.push(t('possession.armure', { cat: NOMS_CATEGORIES[p.armure.categorie], ca: p.armure.base }));
  if (p.sorte === 'bouclier') morceaux.push(t('possession.bouclier'));
  if (p.bonusCa) morceaux.push(t('possession.bonusCa', { n: signe(p.bonusCa) }));
  if (p.bonusJs) morceaux.push(t('possession.bonusJs', { n: signe(p.bonusJs) }));
  if (p.harmonisation) morceaux.push(t('possession.harmonise'));
  if (p.notes) morceaux.push(p.notes);
  return morceaux.length ? `· ${morceaux.join(', ')}` : '';
}

/** Les objets magiques à proposer (5.5) : ceux du SRD et des univers du joueur, rangés par univers. */
function useCatalogueObjets(): { objets: ObjetMagique[]; univers: Univers[] } | undefined {
  const [c, setC] = useState<{ objets: ObjetMagique[]; univers: Univers[] }>();
  useEffect(() => {
    void Promise.all([chargerRegles(), listerObjetsPerso(base), listerUnivers(base)]).then(([r, perso, univers]) =>
      setC({ objets: [...r.objets, ...perso].sort((a, b) => a.nom.localeCompare(b.nom, locale())), univers }),
    );
  }, []);
  return c;
}

function EtapeEquipement({ h, setH }: PropsEtape) {
  const [ouverte, setOuverte] = useState<string>();
  const catalogue = useCatalogueObjets();
  const v = calculer(h);
  const ajouter = (p: Possession) => {
    // Une nouvelle armure (ou un bouclier) portée remplace l'ancienne sur soi.
    const autres = h.possessions.map((x) => (p.equipe && x.sorte === p.sorte && p.sorte !== 'objet' ? { ...x, equipe: false } : x));
    setH({ ...h, possessions: [...autres, p] });
    setOuverte(p.id);
  };
  const maj = (p: Possession) => setH({ ...h, possessions: h.possessions.map((x) => (x.id === p.id ? p : x)) });
  return (
    <>
      <div class="carte ca-carte">
        <p>
          <strong>{t('equip.ca', { ca: v.ca })}</strong>
        </p>
        <p class="contexte">{v.caDetail.join(' + ')}</p>
        {v.alertes.map((a) => (
          <p key={a} class="alerte">
            {a}
          </p>
        ))}
      </div>
      {h.possessions.map((p) =>
        ouverte === p.id ? (
          <EditeurPossession
            key={p.id}
            p={p}
            onChange={maj}
            onFermer={() => setOuverte(undefined)}
            onRetirer={() => setH({ ...h, possessions: h.possessions.filter((x) => x.id !== p.id) })}
          />
        ) : (
          <button key={p.id} class="ligne" onClick={() => setOuverte(p.id)}>
            <span class="ligne-texte">
              <span class="ligne-resume">
                {p.quantite > 1 ? `${p.quantite} × ` : ''}
                {p.nom || t('equip.sansNom')}
                {p.magique ? ' ✦' : ''}
              </span>
              <span class="ligne-joueur">
                {p.equipe ? t('equip.porte') : t('equip.sac')} {resumePossession(p)}
              </span>
            </span>
          </button>
        ),
      )}
      <label class="champ">
        {t('equip.ajouterArmure')}
        <select
          class="saisie"
          value=""
          onChange={(e) => {
            const a = ARMURES_SRD.find((x) => x.nom === (e.target as HTMLSelectElement).value);
            if (a) ajouter(possessionArmure(a, crypto.randomUUID()));
          }}
        >
          <option value="">{t('equip.optionArmure')}</option>
          {(['legere', 'intermediaire', 'lourde'] as const).map((cat) => (
            <optgroup key={cat} label={t(`armure.groupe.${cat}`)}>
              {ARMURES_SRD.filter((a) => a.categorie === cat).map((a) => (
                <option key={a.nom} value={a.nom}>
                  {nomArmureSrd(a.nom)} ({t('equip.caArmure', { ca: a.base, dex: cat === 'legere' ? t('equip.dex') : cat === 'intermediaire' ? t('equip.dexMax') : '' })})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {catalogue && (
        <label class="champ">
          {t('equip.ajouterObjet')}
          <select
            class="saisie"
            value=""
            onChange={(e) => {
              const o = catalogue.objets.find((x) => x.id === (e.target as HTMLSelectElement).value);
              if (!o) return;
              const m = possessionDepuisObjet(o);
              ajouter({ ...possessionObjet(crypto.randomUUID()), ...m, equipe: m.bonusCa > 0 });
            }}
          >
            <option value="">{t('equip.optionObjet')}</option>
            {catalogue.univers
              .filter((u) => catalogue.objets.some((o) => universDeLObjet(o) === u.id))
              .map((u) => (
                <optgroup key={u.id} label={u.id === SRD.id ? 'SRD' : u.nom}>
                  {catalogue.objets
                    .filter((o) => universDeLObjet(o) === u.id)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nom}
                      </option>
                    ))}
                </optgroup>
              ))}
          </select>
        </label>
      )}
      <div class="grille-choix trois">
        <button class="choix" onClick={() => ajouter(possessionBouclier(crypto.randomUUID()))}>
          {t('equip.bouclier')}
        </button>
        <button
          class="choix"
          onClick={() =>
            ajouter({
              ...possessionArmure({ nom: '', categorie: 'intermediaire', base: 14, force: 0, discretion: false }, crypto.randomUUID()),
              magique: true,
            })
          }
        >
          {t('equip.armureTrouvee')}
        </button>
        <button class="choix" onClick={() => ajouter(possessionObjet(crypto.randomUUID()))}>
          {t('equip.objet')}
        </button>
      </div>
      <p class="contexte">{t('equip.aide')}</p>
    </>
  );
}

function EditeurPossession({
  p,
  onChange,
  onFermer,
  onRetirer,
}: {
  p: Possession;
  onChange: (p: Possession) => void;
  onFermer: () => void;
  onRetirer: () => void;
}) {
  const armure = p.armure;
  const choixNombre = (libelle: string, valeur: number, valeurs: number[], f: (n: number) => void, fmt = (n: number) => String(n)) => (
    <label class="champ">
      {libelle}
      <select class="saisie" value={valeur} onChange={(e) => f(Number((e.target as HTMLSelectElement).value))}>
        {valeurs.map((n) => (
          <option key={n} value={n}>
            {fmt(n)}
          </option>
        ))}
      </select>
    </label>
  );
  const bonus = (n: number) => (n ? signe(n) : t('equip.aucun'));
  return (
    <div class="carte arme">
      <label class="champ">
        {t('edition.nom')}
        <input
          class="saisie"
          placeholder={p.sorte === 'armure' ? t('equip.exempleArmure') : p.sorte === 'bouclier' ? t('equip.exempleBouclier') : t('equip.exempleObjet')}
          value={p.nom}
          onInput={(e) => onChange({ ...p, nom: (e.target as HTMLInputElement).value })}
        />
      </label>
      {armure && (
        <>
          <p class="champ-titre">{t('equip.categorie')}</p>
          <div class="grille-choix trois">
            {(['legere', 'intermediaire', 'lourde'] as const).map((c) => (
              <button key={c} class={armure.categorie === c ? 'choix actif' : 'choix'} onClick={() => onChange({ ...p, armure: { ...armure, categorie: c } })}>
                {NOMS_CATEGORIES[c]}
              </button>
            ))}
          </div>
          <div class="rangee">
            {choixNombre(t('equip.caBase'), armure.base, [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], (base) => onChange({ ...p, armure: { ...armure, base } }))}
            {choixNombre(t('equip.forceRequise'), armure.force, [0, 11, 12, 13, 14, 15, 16, 17, 18], (force) => onChange({ ...p, armure: { ...armure, force } }), (n) => (n ? t('equip.force', { n }) : t('equip.aucune')))}
          </div>
          <label class="case">
            <input type="checkbox" checked={armure.discretion} onChange={() => onChange({ ...p, armure: { ...armure, discretion: !armure.discretion } })} />
            {t('equip.desavantage')}
          </label>
        </>
      )}
      {p.sorte === 'objet' && (
        <label class="corrigeable">
          <span>{t('equip.quantite')}</span>
          <Nombre valeur={p.quantite} min={1} max={999} libelle={t('equip.quantite')} onChange={(quantite) => onChange({ ...p, quantite })} />
        </label>
      )}
      <label class="case">
        <input type="checkbox" checked={p.equipe} onChange={() => onChange({ ...p, equipe: !p.equipe })} />
        {t('equip.porteSurSoi')}
      </label>
      <label class="case">
        <input type="checkbox" checked={p.magique} onChange={() => onChange({ ...p, magique: !p.magique })} />
        {t('equip.magique')}
      </label>
      {p.magique && (
        <>
          <div class="rangee">
            {choixNombre(t('equip.bonusCa'), p.bonusCa, [0, 1, 2, 3], (bonusCa) => onChange({ ...p, bonusCa }), bonus)}
            {choixNombre(t('equip.bonusJs'), p.bonusJs, [0, 1, 2, 3], (bonusJs) => onChange({ ...p, bonusJs }), bonus)}
          </div>
          <label class="case">
            <input type="checkbox" checked={p.harmonisation} onChange={() => onChange({ ...p, harmonisation: !p.harmonisation })} />
            {t('equip.harmonise')}
          </label>
        </>
      )}
      <label class="champ">
        {t('equip.note')}
        <input
          class="saisie"
          placeholder={t('equip.exempleNote')}
          value={p.notes ?? ''}
          onInput={(e) => {
            const x = (e.target as HTMLInputElement).value;
            const { notes: _, ...reste } = p;
            onChange(x ? { ...reste, notes: x } : reste);
          }}
        />
      </label>
      <div class="rangee">
        <Bouton onClick={onFermer}>{t('arme.ranger')}</Bouton>
        <Bouton discret onClick={onRetirer}>
          {t('magie.retirer')}
        </Bouton>
      </div>
    </div>
  );
}

function EtapeNotes({ h, setH }: PropsEtape) {
  const texte = (cle: 'equipement' | 'notes', x: string) => {
    const { [cle]: _, ...reste } = h;
    setH(x ? { ...reste, [cle]: x } : (reste as Heros));
  };
  return (
    <>
      <label class="champ">
        {t('notes.affaires')}
        <textarea
          class="saisie"
          rows={4}
          placeholder={t('notes.exempleAffaires')}
          value={h.equipement ?? ''}
          onInput={(e) => texte('equipement', (e.target as HTMLTextAreaElement).value)}
        />
      </label>
      <label class="champ">
        {t('notes.notes')}
        <textarea
          class="saisie"
          rows={4}
          placeholder={t('notes.exempleNotes')}
          value={h.notes ?? ''}
          onInput={(e) => texte('notes', (e.target as HTMLTextAreaElement).value)}
        />
      </label>
    </>
  );
}
