// La Compagnie : la liste des héros, leurs fiches vivantes, et la saisie pas à pas.
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS } from '../domaine/bestiaire';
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
import { CHANGEMENT, lanceDesSorts, nouveautesDuNiveau, type Sort } from '../domaine/sorts';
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
  ESPECES_SRD,
  FACES,
  libelleDegats,
  nomClasse,
  ORDRE_CLASSES,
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
import { Bouton, Ecran } from './commun';
import { jeter4d6, jeterAttaque, jeterD20, jeterDegats, jeterFormule, Jet } from './des';
import { Ico } from './icones';
import { PortraitDe } from './portrait';
import { chargerRegles, type ObjetMagique } from '../domaine/regles';
import { listerObjetsPerso, possessionDepuisObjet, universDeLObjet } from '../domaine/objetsPerso';
import { SRD } from '../domaine/univers';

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
  const importer = async (ev: Event) => {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const faits = await importerHeros(base, lireFichierHeros(await f.text()));
      setMessage(`${faits.map((h) => h.nom || 'Sans nom').join(', ')} ${faits.length > 1 ? 'arrivent' : 'arrive'} au repos : ouvre une fiche et « Rappeler dans la Compagnie » pour partir à l’aventure.`);
      setHeros(await listerHeros(base));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  };
  if (aExporter) {
    const coche = (id: string) => setAExporter(aExporter.includes(id) ? aExporter.filter((x) => x !== id) : [...aExporter, id]);
    return (
      <>
        <h2>Exporter des héros</h2>
        <p class="contexte">Coche ceux qui partent. La fiche entière voyage, avec ses XP et son portrait ; le journal et les quêtes restent ici.</p>
        <div class="bloc">
          {heros.map((h) => (
            <label key={h.id} class="case">
              <input type="checkbox" checked={aExporter.includes(h.id)} onChange={() => coche(h.id)} />
              {h.nom || 'Sans nom'} · {nomClasse(h)} {h.niveau}
              {h.actif ? '' : ' · au repos'}
            </label>
          ))}
        </div>
        <Bouton icone="partager" desactive={!aExporter.length} onClick={() => void exporter(aExporter)}>
          {aExporter.length > 1 ? `Exporter ces ${aExporter.length} héros` : 'Exporter ce héros'}
        </Bouton>
        <Bouton discret icone="retour" onClick={() => setAExporter(undefined)}>
          Annuler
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
          <span class="ligne-resume">{h.nom || 'Sans nom'}</span>
          <span class="ligne-joueur">
            {nomClasse(h)} {h.niveau} · CA {v.ca}
            {ouLe(h) && ` · ${ouLe(h)!.statut === 'active' ? 'avec toi' : `dans « ${ouLe(h)!.titre} »`}`}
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
        <p class="contexte">Personne encore. Crée ton premier héros : la saisie se fait pas à pas.</p>
      ) : (
        <div class="bloc">{actifs.map(ligne)}</div>
      )}
      <Bouton icone="ajouter" onClick={onNouveau}>Nouveau héros</Bouton>
      {presents.length > 0 && (
        <Repos heros={actifs.filter((h) => presents.includes(h.id))} onFait={() => listerHeros(base).then(setHeros)} />
      )}
      {repos.length > 0 && (
        <details class="anciens">
          <summary>Au repos ({repos.length})</summary>
          <div class="bloc">{repos.map(ligne)}</div>
        </details>
      )}
      {message && <p class="carte info">{message}</p>}
      <div class="rangee">
        {heros.length > 0 && (
          <Bouton discret icone="partager" onClick={() => (setMessage(undefined), setAExporter(actifs.map((h) => h.id)))}>
            Exporter
          </Bouton>
        )}
        <Bouton discret icone="importer" onClick={() => choix.current?.click()}>
          Importer
        </Bouton>
      </div>
      {/* Sans filtre : sur iPhone, une extension inconnue serait grisée dans Fichiers. Le contenu est vérifié. */}
      <input ref={choix} type="file" hidden onChange={importer} />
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
          <strong>Une nuit réparatrice.</strong> {bilan.heros.map((h) => h.nom).join(', ')}{' '}
          {bilan.heros.length > 1 ? 'retrouvent' : 'retrouve'} PV, dés de vie, emplacements de sorts et capacités.
        </p>
      ) : (
        <p>
          <strong>Une nuit hachée.</strong> Le repos a été interrompu : il ne vaut qu'un repos court. Les dés de vie se
          dépensent dans la Compagnie.
        </p>
      )}
      {bilan.sorte === 'long' &&
        bilan.heros
          .filter((h) => CHANGEMENT[h.classe] === 'tous' || CHANGEMENT[h.classe] === 'un')
          .map((h) => (
            <Bouton key={h.id} discret icone="sort" onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie', herosId: h.id, ouvrirSorts: true })}>
              {CHANGEMENT[h.classe] === 'tous' ? `Sorts préparés de ${h.nom}` : `${h.nom} : changer un sort ?`}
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
          <p>
            Repos long : 8 heures, dont 6 de sommeil. Toute la Compagnie récupère ses PV, ses dés de vie, ses emplacements
            de sorts et ses capacités.
          </p>
          <div class="rangee">
            <Bouton
              onClick={async () => {
                await reposDeLaCompagnie(base, 'long');
                signalerHeros();
                setVue('fait-long');
                onFait();
              }}
            >
              Se reposer
            </Bouton>
            <Bouton discret onClick={() => setVue('')}>
              Annuler
            </Bouton>
          </div>
        </>
      ) : (
        <>
          {vue === 'fait-long' && <p class="contexte">Repos long terminé : la Compagnie est d'attaque.</p>}
          {vue === 'fait-court' && <p class="contexte">Repos court terminé.</p>}
          <div class="rangee">
            <Bouton discret onClick={() => setVue('court')}>
              Repos court
            </Bouton>
            <Bouton discret onClick={() => setVue('long')}>
              Repos long
            </Bouton>
          </div>
          <p class="contexte">Le Crépuscule s'en charge aussi : une nuit sans interruption vaut un repos long, à l'Aube.</p>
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
      <p>
        Repos court : une heure de halte. Chaque dé de vie dépensé rend le dé + Constitution (au moins 1 PV).
      </p>
      {hs.map((h) => {
        const v = calculer(h);
        return (
          <div key={h.id} class="repos-heros">
            <p>
              <strong>{h.nom}</strong> · {h.pv.actuels}/{v.pvMax} PV · dés de vie {v.desDeVieRestants}/{h.niveau}
              {(soins[h.id] ?? []).length > 0 && <span class="contexte"> · +{soins[h.id]!.join(', +')}</span>}
            </p>
            <button
              class="choix"
              disabled={v.desDeVieRestants < 1 || h.pv.actuels < 1 || h.pv.actuels >= v.pvMax}
              onClick={async () => {
                const l = jeterFormule(`${h.nom} : dé de vie`, `1d${v.deDeVie}`);
                const r = depenserDeVie(h, l.total);
                await base.heros.put(r.h);
                setHs(hs.map((x) => (x.id === h.id ? r.h : x)));
                setSoins({ ...soins, [h.id]: [...(soins[h.id] ?? []), r.soin] });
                signalerHeros();
              }}
            >
              Dépenser un dé de vie (d{v.deDeVie} {signe(v.mod.con)})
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
        Fin du repos court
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
        retour={`Retour à ${h.nom || 'la fiche'}`}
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
        modifier
      </button>
    ) : null;
  const nom = h.nom || 'Sans nom';

  return (
    <section class="ecran fiche fiche-heros">
      <div class="fiche-tete">
        <div class="fiche-tete-texte">
          <h1>{nom}</h1>
          <p class="fiche-type">
            {[h.espece, `${nomClasse(h)} niveau ${h.niveau}`].filter(Boolean).join(', ')}
            {h.antagoniste && ` · antagoniste, FP ${libelleFp(h.antagoniste.fp)} (${xpDuFp(h.antagoniste.fp).toLocaleString('fr-FR')} PX)`}{' '}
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
            setNouveautes([...(apt.length ? [`nouvelles aptitudes : ${apt.join(', ')}`] : []), ...nouveautesDuNiveau(suivant)]);
            signalerHeros();
          }}
        >
          Passer au niveau {h.niveau + 1}
        </Bouton>
      )}
      {nouveautes && nouveautes.length > 0 && (
        <div class="carte nouveautes">
          <p>
            <strong>Niveau {h.niveau} !</strong> {nouveautes.join(' ; ')}.
          </p>
          <div class="rangee">
            {lanceDesSorts(h) && <Bouton onClick={() => (setNouveautes(undefined), setChoix(true))}>Choisir mes sorts</Bouton>}
            <Bouton discret onClick={() => setNouveautes(undefined)}>
              Plus tard
            </Bouton>
          </div>
        </div>
      )}

      <div class="fiche-bloc">
        <p>
          <strong>CA</strong> {v.ca}
          <span class="fiche-sep" />
          <strong>Initiative</strong>{' '}
          <Jet titre="Lancer l'initiative" onJet={() => jeterD20(`${nom} : initiative`, v.initiative)}>
            {signe(v.initiative)}
          </Jet>
          <span class="fiche-sep" />
          <strong>Vitesse</strong> {h.vitesse}
        </p>
        <p>
          <strong>Dés de vie</strong> {v.desDeVieRestants}/{h.niveau} (d{v.deDeVie})
          <span class="fiche-sep" />
          <strong>Maîtrise</strong> {signe(v.maitrise)}
          <span class="fiche-sep" />
          <strong>Perception passive</strong> {v.perceptionPassive} {lien('combat')}
        </p>
        <label class="case">
          <input type="checkbox" checked={h.inspiration} onChange={() => garder({ ...h, inspiration: !h.inspiration })} />
          Inspiration héroïque
        </label>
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
              <td>{h.carac[k]}</td>
              <td>
                <Jet titre={`Test de ${NOMS_CARACS_LONGS[k]}`} onJet={() => jeterD20(`${nom} : ${NOMS_CARACS_LONGS[k]}`, v.mod[k])}>
                  {signe(v.mod[k])}
                </Jet>
              </td>
              <td>
                <Jet titre={`Jet de sauvegarde de ${NOMS_CARACS_LONGS[k]}`} onJet={() => jeterD20(`${nom} : JS ${NOMS_CARACS_LONGS[k]}`, v.js[k])}>
                  {signe(v.js[k])}
                </Jet>
                {h.jsMaitrise.includes(k) && <span class="marque" title="maîtrise">●</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="fiche-lien">{lien('caracs')}</p>

      <details class="fiche-section">
        <summary>Compétences</summary>
        <div class="competences">
          {COMPETENCES.map(({ nom: c }) => (
            <span key={c} class={h.competences[c] ? 'competence maitrisee' : 'competence'}>
              <span>
                {c}
                {h.competences[c] === 2 ? ' ◆' : h.competences[c] ? ' ●' : ''}
              </span>
              <Jet titre={`Test de ${c}`} onJet={() => jeterD20(`${nom} : ${c}`, v.comp[c]!)}>
                {signe(v.comp[c]!)}
              </Jet>
            </span>
          ))}
        </div>
        <p class="fiche-lien">● maîtrise · ◆ expertise {lien('maitrises')}</p>
      </details>

      <details class="fiche-section">
        <summary>Armes et attaques</summary>
        {h.armes.length === 0 && <p class="contexte">Aucune arme encore.</p>}
        {h.armes.map((a) => {
          const va = v.armes[a.id]!;
          return (
            <p key={a.id} class="fiche-entree">
              <strong>
                <em>{a.nom || 'Arme'}.</em>
              </strong>{' '}
              {va.magique && <span class="magique">✦ magique </span>}
              <Jet
                titre={`Attaque : ${a.nom}`}
                onJet={() => jeterAttaque(`${nom} · ${a.nom}${va.magique ? ' (magique)' : ''}`, va.toucher, va.lignes)}
              >
                {signe(va.toucher)}
              </Jet>{' '}
              · <Jet titre={`Dégâts : ${a.nom}`} onJet={() => jeterDegats(`${nom} · ${a.nom}${va.magique ? ' (magique)' : ''}`, va.lignes)}>
                {libelleDegats(va.lignes)}
              </Jet>
              {a.notes && <span class="ligne-joueur"> {a.notes}</span>}
            </p>
          );
        })}
        <p class="fiche-lien">
          Touche le bonus pour attaquer : les dégâts suivent sur le plateau. {lien('armes')}
        </p>
      </details>

      {lanceDesSorts(h) && (
        <details class="fiche-section">
          <summary>Magie</summary>
          <BlocMagie h={h} garder={garder} onSort={setSortOuvert} onChoisir={() => setChoix(true)} lien={lien('magie')} />
        </details>
      )}
      {h.sorts && !lanceDesSorts(h) && (
        <details class="fiche-section">
          <summary>Magie</summary>
          <p>
            <strong>DD des sorts</strong> {v.ddSorts}
            <span class="fiche-sep" />
            <strong>Attaque</strong>{' '}
            <Jet titre="Attaque de sort" onJet={() => jeterD20(`${nom} : attaque de sort`, v.attaqueSorts)}>
              {signe(v.attaqueSorts)}
            </Jet>{' '}
            <span class="contexte">({NOMS_CARACS[h.caracSorts]})</span>
          </p>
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
          <p class="fiche-lien">Une pastille pleine est disponible ; touche-la pour la dépenser. {lien('magie')}</p>
        </details>
      )}

      {CLASSES[h.classe] && (
        <details class="fiche-section">
          <summary>Aptitudes de classe</summary>
          <BlocAptitudes h={h} garder={garder} />
        </details>
      )}

      <details class="fiche-section">
        <summary>Autres capacités</summary>
        {h.capacites.length === 0 && <p class="contexte">Dons, objets, aptitudes d’autres livres… avec leurs usages.</p>}
        {h.capacites.map((c) => (
          <div key={c.id} class="capacite">
            <span>
              {c.nom}
              <span class="contexte"> · {c.recup === 'court' ? 'repos court' : 'repos long'}</span>
            </span>
            <div class="compteur">
              <button
                class="choix"
                aria-label={`Utiliser ${c.nom}`}
                onClick={() => garder(majCapacite(h, c.id, Math.max(0, c.restant - 1)))}
              >
                −
              </button>
              <span>
                {c.restant}/{c.max}
              </span>
              <button
                class="choix"
                aria-label={`Récupérer ${c.nom}`}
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
        <summary>Équipement</summary>
        <p class="contexte">CA {v.ca} : {v.caDetail.join(' + ')}</p>
        {v.alertes.map((a) => (
          <p key={a} class="alerte">
            {a}
          </p>
        ))}
        {h.possessions.length === 0 && <p class="contexte">Rien encore.</p>}
        {h.possessions.map((p) => (
          <label key={p.id} class="case possession">
            <input
              type="checkbox"
              checked={p.equipe}
              onChange={() => garder({ ...h, possessions: h.possessions.map((x) => (x.id === p.id ? { ...x, equipe: !x.equipe } : x)) })}
            />
            <span>
              {p.quantite > 1 ? `${p.quantite} × ` : ''}
              {p.nom || 'Objet'}
              {p.magique && <span class="magique"> ✦</span>}
              <span class="contexte"> {resumePossession(p)}</span>
            </span>
          </label>
        ))}
        {h.equipement && <p class="fiche-entree">{h.equipement}</p>}
        <p class="fiche-lien">Coché : porté sur soi. {lien('equipement')}</p>
      </details>

      <details class="fiche-section">
        <summary>Notes</summary>
        {h.notes ? <p class="fiche-entree">{h.notes}</p> : <p class="contexte">Aucune note.</p>}
        <p class="fiche-lien">{lien('notes')}</p>
      </details>

      {h.antagoniste && !enCombat && (
        <Bouton icone="combat" onClick={() => void engagerAntagoniste(h)}>
          Combattre {nom}
        </Bouton>
      )}
      <Bouton discret icone="retour" onClick={onRetour}>
        {enCombat ? 'Combat' : h.antagoniste ? 'Bestiaire' : 'Compagnie'}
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
            {h.actif ? 'Mettre au repos' : 'Rappeler dans la Compagnie'}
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
            Oui, effacer {nom}
          </Bouton>
        ) : (
          <Bouton discret onClick={() => setEffacer(true)}>
            Effacer la fiche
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
        <strong>{h.pv.actuels}</strong> / {pvMax} PV
        {h.pv.temporaires > 0 && <span class="pv-temp"> +{h.pv.temporaires} temporaires</span>}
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
          placeholder="PV"
          value={n}
          onInput={(e) => setN((e.target as HTMLInputElement).value)}
          aria-label="Nombre de points de vie"
        />
        <button class="choix" disabled={!valeur} onClick={() => appliquer(-valeur)}>
          Dégâts
        </button>
        <button class="choix" disabled={!valeur} onClick={() => appliquer(valeur)}>
          Soins
        </button>
        <button class="choix" disabled={!n} onClick={temporaires}>
          Temp.
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- la saisie, une étape par écran

export type Etape = 'identite' | 'caracs' | 'maitrises' | 'equipement' | 'combat' | 'armes' | 'magie' | 'notes';
const ETAPES: Etape[] = ['identite', 'caracs', 'maitrises', 'equipement', 'combat', 'armes', 'magie', 'notes'];
const TITRES: Record<Etape, string> = {
  identite: 'Qui est-ce ?',
  caracs: 'Caractéristiques',
  maitrises: 'Maîtrises',
  equipement: 'Armure et équipement',
  combat: 'Au combat',
  armes: 'Armes et attaques',
  magie: 'Magie et capacités',
  notes: 'Autres affaires et notes',
};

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
    <Ecran titre={`${h.nom.trim() || (h.antagoniste ? 'Nouvel antagoniste' : 'Nouveau héros')} · ${TITRES[etape]}`}>
      {creation && (
        <p class="contexte">
          Étape {i + 1} sur {ETAPES.length}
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
          {nomManquant && etape === 'identite' && <p class="contexte">Il lui faut au moins un nom.</p>}
          {i < ETAPES.length - 1 ? (
            <Bouton desactive={nomManquant} onClick={() => setEtape(ETAPES[i + 1]!)}>
              Suivant
            </Bouton>
          ) : (
            <Bouton desactive={nomManquant} icone="valider" onClick={enregistrer}>
              {h.antagoniste ? `Ranger ${h.nom} au Bestiaire` : `Accueillir ${h.nom}`}
            </Bouton>
          )}
          {i > 0 ? (
            <Bouton discret onClick={() => setEtape(ETAPES[i - 1]!)}>
              Précédent
            </Bouton>
          ) : (
            <Bouton discret onClick={() => onFini()}>
              Abandonner
            </Bouton>
          )}
        </>
      ) : (
        <>
          <Bouton desactive={nomManquant} onClick={enregistrer}>
            Enregistrer
          </Bouton>
          <Bouton discret onClick={() => onFini(initial)}>
            Annuler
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
        const t = (e.target as HTMLInputElement).value;
        if (t === '') return;
        onChange(Math.max(min, Math.min(max, Math.floor(Number(t)) || 0)));
      }}
    />
  );
}

/** Un nombre calculé que l'on peut corriger : vide = le calcul, sinon la valeur imposée. */
export function Corrigeable({ h, setH, cle, libelle }: PropsEtape & { cle: string; libelle: string }) {
  const calcule = sansCorrection(h, cle) ?? 0;
  const corrige = h.corrections[cle];
  const changer = (t: string) => {
    const { [cle]: _, ...reste } = h.corrections;
    const n = Number(t.replace('−', '-'));
    setH({ ...h, corrections: t.trim() === '' || Number.isNaN(n) ? reste : { ...reste, [cle]: Math.floor(n) } });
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
      <span class="contexte">{corrige === undefined ? 'calculé' : `calcul : ${calcule}`}</span>
    </label>
  );
}

function EtapeIdentite({ h, setH }: PropsEtape) {
  return (
    <>
      <label class="champ">
        Nom
        <input class="saisie" value={h.nom} onInput={(e) => setH({ ...h, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <ChoixOuAutre
        titre="Espèce"
        options={ESPECES_SRD}
        valeur={h.espece}
        exemple="Demi-elfe, Aasimar…"
        onChange={(espece) => setH({ ...h, espece })}
      />
      <p class="champ-titre">Classe</p>
      <div class="grille-choix trois">
        {ORDRE_CLASSES.map((c) => (
          <button key={c} class={h.classe === c ? 'choix actif' : 'choix'} onClick={() => setH(appliquerClasse(h, c))}>
            {CLASSES[c]!.nom}
          </button>
        ))}
      </div>
      <ChoixOuAutre
        titre="Sous-classe"
        options={CLASSES[h.classe] ? [CLASSES[h.classe]!.sousClasseSrd] : []}
        valeur={h.sousClasse ?? ''}
        exemple="une sous-classe d'un autre livre"
        aucune
        onChange={(t) => {
          const { sousClasse: _, ...reste } = h;
          setH(t ? { ...reste, sousClasse: t } : reste);
        }}
      />
      <p class="champ-titre">Niveau</p>
      <div class="compteur">
        <button class="choix" onClick={() => setH(changerNiveau(h, h.niveau - 1))} aria-label="Niveau de moins">
          −
        </button>
        <span>{h.niveau}</span>
        <button class="choix" onClick={() => setH(changerNiveau(h, h.niveau + 1))} aria-label="Niveau de plus">
          +
        </button>
      </div>
      {h.antagoniste ? (
        <ChoixAntagoniste h={h} setH={setH} />
      ) : (
        <label class="corrigeable">
          <span>XP déjà acquis</span>
          <Nombre valeur={h.xpDepart} max={355000} libelle="XP déjà acquis" onChange={(xpDepart) => setH({ ...h, xpDepart })} />
          <span class="contexte">avant d'entrer dans la Compagnie ; ses parts de combat s'y ajouteront</span>
        </label>
      )}
      <p class="contexte">La classe règle d'elle-même les jets de sauvegarde maîtrisés, les points de vie et la magie.</p>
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
      <p class="champ-titre">Univers</p>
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
        Facteur de puissance
        <select
          class="saisie"
          value={a.fp}
          onChange={(e) => setH({ ...h, antagoniste: { ...a, fp: (e.target as HTMLSelectElement).value as Fp } })}
        >
          {FPS.map((f) => (
            <option key={f} value={f}>
              FP {libelleFp(f)} · {xpDuFp(f).toLocaleString('fr-FR')} PX
            </option>
          ))}
        </select>
      </label>
      <p class="contexte">Le FP donné par l'aventure : il fixe les PX gagnés quand ton groupe le vainc.</p>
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
            aucune
          </button>
        )}
        {options.map((o) => (
          <button key={o} class={valeur === o && !autre ? 'choix actif' : 'choix'} onClick={() => (setAutre(false), onChange(o))}>
            {o}
          </button>
        ))}
        <button class={autre ? 'choix actif' : 'choix'} onClick={() => (setAutre(true), onChange(''))}>
          Autre…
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
      <div class="grille-caracs">
        {CARACS.map((k) => (
          <label key={k} class="carac-saisie">
            <span>{NOMS_CARACS_LONGS[k]}</span>
            <Nombre
              valeur={h.carac[k]}
              min={1}
              max={30}
              libelle={NOMS_CARACS_LONGS[k]}
              onChange={(n) => setH({ ...h, carac: { ...h.carac, [k]: n } })}
            />
            <strong>{signe(Math.floor((h.carac[k] - 10) / 2))}</strong>
            <button
              class="choix tirer"
              aria-label={`Tirer ${NOMS_CARACS_LONGS[k]} : 4d6, on garde les 3 meilleurs`}
              onClick={() => setH({ ...h, carac: { ...h.carac, [k]: jeter4d6(NOMS_CARACS_LONGS[k]) } })}
            >
              tirer 4d6
            </button>
          </label>
        ))}
      </div>
      <p class="contexte">
        Saisis les valeurs finales, bonus d'espèce et d'historique compris, ou tire-les : 4d6, on garde les 3 meilleurs.
        Le modificateur suit tout seul.
      </p>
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
      <p class="champ-titre">Jets de sauvegarde</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button key={k} class={h.jsMaitrise.includes(k) ? 'choix actif' : 'choix'} onClick={() => basculerJs(k)}>
            {NOMS_CARACS[k]} {signe(v.js[k])}
          </button>
        ))}
      </div>
      <p class="champ-titre">Compétences</p>
      <p class="contexte">Un toucher : maîtrise ●. Deux : expertise ◆. Trois : rien.</p>
      <div class="grille-choix deux">
        {COMPETENCES.map(({ nom }) => (
          <button key={nom} class={h.competences[nom] ? 'choix actif' : 'choix'} onClick={() => basculerComp(nom)}>
            {nom} {h.competences[nom] === 2 ? '◆' : h.competences[nom] ? '●' : ''} {signe(v.comp[nom]!)}
          </button>
        ))}
      </div>
      <details class="anciens">
        <summary>Corriger un nombre à la main</summary>
        {CARACS.map((k) => (
          <Corrigeable key={k} h={h} setH={setH} cle={`js.${k}`} libelle={`JS ${NOMS_CARACS_LONGS[k]}`} />
        ))}
        {COMPETENCES.map(({ nom }) => (
          <Corrigeable key={nom} h={h} setH={setH} cle={`comp.${nom}`} libelle={nom} />
        ))}
      </details>
    </>
  );
}

function EtapeCombat({ h, setH }: PropsEtape) {
  return (
    <>
      <Corrigeable h={h} setH={setH} cle="ca" libelle="Classe d'armure" />
      <p class="contexte ca-detail">{calculer(h).caDetail.join(' + ')}</p>
      <label class="champ">
        Vitesse
        <input class="saisie" value={h.vitesse} onInput={(e) => setH({ ...h, vitesse: (e.target as HTMLInputElement).value })} />
      </label>
      <Corrigeable h={h} setH={setH} cle="pvMax" libelle="PV maximum" />
      <Corrigeable h={h} setH={setH} cle="initiative" libelle="Initiative" />
      <Corrigeable h={h} setH={setH} cle="perceptionPassive" libelle="Perception passive" />
      <p class="contexte">
        Laisse vide pour garder le calcul. Les PV maximum suivent la règle : dé de vie plein au niveau 1, puis la moyenne
        à chaque niveau, Constitution comprise.
      </p>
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
              <span class="ligne-resume">{a.nom || 'Arme sans nom'}</span>
              <span class="ligne-joueur">
                {signe(v.armes[a.id]!.toucher)} · {libelleDegats(v.armes[a.id]!.lignes)}
              </span>
            </span>
          </button>
        ),
      )}
      <Bouton discret icone="ajouter" onClick={ajouter}>
        Une arme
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
  const nbre = (t: string) => Number(t.replace('−', '-'));
  return (
    <div class="carte arme">
      <label class="champ">
        Choisir dans les armes du SRD
        <select
          class="saisie"
          value=""
          onChange={(e) => {
            const choisie = ARMES_SRD.find((x) => x.nom === (e.target as HTMLSelectElement).value);
            if (choisie) onChange({ ...armeDepuisSrd(choisie, h, a.id), magique: a.magique });
          }}
        >
          <option value="">— une arme —</option>
          {(['courante', 'guerre'] as const).map((cat) => (
            <optgroup key={cat} label={cat === 'courante' ? 'Armes courantes' : 'Armes de guerre'}>
              {ARMES_SRD.filter((x) => x.categorie === cat).map((x) => (
                <option key={x.nom} value={x.nom}>
                  {x.nom} ({x.des} {x.type})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label class="champ">
        Nom
        <input
          class="saisie"
          placeholder="Marteau de guerre du dragonnet"
          value={a.nom}
          onInput={(e) => onChange({ ...a, nom: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">Caractéristique d'attaque</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button key={k} class={a.carac === k ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, carac: k })}>
            {NOMS_CARACS[k]} {signe(v.mod[k])}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={a.maitrise} onChange={() => onChange({ ...a, maitrise: !a.maitrise })} />
        Maîtrisée (+{v.maitrise} au toucher)
      </label>
      <div class="rangee arme-options">
        <label class="case">
          <input
            type="checkbox"
            checked={estMagique(a)}
            onChange={() => onChange(estMagique(a) ? { ...a, estMagique: false, magique: 0 } : { ...a, estMagique: true })}
          />
          Arme magique
        </label>
        {estMagique(a) && (
          <label class="champ">
            Bonus
            <select
              class="saisie"
              value={a.magique}
              onChange={(e) => onChange({ ...a, estMagique: true, magique: Number((e.target as HTMLSelectElement).value) })}
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n ? `+${n}` : 'aucun'}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {estMagique(a) && (
        <p class="contexte">
          Ses dégâts sont magiques : ils passent les résistances et immunités aux attaques non magiques. Un bonus +1 à +3
          s'ajoute au toucher et aux dégâts de l'arme.
        </p>
      )}

      <p class="champ-titre">Dégâts</p>
      {a.degats.map((l, i) => (
        <div key={i} class="ligne-degats">
          <select class="saisie" value={l.nombre} aria-label="Nombre de dés" onChange={(e) => ligne(i, { nombre: Number((e.target as HTMLSelectElement).value) })}>
            {NOMBRES_DES.map((n) => (
              <option key={n} value={n}>
                {n || '—'}
              </option>
            ))}
          </select>
          <select class="saisie" value={l.faces} aria-label="Dé" disabled={!l.nombre} onChange={(e) => ligne(i, { faces: Number((e.target as HTMLSelectElement).value) })}>
            {FACES.map((f) => (
              <option key={f} value={f}>
                d{f}
              </option>
            ))}
          </select>
          <select class="saisie" value={l.bonus} aria-label="Bonus" onChange={(e) => ligne(i, { bonus: nbre((e.target as HTMLSelectElement).value) })}>
            {BONUS.map((n) => (
              <option key={n} value={n}>
                {n >= 0 ? `+ ${n}` : `− ${-n}`}
              </option>
            ))}
          </select>
          <select class="saisie type" value={l.type} aria-label="Type de dégâts" onChange={(e) => ligne(i, { type: (e.target as HTMLSelectElement).value })}>
            {TYPES_DEGATS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label class="case petite">
            <input type="checkbox" checked={l.plusMod} onChange={() => ligne(i, { plusMod: !l.plusMod })} />
            ajouter aussi le mod. de {NOMS_CARACS[a.carac]} ({signe(v.mod[a.carac])})
          </label>
          {i > 0 && (
            <button class="choix retirer" aria-label="Retirer ces dégâts" onClick={() => onChange({ ...a, degats: a.degats.filter((_, k) => k !== i) })}>
              ×
            </button>
          )}
        </div>
      ))}
      <Bouton
        discret
        onClick={() => onChange({ ...a, degats: [...a.degats, { nombre: 1, faces: 6, bonus: 0, type: 'foudre', plusMod: false }] })}
      >
        + Ajouter des dégâts (foudre, feu…)
      </Bouton>

      <div class="apercu">
        <p>
          <strong>
            <em>{a.nom || 'Arme'}.</em>
          </strong>{' '}
          {signe(va.toucher)} · {libelleDegats(va.lignes)}
        </p>
        <button class="choix actif" onClick={() => jeterAttaque(`${h.nom || 'Héros'} · ${a.nom || 'arme'}`, va.toucher, va.lignes)}>
          Essayer
        </button>
      </div>

      <details class="anciens">
        <summary>Note et toucher à la main</summary>
        <label class="champ">
          Note
          <input
            class="saisie"
            placeholder="Polyvalente (1d10), Lancer…"
            value={a.notes ?? ''}
            onInput={(e) => {
              const t = (e.target as HTMLInputElement).value;
              const { notes: _, ...reste } = a;
              onChange(t ? { ...reste, notes: t } : reste);
            }}
          />
        </label>
        <Corrigeable h={h} setH={setH} cle={`arme.${a.id}.toucher`} libelle="Bonus au toucher" />
      </details>

      <div class="rangee">
        <Bouton onClick={onFermer}>Ranger</Bouton>
        <Bouton discret onClick={onRetirer}>
          Retirer l'arme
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
        Lance des sorts
      </label>
      {h.sorts && (
        <>
          <p class="champ-titre">Caractéristique d'incantation</p>
          <div class="grille-choix trois">
            {CARACS.map((k) => (
              <button key={k} class={h.caracSorts === k ? 'choix actif' : 'choix'} onClick={() => setH({ ...h, caracSorts: k })}>
                {NOMS_CARACS[k]}
              </button>
            ))}
          </div>
          <Corrigeable h={h} setH={setH} cle="ddSorts" libelle="DD des sorts" />
          <Corrigeable h={h} setH={setH} cle="attaqueSorts" libelle="Attaque de sort" />
          <p class="champ-titre">Emplacements de sorts</p>
          {Array.from({ length: Math.max(v.emplacements.length, 1) }, (_, i) => (
            <Corrigeable key={i} h={h} setH={setH} cle={`emp.${i}`} libelle={`Niveau ${i + 1}`} />
          ))}
          {v.emplacements.length < 9 && (
            <Bouton
              discret
              onClick={() => setH({ ...h, corrections: { ...h.corrections, [`emp.${v.emplacements.length}`]: 1 } })}
            >
              + Un niveau de sort de plus
            </Bouton>
          )}
          <p class="contexte">Les emplacements suivent la table de la classe et du niveau ; corrige-les au besoin.</p>
        </>
      )}

      <p class="champ-titre">Capacités à usages</p>
      {h.capacites.map((c) => (
        <div key={c.id} class="carte capacite-saisie">
          <input
            class="saisie"
            placeholder="Imposition des mains"
            value={c.nom}
            onInput={(e) => majCap({ ...c, nom: (e.target as HTMLInputElement).value })}
          />
          <div class="rangee">
            <label class="corrigeable">
              <span>Usages</span>
              <Nombre valeur={c.max} min={1} max={99} libelle="Usages" onChange={(max) => majCap({ ...c, max, restant: max })} />
            </label>
            <div class="grille-choix deux">
              {(['long', 'court'] as const).map((r) => (
                <button key={r} class={c.recup === r ? 'choix actif' : 'choix'} onClick={() => majCap({ ...c, recup: r })}>
                  repos {r}
                </button>
              ))}
            </div>
          </div>
          <Bouton discret onClick={() => setH({ ...h, capacites: h.capacites.filter((x) => x.id !== c.id) })}>
            Retirer
          </Bouton>
        </div>
      ))}
      <Bouton
        discret
        onClick={() =>
          setH({ ...h, capacites: [...h.capacites, { id: crypto.randomUUID(), nom: '', max: 1, restant: 1, recup: 'long' }] })
        }
      >
        + Ajouter une capacité
      </Bouton>
    </>
  );
}

// ---------------------------------------------------------------- armure et équipement

const ARMURES_SRD = (armuresJson as { armures: ArmureSrd[] }).armures;

function resumePossession(p: Possession): string {
  const morceaux: string[] = [];
  if (p.armure) morceaux.push(`armure ${NOMS_CATEGORIES[p.armure.categorie]}, CA ${p.armure.base}`);
  if (p.sorte === 'bouclier') morceaux.push('+2 CA');
  if (p.bonusCa) morceaux.push(`${signe(p.bonusCa)} CA`);
  if (p.bonusJs) morceaux.push(`${signe(p.bonusJs)} aux JS`);
  if (p.harmonisation) morceaux.push('harmonisé');
  if (p.notes) morceaux.push(p.notes);
  return morceaux.length ? `· ${morceaux.join(', ')}` : '';
}

/** Les objets magiques à proposer (5.5) : ceux du SRD et des univers du joueur, rangés par univers. */
function useCatalogueObjets(): { objets: ObjetMagique[]; univers: Univers[] } | undefined {
  const [c, setC] = useState<{ objets: ObjetMagique[]; univers: Univers[] }>();
  useEffect(() => {
    void Promise.all([chargerRegles(), listerObjetsPerso(base), listerUnivers(base)]).then(([r, perso, univers]) =>
      setC({ objets: [...r.objets, ...perso].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), univers }),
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
          <strong>CA {v.ca}</strong>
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
                {p.nom || 'Objet sans nom'}
                {p.magique ? ' ✦' : ''}
              </span>
              <span class="ligne-joueur">
                {p.equipe ? 'porté' : 'dans le sac'} {resumePossession(p)}
              </span>
            </span>
          </button>
        ),
      )}
      <label class="champ">
        Ajouter une armure du SRD
        <select
          class="saisie"
          value=""
          onChange={(e) => {
            const a = ARMURES_SRD.find((x) => x.nom === (e.target as HTMLSelectElement).value);
            if (a) ajouter(possessionArmure(a, crypto.randomUUID()));
          }}
        >
          <option value="">— une armure —</option>
          {(['legere', 'intermediaire', 'lourde'] as const).map((cat) => (
            <optgroup key={cat} label={`Armures ${NOMS_CATEGORIES[cat]}s`}>
              {ARMURES_SRD.filter((a) => a.categorie === cat).map((a) => (
                <option key={a.nom} value={a.nom}>
                  {a.nom} (CA {a.base}
                  {cat === 'legere' ? ' + Dex' : cat === 'intermediaire' ? ' + Dex max 2' : ''})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {catalogue && (
        <label class="champ">
          Ajouter un objet magique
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
            <option value="">— un objet du SRD ou de tes univers —</option>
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
          + Bouclier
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
          + Armure trouvée
        </button>
        <button class="choix" onClick={() => ajouter(possessionObjet(crypto.randomUUID()))}>
          + Objet
        </button>
      </div>
      <p class="contexte">
        La CA se calcule avec l'armure et le bouclier portés, la Dextérité et les objets magiques. Les armes se règlent à
        l'étape suivante.
      </p>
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
  const bonus = (n: number) => (n ? signe(n) : 'aucun');
  return (
    <div class="carte arme">
      <label class="champ">
        Nom
        <input
          class="saisie"
          placeholder={p.sorte === 'armure' ? 'Cotte d’écailles de dragon bleu' : p.sorte === 'bouclier' ? 'Bouclier' : 'Cape de protection'}
          value={p.nom}
          onInput={(e) => onChange({ ...p, nom: (e.target as HTMLInputElement).value })}
        />
      </label>
      {armure && (
        <>
          <p class="champ-titre">Catégorie</p>
          <div class="grille-choix trois">
            {(['legere', 'intermediaire', 'lourde'] as const).map((c) => (
              <button key={c} class={armure.categorie === c ? 'choix actif' : 'choix'} onClick={() => onChange({ ...p, armure: { ...armure, categorie: c } })}>
                {NOMS_CATEGORIES[c]}
              </button>
            ))}
          </div>
          <div class="rangee">
            {choixNombre('CA de base', armure.base, [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], (base) => onChange({ ...p, armure: { ...armure, base } }))}
            {choixNombre('Force requise', armure.force, [0, 11, 12, 13, 14, 15, 16, 17, 18], (force) => onChange({ ...p, armure: { ...armure, force } }), (n) => (n ? `For ${n}` : 'aucune'))}
          </div>
          <label class="case">
            <input type="checkbox" checked={armure.discretion} onChange={() => onChange({ ...p, armure: { ...armure, discretion: !armure.discretion } })} />
            Désavantage en Discrétion
          </label>
        </>
      )}
      {p.sorte === 'objet' && (
        <label class="corrigeable">
          <span>Quantité</span>
          <Nombre valeur={p.quantite} min={1} max={999} libelle="Quantité" onChange={(quantite) => onChange({ ...p, quantite })} />
        </label>
      )}
      <label class="case">
        <input type="checkbox" checked={p.equipe} onChange={() => onChange({ ...p, equipe: !p.equipe })} />
        Porté sur soi
      </label>
      <label class="case">
        <input type="checkbox" checked={p.magique} onChange={() => onChange({ ...p, magique: !p.magique })} />
        Magique
      </label>
      {p.magique && (
        <>
          <div class="rangee">
            {choixNombre('Bonus à la CA', p.bonusCa, [0, 1, 2, 3], (bonusCa) => onChange({ ...p, bonusCa }), bonus)}
            {choixNombre('Bonus aux JS', p.bonusJs, [0, 1, 2, 3], (bonusJs) => onChange({ ...p, bonusJs }), bonus)}
          </div>
          <label class="case">
            <input type="checkbox" checked={p.harmonisation} onChange={() => onChange({ ...p, harmonisation: !p.harmonisation })} />
            Harmonisé (trois objets au plus)
          </label>
        </>
      )}
      <label class="champ">
        Note
        <input
          class="saisie"
          placeholder="Résistance à la foudre, trouvée dans l’antre du dragonnet…"
          value={p.notes ?? ''}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value;
            const { notes: _, ...reste } = p;
            onChange(t ? { ...reste, notes: t } : reste);
          }}
        />
      </label>
      <div class="rangee">
        <Bouton onClick={onFermer}>Ranger</Bouton>
        <Bouton discret onClick={onRetirer}>
          Retirer
        </Bouton>
      </div>
    </div>
  );
}

function EtapeNotes({ h, setH }: PropsEtape) {
  const texte = (cle: 'equipement' | 'notes', t: string) => {
    const { [cle]: _, ...reste } = h;
    setH(t ? { ...reste, [cle]: t } : (reste as Heros));
  };
  return (
    <>
      <label class="champ">
        Autres affaires (texte libre)
        <textarea
          class="saisie"
          rows={4}
          placeholder="Corde de chanvre, rations, lettre scellée…"
          value={h.equipement ?? ''}
          onInput={(e) => texte('equipement', (e.target as HTMLTextAreaElement).value)}
        />
      </label>
      <label class="champ">
        Notes
        <textarea
          class="saisie"
          rows={4}
          placeholder="Dons, traits, serments, ce qu'il faut retenir…"
          value={h.notes ?? ''}
          onInput={(e) => texte('notes', (e.target as HTMLTextAreaElement).value)}
        />
      </label>
    </>
  );
}
