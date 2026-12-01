// Bestiaire : le Monster Manual de poche (SRD 5.2.1), ses fiches vivantes, le générateur et le mode combat.
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  CARACS,
  chargerBestiaire,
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
} from '../domaine/bestiaire';
import { libelleFp, type Fp } from '../domaine/combat';
import { segmenter } from '../domaine/des';
import { combatDepuisBestiaire, contexteRencontre, creaturesAffrontees, lireEtat, progressionHeros } from '../domaine/jeu';
import { nomTypeLieu } from '../domaine/lieux';
import { NOMS_MOMENTS, type Id } from '../domaine/types';
import { nomTerrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { jeterD20, jeterFormule, jeterRecharge, Jet } from './des';

type Onglet = 'chercher' | 'rencontre' | 'combat';

export function EcranBestiaire({
  depart = 'chercher',
  onTermine,
  onCombatNote,
}: {
  depart?: Onglet;
  onTermine: () => void;
  onCombatNote: (entreeId: Id) => void;
}) {
  const [b, setB] = useState<Bestiaire>();
  const [onglet, setOnglet] = useState<Onglet>(lireCombat().length ? 'combat' : depart);
  const [fiche, setFiche] = useState<Creature>();
  const [combat, setCombat] = useState<Combattant[]>(lireCombat());

  useEffect(() => {
    chargerBestiaire().then(setB);
  }, []);
  useEffect(() => ecrireCombat(combat), [combat]);

  if (!b) return <Ecran titre="Bestiaire"><p class="contexte">Ouverture du bestiaire…</p></Ecran>;

  const engager = (c: Creature, n: number) => {
    setCombat((cs) => [...cs, ...nouveauxCombattants(c, n, cs)]);
    setFiche(undefined);
    setOnglet('combat');
  };

  if (fiche) {
    return <FicheCreature c={fiche} onRetour={() => setFiche(undefined)} onCombattre={(n) => engager(fiche, n)} />;
  }

  return (
    <Ecran titre="Bestiaire">
      <div class="grille-choix trois">
        {(['chercher', 'rencontre', 'combat'] as const).map((o) => (
          <button key={o} class={o === onglet ? 'choix actif' : 'choix'} onClick={() => setOnglet(o)}>
            {{ chercher: 'chercher', rencontre: 'rencontre', combat: combat.length ? `combat (${combat.length})` : 'combat' }[o]}
          </button>
        ))}
      </div>
      {onglet === 'chercher' && <Recherche b={b} onOuvrir={setFiche} />}
      {onglet === 'rencontre' && <Generateur b={b} onOuvrir={setFiche} onCombattre={engager} />}
      {onglet === 'combat' && (
        <SuiviCombat
          b={b}
          combat={combat}
          setCombat={setCombat}
          onOuvrir={setFiche}
          onFin={async (noter) => {
            const groupes = regrouper(combat, b);
            setCombat([]);
            if (!noter) return setOnglet('chercher');
            const id = await combatDepuisBestiaire(base, groupes);
            if (id) onCombatNote(id);
            else setOnglet('chercher');
          }}
        />
      )}
      <p class="attribution">{b.attribution}</p>
      <Bouton discret onClick={onTermine}>
        Retour
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- recherche

const FP_PALIERS: [string, number, number][] = [
  ['tous', 0, 30],
  ['0 à ½', 0, 0.5],
  ['1 à 4', 1, 4],
  ['5 à 10', 5, 10],
  ['11 à 16', 11, 16],
  ['17 et plus', 17, 30],
];

function Recherche({ b, onOuvrir }: { b: Bestiaire; onOuvrir: (c: Creature) => void }) {
  const [texte, setTexte] = useState('');
  const [fp, setFp] = useState(0);
  const [type, setType] = useState('');
  const [taille, setTaille] = useState('');
  const [deja, setDeja] = useState<Set<string>>();
  const [seulementDeja, setSeulementDeja] = useState(false);
  useEffect(() => {
    creaturesAffrontees(base).then(setDeja);
  }, []);
  const types = useMemo(() => typesPresents(b.creatures), [b]);
  const [, min, max] = FP_PALIERS[fp]!;
  const liste = chercher(b.creatures, {
    texte,
    fpMin: min,
    fpMax: max,
    ...(type ? { type } : {}),
    ...(taille ? { taille } : {}),
    ...(seulementDeja && deja ? { ids: deja } : {}),
  });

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
        <select class="saisie" value={fp} onChange={(e) => setFp(Number((e.target as HTMLSelectElement).value))}>
          {FP_PALIERS.map(([l], i) => (
            <option key={l} value={i}>
              FP {l}
            </option>
          ))}
        </select>
        <select class="saisie" value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value)}>
          <option value="">tous les types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div class="rangee">
        <select class="saisie" value={taille} onChange={(e) => setTaille((e.target as HTMLSelectElement).value)}>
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
            onChange={(e) => setSeulementDeja((e.target as HTMLInputElement).checked)}
          />
          déjà affrontées
        </label>
      </div>
      <p class="contexte">
        {liste.length} créature{liste.length > 1 ? 's' : ''}
      </p>
      <div class="bloc">
        {liste.map((c) => (
          <button key={c.id} class="ligne" onClick={() => onOuvrir(c)}>
            <span class="pastille b-bestiaire" aria-hidden="true" />
            <span class="ligne-texte">
              <span class="ligne-resume">{c.nom}</span>
              <span class="ligne-joueur">
                {c.type} · {c.taille}
              </span>
            </span>
            <span class="ligne-heure">FP {libelleFp(c.fp as Fp)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- la fiche vivante

function Texte({ texte, libelle }: { texte: string; libelle: string }) {
  const segs = segmenter(texte);
  const degats = segs.flatMap((s) => (s.type === 'degats' ? [s.formule] : []));
  return (
    <>
      {segs.map((s, i) => {
        switch (s.type) {
          case 'texte':
            return <span key={i}>{s.t}</span>;
          case 'toucher':
            return (
              <Jet key={i} titre={`Lancer l'attaque ${libelle}`} onJet={() => jeterD20(`${libelle} : toucher`, s.mod, degats)}>
                {s.t}
              </Jet>
            );
          case 'degats':
            return (
              <Jet key={i} titre={`Lancer les dégâts ${s.formule}`} onJet={() => jeterFormule(`${libelle} : dégâts`, s.formule)}>
                {s.t}
              </Jet>
            );
          case 'recharge':
            return (
              <Jet key={i} titre="Lancer la recharge" onJet={() => jeterRecharge(libelle, s.min)}>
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
        const mod = Number(x[2]!.replace('−', '-'));
        return (
          <span key={i}>
            {x[1]}{' '}
            <Jet titre={`Test de ${x[1]}`} onJet={() => jeterD20(`${nom} : ${x[1]}`, mod)}>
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
}: {
  c: Creature;
  onRetour: () => void;
  onCombattre?: (n: number) => void;
}) {
  const [n, setN] = useState(1);
  const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);
  return (
    <section class="ecran fiche">
      <h1>{c.nom}</h1>
      <p class="fiche-type">
        {c.type} de taille {c.taille}, {c.alignement}
      </p>
      <div class="fiche-bloc">
        <p>
          <strong>CA</strong> {c.ca}
          <span class="fiche-sep" />
          <strong>Initiative</strong>{' '}
          <Jet titre="Lancer l'initiative" onJet={() => jeterD20(`${c.nom} : initiative`, c.initiative.mod)}>
            {signe(c.initiative.mod)}
          </Jet>{' '}
          ({c.initiative.score})
        </p>
        <p>
          <strong>Pv</strong> {c.pv.moyenne}
          {c.pv.formule && (
            <>
              {' ('}
              <Jet titre="Tirer les points de vie" onJet={() => jeterFormule(`${c.nom} : points de vie`, c.pv.formule!)}>
                {c.pv.formule}
              </Jet>
              {')'}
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
                <Jet titre={`Test de ${NOMS_CARACS_LONGS[k]}`} onJet={() => jeterD20(`${c.nom} : ${NOMS_CARACS_LONGS[k]}`, c.carac[k].mod)}>
                  {signe(c.carac[k].mod)}
                </Jet>
              </td>
              <td>
                <Jet
                  titre={`Jet de sauvegarde de ${NOMS_CARACS_LONGS[k]}`}
                  onJet={() => jeterD20(`${c.nom} : JS ${NOMS_CARACS_LONGS[k]}`, c.carac[k].js)}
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
            <strong>Compétences</strong> <ListeBonus texte={c.competences} nom={c.nom} />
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
        <details key={s.titre} class="fiche-section" open={s.titre !== 'Actions Légendaires' || c.sections.length < 4}>
          <summary>{s.titre}</summary>
          {s.intro && <p class="fiche-intro">{s.intro}</p>}
          {s.entrees.map((e) => (
            <p key={e.nom} class="fiche-entree">
              <strong>
                <em>{e.nom}.</em>
              </strong>{' '}
              <Texte texte={e.texte} libelle={`${c.nom} : ${e.nom}`} />
            </p>
          ))}
        </details>
      ))}
      <p class="contexte">Touche un nombre souligné pour le lancer. SRD 5.2.1, p. {c.page}.</p>
      {onCombattre && (
        <div class="combattre">
          <div class="compteur">
            <button class="choix" onClick={() => setN((x) => Math.max(1, x - 1))} aria-label="Un de moins">
              −
            </button>
            <span>{n}</span>
            <button class="choix" onClick={() => setN((x) => x + 1)} aria-label="Un de plus">
              +
            </button>
          </div>
          <Bouton onClick={() => onCombattre(n)}>Combattre</Bouton>
        </div>
      )}
      <Bouton discret onClick={onRetour}>
        Retour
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
    { type: 'base' } | { type: 'liste'; l: Rencontre[] } | { type: 'signe'; r: Rencontre } | { type: 'revele'; r: Rencontre } | { type: 'personne' }
  >({ type: 'base' });

  useEffect(() => {
    (async () => {
      const c = await contexteRencontre(base);
      const { journee } = await lireEtat(base);
      const niveau = (await progressionHeros(base)).niveau;
      const ou = c.lieu
        ? `${c.lieu.nom} (${nomTypeLieu(c.lieu.type)})`
        : c.terrain
          ? `en chemin, ${nomTerrain(c.terrain)}`
          : 'partout';
      setCtx({
        niveau,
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
        {r.nombre > 1 ? `${r.nombre} × ` : ''}
        {r.creature.nom}
      </p>
      <p class="contexte">
        FP {libelleFp(r.creature.fp as Fp)} · {r.xp} PX · difficulté {NOMS_DIFFICULTES[r.difficulte]}
      </p>
      <div class="rangee">
        <Bouton discret onClick={() => onOuvrir(r.creature)}>
          Voir la fiche
        </Bouton>
        <Bouton onClick={() => onCombattre(r.creature, r.nombre)}>Combattre</Bouton>
      </div>
    </div>
  );

  return (
    <>
      <p class="contexte">
        {ctx.ou}
        {ctx.moment ? ` · ${NOMS_MOMENTS[ctx.moment]}` : ''} · héros de niveau {ctx.niveau}
      </p>
      {vue.type === 'base' && (
        <div class="rangee">
          <Bouton discret onClick={() => setVue({ type: 'liste', l: proposerRencontres(b, ctx, Math.random) })}>
            3 propositions
          </Bouton>
          <Bouton
            discret
            onClick={() => {
              const r = surpriseRencontre(b, ctx, Math.random);
              setVue(r ? { type: 'signe', r } : { type: 'personne' });
            }}
          >
            Surprise
          </Bouton>
        </div>
      )}
      {vue.type === 'liste' && (
        <>
          {vue.l.map((r) => (
            <div key={r.difficulte}>
              <h3>Difficulté {NOMS_DIFFICULTES[r.difficulte]}</h3>
              {carte(r)}
            </div>
          ))}
          <Bouton discret onClick={() => setVue({ type: 'base' })}>
            Autre chose
          </Bouton>
        </>
      )}
      {vue.type === 'signe' && (
        <div class="carte">
          <p class="presage">{vue.r.signe}</p>
          <div class="rangee">
            <Bouton onClick={() => setVue({ type: 'revele', r: vue.r })}>S'approcher</Bouton>
            <Bouton discret onClick={() => setVue({ type: 'base' })}>
              S'éloigner
            </Bouton>
          </div>
        </div>
      )}
      {vue.type === 'revele' && (
        <>
          {carte(vue.r)}
          <Bouton discret onClick={() => setVue({ type: 'base' })}>
            Autre chose
          </Bouton>
        </>
      )}
      {vue.type === 'personne' && (
        <>
          <p class="presage">Rien ne rôde ici à ta mesure.</p>
          <Bouton discret onClick={() => setVue({ type: 'base' })}>
            Retour
          </Bouton>
        </>
      )}
      <p class="contexte">
        Difficulté selon le budget de PX de 2024 pour un héros seul ({DIFFICULTES.map((d) => NOMS_DIFFICULTES[d]).join(', ')}).
      </p>
    </>
  );
}

// ---------------------------------------------------------------- mode combat

export interface Combattant {
  cle: string;
  creatureId: string;
  nom: string; // « Loup 2 »
  pvMax: number;
  pv: number;
  etats: string[];
  initiative?: number;
}

const ETATS = [
  'À terre', 'Agrippé', 'Assourdi', 'Aveuglé', 'Charmé', 'Effrayé', 'Empoisonné',
  'Entravé', 'Étourdi', 'Inconscient', 'Invisible', 'Neutralisé', 'Paralysé', 'Pétrifié',
];
const CLE_COMBAT = 'nfcquest.combatEnCours';

function lireCombat(): Combattant[] {
  try {
    return JSON.parse(localStorage.getItem(CLE_COMBAT) ?? '[]') as Combattant[];
  } catch {
    return [];
  }
}
function ecrireCombat(c: Combattant[]) {
  try {
    localStorage.setItem(CLE_COMBAT, JSON.stringify(c));
  } catch {
    /* rien */
  }
}

function nouveauxCombattants(c: Creature, n: number, existants: Combattant[]): Combattant[] {
  const deja = existants.filter((x) => x.creatureId === c.id).length;
  return Array.from({ length: n }, (_, i) => ({
    cle: `${c.id}-${Date.now()}-${i}`,
    creatureId: c.id,
    nom: n + deja > 1 ? `${c.nom} ${deja + i + 1}` : c.nom,
    pvMax: c.pv.moyenne,
    pv: c.pv.moyenne,
    etats: [],
  }));
}

function regrouper(cs: Combattant[], b: Bestiaire) {
  const parId = new Map<string, number>();
  for (const c of cs) parId.set(c.creatureId, (parId.get(c.creatureId) ?? 0) + 1);
  return [...parId].map(([id, nombre]) => {
    const cr = b.parId.get(id)!;
    return { nom: cr.nom, fp: cr.fp as Fp, nombre, creatureId: id };
  });
}

function SuiviCombat({
  b,
  combat,
  setCombat,
  onOuvrir,
  onFin,
}: {
  b: Bestiaire;
  combat: Combattant[];
  setCombat: (f: (c: Combattant[]) => Combattant[]) => void;
  onOuvrir: (c: Creature) => void;
  onFin: (noter: boolean) => void;
}) {
  const [ouvert, setOuvert] = useState<string>();
  const [quantite, setQuantite] = useState(5);
  const [quete, setQuete] = useState(false);
  useEffect(() => {
    lireEtat(base).then((e) => setQuete(e.etat !== 'E0'));
  }, []);

  if (!combat.length) {
    return <p class="contexte">Aucun combat en cours. Depuis une fiche ou une rencontre, touche « Combattre ».</p>;
  }
  const maj = (cle: string, f: (c: Combattant) => Combattant) => setCombat((cs) => cs.map((c) => (c.cle === cle ? f(c) : c)));
  const initiatives = () =>
    setCombat((cs) =>
      cs
        .map((c) => {
          const cr = b.parId.get(c.creatureId)!;
          return { ...c, initiative: 1 + Math.floor(Math.random() * 20) + cr.initiative.mod };
        })
        .sort((x, y) => (y.initiative ?? 0) - (x.initiative ?? 0)),
    );
  const ordre = [...combat];

  return (
    <>
      <div class="rangee">
        <Bouton discret onClick={initiatives}>
          Initiative de tous
        </Bouton>
      </div>
      {ordre.map((c) => {
        const cr = b.parId.get(c.creatureId)!;
        const ko = c.pv <= 0;
        return (
          <div key={c.cle} class={ko ? 'carte combattant ko' : 'carte combattant'}>
            <div class="combattant-tete" onClick={() => setOuvert(ouvert === c.cle ? undefined : c.cle)}>
              <span class="ligne-resume">
                {c.initiative !== undefined ? <span class="init">{c.initiative}</span> : null}
                {c.nom}
              </span>
              <span class="pv">
                {c.pv} / {c.pvMax} pv · CA {cr.ca.split(' ')[0]}
              </span>
            </div>
            <div class="barre">
              <div class="barre-pleine pv-barre" style={{ width: `${Math.max(0, (c.pv / c.pvMax) * 100)}%` }} />
            </div>
            {c.etats.length > 0 && <p class="contexte">{c.etats.join(', ')}</p>}
            {ouvert === c.cle && (
              <>
                <div class="rangee pv-boutons">
                  <button class="choix" onClick={() => maj(c.cle, (x) => ({ ...x, pv: Math.max(0, x.pv - quantite) }))}>
                    − {quantite}
                  </button>
                  <input
                    class="saisie"
                    inputMode="numeric"
                    value={String(quantite)}
                    onInput={(e) => setQuantite(Number((e.target as HTMLInputElement).value.replace(/\D/g, '')) || 0)}
                    aria-label="Points de vie à retirer ou rendre"
                  />
                  <button class="choix" onClick={() => maj(c.cle, (x) => ({ ...x, pv: Math.min(x.pvMax, x.pv + quantite) }))}>
                    + {quantite}
                  </button>
                </div>
                <div class="etats">
                  {ETATS.map((e) => (
                    <button
                      key={e}
                      class={c.etats.includes(e) ? 'choix actif' : 'choix'}
                      onClick={() =>
                        maj(c.cle, (x) => ({ ...x, etats: x.etats.includes(e) ? x.etats.filter((y) => y !== e) : [...x.etats, e] }))
                      }
                    >
                      {e}
                    </button>
                  ))}
                </div>
                <div class="rangee">
                  <Bouton discret onClick={() => onOuvrir(cr)}>
                    Fiche
                  </Bouton>
                  <Bouton discret onClick={() => setCombat((cs) => cs.filter((x) => x.cle !== c.cle))}>
                    Retirer
                  </Bouton>
                </div>
              </>
            )}
          </div>
        );
      })}
      <p class="contexte">
        {combat.filter((c) => c.pv > 0).length} debout sur {combat.length} · total{' '}
        {combat.reduce((s, c) => s + (b.parId.get(c.creatureId)?.xp ?? 0), 0)} PX
      </p>
      {quete ? (
        <Bouton onClick={() => onFin(true)}>Fin du combat : le noter au journal</Bouton>
      ) : (
        <p class="contexte">Pas de quête en cours : le combat ne sera pas noté au journal.</p>
      )}
      <Bouton discret onClick={() => onFin(false)}>
        Abandonner sans noter
      </Bouton>
    </>
  );
}


