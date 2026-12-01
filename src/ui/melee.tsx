// Le Combat : héros et monstres dans un même suivi, chacun avec sa fiche à un toucher.
// L'état du combat survit à la fermeture de l'app (localStorage), comme avant.
import { useEffect, useState } from 'preact/hooks';
import { chargerBestiaire, type Bestiaire, type Creature } from '../domaine/bestiaire';
import type { Fp } from '../domaine/combat';
import { changerPv, listerHeros } from '../domaine/compagnie';
import { calculer, type Heros } from '../domaine/heros';
import { combatDepuisBestiaire, lireEtat } from '../domaine/jeu';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { FicheCreature } from './bestiaire';
import { Bouton } from './commun';
import { FicheHeros, signalerHeros } from './compagnie';
import { allerA } from './navigation';

export interface Combattant {
  cle: string;
  /** Absent dans les combats commencés avant la 0.14 : c'était forcément une créature. */
  sorte?: 'creature' | 'heros';
  creatureId?: string;
  herosId?: string;
  nom: string; // « Loup 2 », « Aldric »
  pvMax: number; // créatures seulement ; les héros gardent leurs PV sur leur fiche
  pv: number;
  pvDepart?: number; // héros : PV au début du combat, pour le bilan
  etats: string[];
  initiative?: number;
}

const estHeros = (c: Combattant) => c.sorte === 'heros';

const ETATS = [
  'À terre', 'Agrippé', 'Assourdi', 'Aveuglé', 'Charmé', 'Effrayé', 'Empoisonné',
  'Entravé', 'Étourdi', 'Inconscient', 'Invisible', 'Neutralisé', 'Paralysé', 'Pétrifié',
];
const CLE_COMBAT = 'nfcquest.combatEnCours';

// ---------------------------------------------------------------- le magasin du combat

let combat: Combattant[] = lire();
const abonnes = new Set<(c: Combattant[]) => void>();

function lire(): Combattant[] {
  try {
    return JSON.parse(localStorage.getItem(CLE_COMBAT) ?? '[]') as Combattant[];
  } catch {
    return [];
  }
}

function publier(c: Combattant[]) {
  combat = c;
  try {
    localStorage.setItem(CLE_COMBAT, JSON.stringify(c));
  } catch {
    /* rien */
  }
  for (const f of abonnes) f(c);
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
  const deja = combat.filter((x) => x.creatureId === c.id).length;
  const nouveaux: Combattant[] = Array.from({ length: n }, (_, i) => ({
    cle: `${c.id}-${Date.now()}-${i}`,
    sorte: 'creature',
    creatureId: c.id,
    nom: n + deja > 1 ? `${c.nom} ${deja + i + 1}` : c.nom,
    pvMax: c.pv.moyenne,
    pv: c.pv.moyenne,
    etats: [],
  }));
  const herosPresents = combat.some(estHeros);
  const compagnie = herosPresents ? [] : (await listerHeros(base)).filter((h) => h.actif).map(combattantHeros);
  publier([...compagnie, ...combat, ...nouveaux]);
  allerA({ onglet: 'grimoire', haut: 'combat' });
}

function combattantHeros(h: Heros): Combattant {
  return { cle: `heros-${h.id}`, sorte: 'heros', herosId: h.id, nom: h.nom, pvMax: 0, pv: 0, pvDepart: h.pv.actuels, etats: [] };
}

// ---------------------------------------------------------------- l'onglet Combat

type Vue = { type: 'suivi' } | { type: 'creature'; c: Creature } | { type: 'heros'; id: string };

