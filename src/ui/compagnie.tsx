// La Compagnie : la liste des héros, leurs fiches vivantes, et la saisie pas à pas.
import { useEffect, useState } from 'preact/hooks';
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS } from '../domaine/bestiaire';
import { changerPv, creerHeros, effacerHeros, enregistrerHeros, lireHeros, listerHeros } from '../domaine/compagnie';
import {
  appliquerClasse,
  calculer,
  CLASSES,
  COMPETENCES,
  desValides,
  libelleDegats,
  nomClasse,
  ORDRE_CLASSES,
  sansCorrection,
  TYPES_DEGATS,
  type Arme,
  type Capacite,
  type Carac,
  type Heros,
} from '../domaine/heros';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { jeterAttaque, jeterD20, jeterDegats, Jet } from './des';

const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

type Vue =
  | { type: 'liste' }
  | { type: 'fiche'; id: string }
  | { type: 'edition'; h: Heros; etape: Etape; creation: boolean };

export function EcranCompagnie({ onTermine }: { onTermine: () => void }) {
  const [vue, setVue] = useState<Vue>({ type: 'liste' });

  if (vue.type === 'edition') {
    return (
      <Edition
        initial={vue.h}
        etape={vue.etape}
        creation={vue.creation}
        onFini={(h) => setVue(h ? { type: 'fiche', id: h.id } : { type: 'liste' })}
      />
    );
  }
  if (vue.type === 'fiche') {
    return (
      <FicheHeros
        id={vue.id}
        onModifier={(h, etape) => setVue({ type: 'edition', h, etape, creation: false })}
        onRetour={() => setVue({ type: 'liste' })}
      />
    );
  }
  return (
    <ListeCompagnie
      onOuvrir={(id) => setVue({ type: 'fiche', id })}
      onNouveau={() => setVue({ type: 'edition', h: creerHeros(), etape: 'identite', creation: true })}
      onTermine={onTermine}
    />
  );
}

// ---------------------------------------------------------------- la liste

