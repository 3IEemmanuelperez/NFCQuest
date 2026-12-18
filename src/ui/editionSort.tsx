// Créer ou modifier un sort à soi : la fiche complète, « À partir de… », et ses dés,
// avec un aperçu vivant qui se lance d'un toucher pendant qu'on écrit.
import { useEffect, useState } from 'preact/hooks';
import { CLASSES, FACES, TYPES_DEGATS } from '../domaine/heros';
import { CLASSES_LANCEURS, ECOLES, effetDuSort, libelleNiveau, nomDegats, nomEcole, type EffetSaisi, type LigneEffet, type Sort } from '../domaine/sorts';
import { enregistrerSort, nouveauSort, sortDepuis, universDuSort } from '../domaine/sortsPerso';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { ChoixUnivers } from './creatures';
import { jeterDegats } from './des';
import { Paragraphe, signalerSorts, useSorts } from './sorts';
import { t, tp } from '../i18n';

// Les mots du SRD, pour que les sorts à soi se lisent comme les autres.
const INCANTATIONS = () => t('editSort.incantations').split('|');
const PORTEES = () => t('editSort.portees').split('|');
const DUREES = () => t('editSort.durees').split('|');
/** Les intitulés du paragraphe des niveaux supérieurs, dans toutes les langues (pour les retirer à l'édition). */
const RE_INTITULE =
  /^(Emplacement de niveau supérieur|Amélioration de sort mineur|Using a Higher-Level Spell Slot|Cantrip Upgrade|Con un espacio de conjuro de nivel superior|Mejora de truco)\.\s*/;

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
    <Ecran titre={t('editSort.titre', { nom: s.nom.trim() || t('editSort.nouveau'), mode: initial ? t('editSort.modification') : t('editSort.creation') })}>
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

      <Champ titre={t('editSort.nom')} valeur={s.nom} onChange={(nom) => maj({ nom })} exemple={t('editSort.exempleNom')} />

      <p class="champ-titre">{t('editSort.niveau')}</p>
      <div class="niveaux-sorts">
        {Array.from({ length: 10 }, (_, n) => (
          <button key={n} class={s.niveau === n ? 'puce actif' : 'puce'} onClick={() => maj({ niveau: n })}>
            {n === 0 ? t('editSort.mineur') : n}
          </button>
        ))}
      </div>

      <p class="champ-titre">{t('editSort.ecole')}</p>
      <div class="grille-choix">
        {ECOLES.map((e) => (
          <button key={e} class={s.ecole === e ? 'choix actif' : 'choix'} onClick={() => maj({ ecole: e })}>
            {nomEcole(e)}
          </button>
        ))}
      </div>

      <p class="champ-titre">{t('editSort.classes')}</p>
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
      {s.classes.length === 0 && <p class="contexte">{t('editSort.sansClasse')}</p>}

      <Champ titre={t('sort.incantation')} valeur={s.incantation} onChange={(incantation) => maj({ incantation })} suggestions={INCANTATIONS()} />
      <Champ titre={t('sort.portee')} valeur={s.portee} onChange={(portee) => maj({ portee })} suggestions={PORTEES()} />
      <Champ titre={t('sort.composantes')} valeur={s.composantes} onChange={(composantes) => maj({ composantes })} exemple={t('editSort.exempleComposantes')} />
      <Champ
        titre={t('sort.duree')}
        valeur={s.duree}
        // « Concentration, jusqu'à… » coche la concentration d'elle-même, et inversement.
        onChange={(duree) => maj({ duree, concentration: /^concentra/i.test(duree) || (s.concentration && !/^concentra/i.test(s.duree)) })}
        suggestions={DUREES()}
      />
      <div class="rangee">
        <label class="case">
          <input type="checkbox" checked={s.concentration} onChange={() => maj({ concentration: !s.concentration })} />
          {t('sort.concentration')}
        </label>
        <label class="case">
          <input type="checkbox" checked={s.rituel} onChange={() => maj({ rituel: !s.rituel })} />
          {t('sort.rituel')}
        </label>
      </div>

      <label class="champ">
        {t('editSort.description')}
        <textarea
          class="saisie"
          rows={7}
          placeholder={`${t('editSort.exempleDescription')}\n\n${t('editSort.exempleParagraphes')}`}
          value={s.texte.join('\n\n')}
          onInput={(e) => maj({ texte: (e.target as HTMLTextAreaElement).value.split(/\n\s*\n/) })}
        />
      </label>
      <p class="contexte">{t('editSort.aideTexte')}</p>
      <label class="champ">
        {s.niveau === 0 ? t('editSort.ameliorationMineur') : t('editSort.niveauSuperieur')}
        <textarea
          class="saisie"
          rows={3}
          placeholder={s.niveau === 0 ? t('editSort.exempleMineur') : t('editSort.exempleSuperieur')}
          value={(s.superieur ?? '').replace(RE_INTITULE, '')}
          onInput={(e) => {
            const texte = (e.target as HTMLTextAreaElement).value;
            const titre = s.niveau === 0 ? t('editSort.ameliorationMineur') : t('editSort.niveauSuperieur');
            maj(texte.trim() ? { superieur: `${titre}. ${texte}` } : { superieur: '' });
          }}
        />
      </label>

      <EditeurDes s={s} onChange={(effet) => maj({ effet })} />

      <Apercu s={s} />

      <Bouton desactive={!pret} icone="valider" onClick={enregistrer}>
        {initial ? t('editSort.enregistrer') : t('editSort.ajouter')}
      </Bouton>
      {!pret && <p class="contexte">{t('editSort.ilFaut')}</p>}
      <Bouton discret onClick={() => onFini()}>
        {t('commun.annuler')}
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
      <p class="champ-titre">{t('editSort.aPartirDe')}</p>
      {modele && <p class="contexte">{t('editSort.rempli', { modele })}</p>}
      {ouvert ? (
        <>
          <input class="saisie" type="search" placeholder={t('editSort.chercher')} value={cherche} onInput={(e) => setCherche((e.target as HTMLInputElement).value)} />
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
          {modele ? t('editSort.autre') : t('editSort.existant')}
        </Bouton>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- les dés du sort

function EditeurDes({ s, onChange }: { s: Sort; onChange: (e: EffetSaisi) => void }) {
  const e = s.effet ?? { lignes: [] };
  const ligne = (i: number, m: Partial<LigneEffet>) => onChange({ ...e, lignes: e.lignes.map((l, k) => (k === i ? { ...l, ...m } : l)) });
  const des = (formule: string) => {
    const r = /^(\d+)d(\d+)$/.exec(formule.trim());
    return r ? { nombre: Number(r[1]), faces: Number(r[2]) } : { nombre: 1, faces: 8 };
  };
  const ajouter = () => onChange({ ...e, lignes: [...e.lignes, { des: '1d8', bonus: 0, type: e.soins ? '' : 'feu', parNiveau: '' }] });
  return (
    <div class="carte des-sort">
      <p class="champ-titre">{t('editSort.sesDes')}</p>
      <p class="contexte">{t('editSort.aideDes')}</p>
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
                aria-label={t('editSort.nombreDes')}
                value={d.nombre}
                onInput={(ev) => ligne(i, { des: `${Math.max(1, Number((ev.target as HTMLInputElement).value) || 1)}d${d.faces}` })}
              />
              <select class="saisie" aria-label={t('editSort.de')} value={d.faces} onChange={(ev) => ligne(i, { des: `${d.nombre}d${(ev.target as HTMLSelectElement).value}`, ...(l.parNiveau ? { parNiveau: `${plus.nombre}d${(ev.target as HTMLSelectElement).value}` } : {}) })}>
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
                aria-label={t('editSort.bonusFixe')}
                value={l.bonus}
                onInput={(ev) => ligne(i, { bonus: Number((ev.target as HTMLInputElement).value) || 0 })}
              />
              <button class="choix" aria-label={t('editSort.retirerLigne')} onClick={() => onChange({ ...e, lignes: e.lignes.filter((_, k) => k !== i) })}>
                ✕
              </button>
            </div>
            {!e.soins && (
              <select class="saisie" aria-label={t('editSort.typeDegats')} value={l.type} onChange={(ev) => ligne(i, { type: (ev.target as HTMLSelectElement).value })}>
                {TYPES_DEGATS.map((x) => (
                  <option key={x} value={x}>
                    {nomDegats(x)}
                  </option>
                ))}
              </select>
            )}
            {s.niveau > 0 && (
              <label class="champ en-ligne">
                {tp('editSort.plusParNiveau', s.niveau)}
                <input
                  class="saisie nombre"
                  type="number"
                  min={0}
                  max={10}
                  aria-label={t('editSort.plusParNiveauAria')}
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
        {e.lignes.length ? t('editSort.autreLigne') : t('editSort.desDegats')}
      </Bouton>
      {e.lignes.length > 0 && (
        <>
          <label class="case">
            <input type="checkbox" checked={!!e.soins} onChange={() => onChange({ ...e, soins: !e.soins || undefined } as EffetSaisi)} />
            {t('editSort.soins')}
          </label>
          <label class="case">
            <input
              type="checkbox"
              checked={e.mod === true}
              onChange={() => onChange({ ...e, mod: e.mod === true ? undefined : true } as EffetSaisi)}
            />
            {t('editSort.modIncantation')}
          </label>
          <label class="case">
            <input
              type="checkbox"
              checked={e.mod === 'arme'}
              onChange={() => onChange({ ...e, mod: e.mod === 'arme' ? undefined : 'arme' } as EffetSaisi)}
            />
            {t('editSort.modArme')}
          </label>
          {s.niveau === 0 && (
            <label class="case">
              <input type="checkbox" checked={!!e.paliers} onChange={() => onChange({ ...e, paliers: !e.paliers || undefined } as EffetSaisi)} />
              {t('editSort.paliers')}
            </label>
          )}
          <label class="champ en-ligne">
            {t('editSort.rayons')}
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
              {t('editSort.rayonsPlus')}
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
  const nom = s.nom.trim() || t('editSort.nouveau');
  // Les niveaux qui comptent : les paliers du personnage pour un sort mineur, les emplacements sinon.
  const niveaux =
    s.niveau === 0
      ? [1, 5, 11, 17].map((n) => ({ titre: t('editSort.herosNiv', { n }), ef: effetDuSort(s, 0, n, 0) }))
      : Array.from({ length: Math.min(3, 10 - s.niveau) }, (_, k) => s.niveau + k).map((n) => ({ titre: t('editSort.emplacement', { n }), ef: effetDuSort(s, n, 20, 0) }));
  const utiles = niveaux.filter((x) => x.ef);
  return (
    <div class="carte apercu-sort">
      <p class="champ-titre">{t('editSort.apercu')}</p>
      <p>
        <strong>{nom}</strong>{' '}
        <span class="contexte">
          · {libelleNiveau(s.niveau)} · {nomEcole(s.ecole)}
          {s.concentration ? t('editSort.concentration') : ''}
          {s.rituel ? t('editSort.rituel') : ''}
        </span>
      </p>
      {utiles.length > 0 && (
        <div class="rangee apercu-des">
          {utiles.map(({ titre, ef }) => (
            <button key={titre} class="choix" onClick={() => jeterDegats(t('editSort.libelleApercu', { nom, titre }), Array.from({ length: ef!.fois }, () => ef!.lignes).flat())}>
              <span class="contexte">{titre}</span> {ef!.libelle}
            </button>
          ))}
        </div>
      )}
      {utiles.length > 0 && s.effet?.mod === true && <p class="contexte">{t('editSort.modIncantationLance')}</p>}
      {utiles.length > 0 && s.effet?.mod === 'arme' && <p class="contexte">{t('editSort.modArmeLance')}</p>}
      {s.texte.filter((x) => x.trim()).map((x, i) => (
        <Paragraphe key={i} texte={x.trim()} libelle={nom} />
      ))}
      {s.superieur?.trim() && <Paragraphe texte={s.superieur.trim()} libelle={nom} />}
      {universDuSort(s) === SRD.id && <p class="contexte">{t('editSort.choisisUnivers')}</p>}
    </div>
  );
}
