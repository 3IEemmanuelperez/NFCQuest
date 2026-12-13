// Créer ou modifier un sort à soi : la fiche complète, « À partir de… », et ses dés,
// avec un aperçu vivant qui se lance d'un toucher pendant qu'on écrit.
import { useEffect, useState } from 'preact/hooks';
import { CLASSES, FACES, TYPES_DEGATS } from '../domaine/heros';
import { CLASSES_LANCEURS, ECOLES, effetDuSort, libelleNiveau, type EffetSaisi, type LigneEffet, type Sort } from '../domaine/sorts';
import { enregistrerSort, nouveauSort, sortDepuis, universDuSort } from '../domaine/sortsPerso';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { ChoixUnivers } from './creatures';
import { jeterDegats } from './des';
import { Paragraphe, signalerSorts, useSorts } from './sorts';

// Les mots du SRD, pour que les sorts à soi se lisent comme les autres.
const INCANTATIONS = ['action', 'action Bonus', 'Réaction', '1 minute', '10 minutes', '1 heure'];
const PORTEES = ['personnelle', 'contact', '9 m', '18 m', '36 m', '45 m', '90 m'];
const DUREES = [
  'instantanée',
  '1 round',
  'Concentration, jusqu’à 1 minute',
  'Concentration, jusqu’à 10 minutes',
  'Concentration, jusqu’à 1 heure',
  '1 minute',
  '1 heure',
  '8 heures',
  '24 heures',
  'jusqu’à dissipation',
];

/** Une liste de suggestions sous un champ libre : on touche, ou on écrit autre chose. */
function Champ({ titre, valeur, onChange, suggestions, exemple }: { titre: string; valeur: string; onChange: (v: string) => void; suggestions?: string[]; exemple?: string }) {
  return (
    <label class="champ">
      {titre}
      <input class="saisie" value={valeur} placeholder={exemple} onInput={(e) => onChange((e.target as HTMLInputElement).value)} />
      {suggestions && (
        <span class="niveaux-sorts suggestions">
          {suggestions.map((x) => (
            <button key={x} type="button" class={valeur === x ? 'puce actif' : 'puce'} onClick={() => onChange(x)}>
              {x}
            </button>
          ))}
        </span>
      )}
    </label>
  );
}

