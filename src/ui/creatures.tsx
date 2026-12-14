// Le Bestiaire du joueur : ses univers, et la saisie pas à pas de ses créatures.
import { useEffect, useRef, useState } from 'preact/hooks';
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS, NOMS_TAILLES, type Carac, type Creature } from '../domaine/bestiaire';
import { FPS, libelleFp, xpDuFp, type Fp } from '../domaine/combat';
import { COMPETENCES, FACES, TYPES_DEGATS } from '../domaine/heros';
import { nomTypeLieu, type TypeLieu } from '../domaine/lieux';
import {
  ALIGNEMENTS,
  bmDuFp,
  bonusPvAuto,
  COULEURS,
  DEGATS_PROFIL,
  DISTANCES,
  ETATS_IMMUNITE,
  LANGUES,
  SENS,
  DE_PAR_TAILLE,
  effacerUnivers,
  enregistrerCreature,
  enregistrerUnivers,
  exporterUnivers,
  fabriquerCreature,
  importerUnivers,
  lireFichierUnivers,
  listerUnivers,
  mod,
  nouvelleSaisie,
  pvDeSaisie,
  SRD,
  TAILLES_SAISIE,
  texteAttaque,
  TYPES_CREATURES,
  UniversInvalide,
  type AttaqueSaisie,
  type FichierUnivers,
  type SaisieCreature,
  type Univers,
  chargerBestiaireComplet,
  saisieDepuisCreature,
} from '../domaine/univers';
import { nomTerrain, TERRAINS, type Terrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import donneesLieux from '../../data/lieux.json';
import { Bouton, Ecran } from './commun';
import { Nombre } from './compagnie';
import { FicheCreature } from './bestiaire';
import { Ico } from './icones';
import { signalerSorts } from './sorts';

const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);
const BONUS_PV = Array.from({ length: 261 }, (_, i) => i - 60);
const BONUS_LIGNE = Array.from({ length: 41 }, (_, i) => i - 10);
const BONUS_COMP = Array.from({ length: 31 }, (_, i) => i - 5);
const TYPES_LIEUX = Object.keys(donneesLieux.types) as TypeLieu[];

/** La pastille d'un univers. */
export function Pastille({ couleur }: { couleur: string }) {
  return <span class="pastille" style={{ background: couleur }} aria-hidden="true" />;
}

// ---------------------------------------------------------------- la saisie pas à pas

type Etape = 'identite' | 'defenses' | 'caracs' | 'details' | 'ou' | 'traits' | 'actions' | 'autres' | 'apercu';
const ETAPES: Etape[] = ['identite', 'defenses', 'caracs', 'details', 'ou', 'traits', 'actions', 'autres', 'apercu'];
const TITRES: Record<Etape, string> = {
  identite: 'Qui est-ce ?',
  defenses: 'Défenses',
  caracs: 'Caractéristiques',
  details: 'Détails et FP',
  ou: 'Où la rencontrer',
  traits: 'Traits',
  actions: 'Actions',
  autres: 'Bonus, réactions, légendaires',
  apercu: 'La fiche',
};

