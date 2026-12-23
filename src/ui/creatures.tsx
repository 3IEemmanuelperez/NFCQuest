// Le Bestiaire du joueur : ses univers, et la saisie pas à pas de ses créatures.
import { caracCourt, caracLong } from '../domaine/intitules';
import { QuestionIntitules } from './intitules';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Carac, CARACS, type Creature, nomAlignement, NOMS_TAILLES, nomTypeCreature } from '../domaine/bestiaire';
import { FPS, libelleFp, xpDuFp, type Fp } from '../domaine/combat';
import { COMPETENCES, FACES, TYPES_DEGATS, nomCompetence } from '../domaine/heros';
import { nomTypeLieu, type TypeLieu } from '../domaine/lieux';
import { ALIGNEMENTS, ALLONGES, type AttaqueSaisie, bmDuFp, bonusPvAuto, chargerBestiaireComplet, COULEURS, DE_PAR_TAILLE, DEGATS_PROFIL, DISTANCES, ETATS_IMMUNITE, fabriquerCreature, effacerUnivers, type FichierUnivers, importerUnivers, LANGUES, lireFichierUnivers, listerUnivers, mod, nouvelleSaisie, enregistrerCreature, enregistrerUnivers, PORTEES, type SaisieCreature, saisieDepuisCreature, SENS, SRD, TAILLES_SAISIE, TYPES_CREATURES, type Univers, UniversInvalide, pvDeSaisie, exporterUnivers, texteAttaque } from '../domaine/univers';
import { aLeguer, type Heritage, heritageDe, heriter } from '../domaine/heritage';
import { nomTerrain, TERRAINS, type Terrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import donneesLieux from '../../data/lieux.json';
import { Bouton, Ecran, Gras } from './commun';
import { Nombre } from './compagnie';
import { FicheCreature } from './bestiaire';
import { Ico } from './icones';
import { signalerSorts } from './sorts';
import { locale, t, table, tp } from '../i18n';
import { nomDegats } from '../domaine/sorts';
import { distanceAffichee, libelleCode } from '../domaine/vocabulaire';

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
const TITRES = table<Etape>({
  identite: 'etapeCrea.identite',
  defenses: 'etapeCrea.defenses',
  caracs: 'etapeCrea.caracs',
  details: 'etapeCrea.details',
  ou: 'etapeCrea.ou',
  traits: 'etapeCrea.traits',
  actions: 'etapeCrea.actions',
  autres: 'etapeCrea.autres',
  apercu: 'etapeCrea.apercu',
});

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
  // 6.54 : la créature d'où l'on part, ce qu'elle peut léguer, et si on veut en hériter.
  const [heritage, setHeritage] = useState<ChoixHeritage>();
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
    if (!id && heritage?.oui) await heriter(base, heritage.modeleId, c.id);
    onFini(c.id);
  };

  return (
    <Ecran titre={t('edition.titre', { nom: s.nom.trim() || t('crea.nouvelle'), etape: TITRES[etape] })}>
      <p class="contexte">
        {t('edition.etapeSur', { i: i + 1, n: ETAPES.length })}
      </p>
      {etape === 'identite' && <EtapeIdentite s={s} setS={setS} univers={univers} onUnivers={setUnivers} creation={!id} heritage={heritage} setHeritage={setHeritage} />}
      {etape === 'defenses' && <EtapeDefenses s={s} setS={setS} />}
      {etape === 'caracs' && <EtapeCaracs s={s} setS={setS} />}
      {etape === 'details' && <EtapeDetails s={s} setS={setS} />}
      {etape === 'ou' && <EtapeOu s={s} setS={setS} />}
      {etape === 'traits' && (
        <Entrees
          liste={s.traits}
          onChange={(traits) => setS({ ...s, traits })}
          aide={t('crea.traitsAide')}
          exemple={t('crea.traitsExemple')}
        />
      )}
      {etape === 'actions' && <EtapeActions s={s} setS={setS} />}
      {etape === 'autres' && <EtapeAutres s={s} setS={setS} />}
      {etape === 'apercu' && (
        <div class="apercu-creature">
          <FicheCreature c={fabriquerCreature(id ?? 'apercu', s)} onRetour={() => setEtape('identite')} retour={t('crea.revoir')} />
        </div>
      )}

      {!pret && etape === 'identite' && <p class="contexte">{t('crea.ilFaut')}</p>}
      {i < ETAPES.length - 1 ? (
        <Bouton desactive={!pret} onClick={() => setEtape(ETAPES[i + 1]!)}>
          {t('edition.suivant')}
        </Bouton>
      ) : (
        <Bouton desactive={!pret} icone="valider" onClick={enregistrer}>
          {initiale ? t('edition.enregistrer') : t('crea.ajouter')}
        </Bouton>
      )}
      {initiale && i < ETAPES.length - 1 && (
        <Bouton desactive={!pret} onClick={enregistrer}>
          {t('crea.enregistrerMaintenant')}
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
      <p class="champ-titre">{t('crea.univers')}</p>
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
          {t('crea.nouvelUnivers')}
        </button>
      </div>
      {nouveau && (
        <div class="carte">
          <label class="champ">
            {t('crea.nomUnivers')}
            <input
              class="saisie"
              placeholder={t('crea.exempleUnivers')}
              value={nom}
              onInput={(e) => setNom((e.target as HTMLInputElement).value)}
            />
          </label>
          <PaletteCouleurs couleur={couleur} onChange={setCouleur} />
          <Bouton desactive={!nom.trim()} icone="valider" onClick={creer}>
            {t('crea.creerUnivers')}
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
  heritage,
  setHeritage,
}: PropsEtape & { univers: Univers[]; onUnivers: (u: Univers[]) => void; creation: boolean } & PropsHeritage) {
  return (
    <>
      <ChoixUnivers universId={s.universId} onChoix={(universId) => setS({ ...s, universId })} univers={univers} onUnivers={onUnivers} />

      {creation && <APartirDe s={s} setS={setS} heritage={heritage} setHeritage={setHeritage} />}

      <label class="champ">
        {t('crea.nom')}
        <input class="saisie" placeholder={t('crea.exempleNom')} value={s.nom} onInput={(e) => setS({ ...s, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <label class="case-option">
        <input type="checkbox" checked={!!s.antagoniste} onChange={(e) => setS({ ...s, antagoniste: (e.target as HTMLInputElement).checked || undefined } as SaisieCreature)} />
        <span>
          <Gras texte={t('crea.antagoniste')} />
        </span>
      </label>
      <p class="champ-titre">{t('crea.taille')}</p>
      <div class="grille-choix trois">
        {TAILLES_SAISIE.map((x) => (
          <button
            key={x}
            class={s.taille === x ? 'choix actif' : 'choix'}
            onClick={() => setS({ ...s, taille: x, pv: { ...s.pv, faces: DE_PAR_TAILLE[x]! } })}
          >
            {NOMS_TAILLES[x]}
          </button>
        ))}
      </div>
      <label class="champ">
        {t('crea.type')}
        <select class="saisie" value={s.type} onChange={(e) => setS({ ...s, type: (e.target as HTMLSelectElement).value })}>
          {TYPES_CREATURES.map((x) => (
            <option key={x} value={x}>
              {nomTypeCreature(x)}
            </option>
          ))}
        </select>
      </label>
      <label class="champ">
        {t('crea.alignement')}
        <select class="saisie" value={s.alignement} onChange={(e) => setS({ ...s, alignement: (e.target as HTMLSelectElement).value })}>
          {ALIGNEMENTS.map((a) => (
            <option key={a} value={a}>
              {nomAlignement(a)}
            </option>
          ))}
        </select>
      </label>
      <label class="champ">
        {t('crea.description')}
        <textarea
          class="saisie"
          rows={6}
          placeholder={t('crea.descriptionAide')}
          value={s.description ?? ''}
          onInput={(e) => {
            const v = (e.target as HTMLTextAreaElement).value;
            setS({ ...s, description: v.trim() ? v : undefined } as SaisieCreature);
          }}
        />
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
          aria-label={t('crea.couleur', { c })}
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
        <span>{t('crea.ca')}</span>
        <Nombre valeur={s.ca} min={1} max={30} libelle={t('crea.ca')} onChange={(ca) => setS({ ...s, ca })} />
      </label>
      <label class="champ">
        {t('crea.caDetail')}
        <input
          class="saisie"
          placeholder={t('crea.exempleCa')}
          value={s.caDetail}
          onInput={(e) => setS({ ...s, caDetail: (e.target as HTMLInputElement).value })}
        />
      </label>
      <p class="champ-titre">{t('crea.pv')}</p>
      <div class="rangee pv-des">
        <select class="saisie" aria-label={t('crea.nombreDes')} value={s.pv.nombre} onChange={(e) => setS({ ...s, pv: { ...s.pv, nombre: Number((e.target as HTMLSelectElement).value) } })}>
          {Array.from({ length: 41 }, (_, k) => k).map((n) => (
            <option key={n} value={n}>
              {n || '—'}
            </option>
          ))}
        </select>
        <select class="saisie" aria-label={t('crea.deVie')} value={s.pv.faces} onChange={(e) => setS({ ...s, pv: { ...s.pv, faces: Number((e.target as HTMLSelectElement).value) } })}>
          {[4, 6, 8, 10, 12, 20].map((f) => (
            <option key={f} value={f}>
              d{f}
            </option>
          ))}
        </select>
        <select
          class="saisie"
          aria-label={t('crea.bonusPv')}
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
        <Gras texte={t('crea.pvMoyenne', { n: pv.moyenne, formule: pv.formule })} />{' '}
        {s.pv.bonus === undefined ? (
          t('crea.bonusSuit')
        ) : (
          <button class="modifier-lien" onClick={() => setS({ ...s, pv: { nombre: s.pv.nombre, faces: s.pv.faces } })}>
            {t('crea.revenirCalcul', { n: signe(bonusPvAuto(s)) })}
          </button>
        )}
      </p>
      <label class="champ">
        {t('crea.vitesse')}
        <input class="saisie" placeholder={t('crea.exempleVitesse')} value={s.vitesse} onInput={(e) => setS({ ...s, vitesse: (e.target as HTMLInputElement).value })} />
      </label>
    </>
  );
}

function EtapeCaracs({ s, setS }: PropsEtape) {
  const bm = bmDuFp(s.fp);
  return (
    <>
      {/* 6.39 : garder les noms habituels, ou les renommer (seuls les noms changent). */}
      <QuestionIntitules
        intitules={s.intitules}
        onChange={(i) => {
          const { intitules: _, ...reste } = s;
          setS(i ? { ...reste, intitules: i } : reste);
        }}
      />
      <div class="grille-caracs">
        {CARACS.map((k) => (
          <label key={k} class="carac-saisie">
            <span>{caracLong(k, s.intitules)}</span>
            <Nombre valeur={s.carac[k]} min={1} max={30} libelle={caracLong(k, s.intitules)} onChange={(n) => setS({ ...s, carac: { ...s.carac, [k]: n } })} />
            <strong>{signe(mod(s.carac[k]))}</strong>
          </label>
        ))}
      </div>
      <p class="champ-titre">{t('crea.jsMaitrises', { bm, fp: libelleFp(s.fp) })}</p>
      <div class="grille-choix trois">
        {CARACS.map((k) => (
          <button
            key={k}
            class={s.jsMaitrise.includes(k) ? 'choix actif' : 'choix'}
            onClick={() =>
              setS({ ...s, jsMaitrise: s.jsMaitrise.includes(k) ? s.jsMaitrise.filter((x) => x !== k) : [...s.jsMaitrise, k] })
            }
          >
            {caracCourt(k, s.intitules)} {signe(mod(s.carac[k]) + (s.jsMaitrise.includes(k) ? bm : 0))}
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
          <div class="ligne-liste-corps">{rendu(l, (y) => onChange(lignes.map((x, j) => (j === k ? y : x))))}</div>
          <button class="choix" aria-label={t('crea.ajouterApres')} onClick={() => onChange([...lignes.slice(0, k + 1), nouvelle(), ...lignes.slice(k + 1)])}>
            +
          </button>
          <button class="choix" aria-label={t('crea.retirerLigne')} onClick={() => onChange(lignes.filter((_, j) => j !== k))}>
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
      <option value="">{t('crea.choisir')}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {libelleCode(o)}
        </option>
      ))}
      <option value="__autre">{t('crea.autre')}</option>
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
        {t('bestiaire.facteur')}
        <select class="saisie" value={s.fp} onChange={(e) => setS({ ...s, fp: (e.target as HTMLSelectElement).value as Fp })}>
          {FPS.map((f) => (
            <option key={f} value={f}>
              {t('crea.fpOption', { fp: libelleFp(f), xp: xpDuFp(f).toLocaleString(locale()), bm: bmDuFp(f) })}
            </option>
          ))}
        </select>
      </label>
      <Lignes
        titre={t('crea.competences')}
        lignes={s.competences}
        nouvelle={() => ({ nom: '', bonus: 0 })}
        vide={t('crea.ajouterCompetence')}
        onChange={(competences) => setS({ ...s, competences })}
        rendu={(c, maj) => (
          <div class="deux-champs">
            <select
              class="saisie"
              aria-label={t('crea.competence')}
              value={c.nom}
              onChange={(e) => {
                const nom = (e.target as HTMLSelectElement).value;
                maj({ nom, bonus: bonusCompetence(nom) });
              }}
            >
              <option value="">{t('crea.optionCompetence')}</option>
              {COMPETENCES.map((x) => (
                <option key={x.nom} value={x.nom}>
                  {nomCompetence(x.nom)}
                </option>
              ))}
            </select>
            <select class="saisie" aria-label={t('crea.bonus')} value={c.bonus} onChange={(e) => maj({ ...c, bonus: Number((e.target as HTMLSelectElement).value) })}>
              {BONUS_COMP.map((n) => (
                <option key={n} value={n}>
                  {signe(n)}
                </option>
              ))}
            </select>
          </div>
        )}
      />
      {listeSimple('resistances', t('crea.resistances'), DEGATS_PROFIL, t('crea.ajouterResistance'), t('crea.exempleResistance'))}
      {listeSimple('vulnerabilites', t('crea.vulnerabilites'), DEGATS_PROFIL, t('crea.ajouterVulnerabilite'), t('crea.exempleVulnerabilite'))}
      {listeSimple('immunites', t('crea.immunites'), [...DEGATS_PROFIL, ...ETATS_IMMUNITE], t('crea.ajouterImmunite'), t('crea.exempleImmunite'))}
      <Lignes
        titre={t('crea.sens')}
        lignes={s.sens}
        nouvelle={() => ({ nom: 'Vision dans le noir', distance: '18 m' })}
        vide={t('crea.ajouterSens')}
        onChange={(sens) => setS({ ...s, sens })}
        rendu={(x, maj) => (
          <div class="deux-champs">
            <ListeOuAutre valeur={x.nom} options={SENS} onChange={(nom) => maj({ ...x, nom })} libelle={t('crea.sens')} exemple={t('crea.exempleSens')} />
            <select class="saisie" aria-label={t('crea.portee')} value={x.distance} onChange={(e) => maj({ ...x, distance: (e.target as HTMLSelectElement).value })}>
              <option value="">—</option>
              {DISTANCES.map((d) => (
                <option key={d} value={d}>
                  {distanceAffichee(d)}
                </option>
              ))}
            </select>
          </div>
        )}
      />
      <p class="contexte">
        {t('crea.perception', { n: 10 + (s.competences.find((c) => c.nom === 'Perception')?.bonus ?? mod(s.carac.sag)) })}
      </p>
      {listeSimple('langues', t('crea.langues'), LANGUES, t('crea.ajouterLangue'), t('crea.exempleLangue'))}
    </>
  );
}

function EtapeOu({ s, setS }: PropsEtape) {
  const basculer = <T,>(liste: T[], x: T) => (liste.includes(x) ? liste.filter((y) => y !== x) : [...liste, x]);
  return (
    <>
      <p class="contexte">{t('crea.ouAide')}</p>
      <p class="champ-titre">{t('crea.terrains')}</p>
      <div class="grille-choix trois">
        {TERRAINS.map((x: Terrain) => (
          <button key={x} class={s.ou.terrains.includes(x) ? 'choix actif' : 'choix'} onClick={() => setS({ ...s, ou: { ...s.ou, terrains: basculer(s.ou.terrains, x) } })}>
            {nomTerrain(x)}
          </button>
        ))}
      </div>
      <p class="champ-titre">{t('crea.lieux')}</p>
      <div class="grille-choix trois">
        {TYPES_LIEUX.map((x) => (
          <button key={x} class={s.ou.lieux.includes(x) ? 'choix actif' : 'choix'} onClick={() => setS({ ...s, ou: { ...s.ou, lieux: basculer(s.ou.lieux, x) } })}>
            {nomTypeLieu(x)}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={s.ou.nuit} onChange={() => setS({ ...s, ou: { ...s.ou, nuit: !s.ou.nuit } })} />
        {t('crea.nuit')}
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
            placeholder={t('crea.texteAide')}
            value={e.texte}
            onInput={(ev) => maj(k, { texte: (ev.target as HTMLTextAreaElement).value })}
          />
          <Bouton discret onClick={() => onChange(liste.filter((_, j) => j !== k))}>
            {t('crea.retirer')}
          </Bouton>
        </div>
      ))}
      <Bouton discret onClick={() => onChange([...liste, { nom: '', texte: '' }])}>
        {t('crea.plusAjouter')}
      </Bouton>
    </>
  );
}


function EtapeActions({ s, setS }: PropsEtape) {
  const [ouverte, setOuverte] = useState<string | undefined>(s.actions.at(-1)?.id);
  const maj = (a: AttaqueSaisie) => setS({ ...s, actions: s.actions.map((x) => (x.id === a.id ? a : x)) });
  return (
    <>
      <p class="contexte">{t('crea.actionsAide')}</p>
      {s.actions.map((a) =>
        ouverte === a.id ? (
          <EditeurAttaque key={a.id} a={a} s={s} onChange={maj} onFermer={() => setOuverte(undefined)} onRetirer={() => setS({ ...s, actions: s.actions.filter((x) => x.id !== a.id) })} />
        ) : (
          <button key={a.id} class="ligne" onClick={() => setOuverte(a.id)}>
            <span class="ligne-texte">
              <span class="ligne-resume">{a.nom || t('crea.actionSansNom')}</span>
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
        {t('crea.ajouterAction')}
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
        {t('crea.nom')}
        <input class="saisie" placeholder={t('crea.exempleAction')} value={a.nom} onInput={(e) => onChange({ ...a, nom: (e.target as HTMLInputElement).value })} />
      </label>
      <div class="grille-choix">
        {(['cac', 'dist', 'cac-dist', 'autre'] as const).map((o) => (
          <button key={o} class={a.sorte === o ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, sorte: o, ...(o === 'dist' ? { carac: 'dex' as Carac } : {}) })}>
            {t(`crea.sorte.${o}`)}
          </button>
        ))}
      </div>
      {a.sorte !== 'autre' && (
        <>
          <p class="champ-titre">{t('crea.caracAttaque')}</p>
          <div class="grille-choix trois">
            {CARACS.map((k) => (
              <button key={k} class={a.carac === k ? 'choix actif' : 'choix'} onClick={() => onChange({ ...a, carac: k })}>
                {caracCourt(k, s.intitules)} {signe(mod(s.carac[k]))}
              </button>
            ))}
          </div>
          <div class="rangee">
            {a.sorte !== 'dist' && (
              <label class="champ">
                {t('crea.allonge')}
                <select class="saisie" value={a.allonge} onChange={(e) => onChange({ ...a, allonge: (e.target as HTMLSelectElement).value })}>
                  {ALLONGES.map((x) => (
                    <option key={x} value={x}>
                      {distanceAffichee(x)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {a.sorte !== 'cac' && (
              <label class="champ">
                {t('crea.portee')}
                <select class="saisie" value={a.portee} onChange={(e) => onChange({ ...a, portee: (e.target as HTMLSelectElement).value })}>
                  {PORTEES.map((x) => (
                    <option key={x} value={x}>
                      {distanceAffichee(x)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p class="champ-titre">{t('crea.degats')}</p>
          {a.degats.map((l, k) => (
            <div key={k} class="ligne-degats">
              <select class="saisie" aria-label={t('editSort.nombreDes')} value={l.nombre} onChange={(e) => ligne(k, { nombre: Number((e.target as HTMLSelectElement).value) })}>
                {Array.from({ length: 21 }, (_, n) => n).map((n) => (
                  <option key={n} value={n}>
                    {n || '—'}
                  </option>
                ))}
              </select>
              <select class="saisie" aria-label={t('editSort.de')} value={l.faces} onChange={(e) => ligne(k, { faces: Number((e.target as HTMLSelectElement).value) })}>
                {FACES.map((f) => (
                  <option key={f} value={f}>
                    d{f}
                  </option>
                ))}
              </select>
              <select class="saisie" aria-label={t('crea.bonus')} value={l.bonus ?? 0} onChange={(e) => ligne(k, { bonus: Number((e.target as HTMLSelectElement).value) })}>
                {BONUS_LIGNE.map((n) => (
                  <option key={n} value={n}>
                    {n >= 0 ? `+ ${n}` : `− ${-n}`}
                  </option>
                ))}
              </select>
              <select class="saisie type" aria-label={t('editSort.typeDegats')} value={l.type} onChange={(e) => ligne(k, { type: (e.target as HTMLSelectElement).value })}>
                {TYPES_DEGATS.map((x) => (
                  <option key={x} value={x}>
                    {nomDegats(x)}
                  </option>
                ))}
              </select>
              <label class="case petite">
                <input type="checkbox" checked={l.plusMod} onChange={() => ligne(k, { plusMod: !l.plusMod })} />
                {t('crea.ajouterMod', { carac: caracCourt(a.carac, s.intitules), mod: signe(mod(s.carac[a.carac])) })}
              </label>
              {k > 0 && (
                <button class="choix retirer" aria-label={t('arme.retirerDegats')} onClick={() => onChange({ ...a, degats: a.degats.filter((_, j) => j !== k) })}>
                  ×
                </button>
              )}
            </div>
          ))}
          <Bouton discret onClick={() => onChange({ ...a, degats: [...a.degats, { nombre: 1, faces: 6, bonus: 0, type: 'feu', plusMod: false }] })}>
            {t('crea.degatsEnPlus')}
          </Bouton>
        </>
      )}
      <label class="champ">
        {a.sorte === 'autre' ? t('crea.texteAction') : t('crea.laSuite')}
        <textarea
          class="saisie"
          rows={3}
          placeholder={
            a.sorte === 'autre'
              ? t('crea.exempleAutre')
              : t('crea.exempleSuite')
          }
          value={a.texte}
          onInput={(e) => onChange({ ...a, texte: (e.target as HTMLTextAreaElement).value })}
        />
      </label>
      <p class="apercu-texte">
        <strong>
          <em>{a.nom || t('crea.action')}.</em>
        </strong>{' '}
        {texteAttaque(a, s) || '…'}
      </p>
      <div class="rangee">
        <Bouton onClick={onFermer}>{t('arme.ranger')}</Bouton>
        <Bouton discret onClick={onRetirer}>
          {t('crea.retirer')}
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
            {t(`crea.partie.${p}`)} ({s[p].length})
          </button>
        ))}
      </div>
      <Entrees
        key={partie}
        liste={s[partie]}
        onChange={(l) => setS({ ...s, [partie]: l })}
        aide={t(`crea.aide.${partie}`)}
        exemple={t(`crea.exemple.${partie}`)}
      />
    </>
  );
}

// ---------------------------------------------------------------- les univers

export function GestionUnivers({
  creatures: donnees,
  onRetour,
  onChange,
  retour,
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
  // 6.15 : plusieurs fichiers d'un coup ; ceux qui ne se lisent pas sont nommés à part.
  const [lot, setLot] = useState<{ fichiers: FichierUnivers[]; erreurs: string[] }>();
  const [enCours, setEnCours] = useState<string>();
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
    const fichiers = [...(input.files ?? [])];
    input.value = '';
    if (!fichiers.length) return;
    setMessage('');
    if (fichiers.length === 1) {
      try {
        setAImporter(lireFichierUnivers(await fichiers[0]!.text()));
      } catch (e) {
        setMessage(e instanceof UniversInvalide ? e.message : t('gu.illisible'));
      }
      return;
    }
    const lus: FichierUnivers[] = [];
    const erreurs: string[] = [];
    for (const f of fichiers) {
      try {
        lus.push(lireFichierUnivers(await f.text()));
      } catch (e) {
        erreurs.push(`${f.name} : ${e instanceof UniversInvalide ? e.message : t('gu.illisible')}`);
      }
    }
    setLot({ fichiers: lus, erreurs });
  };
  const contenuDe = (f: FichierUnivers) =>
    [f.creatures.length ? tp('gu.creatures', f.creatures.length) : '', f.sorts?.length ? tp('gu.sorts', f.sorts.length) : '', f.objets?.length ? tp('gu.objets', f.objets.length) : '']
      .filter(Boolean)
      .join(', ') || t('gu.vide');
  const importerLot = async (l: FichierUnivers[]) => {
    let nc = 0;
    let ns = 0;
    let no = 0;
    for (const f of l) {
      setEnCours(t('gu.lotEnCours', { nom: f.univers.nom }));
      nc += await importerUnivers(base, f);
      ns += f.sorts?.length ?? 0;
      no += f.objets?.length ?? 0;
    }
    setEnCours(undefined);
    setLot(undefined);
    signalerSorts();
    const quoi = [nc ? tp('gu.creatures', nc) : '', ns ? tp('gu.sorts', ns) : '', no ? tp('gu.objets', no) : ''].filter(Boolean).join(t('gu.et'));
    setMessage(quoi ? tp('gu.lotImporte', l.length, { quoi }) : t('gu.rien'));
    relire();
    onChange();
  };

  return (
    <Ecran titre={t('gu.titre')}>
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
                {t('gu.enregistrer')}
              </Bouton>
              <Bouton discret onClick={() => setEdite(undefined)}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          </div>
        ) : (
          <div key={u.id} class="carte univers">
            <p>
              <Pastille couleur={u.couleur} /> <strong>{u.nom}</strong>{' '}
              <span class="contexte">
                · {tp('gu.creatures', compte(u.id))}
                {(nbSorts(u.id) > 0 || u.id === SRD.id) && ` · ${u.id === SRD.id ? t('gu.sortsSrd') : tp('gu.sorts', nbSorts(u.id))}`}
                {nbObjets(u.id) > 0 && ` · ${tp('gu.objets', nbObjets(u.id))}`}
              </span>
            </p>
            {u.id !== SRD.id && (
              <div class="rangee">
                <Bouton discret onClick={() => setEdite(u)}>
                  {t('gu.renommer')}
                </Bouton>
                <Bouton discret onClick={() => partager(u)}>
                  {t('gu.partager')}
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
                    {t('gu.ouiEffacer')}
                  </Bouton>
                ) : (
                  <Bouton discret onClick={() => setEffacer(u.id)}>
                    {t('gu.effacer')}
                  </Bouton>
                )}
              </div>
            )}
            {effacer === u.id && (
              <p class="alerte">
                {t('gu.effaceAvec', {
                  creatures: tp('gu.creatures', compte(u.id)),
                  sorts: nbSorts(u.id) > 0 ? t('gu.etSes', { sorts: tp('gu.sorts', nbSorts(u.id)) }) : '',
                  heros: nbSorts(u.id) > 0 ? t('gu.herosOublient') : '',
                })}
              </p>
            )}
          </div>
        ),
      )}

      {lot ? (
        <div class="carte">
          <p>
            <Gras texte={tp('gu.lotQ', lot.fichiers.length)} />
          </p>
          {lot.fichiers.length > 0 && (
            <ul class="lot-univers">
              {lot.fichiers.map((f, i) => (
                <li key={i}>
                  <strong>{f.univers.nom}</strong> · {contenuDe(f)}
                  {univers.some((u) => u.id === f.univers.id) && <span class="contexte"> · {t('gu.lotRemplace')}</span>}
                </li>
              ))}
            </ul>
          )}
          {lot.erreurs.length > 0 && (
            <div class="alerte">
              <p>{tp('gu.lotIllisibles', lot.erreurs.length)}</p>
              <ul>
                {lot.erreurs.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {enCours ? (
            <p class="contexte">{enCours}</p>
          ) : (
            <div class="rangee">
              {lot.fichiers.length > 0 && <Bouton onClick={() => void importerLot(lot.fichiers)}>{t('gu.lotImporter')}</Bouton>}
              <Bouton discret onClick={() => setLot(undefined)}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          )}
        </div>
      ) : aImporter ? (
        <div class="carte">
          <p>
            <Gras
              texte={t('gu.importerQ', {
                nom: aImporter.univers.nom,
                contenu:
                  [
                    aImporter.creatures.length ? tp('gu.creatures', aImporter.creatures.length) : '',
                    aImporter.sorts?.length ? tp('gu.sorts', aImporter.sorts.length) : '',
                    aImporter.objets?.length ? tp('gu.objets', aImporter.objets.length) : '',
                  ]
                    .filter(Boolean)
                    .join(', ') || t('gu.vide'),
              })}
            />
            {univers.some((u) => u.id === aImporter.univers.id) &&
              t('gu.existeDeja', {
                quoi: [aImporter.creatures.length ? t('gu.sesCreatures') : '', aImporter.sorts?.length ? t('gu.sesSorts') : '', aImporter.objets?.length ? t('gu.sesObjets') : '']
                  .filter(Boolean)
                  .join(t('gu.et')),
              })}
          </p>
          <div class="rangee">
            <Bouton
              onClick={async () => {
                const n = await importerUnivers(base, aImporter);
                const ns = aImporter.sorts?.length ?? 0;
                const no = aImporter.objets?.length ?? 0;
                setAImporter(undefined);
                signalerSorts();
                const quoi = [n ? tp('gu.creatures', n) : '', ns ? tp('gu.sorts', ns) : '', no ? tp('gu.objets', no) : ''].filter(Boolean).join(t('gu.et'));
                setMessage(quoi ? t('gu.importe', { quoi }) : t('gu.rien'));
                relire();
                onChange();
              }}
            >
              {t('gu.importer')}
            </Bouton>
            <Bouton discret onClick={() => setAImporter(undefined)}>
              {t('commun.annuler')}
            </Bouton>
          </div>
        </div>
      ) : (
        <>
          <Bouton discret onClick={() => choix.current?.click()}>
            {t('gu.importerUnivers')}
          </Bouton>
          <p class="contexte">{t('gu.importerPlusieurs')}</p>
        </>
      )}
      <input ref={choix} type="file" accept="application/json,.json" multiple hidden onChange={lire} />
      {message && <p class="contexte">{message}</p>}
      <Bouton discret onClick={onRetour}>
        {retour ?? t('gu.retourBestiaire')}
      </Bouton>
    </Ecran>
  );
}

/** 6.54 : l'héritage proposé quand on part d'une créature qui a un portrait, une vidéo, une note ou un album. */
interface ChoixHeritage {
  modeleId: string;
  nom: string;
  dispo: Heritage;
  /** undefined : pas encore répondu (rien n'est hérité). */
  oui?: boolean;
}
interface PropsHeritage {
  heritage: ChoixHeritage | undefined;
  setHeritage: (h: ChoixHeritage | undefined) => void;
}

function QuestionHeritage({ heritage, setHeritage }: PropsHeritage & { heritage: ChoixHeritage }) {
  const d = heritage.dispo;
  const quoi = [
    d.portrait && t('heritage.portrait'),
    d.video && t('heritage.video'),
    d.note && t('heritage.note'),
    d.medias > 0 && tp('heritage.medias', d.medias),
  ].filter(Boolean);
  return (
    <div class="heritage" role="group" aria-label={t('heritage.titre')}>
      <p class="champ-titre">{t('heritage.titre')}</p>
      <p class="contexte">{t('heritage.question', { nom: heritage.nom })}</p>
      <p class="contexte">{t('heritage.contenu', { quoi: quoi.join(' · ') })}</p>
      <div class="rangee">
        <button class={heritage.oui === true ? 'puce actif' : 'puce'} aria-pressed={heritage.oui === true} onClick={() => setHeritage({ ...heritage, oui: true })}>
          {t('heritage.oui')}
        </button>
        <button class={heritage.oui === false ? 'puce actif' : 'puce'} aria-pressed={heritage.oui === false} onClick={() => setHeritage({ ...heritage, oui: false })}>
          {t('heritage.non')}
        </button>
      </div>
    </div>
  );
}

/** « À partir de… » : une créature du Bestiaire (SRD ou maison) remplit tout le formulaire. */
function APartirDe({ s, setS, heritage, setHeritage }: PropsEtape & PropsHeritage) {
  const [creatures, setCreatures] = useState<Creature[]>();
  const [cherche, setCherche] = useState('');
  const [modele, setModele] = useState<string>();
  const ouvrir = () => void chargerBestiaireComplet(base).then((b) => setCreatures(b.creatures));
  const cle = cherche.trim().toLowerCase();
  const trouvees = creatures && cle ? creatures.filter((c) => c.nom.toLowerCase().includes(cle)).slice(0, 8) : [];
  return (
    <div class="a-partir-de">
      <p class="champ-titre">{t('crea.aPartirDe')}</p>
      {(modele ?? heritage?.nom) && <p class="contexte">{t('crea.rempli', { modele: modele ?? heritage!.nom })}</p>}
      {heritage && <QuestionHeritage heritage={heritage} setHeritage={setHeritage} />}
      {creatures ? (
        <>
          <input class="saisie" type="search" placeholder={t('crea.exempleCherche')} value={cherche} onInput={(e) => setCherche((e.target as HTMLInputElement).value)} />
          {trouvees.map((c) => (
            <button
              key={c.id}
              class="choix"
              onClick={() => {
                setS({ ...saisieDepuisCreature(c, s.universId), ...(s.antagoniste ? { antagoniste: true } : {}) });
                setModele(c.nom);
                setHeritage(undefined);
                void heritageDe(base, c.id).then((dispo) => setHeritage(aLeguer(dispo) ? { modeleId: c.id, nom: c.nom, dispo } : undefined));
                setCherche('');
                setCreatures(undefined);
              }}
            >
              {c.nom} <span class="contexte">{t('crea.fp', { fp: c.fp })}</span>
            </button>
          ))}
        </>
      ) : (
        <Bouton discret onClick={ouvrir}>
          {modele ? t('crea.autreCreature') : t('crea.existante')}
        </Bouton>
      )}
    </div>
  );
}