export function OngletCombat({ onCombatNote }: { onCombatNote: (entreeId: Id) => void }) {
  const cs = useCombat();
  const [b, setB] = useState<Bestiaire>();
  const [heros, setHeros] = useState<Heros[]>([]);
  const [vue, setVue] = useState<Vue>({ type: 'suivi' });
  const [rev, setRev] = useState(0);
  useEffect(() => {
    chargerBestiaire().then(setB);
  }, []);
  useEffect(() => {
    listerHeros(base).then(setHeros);
  }, [rev, vue.type, cs.length]);
  if (!b) return <p class="contexte">Ouverture du bestiaire…</p>;

  const parHeros = new Map(heros.map((h) => [h.id, h]));

  // La barre des fiches : passer du combat à chaque combattant, et revenir.
  const barre = cs.length > 0 && (
    <div class="barre-fiches" role="tablist">
      <button class={vue.type === 'suivi' ? 'puce actif' : 'puce'} onClick={() => setVue({ type: 'suivi' })}>
        Combat
      </button>
      {cs.map((c) => {
        const actif = (vue.type === 'heros' && vue.id === c.herosId) || (vue.type === 'creature' && c.creatureId === vue.c.id);
        return (
          <button
            key={c.cle}
            class={`puce ${estHeros(c) ? 'heros' : ''} ${actif ? 'actif' : ''}`}
            onClick={() =>
              estHeros(c) ? setVue({ type: 'heros', id: c.herosId! }) : setVue({ type: 'creature', c: b.parId.get(c.creatureId!)! })
            }
          >
            {c.nom}
          </button>
        );
      })}
    </div>
  );

  if (vue.type === 'creature') {
    return (
      <>
        {barre}
        <FicheCreature c={vue.c} onRetour={() => setVue({ type: 'suivi' })} retour="Retour au combat" />
      </>
    );
  }
  if (vue.type === 'heros') {
    return (
      <>
        {barre}
        <FicheHeros id={vue.id} enCombat onRetour={() => setVue({ type: 'suivi' })} />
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
          estHeros(c) ? setVue({ type: 'heros', id: c.herosId! }) : setVue({ type: 'creature', c: b.parId.get(c.creatureId!)! })
        }
        onCombatNote={onCombatNote}
      />
    </>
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
  useEffect(() => {
    lireEtat(base).then((e) => setQuete(e.etat !== 'E0'));
  }, []);

  const absents = tous.filter((h) => h.actif && !cs.some((c) => c.herosId === h.id));
  if (!cs.length) {
    return (
      <>
        <p class="contexte">
          Aucun combat en cours. Depuis une fiche ou une rencontre du Bestiaire, touche « Combattre » : la Compagnie entre
          en lice avec les créatures.
        </p>
        <Bouton discret onClick={() => allerA({ haut: 'bestiaire' })}>
          Aller au Bestiaire
        </Bouton>
      </>
    );
  }

  const maj = (cle: string, f: (c: Combattant) => Combattant) => publier(cs.map((c) => (c.cle === cle ? f(c) : c)));
  const pvDe = (c: Combattant) => {
    const h = c.herosId ? heros.get(c.herosId) : undefined;
    return h ? { pv: h.pv.actuels, max: calculer(h).pvMax, ca: String(h.ca), tmp: h.pv.temporaires } : { pv: c.pv, max: c.pvMax, ca: b.parId.get(c.creatureId!)?.ca.split(' ')[0] ?? '?', tmp: 0 };
  };
  const pvChanger = async (c: Combattant, delta: number) => {
    if (estHeros(c)) {
      await changerPv(base, c.herosId!, delta);
      signalerHeros();
      onRafraichir();
    } else {
      maj(c.cle, (x) => ({ ...x, pv: Math.max(0, Math.min(x.pvMax, x.pv + delta)) }));
    }
  };
  const initiatives = () =>
    publier(
      cs
        .map((c) => {
          const h = c.herosId ? heros.get(c.herosId) : undefined;
          const mod = h ? calculer(h).initiative : (b.parId.get(c.creatureId!)?.initiative.mod ?? 0);
          return { ...c, initiative: 1 + Math.floor(Math.random() * 20) + mod };
        })
        .sort((x, y) => (y.initiative ?? 0) - (x.initiative ?? 0)),
    );

  const creatures = cs.filter((c) => !estHeros(c));
  const fin = async (noter: boolean) => {
    const parId = new Map<string, number>();
    for (const c of creatures) parId.set(c.creatureId!, (parId.get(c.creatureId!) ?? 0) + 1);
    const groupes = [...parId].map(([id, nombre]) => {
      const cr = b.parId.get(id)!;
      return { nom: cr.nom, fp: cr.fp as Fp, nombre, creatureId: id };
    });
    const pertes = cs.flatMap((c) => {
      const h = c.herosId ? heros.get(c.herosId) : undefined;
      if (!h || c.pvDepart === undefined) return [];
      const perdu = Math.max(0, c.pvDepart - h.pv.actuels);
      return perdu ? [{ nom: h.nom, perdu }] : [];
    });
    publier([]);
    if (!noter || !groupes.length) return;
    const id = await combatDepuisBestiaire(base, groupes, new Date(), {
      ...(pertes.length ? { pvPerdus: pertes.reduce((s, p) => s + p.perdu, 0) } : {}),
      ...(pertes.length > 1 ? { ressources: `PV perdus : ${pertes.map((p) => `${p.nom} ${p.perdu}`).join(', ')}` } : {}),
    });
    if (id) onCombatNote(id);
  };

  return (
    <>
      <div class="rangee">
        <Bouton discret onClick={initiatives}>
          Initiative de tous
        </Bouton>
      </div>
      {cs.map((c) => {
        const { pv, max, ca, tmp } = pvDe(c);
        const ko = pv <= 0;
        return (
          <div key={c.cle} class={`carte combattant ${estHeros(c) ? 'heros' : ''} ${ko ? 'ko' : ''}`}>
            <div class="combattant-tete" onClick={() => setOuvert(ouvert === c.cle ? undefined : c.cle)}>
              <span class="ligne-resume">
                {c.initiative !== undefined ? <span class="init">{c.initiative}</span> : null}
                {estHeros(c) && <span class="pastille b-compagnie" aria-hidden="true" />}
                {c.nom}
              </span>
              <span class="pv">
                {pv}
                {tmp ? `+${tmp}` : ''} / {max} pv · CA {ca}
              </span>
            </div>
            <div class="barre">
              <div class="barre-pleine pv-barre" style={{ width: `${max ? Math.max(0, (pv / max) * 100) : 0}%` }} />
            </div>
            {c.etats.length > 0 && <p class="contexte">{c.etats.join(', ')}</p>}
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
                    onInput={(e) => setQuantite(Number((e.target as HTMLInputElement).value.replace(/\D/g, '')) || 0)}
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
                  <Bouton discret onClick={() => onOuvrir(c)}>
                    Fiche
                  </Bouton>
                  <Bouton discret onClick={() => publier(cs.filter((x) => x.cle !== c.cle))}>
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
            <Bouton key={h.id} discret onClick={() => publier([...cs, combattantHeros(h)])}>
              + {h.nom}
            </Bouton>
          ))}
        </div>
      )}
      <Bouton discret onClick={() => allerA({ haut: 'bestiaire' })}>
        + Des créatures
      </Bouton>
      <p class="contexte">
        {creatures.filter((c) => c.pv > 0).length} créature(s) debout sur {creatures.length} · total{' '}
        {creatures.reduce((s, c) => s + (b.parId.get(c.creatureId!)?.xp ?? 0), 0)} PX
      </p>
      {quete && creatures.length > 0 ? (
        <Bouton onClick={() => fin(true)}>Fin du combat : le noter au journal</Bouton>
      ) : (
        <p class="contexte">
          {quete ? 'Aucune créature : rien à noter au journal.' : 'Pas de quête en cours : le combat ne sera pas noté au journal.'}
        </p>
      )}
      <Bouton discret onClick={() => fin(false)}>
        {quete ? 'Abandonner sans noter' : 'Terminer le combat'}
      </Bouton>
    </>
  );
}