export function EditionCreature({
  id,
  initiale,
  universDepart,
  onFini,
}: {
  id?: string;
  initiale?: SaisieCreature;
  universDepart?: string;
  onFini: (creatureId?: string) => void;
}) {
  const [s, setS] = useState<SaisieCreature>(initiale ?? nouvelleSaisie(universDepart ?? ''));
  const [etape, setEtape] = useState<Etape>('identite');
  const [univers, setUnivers] = useState<Univers[]>([]);
  useEffect(() => {
    listerUnivers(base).then((u) => {
      setUnivers(u);
      // Pas d'univers à soi : on en propose un d'emblée.
      if (!s.universId && u.length > 1) setS((x) => ({ ...x, universId: u.at(-1)!.id }));
    });
  }, []);
  const i = ETAPES.indexOf(etape);
  const pret = Boolean(s.nom.trim() && s.universId && s.universId !== SRD.id);
  const enregistrer = async () => {
    const c = await enregistrerCreature(base, id ?? `perso-${crypto.randomUUID()}`, s);
    onFini(c.id);
  };

  return (
    <Ecran titre={`${s.nom.trim() || 'Nouvelle créature'} · ${TITRES[etape]}`}>
      <p class="contexte">
        Étape {i + 1} sur {ETAPES.length}
      </p>
      {etape === 'identite' && <EtapeIdentite s={s} setS={setS} univers={univers} onUnivers={setUnivers} creation={!id} />}
      {etape === 'defenses' && <EtapeDefenses s={s} setS={setS} />}
      {etape === 'caracs' && <EtapeCaracs s={s} setS={setS} />}
      {etape === 'details' && <EtapeDetails s={s} setS={setS} />}
      {etape === 'ou' && <EtapeOu s={s} setS={setS} />}
      {etape === 'traits' && (
        <Entrees
          liste={s.traits}
          onChange={(traits) => setS({ ...s, traits })}
          aide="Les capacités permanentes : Résistance à la magie, Odorat aiguisé…"
          exemple="Odorat aiguisé"
        />
      )}
      {etape === 'actions' && <EtapeActions s={s} setS={setS} />}
      {etape === 'autres' && <EtapeAutres s={s} setS={setS} />}
      {etape === 'apercu' && (
        <div class="apercu-creature">
          <FicheCreature c={fabriquerCreature(id ?? 'apercu', s)} onRetour={() => setEtape('identite')} retour="Revoir depuis le début" />
        </div>
      )}

      {!pret && etape === 'identite' && <p class="contexte">Il lui faut un nom et un univers à toi.</p>}
      {i < ETAPES.length - 1 ? (
        <Bouton desactive={!pret} onClick={() => setEtape(ETAPES[i + 1]!)}>
          Suivant
        </Bouton>
      ) : (
        <Bouton desactive={!pret} icone="valider" onClick={enregistrer}>
          {initiale ? 'Enregistrer' : 'Ajouter au Bestiaire'}
        </Bouton>
      )}
      {initiale && i < ETAPES.length - 1 && (
        <Bouton desactive={!pret} onClick={enregistrer}>
          Enregistrer maintenant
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
    </Ecran>
  );
}

interface PropsEtape {
  s: SaisieCreature;
  setS: (s: SaisieCreature) => void;
}

/** Choisir l'univers d'une création (créature, sort…), ou en créer un sur place. */
export function ChoixUnivers({
  universId,
  onChoix,
  univers,
  onUnivers,
}: {
  universId: string;
  onChoix: (id: string) => void;
  univers: Univers[];
  onUnivers: (u: Univers[]) => void;
}) {
  const [nouveau, setNouveau] = useState(univers.length <= 1);
  const [nom, setNom] = useState('');
  const [couleur, setCouleur] = useState(COULEURS[univers.length % COULEURS.length]!);
  useEffect(() => setNouveau(univers.length <= 1), [univers.length]);
  const creer = async () => {
    const u: Univers = { id: `u-${crypto.randomUUID()}`, nom: nom.trim(), couleur, creeLe: new Date().toISOString() };
    await enregistrerUnivers(base, u);
    onUnivers(await listerUnivers(base));
    onChoix(u.id);
    setNouveau(false);
    setNom('');
  };
  return (
    <>
      <p class="champ-titre">Univers</p>
      <div class="grille-choix">
        {univers
          .filter((u) => u.id !== SRD.id)
          .map((u) => (
            <button key={u.id} class={universId === u.id ? 'choix actif' : 'choix'} onClick={() => onChoix(u.id)}>
              <Pastille couleur={u.couleur} /> {u.nom}
            </button>
          ))}
        <button class={nouveau ? 'choix actif' : 'choix'} onClick={() => setNouveau(true)}>
          <Ico n="ajouter" />
          Nouvel univers
        </button>
      </div>
      {nouveau && (
        <div class="carte">
          <label class="champ">
            Nom de l'univers
            <input
              class="saisie"
              placeholder="Tome of Beasts 1, Héros & Dragons…"
              value={nom}
              onInput={(e) => setNom((e.target as HTMLInputElement).value)}
            />
          </label>
          <PaletteCouleurs couleur={couleur} onChange={setCouleur} />
          <Bouton desactive={!nom.trim()} icone="valider" onClick={creer}>
            Créer l'univers
          </Bouton>
        </div>
      )}

    </>
  );
}

function EtapeIdentite({
  s,
  setS,
  univers,
  onUnivers,
  creation,
}: PropsEtape & { univers: Univers[]; onUnivers: (u: Univers[]) => void; creation: boolean }) {
  return (
    <>
      <ChoixUnivers universId={s.universId} onChoix={(universId) => setS({ ...s, universId })} univers={univers} onUnivers={onUnivers} />

      {creation && <APartirDe s={s} setS={setS} />}

      <label class="champ">
        Nom
        <input class="saisie" placeholder="Drake des marais" value={s.nom} onInput={(e) => setS({ ...s, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <label class="case-option">
        <input type="checkbox" checked={!!s.antagoniste} onChange={(e) => setS({ ...s, antagoniste: (e.target as HTMLInputElement).checked || undefined } as SaisieCreature)} />
        <span>
          <strong>Antagoniste</strong> : une créature unique (Smaug, et pas « Dragon 2 ») qui garde ses blessures d’un combat à l’autre.
        </span>
      </label>
      <p class="champ-titre">Taille</p>
      <div class="grille-choix trois">
        {TAILLES_SAISIE.map((t) => (
          <button
            key={t}
            class={s.taille === t ? 'choix actif' : 'choix'}
            onClick={() => setS({ ...s, taille: t, pv: { ...s.pv, faces: DE_PAR_TAILLE[t]! } })}
          >
            {NOMS_TAILLES[t]}
          </button>
        ))}
      </div>
      <label class="champ">
        Type
        <select class="saisie" value={s.type} onChange={(e) => setS({ ...s, type: (e.target as HTMLSelectElement).value })}>
          {TYPES_CREATURES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <label class="champ">
        Alignement
        <select class="saisie" value={s.alignement} onChange={(e) => setS({ ...s, alignement: (e.target as HTMLSelectElement).value })}>
          {ALIGNEMENTS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

function PaletteCouleurs({ couleur, onChange }: { couleur: string; onChange: (c: string) => void }) {
  return (
    <div class="palette">
      {COULEURS.map((c) => (
        <button
          key={c}
          class={c === couleur ? 'teinte active' : 'teinte'}
          style={{ background: c }}
          aria-label={`Couleur ${c}`}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

function EtapeDefenses({ s, setS }: PropsEtape) {
  const pv = pvDeSaisie(s);
  return (
    <>
      <label class="corrigeable">
        <span>Classe d'armure</span>
        <Nombre valeur={s.ca} min={1} max={30} libelle="Classe d'armure" onChange={(ca) => setS({ ...s, ca })} />
      </label>
      <label class="champ">
        Détail de la CA (facultatif)
        <input
          class="saisie"
          placeholder="armure naturelle, cotte de mailles…"
          value={s.caDetail}
          onInput={(e) => setS({ ...s, caDetail: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">Points de vie</p>
      <div class="rangee pv-des">
        <select class="saisie" aria-label="Nombre de dés de vie" value={s.pv.nombre} onChange={(e) => setS({ ...s, pv: { ...s.pv, nombre: Number((e.target as HTMLSelectElement).value) } })}>
          {Array.from({ length: 41 }, (_, k) => k).map((n) => (
            <option key={n} value={n}>
              {n || '—'}
            </option>
          ))}
        </select>
        <select class="saisie" aria-label="Dé de vie" value={s.pv.faces} onChange={(e) => setS({ ...s, pv: { ...s.pv, faces: Number((e.target as HTMLSelectElement).value) } })}>
          {[4, 6, 8, 10, 12, 20].map((f) => (
            <option key={f} value={f}>
              d{f}
            </option>
          ))}
        </select>
        <select
          class="saisie"
          aria-label="Bonus aux points de vie"
          value={s.pv.bonus ?? bonusPvAuto(s)}
          onChange={(e) => setS({ ...s, pv: { ...s.pv, bonus: Number((e.target as HTMLSelectElement).value) } })}
        >
          {BONUS_PV.map((n) => (
            <option key={n} value={n}>
              {n >= 0 ? `+ ${n}` : `− ${-n}`}
            </option>
          ))}
        </select>
      </div>
      <p class="contexte">
        <strong>{pv.moyenne} PV</strong> ({pv.formule}).{' '}
        {s.pv.bonus === undefined ? (
          'Le bonus suit la Constitution ; change-le si ton livre dit autre chose.'
        ) : (
          <button class="modifier-lien" onClick={() => setS({ ...s, pv: { nombre: s.pv.nombre, faces: s.pv.faces } })}>
            revenir au calcul ({signe(bonusPvAuto(s))})
          </button>
        )}
      </p>
      <label class="champ">
        Vitesse
        <input class="saisie" placeholder="9 m, vol 18 m" value={s.vitesse} onInput={(e) => setS({ ...s, vitesse: (e.target as HTMLInputElement).value })} />
      </label>
    </>
  );
}

function EtapeCaracs({ s, setS }: PropsEtape) {
  const bm = bmDuFp(s.fp);
  return (
    <>
      <div class="grille-caracs">
        {CARACS.map((k) => (
          <label key={k} class="carac-saisie">
            <span>{NOMS_CARACS_LONGS[k]}</span>
            <Nombre valeur={s.carac[k]} min={1} max={30} libelle={NOMS_CARACS_LONGS[k]} onChange={(n) => setS({ ...s, carac: { ...s.carac, [k]: n } })} />
            <strong>{signe(mod(s.carac[k]))}</strong>
          </label>
        ))}
      </div>
      <p class="champ-titre">Jets de sauvegarde maîtrisés (+{bm} au FP {libelleFp(s.fp)})</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button
            key={k}
            class={s.jsMaitrise.includes(k) ? 'choix actif' : 'choix'}
            onClick={() =>
              setS({ ...s, jsMaitrise: s.jsMaitrise.includes(k) ? s.jsMaitrise.filter((x) => x !== k) : [...s.jsMaitrise, k] })
            }
          >
            {NOMS_CARACS[k]} {signe(mod(s.carac[k]) + (s.jsMaitrise.includes(k) ? bm : 0))}
          </button>
        ))}
      </div>
    </>
  );
}

/** Une liste de lignes : chacune a son « + » à droite pour en ajouter une juste après, et son « × ». */
function Lignes<T>({
  titre,
  lignes,
  nouvelle,
  onChange,
  rendu,
  vide,
}: {
  titre: string;
  lignes: T[];
  nouvelle: () => T;
  onChange: (l: T[]) => void;
  rendu: (ligne: T, maj: (t: T) => void) => preact.ComponentChildren;
  vide: string;
}) {
  return (
    <div class="lignes">
      <p class="champ-titre">{titre}</p>
      {lignes.map((l, k) => (
        <div key={k} class="ligne-liste">
          <div class="ligne-liste-corps">{rendu(l, (t) => onChange(lignes.map((x, j) => (j === k ? t : x))))}</div>
          <button class="choix" aria-label={`Ajouter une ligne après`} onClick={() => onChange([...lignes.slice(0, k + 1), nouvelle(), ...lignes.slice(k + 1)])}>
            +
          </button>
          <button class="choix" aria-label="Retirer cette ligne" onClick={() => onChange(lignes.filter((_, j) => j !== k))}>
            ×
          </button>
        </div>
      ))}
      {lignes.length === 0 && (
        <button class="choix vide" onClick={() => onChange([nouvelle()])}>
          + {vide}
        </button>
      )}
    </div>
  );
}

/** Une liste déroulante tirée des règles, avec « Autre… » qui ouvre un champ libre. */
function ListeOuAutre({ valeur, options, onChange, libelle, exemple }: { valeur: string; options: string[]; onChange: (v: string) => void; libelle: string; exemple: string }) {
  const [autre, setAutre] = useState(Boolean(valeur) && !options.includes(valeur));
  if (autre) {
    return (
      <input
        class="saisie"
        aria-label={libelle}
        placeholder={exemple}
        value={valeur}
        onInput={(e) => onChange((e.target as HTMLInputElement).value)}
      />
    );
  }
  return (
    <select
      class="saisie"
      aria-label={libelle}
      value={valeur}
      onChange={(e) => {
        const v = (e.target as HTMLSelectElement).value;
        if (v === '__autre') {
          setAutre(true);
          onChange('');
        } else onChange(v);
      }}
    >
      <option value="">— choisir —</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
      <option value="__autre">Autre…</option>
    </select>
  );
}

function EtapeDetails({ s, setS }: PropsEtape) {
  const bm = bmDuFp(s.fp);
  const bonusCompetence = (nom: string) => {
    const c = COMPETENCES.find((x) => x.nom === nom);
    return c ? mod(s.carac[c.carac]) + bm : 0;
  };
  const listeSimple = (cle: 'resistances' | 'vulnerabilites' | 'immunites' | 'langues', titre: string, options: string[], vide: string, exemple: string) => (
    <Lignes
      titre={titre}
      lignes={s[cle]}
      nouvelle={() => ''}
      vide={vide}
      onChange={(l) => setS({ ...s, [cle]: l })}
      rendu={(v, maj) => <ListeOuAutre valeur={v} options={options} onChange={maj} libelle={titre} exemple={exemple} />}
    />
  );
  return (
    <>
      <label class="champ">
        Facteur de puissance
        <select class="saisie" value={s.fp} onChange={(e) => setS({ ...s, fp: (e.target as HTMLSelectElement).value as Fp })}>
          {FPS.map((f) => (
            <option key={f} value={f}>
              FP {libelleFp(f)} · {xpDuFp(f).toLocaleString('fr-FR')} PX · BM +{bmDuFp(f)}
            </option>
          ))}
        </select>
      </label>
      <Lignes
        titre="Compétences"
        lignes={s.competences}
        nouvelle={() => ({ nom: '', bonus: 0 })}
        vide="Ajouter une compétence"
        onChange={(competences) => setS({ ...s, competences })}
        rendu={(c, maj) => (
          <div class="deux-champs">
            <select
              class="saisie"
              aria-label="Compétence"
              value={c.nom}
              onChange={(e) => {
                const nom = (e.target as HTMLSelectElement).value;
                maj({ nom, bonus: bonusCompetence(nom) });
              }}
            >
              <option value="">— compétence —</option>
              {COMPETENCES.map((x) => (
                <option key={x.nom} value={x.nom}>
                  {x.nom}
                </option>
              ))}
            </select>
            <select class="saisie" aria-label="Bonus" value={c.bonus} onChange={(e) => maj({ ...c, bonus: Number((e.target as HTMLSelectElement).value) })}>
              {BONUS_COMP.map((n) => (
                <option key={n} value={n}>
                  {signe(n)}
                </option>
              ))}
            </select>
          </div>
        )}
      />
      {listeSimple('resistances', 'Résistances', DEGATS_PROFIL, 'Ajouter une résistance', 'dégâts d’une arme non magique')}
      {listeSimple('vulnerabilites', 'Vulnérabilités', DEGATS_PROFIL, 'Ajouter une vulnérabilité', 'argent')}
      {listeSimple('immunites', 'Immunités (dégâts et états)', [...DEGATS_PROFIL, ...ETATS_IMMUNITE], 'Ajouter une immunité', 'sommeil magique')}
      <Lignes
        titre="Sens"
        lignes={s.sens}
        nouvelle={() => ({ nom: 'Vision dans le noir', distance: '18 m' })}
        vide="Ajouter un sens"
        onChange={(sens) => setS({ ...s, sens })}
        rendu={(x, maj) => (
          <div class="deux-champs">
            <ListeOuAutre valeur={x.nom} options={SENS} onChange={(nom) => maj({ ...x, nom })} libelle="Sens" exemple="Odorat" />
            <select class="saisie" aria-label="Portée" value={x.distance} onChange={(e) => maj({ ...x, distance: (e.target as HTMLSelectElement).value })}>
              <option value="">—</option>
              {DISTANCES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </div>
        )}
      />
      <p class="contexte">
        Perception passive {10 + (s.competences.find((c) => c.nom === 'Perception')?.bonus ?? mod(s.carac.sag))} : elle se calcule
        toute seule.
      </p>
      {listeSimple('langues', 'Langues', LANGUES, 'Ajouter une langue', 'comprend le commun mais ne le parle pas')}
    </>
  );
}

function EtapeOu({ s, setS }: PropsEtape) {
  const basculer = <T,>(liste: T[], x: T) => (liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x]);
  return (
    <>
      <p class="contexte">Le générateur de rencontres la proposera là où tu la places. Rien de coché : seulement dans la recherche.</p>
      <p class="champ-titre">Terrains de voyage</p>
      <div class="grille-choix trois">
        {TERRAINS.map((t: Terrain) => (
          <button key={t} class={s.ou.terrains.includes(t) ? 'choix actif' : 'choix'} onClick={() => setS({ ...s, ou: { ...s.ou, terrains: basculer(s.ou.terrains, t) } })}>
            {nomTerrain(t)}
          </button>
        ))}
      </div>
      <p class="champ-titre">Lieux</p>
      <div class="grille-choix trois">
        {TYPES_LIEUX.map((t) => (
          <button key={t} class={s.ou.lieux.includes(t) ? 'choix actif' : 'choix'} onClick={() => setS({ ...s, ou: { ...s.ou, lieux: basculer(s.ou.lieux, t) } })}>
            {nomTypeLieu(t)}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={s.ou.nuit} onChange={() => setS({ ...s, ou: { ...s.ou, nuit: !s.ou.nuit } })} />
        Rôde la nuit, partout
      </label>
    </>
  );
}

function Entrees({
  liste,
  onChange,
  aide,
  exemple,
}: {
  liste: { nom: string; texte: string }[];
  onChange: (l: { nom: string; texte: string }[]) => void;
  aide: string;
  exemple: string;
}) {
  const maj = (k: number, e: Partial<{ nom: string; texte: string }>) => onChange(liste.map((x, j) => (j === k ? { ...x, ...e } : x)));
  return (
    <>
      <p class="contexte">{aide}</p>
      {liste.map((e, k) => (
        <div key={k} class="carte entree-saisie">
          <input class="saisie" placeholder={exemple} value={e.nom} onInput={(ev) => maj(k, { nom: (ev.target as HTMLInputElement).value })} />
          <textarea
            class="saisie"
            rows={3}
            placeholder="Le texte. Écris « 7 (2d6) » et ces dégâts se lanceront d'un toucher."
            value={e.texte}
            onInput={(ev) => maj(k, { texte: (ev.target as HTMLTextAreaElement).value })}
          />
          <Bouton discret onClick={() => onChange(liste.filter((_, j) => j !== k))}>
            Retirer
          </Bouton>
        </div>
      ))}
      <Bouton discret onClick={() => onChange([...liste, { nom: '', texte: '' }])}>
        + Ajouter
      </Bouton>
    </>
  );
}

const ALLONGES = ['1,50 m', '3 m', '4,50 m', '6 m', '9 m'];
const PORTEES = ['6/18 m', '9/36 m', '18/72 m', '24/96 m', '30/120 m', '45/180 m', '9 m', '18 m', '36 m'];

function EtapeActions({ s, setS }: PropsEtape) {
  const [ouverte, setOuverte] = useState<string | undefined>(s.actions.at(-1)?.id);
  const maj = (a: AttaqueSaisie) => setS({ ...s, actions: s.actions.map((x) => (x.id === a.id ? a : x)) });
  return (
    <>
      <p class="contexte">Ses attaques, et ses autres actions (souffle, Attaques multiples…).</p>
      {s.actions.map((a) =>
        ouverte === a.id ? (
          <EditeurAttaque key={a.id} a={a} s={s} onChange={maj} onFermer={() => setOuverte(undefined)} onRetirer={() => setS({ ...s, actions: s.actions.filter((x) => x.id !== a.id) })} />
        ) : (
          <button key={a.id} class="ligne" onClick={() => setOuverte(a.id)}>
            <span class="ligne-texte">
              <span class="ligne-resume">{a.nom || 'Action sans nom'}</span>
              <span class="ligne-joueur">{texteAttaque(a, s)}</span>
            </span>
          </button>
        ),
      )}
      <Bouton
        discret
        onClick={() => {
          const a: AttaqueSaisie = {
            id: crypto.randomUUID(),
            nom: '',
            sorte: 'cac',
            carac: 'for',
            allonge: '1,50 m',
            portee: '24/96 m',
            degats: [{ nombre: 1, faces: 6, bonus: 0, type: 'tranchant', plusMod: true }],
            texte: '',
          };
          setS({ ...s, actions: [...s.actions, a] });
          setOuverte(a.id);
        }}
      >
        + Ajouter une action
      </Bouton>
    </>
  );
}

function EditeurAttaque({
  a,
  s,
  onChange,
  onFermer,
  onRetirer,
}: {
  a: AttaqueSaisie;
  s: SaisieCreature;
  onChange: (a: AttaqueSaisie) => void;
  onFermer: () => void;
  onRetirer: () => void;
}) {
  const ligne = (k: number, e: Partial<AttaqueSaisie['degats'][number]>) =>
    onChange({ ...a, degats: a.degats.map((l, j) => (j === k ? { ...l, ...e } : l)) });
  return (
    <div class="carte arme">
      <label class="champ">
        Nom
        <input class="saisie" placeholder="Morsure, Griffes, Souffle de feu…" value={a.nom} onInput={(e) => onChange({ ...a, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <div class="grille-choix">
        {(['cac', 'dist', 'cac-dist', 'autre'] as const).map((o) => (
          <button key={o} class={a.sorte === o ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, sorte: o, ...(o === 'dist' ? { carac: 'dex' as Carac } : {}) })}>
            {{ cac: 'Corps à corps', dist: 'À distance', 'cac-dist': 'Les deux', autre: 'Autre action' }[o]}
          </button>
        ))}
      </div>
      {a.sorte !== 'autre' && (
        <>
          <p class="champ-titre">Caractéristique d'attaque</p>
          <div class="grille-choix trois">
            {CARACS.map((k) => (
              <button key={k} class={a.carac === k ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, carac: k })}>
                {NOMS_CARACS[k]} {signe(mod(s.carac[k]))}
              </button>
            ))}
          </div>
          <div class="rangee">
            {a.sorte !== 'dist' && (
              <label class="champ">
                Allonge
                <select class="saisie" value={a.allonge} onChange={(e) => onChange({ ...a, allonge: (e.target as HTMLSelectElement).value })}>
                  {ALLONGES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
            {a.sorte !== 'cac' && (
              <label class="champ">
                Portée
                <select class="saisie" value={a.portee} onChange={(e) => onChange({ ...a, portee: (e.target as HTMLSelectElement).value })}>
                  {PORTEES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p class="champ-titre">Dégâts</p>
          {a.degats.map((l, k) => (
            <div key={k} class="ligne-degats">
              <select class="saisie" aria-label="Nombre de dés" value={l.nombre} onChange={(e) => ligne(k, { nombre: Number((e.target as HTMLSelectElement).value) })}>
                {Array.from({ length: 21 }, (_, n) => n).map((n) => (
                  <option key={n} value={n}>
                    {n || '—'}
                  </option>
                ))}
              </select>
              <select class="saisie" aria-label="Dé" value={l.faces} onChange={(e) => ligne(k, { faces: Number((e.target as HTMLSelectElement).value) })}>
                {FACES.map((f) => (
                  <option key={f} value={f}>
                    d{f}
                  </option>
                ))}
              </select>
              <select class="saisie" aria-label="Bonus" value={l.bonus ?? 0} onChange={(e) => ligne(k, { bonus: Number((e.target as HTMLSelectElement).value) })}>
                {BONUS_LIGNE.map((n) => (
                  <option key={n} value={n}>
                    {n >= 0 ? `+ ${n}` : `− ${-n}`}
                  </option>
                ))}
              </select>
              <select class="saisie type" aria-label="Type de dégâts" value={l.type} onChange={(e) => ligne(k, { type: (e.target as HTMLSelectElement).value })}>
                {TYPES_DEGATS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <label class="case petite">
                <input type="checkbox" checked={l.plusMod} onChange={() => ligne(k, { plusMod: !l.plusMod })} />
                ajouter aussi le mod. de {NOMS_CARACS[a.carac]} ({signe(mod(s.carac[a.carac]))})
              </label>
              {k > 0 && (
                <button class="choix retirer" aria-label="Retirer ces dégâts" onClick={() => onChange({ ...a, degats: a.degats.filter((_, j) => j !== k) })}>
                  ×
                </button>
              )}
            </div>
          ))}
          <Bouton discret onClick={() => onChange({ ...a, degats: [...a.degats, { nombre: 1, faces: 6, bonus: 0, type: 'feu', plusMod: false }] })}>
            + Des dégâts en plus
          </Bouton>
        </>
      )}
      <label class="champ">
        {a.sorte === 'autre' ? 'Le texte de l’action' : 'La suite (facultatif)'}
        <textarea
          class="saisie"
          rows={3}
          placeholder={
            a.sorte === 'autre'
              ? 'Jet de sauvegarde de Dextérité : DD 13. Échec : 22 (4d10) dégâts de feu. Réussite : moitié.'
              : 'Si la cible est une créature de taille M ou inférieure, elle a l’état À terre.'
          }
          value={a.texte}
          onInput={(e) => onChange({ ...a, texte: (e.target as HTMLTextAreaElement).value })}
        />
      </label>
      <p class="apercu-texte">
        <strong>
          <em>{a.nom || 'Action'}.</em>
        </strong>{' '}
        {texteAttaque(a, s) || '…'}
      </p>
      <div class="rangee">
        <Bouton onClick={onFermer}>Ranger</Bouton>
        <Bouton discret onClick={onRetirer}>
          Retirer
        </Bouton>
      </div>
    </div>
  );
}

function EtapeAutres({ s, setS }: PropsEtape) {
  const [partie, setPartie] = useState<'actionsBonus' | 'reactions' | 'legendaires'>('actionsBonus');
  return (
    <>
      <div class="grille-choix trois">
        {(['actionsBonus', 'reactions', 'legendaires'] as const).map((p) => (
          <button key={p} class={partie === p ? 'choix actif' : 'choix'} onClick={() => setPartie(p)}>
            {{ actionsBonus: 'Actions bonus', reactions: 'Réactions', legendaires: 'Légendaires' }[p]} ({s[p].length})
          </button>
        ))}
      </div>
      <Entrees
        key={partie}
        liste={s[partie]}
        onChange={(l) => setS({ ...s, [partie]: l })}
        aide={{ actionsBonus: 'Facultatif. Ex. : Fuite agile, Bond…', reactions: 'Facultatif. Ex. : Parade…', legendaires: 'Facultatif, pour les grandes créatures.' }[partie]}
        exemple={{ actionsBonus: 'Fuite agile', reactions: 'Parade', legendaires: 'Coup de queue' }[partie]}
      />
    </>
  );
}

// ---------------------------------------------------------------- les univers

export function GestionUnivers({
  creatures: donnees,
  onRetour,
  onChange,
  retour = 'Retour au Bestiaire',
}: {
  creatures?: Creature[];
  onRetour: () => void;
  onChange: () => void;
  retour?: string;
}) {
  // Depuis les sorts, on n'a pas le bestiaire sous la main : on le lit pour compter les créatures.
  const [lues, setLues] = useState<Creature[]>([]);
  const relireCreatures = () => {
    if (!donnees) void chargerBestiaireComplet(base).then((b) => setLues(b.creatures));
  };
  useEffect(relireCreatures, [donnees]);
  const creatures = donnees ?? lues;
  const [univers, setUnivers] = useState<Univers[]>([]);
  const [edite, setEdite] = useState<Univers>();
  const [effacer, setEffacer] = useState<string>();
  const [message, setMessage] = useState('');
  const [aImporter, setAImporter] = useState<FichierUnivers>();
  const choix = useRef<HTMLInputElement>(null);
  const [sortsPerso, setSortsPerso] = useState<string[]>([]);
  const [objetsPerso, setObjetsPerso] = useState<string[]>([]);
  // 5.5.1 : relu après chaque import, aussi quand on vient des sorts (le compte des créatures restait à 0).
  const relire = () => {
    void listerUnivers(base).then(setUnivers);
    void base.sorts.toArray().then((l) => setSortsPerso(l.map((x) => x.universId)));
    void base.objetsMagiques.toArray().then((l) => setObjetsPerso(l.map((x) => x.universId)));
    relireCreatures();
  };
  useEffect(() => {
    relire();
  }, []);
  const compte = (id: string) => creatures.filter((c) => ((c as { universId?: string }).universId ?? SRD.id) === id).length;
  const nbSorts = (id: string) => sortsPerso.filter((x) => x === id).length;
  const nbObjets = (id: string) => objetsPerso.filter((x) => x === id).length;
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  const partager = async (u: Univers) => {
    const f = new File([JSON.stringify(await exporterUnivers(base, u.id), null, 1)], `univers-${u.nom.replace(/[^\p{L}\p{N}]+/gu, '-')}.json`, {
      type: 'application/json',
    });
    if (navigator.canShare?.({ files: [f] })) {
      navigator.share({ files: [f] }).catch(() => undefined);
    } else {
      const url = URL.createObjectURL(f);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
  };

  const lire = async (ev: Event) => {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      setAImporter(lireFichierUnivers(await f.text()));
      setMessage('');
    } catch (e) {
      setMessage(e instanceof UniversInvalide ? e.message : 'Impossible de lire ce fichier.');
    }
  };

  return (
    <Ecran titre="Univers">
      {univers.map((u) =>
        edite?.id === u.id ? (
          <div key={u.id} class="carte">
            <input class="saisie" value={edite.nom} onInput={(e) => setEdite({ ...edite, nom: (e.target as HTMLInputElement).value })} />
            <PaletteCouleurs couleur={edite.couleur} onChange={(couleur) => setEdite({ ...edite, couleur })} />
            <div class="rangee">
              <Bouton
                desactive={!edite.nom.trim()}
                onClick={async () => {
                  await enregistrerUnivers(base, { ...edite, nom: edite.nom.trim() });
                  setEdite(undefined);
                  relire();
                  onChange();
                }}
              >
                Enregistrer
              </Bouton>
              <Bouton discret onClick={() => setEdite(undefined)}>
                Annuler
              </Bouton>
            </div>
          </div>
        ) : (
          <div key={u.id} class="carte univers">
            <p>
              <Pastille couleur={u.couleur} /> <strong>{u.nom}</strong>{' '}
              <span class="contexte">
                · {pluriel(compte(u.id), 'créature')}
                {(nbSorts(u.id) > 0 || u.id === SRD.id) && ` · ${u.id === SRD.id ? 'les sorts du SRD' : pluriel(nbSorts(u.id), 'sort')}`}
                {nbObjets(u.id) > 0 && ` · ${nbObjets(u.id)} objet${nbObjets(u.id) > 1 ? 's' : ''} magique${nbObjets(u.id) > 1 ? 's' : ''}`}
              </span>
            </p>
            {u.id !== SRD.id && (
              <div class="rangee">
                <Bouton discret onClick={() => setEdite(u)}>
                  Renommer
                </Bouton>
                <Bouton discret onClick={() => partager(u)}>
                  Partager
                </Bouton>
                {effacer === u.id ? (
                  <Bouton
                    onClick={async () => {
                      await effacerUnivers(base, u.id);
                      signalerSorts();
                      setEffacer(undefined);
                      relire();
                      onChange();
                    }}
                  >
                    Oui, effacer
                  </Bouton>
                ) : (
                  <Bouton discret onClick={() => setEffacer(u.id)}>
                    Effacer
                  </Bouton>
                )}
              </div>
            )}
            {effacer === u.id && (
              <p class="alerte">
                Ses {pluriel(compte(u.id), 'créature')}
                {nbSorts(u.id) > 0 ? ` et ses ${pluriel(nbSorts(u.id), 'sort')}` : ''} seront effacés avec lui
                {nbSorts(u.id) > 0 ? ' (les héros qui les connaissent les oublieront)' : ''}.
              </p>
            )}
          </div>
        ),
      )}

      {aImporter ? (
        <div class="carte">
          <p>
            Importer <strong>{aImporter.univers.nom}</strong> (
            {[
              aImporter.creatures.length ? pluriel(aImporter.creatures.length, 'créature') : '',
              aImporter.sorts?.length ? pluriel(aImporter.sorts.length, 'sort') : '',
              aImporter.objets?.length ? `${aImporter.objets.length} objet${aImporter.objets.length > 1 ? 's' : ''} magique${aImporter.objets.length > 1 ? 's' : ''}` : '',
            ]
              .filter(Boolean)
              .join(', ') || 'vide'}
            ) ?
            {univers.some((u) => u.id === aImporter.univers.id) &&
              ` Cet univers existe déjà : ${[aImporter.creatures.length ? 'ses créatures' : '', aImporter.sorts?.length ? 'ses sorts' : '', aImporter.objets?.length ? 'ses objets magiques' : ''].filter(Boolean).join(' et ')} seront remplacés, le reste ne change pas.`}
          </p>
          <div class="rangee">
            <Bouton
              onClick={async () => {
                const n = await importerUnivers(base, aImporter);
                const ns = aImporter.sorts?.length ?? 0;
                const no = aImporter.objets?.length ?? 0;
                setAImporter(undefined);
                signalerSorts();
                setMessage(
                  `${[n ? `${n} créature${n > 1 ? 's' : ''}` : '', ns ? pluriel(ns, 'sort') : '', no ? `${no} objet${no > 1 ? 's' : ''} magique${no > 1 ? 's' : ''}` : ''].filter(Boolean).join(' et ') || 'Rien'} importé${ns || no ? '' : 'e'}${n + ns + no > 1 ? 's' : ''}.`,
                );
                relire();
                onChange();
              }}
            >
              Importer
            </Bouton>
            <Bouton discret onClick={() => setAImporter(undefined)}>
              Annuler
            </Bouton>
          </div>
        </div>
      ) : (
        <Bouton discret onClick={() => choix.current?.click()}>
          Importer un univers
        </Bouton>
      )}
      <input ref={choix} type="file" accept="application/json,.json" hidden onChange={lire} />
      {message && <p class="contexte">{message}</p>}
      <Bouton discret onClick={onRetour}>
        {retour}
      </Bouton>
    </Ecran>
  );
}

/** « À partir de… » : une créature du Bestiaire (SRD ou maison) remplit tout le formulaire. */
function APartirDe({ s, setS }: PropsEtape) {
  const [creatures, setCreatures] = useState<Creature[]>();
  const [cherche, setCherche] = useState('');
  const [modele, setModele] = useState<string>();
  const ouvrir = () => void chargerBestiaireComplet(base).then((b) => setCreatures(b.creatures));
  const cle = cherche.trim().toLowerCase();
  const trouvees = creatures && cle ? creatures.filter((c) => c.nom.toLowerCase().includes(cle)).slice(0, 8) : [];
  return (
    <div class="a-partir-de">
      <p class="champ-titre">À partir de…</p>
      {modele && <p class="contexte">Rempli d’après « {modele} ». Change le nom et ce que tu veux : l’original reste intact.</p>}
      {creatures ? (
        <>
          <input class="saisie" type="search" placeholder="Dragon rouge vénérable, gobelin…" value={cherche} onInput={(e) => setCherche((e.target as HTMLInputElement).value)} />
          {trouvees.map((c) => (
            <button
              key={c.id}
              class="choix"
              onClick={() => {
                setS({ ...saisieDepuisCreature(c, s.universId), ...(s.antagoniste ? { antagoniste: true } : {}) });
                setModele(c.nom);
                setCherche('');
                setCreatures(undefined);
              }}
            >
              {c.nom} <span class="contexte">· FP {c.fp}</span>
            </button>
          ))}
        </>
      ) : (
        <Bouton discret onClick={ouvrir}>
          {modele ? 'Repartir d’une autre créature' : 'Partir d’une créature existante'}
        </Bouton>
      )}
    </div>
  );
}