function ListeCompagnie({
  onOuvrir,
  onNouveau,
  onTermine,
}: {
  onOuvrir: (id: string) => void;
  onNouveau: () => void;
  onTermine: () => void;
}) {
  const [heros, setHeros] = useState<Heros[]>();
  useEffect(() => {
    listerHeros(base).then(setHeros);
  }, []);
  if (!heros) return null;
  const actifs = heros.filter((h) => h.actif);
  const repos = heros.filter((h) => !h.actif);
  const ligne = (h: Heros) => {
    const v = calculer(h);
    return (
      <button key={h.id} class="ligne heros-ligne" onClick={() => onOuvrir(h.id)}>
        <span class="pastille b-compagnie" aria-hidden="true" />
        <span class="ligne-texte">
          <span class="ligne-resume">{h.nom || 'Sans nom'}</span>
          <span class="ligne-joueur">
            {nomClasse(h)} {h.niveau} · CA {h.ca}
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
    <Ecran titre="Compagnie">
      {actifs.length === 0 ? (
        <p class="contexte">Personne encore. Crée ton premier héros : la saisie se fait pas à pas.</p>
      ) : (
        <div class="bloc">{actifs.map(ligne)}</div>
      )}
      <Bouton onClick={onNouveau}>Nouveau héros</Bouton>
      {repos.length > 0 && (
        <details class="anciens">
          <summary>Au repos ({repos.length})</summary>
          <div class="bloc">{repos.map(ligne)}</div>
        </details>
      )}
      <Bouton discret onClick={onTermine}>
        Retour
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- la fiche vivante

function FicheHeros({
  id,
  onModifier,
  onRetour,
}: {
  id: string;
  onModifier: (h: Heros, etape: Etape) => void;
  onRetour: () => void;
}) {
  const [h, setH] = useState<Heros>();
  const [effacer, setEffacer] = useState(false);
  useEffect(() => {
    lireHeros(base, id).then(setH);
  }, [id]);
  if (!h) return null;

  const v = calculer(h);
  const garder = async (suivant: Heros) => {
    setH(suivant);
    await base.heros.put(suivant);
  };
  const lien = (etape: Etape) => (
    <button class="modifier-lien" onClick={() => onModifier(h, etape)}>
      modifier
    </button>
  );
  const nom = h.nom || 'Sans nom';

  return (
    <section class="ecran fiche fiche-heros">
      <h1>{nom}</h1>
      <p class="fiche-type">
        {[h.espece, `${nomClasse(h)} niveau ${h.niveau}`].filter(Boolean).join(', ')} {lien('identite')}
      </p>

      <PointsDeVie h={h} pvMax={v.pvMax} onChange={setH} />

      <div class="fiche-bloc">
        <p>
          <strong>CA</strong> {h.ca}
          <span class="fiche-sep" />
          <strong>Initiative</strong>{' '}
          <Jet titre="Lancer l'initiative" onJet={() => jeterD20(`${nom} : initiative`, v.initiative)}>
            {signe(v.initiative)}
          </Jet>
          <span class="fiche-sep" />
          <strong>Vitesse</strong> {h.vitesse}
        </p>
        <p>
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

      <details class="fiche-section" open>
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

      <details class="fiche-section" open>
        <summary>Armes et attaques</summary>
        {h.armes.length === 0 && <p class="contexte">Aucune arme encore.</p>}
        {h.armes.map((a) => {
          const va = v.armes[a.id]!;
          return (
            <p key={a.id} class="fiche-entree">
              <strong>
                <em>{a.nom || 'Arme'}.</em>
              </strong>{' '}
              <Jet titre={`Attaque : ${a.nom}`} onJet={() => jeterAttaque(`${nom} · ${a.nom}`, va.toucher, va.lignes)}>
                {signe(va.toucher)}
              </Jet>{' '}
              · <Jet titre={`Dégâts : ${a.nom}`} onJet={() => jeterDegats(`${nom} · ${a.nom}`, va.lignes)}>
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

      {h.sorts && (
        <details class="fiche-section" open>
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

      <details class="fiche-section" open={h.capacites.length > 0}>
        <summary>Capacités</summary>
        {h.capacites.length === 0 && <p class="contexte">Imposition des mains, Conduit divin, Rage… avec leurs usages.</p>}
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

      <details class="fiche-section" open={Boolean(h.equipement || h.notes)}>
        <summary>Équipement et notes</summary>
        {h.equipement && <p class="fiche-entree">{h.equipement}</p>}
        {h.notes && <p class="fiche-entree">{h.notes}</p>}
        <p class="fiche-lien">{lien('notes')}</p>
      </details>

      <Bouton discret onClick={onRetour}>
        Retour à la Compagnie
      </Bouton>
      <div class="rangee">
        <Bouton
          discret
          onClick={async () => {
            await garder({ ...h, actif: !h.actif });
          }}
        >
          {h.actif ? 'Mettre au repos' : 'Rappeler dans la Compagnie'}
        </Bouton>
        {effacer ? (
          <Bouton
            onClick={async () => {
              await effacerHeros(base, h.id);
              onRetour();
            }}
          >
            Oui, effacer {nom}
          </Bouton>
        ) : (
          <Bouton discret onClick={() => setEffacer(true)}>
            Effacer la fiche
          </Bouton>
        )}
      </div>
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
  };
  const temporaires = async () => {
    const suivant = { ...h, pv: { ...h.pv, temporaires: valeur } };
    await base.heros.put(suivant);
    onChange(suivant);
    setN('');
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
      {h.pv.actuels === 0 && <p class="alerte">À terre : jets de sauvegarde contre la mort.</p>}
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

export type Etape = 'identite' | 'caracs' | 'maitrises' | 'combat' | 'armes' | 'magie' | 'notes';
const ETAPES: Etape[] = ['identite', 'caracs', 'maitrises', 'combat', 'armes', 'magie', 'notes'];
const TITRES: Record<Etape, string> = {
  identite: 'Qui est-ce ?',
  caracs: 'Caractéristiques',
  maitrises: 'Maîtrises',
  combat: 'Au combat',
  armes: 'Armes et attaques',
  magie: 'Magie et capacités',
  notes: 'Équipement et notes',
};

function Edition({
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
  const enregistrer = async () => onFini(await enregistrerHeros(base, h));
  const nomManquant = !h.nom.trim();

  return (
    <Ecran titre={creation ? `Nouveau héros · ${TITRES[etape]}` : `${h.nom || 'Héros'} · ${TITRES[etape]}`}>
      {creation && (
        <p class="contexte">
          Étape {i + 1} sur {ETAPES.length}
        </p>
      )}
      {etape === 'identite' && <EtapeIdentite h={h} setH={setH} />}
      {etape === 'caracs' && <EtapeCaracs h={h} setH={setH} />}
      {etape === 'maitrises' && <EtapeMaitrises h={h} setH={setH} />}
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
            <Bouton desactive={nomManquant} onClick={enregistrer}>
              Accueillir {h.nom} dans la Compagnie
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

function Nombre({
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
function Corrigeable({ h, setH, cle, libelle }: PropsEtape & { cle: string; libelle: string }) {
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
      <label class="champ">
        Espèce
        <input
          class="saisie"
          placeholder="Humain, Nain, Elfe…"
          value={h.espece}
          onInput={(e) => setH({ ...h, espece: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">Classe</p>
      <div class="grille-choix trois">
        {ORDRE_CLASSES.map((c) => (
          <button key={c} class={h.classe === c ? 'choix actif' : 'choix'} onClick={() => setH(appliquerClasse(h, c))}>
            {CLASSES[c]!.nom}
          </button>
        ))}
      </div>
      <label class="champ">
        Sous-classe
        <input
          class="saisie"
          placeholder="Serment de dévotion…"
          value={h.sousClasse ?? ''}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value;
            const { sousClasse: _, ...reste } = h;
            setH(t ? { ...reste, sousClasse: t } : reste);
          }}
        />
      </label>
      <p class="champ-titre">Niveau</p>
      <div class="compteur">
        <button class="choix" onClick={() => setH({ ...h, niveau: Math.max(1, h.niveau - 1) })} aria-label="Niveau de moins">
          −
        </button>
        <span>{h.niveau}</span>
        <button class="choix" onClick={() => setH({ ...h, niveau: Math.min(20, h.niveau + 1) })} aria-label="Niveau de plus">
          +
        </button>
      </div>
      <p class="contexte">La classe règle d'elle-même les jets de sauvegarde maîtrisés, les points de vie et la magie.</p>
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
          </label>
        ))}
      </div>
      <p class="contexte">Les valeurs finales, bonus d'espèce et d'historique compris. Le modificateur suit tout seul.</p>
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
      <label class="corrigeable">
        <span>Classe d'armure</span>
        <Nombre valeur={h.ca} min={1} max={40} libelle="Classe d'armure" onChange={(ca) => setH({ ...h, ca })} />
        <span class="contexte">armure et bouclier compris</span>
      </label>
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
      degats: [{ des: '1d8', type: 'tranchant', plusMod: true }],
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
      <Bouton discret onClick={ajouter}>
        + Ajouter une arme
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
  const v = calculer(h).armes[a.id]!;
  const ligne = (i: number, modif: Partial<Arme['degats'][number]>) =>
    onChange({ ...a, degats: a.degats.map((l, k) => (k === i ? { ...l, ...modif } : l)) });
  const valide = a.degats.every((l) => desValides(l.des));
  return (
    <div class="carte arme">
      <label class="champ">
        Nom
        <input
          class="saisie"
          placeholder="Marteau de guerre"
          value={a.nom}
          onInput={(e) => onChange({ ...a, nom: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">Caractéristique</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button key={k} class={a.carac === k ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, carac: k })}>
            {NOMS_CARACS[k]}
          </button>
        ))}
      </div>
      <div class="rangee arme-options">
        <label class="case">
          <input type="checkbox" checked={a.maitrise} onChange={() => onChange({ ...a, maitrise: !a.maitrise })} />
          Maîtrisée
        </label>
        <div class="compteur" aria-label="Bonus magique">
          <button class="choix" onClick={() => onChange({ ...a, magique: Math.max(0, a.magique - 1) })} aria-label="Bonus magique de moins">
            −
          </button>
          <span>magie +{a.magique}</span>
          <button class="choix" onClick={() => onChange({ ...a, magique: Math.min(3, a.magique + 1) })} aria-label="Bonus magique de plus">
            +
          </button>
        </div>
      </div>
      <p class="contexte">Une arme magique +1 à +3 ajoute ce bonus au toucher et aux dégâts.</p>

      <p class="champ-titre">Dégâts</p>
      {a.degats.map((l, i) => (
        <div key={i} class="ligne-degats">
          <input
            class={desValides(l.des) ? 'saisie' : 'saisie invalide'}
            value={l.des}
            placeholder="1d8"
            aria-label="Dés de dégâts"
            onInput={(e) => ligne(i, { des: (e.target as HTMLInputElement).value })}
          />
          <select class="saisie" value={l.type} onChange={(e) => ligne(i, { type: (e.target as HTMLSelectElement).value })}>
            {TYPES_DEGATS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label class="case petite">
            <input type="checkbox" checked={l.plusMod} onChange={() => ligne(i, { plusMod: !l.plusMod })} />
            {i === 0 ? '+ modificateur (et bonus magique)' : '+ modificateur'}
          </label>
          {i > 0 && (
            <button class="choix" aria-label="Retirer ces dégâts" onClick={() => onChange({ ...a, degats: a.degats.filter((_, k) => k !== i) })}>
              ×
            </button>
          )}
        </div>
      ))}
      <Bouton discret onClick={() => onChange({ ...a, degats: [...a.degats, { des: '1d6', type: 'feu', plusMod: false }] })}>
        + Ajouter des dégâts (foudre, feu…)
      </Bouton>

      <div class="apercu">
        <p>
          <strong>
            <em>{a.nom || 'Arme'}.</em>
          </strong>{' '}
          {signe(v.toucher)} · {valide ? libelleDegats(v.lignes) : 'dés à corriger (ex. 1d8, 2d6)'}
        </p>
        {valide && (
          <button class="choix actif" onClick={() => jeterAttaque(`${h.nom || 'Héros'} · ${a.nom || 'arme'}`, v.toucher, v.lignes)}>
            Essayer
          </button>
        )}
      </div>

      <details class="anciens">
        <summary>Ajuster à la main</summary>
        <Corrigeable h={h} setH={setH} cle={`arme.${a.id}.toucher`} libelle="Bonus au toucher" />
        {a.degats.map((l, i) => (
          <Corrigeable key={i} h={h} setH={setH} cle={`arme.${a.id}.${i}`} libelle={`Bonus aux dégâts (${l.des} ${l.type})`} />
        ))}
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
      </details>

      <div class="rangee">
        <Bouton desactive={!valide} onClick={onFermer}>
          Ranger
        </Bouton>
        <Bouton discret onClick={onRetirer}>
          Retirer l'arme
        </Bouton>
      </div>
    </div>
  );
}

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

function EtapeNotes({ h, setH }: PropsEtape) {
  const texte = (cle: 'equipement' | 'notes', t: string) => {
    const { [cle]: _, ...reste } = h;
    setH(t ? { ...reste, [cle]: t } : (reste as Heros));
  };
  return (
    <>
      <label class="champ">
        Équipement
        <textarea
          class="saisie"
          rows={4}
          placeholder="Cotte de mailles, bouclier, symbole sacré…"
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