export function EditionSort({
  initial,
  depuis,
  universDepart,
  onFini,
}: {
  initial?: Sort | undefined;
  depuis?: Sort | undefined;
  universDepart?: string | undefined;
  onFini: (id?: string) => void;
}) {
  const [univers, setUnivers] = useState<Univers[]>([]);
  const [s, setS] = useState<Sort>(() => {
    if (initial) return structuredClone(initial);
    if (depuis) return sortDepuis(depuis, universDepart ?? '');
    return nouveauSort(universDepart ?? '');
  });
  const [modele, setModele] = useState(depuis?.nom);
  useEffect(() => {
    listerUnivers(base).then((u) => {
      setUnivers(u);
      // Pas d'univers choisi : le dernier créé, s'il y en a un.
      if (!s.universId && u.length > 1) setS((x) => ({ ...x, universId: u.at(-1)!.id }));
    });
  }, []);
  const universId = s.universId ?? '';
  const pret = Boolean(s.nom.trim() && universId && universId !== SRD.id);
  const maj = (m: Partial<Sort>) => setS({ ...s, ...m });
  const enregistrer = async () => {
    const propre = await enregistrerSort(base, s);
    signalerSorts();
    onFini(propre.id);
  };
  return (
    <Ecran titre={`${s.nom.trim() || 'Nouveau sort'} · ${initial ? 'Modification' : 'Création'}`}>
      <ChoixUnivers universId={universId} onChoix={(id) => maj({ universId: id })} univers={univers} onUnivers={setUnivers} />

      {!initial && (
        <APartirDeSort
          modele={modele}
          onChoix={(m) => {
            setS(sortDepuis(m, universId));
            setModele(m.nom);
          }}
        />
      )}

      <Champ titre="Nom" valeur={s.nom} onChange={(nom) => maj({ nom })} exemple="Lance de givre" />

      <p class="champ-titre">Niveau</p>
      <div class="niveaux-sorts">
        {Array.from({ length: 10 }, (_, n) => (
          <button key={n} class={s.niveau === n ? 'puce actif' : 'puce'} onClick={() => maj({ niveau: n })}>
            {n === 0 ? 'mineur' : n}
          </button>
        ))}
      </div>

      <p class="champ-titre">École</p>
      <div class="grille-choix">
        {ECOLES.map((e) => (
          <button key={e} class={s.ecole === e ? 'choix actif' : 'choix'} onClick={() => maj({ ecole: e })}>
            {e}
          </button>
        ))}
      </div>

      <p class="champ-titre">Classes qui l'apprennent</p>
      <div class="grille-choix">
        {CLASSES_LANCEURS.map((c) => {
          const a = s.classes.includes(c);
          return (
            <button key={c} class={a ? 'choix actif' : 'choix'} aria-pressed={a} onClick={() => maj({ classes: a ? s.classes.filter((x) => x !== c) : [...s.classes, c] })}>
              {CLASSES[c]!.nom}
            </button>
          );
        })}
      </div>
      {s.classes.length === 0 && <p class="contexte">Sans classe, aucun héros ne pourra l'apprendre : il restera à lire dans le recueil.</p>}

      <Champ titre="Incantation" valeur={s.incantation} onChange={(incantation) => maj({ incantation })} suggestions={INCANTATIONS} />
      <Champ titre="Portée" valeur={s.portee} onChange={(portee) => maj({ portee })} suggestions={PORTEES} />
      <Champ titre="Composantes" valeur={s.composantes} onChange={(composantes) => maj({ composantes })} exemple="V, S, M (une pincée de soufre)" />
      <Champ
        titre="Durée"
        valeur={s.duree}
        // « Concentration, jusqu'à… » coche la concentration d'elle-même, et inversement.
        onChange={(duree) => maj({ duree, concentration: /^concentration/i.test(duree) || (s.concentration && !/^concentration/i.test(s.duree)) })}
        suggestions={DUREES}
      />
      <div class="rangee">
        <label class="case">
          <input type="checkbox" checked={s.concentration} onChange={() => maj({ concentration: !s.concentration })} />
          Concentration
        </label>
        <label class="case">
          <input type="checkbox" checked={s.rituel} onChange={() => maj({ rituel: !s.rituel })} />
          Rituel
        </label>
      </div>

      <label class="champ">
        Description
        <textarea
          class="saisie"
          rows={7}
          placeholder={'Une lance de glace jaillit vers une créature à portée. Fais une attaque de sort à distance ; touchée, elle subit 3d8 dégâts de froid.\n\nUne ligne vide sépare deux paragraphes.'}
          value={s.texte.join('\n\n')}
          onInput={(e) => maj({ texte: (e.target as HTMLTextAreaElement).value.split(/\n\s*\n/) })}
        />
      </label>
      <p class="contexte">Écris « attaque de sort » ou « jet de sauvegarde de Dextérité » : au lancer, l'app proposera le jet et le DD du héros. Chaque formule comme 3d8 se lance d'un toucher.</p>
      <label class="champ">
        {s.niveau === 0 ? 'Amélioration de sort mineur' : 'Emplacement de niveau supérieur'}
        <textarea
          class="saisie"
          rows={3}
          placeholder={s.niveau === 0 ? 'Les dégâts augmentent de 1d8 aux niveaux 5, 11 et 17.' : 'Les dégâts augmentent de 1d8 par niveau d’emplacement au-delà du 1er.'}
          value={(s.superieur ?? '').replace(/^(Emplacement de niveau supérieur|Amélioration de sort mineur)\.\s*/, '')}
          onInput={(e) => {
            const t = (e.target as HTMLTextAreaElement).value;
            const titre = s.niveau === 0 ? 'Amélioration de sort mineur' : 'Emplacement de niveau supérieur';
            maj(t.trim() ? { superieur: `${titre}. ${t}` } : { superieur: '' });
          }}
        />
      </label>

      <EditeurDes s={s} onChange={(effet) => maj({ effet })} />

      <Apercu s={s} />

      <Bouton desactive={!pret} icone="valider" onClick={enregistrer}>
        {initial ? 'Enregistrer' : 'Ajouter au recueil'}
      </Bouton>
      {!pret && <p class="contexte">Il lui faut un nom et un univers.</p>}
      <Bouton discret onClick={() => onFini()}>
        Annuler
      </Bouton>
    </Ecran>
  );
}

function APartirDeSort({ modele, onChoix }: { modele?: string | undefined; onChoix: (s: Sort) => void }) {
  const g = useSorts();
  const [ouvert, setOuvert] = useState(false);
  const [cherche, setCherche] = useState('');
  const cle = cherche.trim().toLowerCase();
  const trouves = g && cle ? g.sorts.filter((x) => x.nom.toLowerCase().includes(cle)).slice(0, 8) : [];
  return (
    <div class="a-partir-de">
      <p class="champ-titre">À partir de…</p>
      {modele && <p class="contexte">Rempli d’après « {modele} ». Change le nom et ce que tu veux : l’original reste intact.</p>}
      {ouvert ? (
        <>
          <input class="saisie" type="search" placeholder="Boule de feu, rayon de givre…" value={cherche} onInput={(e) => setCherche((e.target as HTMLInputElement).value)} />
          {trouves.map((x) => (
            <button
              key={x.id}
              class="choix"
              onClick={() => {
                onChoix(x);
                setOuvert(false);
                setCherche('');
              }}
            >
              {x.nom} <span class="contexte">· {libelleNiveau(x.niveau).toLowerCase()}</span>
            </button>
          ))}
        </>
      ) : (
        <Bouton discret onClick={() => setOuvert(true)}>
          {modele ? 'Repartir d’un autre sort' : 'Partir d’un sort existant'}
        </Bouton>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- les dés du sort

function EditeurDes({ s, onChange }: { s: Sort; onChange: (e: EffetSaisi) => void }) {
  const e = s.effet ?? { lignes: [] };
  const ligne = (i: number, m: Partial<LigneEffet>) => onChange({ ...e, lignes: e.lignes.map((l, k) => (k === i ? { ...l, ...m } : l)) });
  const des = (t: string) => {
    const r = /^(\d+)d(\d+)$/.exec(t.trim());
    return r ? { nombre: Number(r[1]), faces: Number(r[2]) } : { nombre: 1, faces: 8 };
  };
  const ajouter = () => onChange({ ...e, lignes: [...e.lignes, { des: '1d8', bonus: 0, type: e.soins ? '' : 'feu', parNiveau: '' }] });
  return (
    <div class="carte des-sort">
      <p class="champ-titre">Ses dés</p>
      <p class="contexte">Les dégâts ou les soins que l'app lance quand un héros jette ce sort. Sans dés, le sort se lance quand même ; ses formules restent à toucher dans le texte.</p>
      {e.lignes.map((l, i) => {
        const d = des(l.des);
        const plus = des(l.parNiveau || `0d${d.faces}`);
        return (
          <div key={i} class="ligne-des">
            <div class="des-ligne">
              <input
                class="saisie nombre"
                type="number"
                min={1}
                max={40}
                aria-label="Nombre de dés"
                value={d.nombre}
                onInput={(ev) => ligne(i, { des: `${Math.max(1, Number((ev.target as HTMLInputElement).value) || 1)}d${d.faces}` })}
              />
              <select class="saisie" aria-label="Dé" value={d.faces} onChange={(ev) => ligne(i, { des: `${d.nombre}d${(ev.target as HTMLSelectElement).value}`, ...(l.parNiveau ? { parNiveau: `${plus.nombre}d${(ev.target as HTMLSelectElement).value}` } : {}) })}>
                {FACES.map((f) => (
                  <option key={f} value={f}>
                    d{f}
                  </option>
                ))}
              </select>
              <span class="contexte">+</span>
              <input
                class="saisie nombre"
                type="number"
                aria-label="Bonus fixe"
                value={l.bonus}
                onInput={(ev) => ligne(i, { bonus: Number((ev.target as HTMLInputElement).value) || 0 })}
              />
              <button class="choix" aria-label="Retirer cette ligne" onClick={() => onChange({ ...e, lignes: e.lignes.filter((_, k) => k !== i) })}>
                ✕
              </button>
            </div>
            {!e.soins && (
              <select class="saisie" aria-label="Type de dégâts" value={l.type} onChange={(ev) => ligne(i, { type: (ev.target as HTMLSelectElement).value })}>
                {TYPES_DEGATS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
            {s.niveau > 0 && (
              <label class="champ en-ligne">
                Dés en plus par niveau d'emplacement au-delà du {s.niveau}
                {s.niveau === 1 ? 'er' : 'e'} :
                <input
                  class="saisie nombre"
                  type="number"
                  min={0}
                  max={10}
                  aria-label="Dés en plus par niveau"
                  value={plus.nombre}
                  onInput={(ev) => {
                    const n = Number((ev.target as HTMLInputElement).value) || 0;
                    ligne(i, { parNiveau: n > 0 ? `${n}d${d.faces}` : '' });
                  }}
                />
                d{d.faces}
              </label>
            )}
          </div>
        );
      })}
      <Bouton discret icone="ajouter" onClick={ajouter}>
        {e.lignes.length ? 'Une autre ligne de dés (ex. feu + radiant)' : 'Des dés de dégâts ou de soins'}
      </Bouton>
      {e.lignes.length > 0 && (
        <>
          <label class="case">
            <input type="checkbox" checked={!!e.soins} onChange={() => onChange({ ...e, soins: !e.soins || undefined } as EffetSaisi)} />
            Ce sont des soins
          </label>
          <label class="case">
            <input
              type="checkbox"
              checked={e.mod === true}
              onChange={() => onChange({ ...e, mod: e.mod === true ? undefined : true } as EffetSaisi)}
            />
            + le modificateur d'incantation du héros
          </label>
          <label class="case">
            <input
              type="checkbox"
              checked={e.mod === 'arme'}
              onChange={() => onChange({ ...e, mod: e.mod === 'arme' ? undefined : 'arme' } as EffetSaisi)}
            />
            + le meilleur de Force ou de Dextérité (un sort qui se manie comme une arme)
          </label>
          {s.niveau === 0 && (
            <label class="case">
              <input type="checkbox" checked={!!e.paliers} onChange={() => onChange({ ...e, paliers: !e.paliers || undefined } as EffetSaisi)} />
              Un dé de plus aux niveaux 5, 11 et 17 du héros
            </label>
          )}
          <label class="champ en-ligne">
            Nombre de rayons ou de traits
            <input
              class="saisie nombre"
              type="number"
              min={1}
              max={20}
              value={e.fois ?? 1}
              onInput={(ev) => {
                const n = Number((ev.target as HTMLInputElement).value) || 1;
                const { fois: _, ...reste } = e;
                onChange(n > 1 ? { ...reste, fois: n } : reste);
              }}
            />
          </label>
          {(e.fois ?? 1) > 1 && s.niveau > 0 && (
            <label class="champ en-ligne">
              Rayons en plus par niveau d'emplacement au-delà
              <input
                class="saisie nombre"
                type="number"
                min={0}
                max={10}
                value={e.foisParNiveau ?? 0}
                onInput={(ev) => {
                  const n = Number((ev.target as HTMLInputElement).value) || 0;
                  const { foisParNiveau: _, ...reste } = e;
                  onChange(n > 0 ? { ...reste, foisParNiveau: n } : reste);
                }}
              />
            </label>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- l'aperçu vivant

/** Le sort tel qu'il sera : ses dés à chaque niveau, à lancer tout de suite, et son texte avec ses formules. */
function Apercu({ s }: { s: Sort }) {
  const nom = s.nom.trim() || 'Nouveau sort';
  // Les niveaux qui comptent : les paliers du personnage pour un sort mineur, les emplacements sinon.
  const niveaux =
    s.niveau === 0
      ? [1, 5, 11, 17].map((n) => ({ titre: `héros niv. ${n}`, ef: effetDuSort(s, 0, n, 0) }))
      : Array.from({ length: Math.min(3, 10 - s.niveau) }, (_, k) => s.niveau + k).map((n) => ({ titre: `emplacement ${n}`, ef: effetDuSort(s, n, 20, 0) }));
  const utiles = niveaux.filter((x) => x.ef);
  return (
    <div class="carte apercu-sort">
      <p class="champ-titre">Aperçu</p>
      <p>
        <strong>{nom}</strong>{' '}
        <span class="contexte">
          · {libelleNiveau(s.niveau)} · {s.ecole}
          {s.concentration ? ' · concentration' : ''}
          {s.rituel ? ' · rituel' : ''}
        </span>
      </p>
      {utiles.length > 0 && (
        <div class="rangee apercu-des">
          {utiles.map(({ titre, ef }) => (
            <button key={titre} class="choix" onClick={() => jeterDegats(`${nom} (${titre})`, Array.from({ length: ef!.fois }, () => ef!.lignes).flat())}>
              <span class="contexte">{titre}</span> {ef!.libelle}
            </button>
          ))}
        </div>
      )}
      {utiles.length > 0 && s.effet?.mod === true && <p class="contexte">+ le modificateur d'incantation du héros qui le lance.</p>}
      {utiles.length > 0 && s.effet?.mod === 'arme' && <p class="contexte">+ le meilleur de Force ou de Dextérité du héros qui le lance.</p>}
      {s.texte.filter((t) => t.trim()).map((t, i) => (
        <Paragraphe key={i} texte={t.trim()} libelle={nom} />
      ))}
      {s.superieur?.trim() && <Paragraphe texte={s.superieur.trim()} libelle={nom} />}
      {universDuSort(s) === SRD.id && <p class="contexte">Choisis un univers pour le ranger.</p>}
    </div>
  );
}
