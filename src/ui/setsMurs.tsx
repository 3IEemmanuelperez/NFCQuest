// 6.8 : les sets de murs. La liste des sets, l'éditeur de dessin en traits sur une grille de 12 × 12
// (vif ou sombre), et l'aperçu en perspective dans un petit couloir du Donjon.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Donjon } from '../domaine/donjon';
import { changerReglage } from '../domaine/reglages';
import {
  effacerTrait,
  enregistrerSet,
  exporterSet,
  GRILLE,
  homographie,
  lireFichierSet,
  listerSets,
  miroir,
  nouveauSet,
  PIECES,
  PIECES_DEBOUT,
  poserTrait,
  projeter,
  SOMBRE,
  supprimerSet,
  traitPres,
  type Dessin,
  type Piece,
  type Point,
  type SetMurs,
  type Trait,
  type Vue,
} from '../domaine/setsMurs';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { VueFilDeFer } from './donjon';
import { Ico } from './icones';
import { useReglages } from './reglages';

const TAILLE = 300;
const MARGE = 14;
const PAS = (TAILLE - 2 * MARGE) / GRILLE;

/** Le cadre où l'on dessine : un carré de face (ou vu de dessus), un trapèze pour un côté. */
function placement(vue: Vue): { vers: (u: number, v: number) => [number, number]; depuis: (x: number, y: number) => [number, number] } {
  if (vue === 'face') return { vers: (u, v) => [MARGE + u * PAS, MARGE + v * PAS], depuis: (x, y) => [(x - MARGE) / PAS, (y - MARGE) / PAS] };
  // Le côté : le bord proche à pleine hauteur, le bord lointain à 56 % (comme une case plus loin dans le Donjon).
  const l = TAILLE - 2 * MARGE;
  const proche = vue === 'gauche' ? 0 : GRILLE;
  const demi = (u: number) => {
    const s = Math.abs(u - proche) / GRILLE;
    return (l / 2) * (1 - 0.44 * s);
  };
  return {
    vers: (u, v) => {
      const h = demi(u);
      return [MARGE + u * PAS, TAILLE / 2 - h + (2 * h * v) / GRILLE];
    },
    depuis: (x, y) => {
      const u = (x - MARGE) / PAS;
      const h = demi(Math.max(0, Math.min(GRILLE, u)));
      return [u, ((y - (TAILLE / 2 - h)) * GRILLE) / (2 * h)];
    },
  };
}

/** La grille de dessin : on pose un point, puis un autre (ou on glisse de l'un à l'autre) ; la gomme efface. */
function Planche({ traits, vue, vif, gomme, fantome, onChange }: { traits: Trait[]; vue: Vue; vif: boolean; gomme: boolean; /** Le dessin de face mis en perspective, en guide sous un côté. */ fantome?: Trait[]; onChange: (t: Trait[]) => void }) {
  const [depart, setDepart] = useState<[number, number]>();
  const appui = useRef<[number, number] | undefined>(undefined);
  const svg = useRef<SVGSVGElement>(null);
  const p = useMemo(() => placement(vue), [vue]);
  const enGrille = (e: PointerEvent): [number, number] | undefined => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return undefined;
    const [u, v] = p.depuis(((e.clientX - r.left) * TAILLE) / r.width, ((e.clientY - r.top) * TAILLE) / r.height);
    return [u, v];
  };
  const arrondi = ([u, v]: [number, number]): [number, number] | undefined => {
    const a: [number, number] = [Math.round(u), Math.round(v)];
    return a[0] < 0 || a[1] < 0 || a[0] > GRILLE || a[1] > GRILLE || Math.hypot(u - a[0], v - a[1]) > 0.48 ? undefined : a;
  };
  const relier = (a: [number, number], b: [number, number]) => {
    if (a[0] === b[0] && a[1] === b[1]) return;
    onChange(poserTrait(traits, [a[0], a[1], b[0], b[1], vif ? 1 : 0]));
  };
  const points: preact.JSX.Element[] = [];
  for (let v = 0; v <= GRILLE; v++)
    for (let u = 0; u <= GRILLE; u++) {
      const [x, y] = p.vers(u, v);
      const choisi = depart && depart[0] === u && depart[1] === v;
      points.push(<circle key={`${u}-${v}`} cx={x} cy={y} r={choisi ? 5 : u % 3 === 0 && v % 3 === 0 ? 2.2 : 1.4} class={choisi ? 'planche-depart' : 'planche-point'} />);
    }
  const cadre = [p.vers(0, 0), p.vers(GRILLE, 0), p.vers(GRILLE, GRILLE), p.vers(0, GRILLE)];
  return (
    <svg
      ref={svg}
      class="planche"
      viewBox={`0 0 ${TAILLE} ${TAILLE}`}
      role="img"
      aria-label={t('sets.plancheAria')}
      onPointerDown={(e) => {
        const g = enGrille(e);
        if (!g) return;
        if (gomme) {
          const i = traitPres(traits, g[0], g[1]);
          if (i >= 0) onChange(effacerTrait(traits, traits[i]!));
          return;
        }
        appui.current = arrondi(g);
      }}
      onPointerUp={(e) => {
        if (gomme) return;
        const g = enGrille(e);
        const a = appui.current;
        appui.current = undefined;
        const b = g && arrondi(g);
        if (!a || !b) return;
        if (a[0] !== b[0] || a[1] !== b[1]) {
          // On a glissé d'un point à un autre : un trait.
          relier(a, b);
          setDepart(undefined);
        } else if (depart) {
          // Un second toucher : le trait part du premier point.
          relier(depart, b);
          setDepart(depart[0] === b[0] && depart[1] === b[1] ? undefined : b);
        } else setDepart(b);
      }}
    >
      <polygon class="planche-cadre" points={cadre.map(([x, y]) => `${x},${y}`).join(' ')} />
      {fantome &&
        projeter(fantome, homographie(cadre as [Point, Point, Point, Point])).map(([x1, y1, x2, y2], n) => (
          <line key={`f${n}`} x1={x1} y1={y1} x2={x2} y2={y2} class="planche-fantome" />
        ))}
      {points}
      {traits.map(([a, b, c, d, i], n) => {
        const [x1, y1] = p.vers(a, b);
        const [x2, y2] = p.vers(c, d);
        return <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} class="planche-trait" opacity={i ? 1 : SOMBRE} />;
      })}
    </svg>
  );
}

/** Un petit couloir pour voir la pièce en perspective : de face au fond, de côté, et le sol et la voûte. */
function donjonApercu(piece: Piece): Donjon {
  const dehors = piece === 'haie';
  const mur = piece === 'haie' ? 'H' : '#';
  const fond = piece === 'secret' ? 'P' : piece === 'libre' ? 'L' : mur;
  const sol = dehors ? 'O' : '.';
  const cote = piece === 'libre' ? 'L' : piece === 'secret' ? 'P' : mur;
  const lignes = [
    '#######',
    `###${fond}###`,
    `##${mur}${sol}${mur}##`,
    `#${mur}${sol}${sol}${mur}##`,
    `##${mur}${sol}${cote}##`,
    `##${cote}${sol}${mur}##`,
    `##${mur}${sol}${mur}##`,
    '#######',
  ];
  const quand = new Date(0).toISOString();
  return {
    id: 'apercu',
    nom: '',
    origine: 'dessin',
    largeur: 7,
    hauteur: 8,
    cases: lignes.join(''),
    x: 3,
    y: 6,
    cap: 0,
    etage: 1,
    vues: '0'.repeat(56),
    faits: [],
    pas: 0,
    portee: 5,
    creeLe: quand,
    majLe: quand,
  };
}

const VUES: Vue[] = ['face', 'gauche', 'droite'];

function EditeurSet({ initial, onFini }: { initial: SetMurs; onFini: (s?: SetMurs) => void }) {
  const [s, setS] = useState(initial);
  const [piece, setPiece] = useState<Piece>('mur');
  const [vue, setVue] = useState<Vue>('face');
  const [vif, setVif] = useState(true);
  const [gomme, setGomme] = useState(false);
  const [historique, setHistorique] = useState<SetMurs[]>([]);
  const debout = PIECES_DEBOUT.includes(piece);
  const v = debout ? vue : 'face';
  const des: Dessin = s.pieces[piece] ?? { face: [] };
  const traits = (v === 'face' ? des.face : des[v]) ?? [];
  const changerDessin = (n: Dessin) => {
    setHistorique((h) => [...h.slice(-49), s]);
    setS({ ...s, pieces: { ...s.pieces, [piece]: n } });
  };
  const changerTraits = (tr: Trait[]) => {
    const n: Dessin = { ...des };
    if (v === 'face') n.face = tr;
    else if (tr.length) n[v] = tr;
    else delete n[v];
    changerDessin(n);
  };
  const apercu = useMemo(() => donjonApercu(piece), [piece]);
  const nomPiece = (p: Piece) => (p === 'libre' && s.nomLibre ? s.nomLibre : t(`sets.piece.${p}`));
  return (
    <section class="ecran donjon sets-murs">
      <h1>
        <Ico n="modifier" /> {t('sets.editer')}
      </h1>
      <input class="saisie" value={s.nom} aria-label={t('sets.nomAria')} onInput={(e) => setS({ ...s, nom: (e.target as HTMLInputElement).value })} />

      <div class="univers-filtre" role="group" aria-label={t('sets.pieces')}>
        {PIECES.map((p) => (
          <button key={p} class={piece === p ? 'puce actif' : 'puce'} onClick={() => setPiece(p)}>
            {nomPiece(p)}
            {s.pieces[p]?.face.length || s.pieces[p]?.gauche?.length || s.pieces[p]?.droite?.length ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <p class="contexte">{t(`sets.aide.${piece}`)}</p>
      {piece === 'libre' && (
        <input
          class="saisie"
          value={s.nomLibre ?? ''}
          placeholder={t('sets.nomLibreExemple')}
          aria-label={t('sets.nomLibre')}
          onInput={(e) => {
            const x = (e.target as HTMLInputElement).value;
            const { nomLibre: _, ...reste } = s;
            setS(x.trim() ? { ...reste, nomLibre: x.slice(0, 40) } : reste);
          }}
        />
      )}

      {debout && (
        <div class="univers-filtre" role="group" aria-label={t('sets.vues')}>
          {VUES.map((x) => (
            <button key={x} class={vue === x ? 'puce actif' : 'puce'} onClick={() => setVue(x)}>
              {t(`sets.vue.${x}`)}
              {x !== 'face' && des[x]?.length ? ' ✓' : ''}
            </button>
          ))}
        </div>
      )}
      {debout && v !== 'face' && <p class="contexte">{t(traits.length ? 'sets.coteMain' : 'sets.coteAuto')}</p>}

      <div class="planche-cadre-ext">
        <Planche traits={traits} vue={v} vif={vif} gomme={gomme} fantome={v !== 'face' ? des.face : undefined} onChange={changerTraits} />
      </div>

      <div class="rangee outils-planche">
        <button class={!gomme && vif ? 'puce actif' : 'puce'} onClick={() => { setGomme(false); setVif(true); }}>
          {t('sets.vif')}
        </button>
        <button class={!gomme && !vif ? 'puce actif' : 'puce'} onClick={() => { setGomme(false); setVif(false); }}>
          {t('sets.sombre')}
        </button>
        <button class={gomme ? 'puce actif' : 'puce'} onClick={() => setGomme(!gomme)}>
          {t('sets.gomme')}
        </button>
        <button
          class="puce"
          disabled={!historique.length}
          onClick={() => {
            const h = historique.at(-1);
            if (!h) return;
            setS(h);
            setHistorique(historique.slice(0, -1));
          }}
        >
          {t('sets.annuler')}
        </button>
        <button class="puce" disabled={!traits.length} onClick={() => confirm(t('sets.toutEffacerQ')) && changerTraits([])}>
          {t('sets.toutEffacer')}
        </button>
      </div>
      {debout && v !== 'face' && (
        <div class="rangee">
          {des[v === 'gauche' ? 'droite' : 'gauche']?.length ? (
            <Bouton discret onClick={() => changerTraits(miroir(des[v === 'gauche' ? 'droite' : 'gauche']!))}>
              {t(v === 'gauche' ? 'sets.miroirDeDroite' : 'sets.miroirDeGauche')}
            </Bouton>
          ) : null}
        </div>
      )}
      <label class="case">
        <input type="checkbox" checked={!des.sansContour} onChange={(e) => {
          const n: Dessin = { ...des };
          if ((e.target as HTMLInputElement).checked) delete n.sansContour;
          else n.sansContour = true;
          changerDessin(n);
        }} />
        {t('sets.contour')}
      </label>

      <p class="champ-titre">{t('sets.apercu')}</p>
      <VueFilDeFer d={apercu} set={s} />

      <div class="rangee">
        <Bouton icone="valider" onClick={() => onFini({ ...s, nom: s.nom.trim() || t('sets.sansNom') })}>
          {t('sets.enregistrer')}
        </Bouton>
        <Bouton discret icone="retour" onClick={() => (historique.length && !confirm(t('sets.quitterQ')) ? undefined : onFini())}>
          {t('sets.retour')}
        </Bouton>
      </div>
    </section>
  );
}

/** La liste des sets : le Classique, ceux qu'on a dessinés ou reçus ; le set par défaut des donjons. */
export function EcranSets({ onFini }: { onFini: () => void }) {
  const reg = useReglages();
  const [sets, setSets] = useState<SetMurs[]>();
  const [edite, setEdite] = useState<SetMurs>();
  const [erreur, setErreur] = useState<string>();
  const fichier = useRef<HTMLInputElement>(null);
  const recharger = async () => setSets(await listerSets(base));
  useEffect(() => {
    void recharger();
  }, []);
  if (edite)
    return (
      <EditeurSet
        initial={edite}
        onFini={async (s) => {
          if (s) await enregistrerSet(base, s);
          setEdite(undefined);
          await recharger();
        }}
      />
    );
  const exporter = (s: SetMurs) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exporterSet(s), null, 1)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${s.nom}.questaria-set.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importer = async (f: File) => {
    try {
      const s = lireFichierSet(JSON.parse(await f.text()));
      await enregistrerSet(base, s);
      setErreur(undefined);
      await recharger();
    } catch (e) {
      setErreur(e instanceof Error && e.message ? e.message : t('sets.erreur.format'));
    }
  };
  const parDefaut = (id: string) => (
    <button class={reg.donjonSet === id ? 'puce actif' : 'puce'} onClick={() => changerReglage('donjonSet', id)} aria-pressed={reg.donjonSet === id}>
      {reg.donjonSet === id ? t('sets.parDefautOui') : t('sets.parDefaut')}
    </button>
  );
  return (
    <section class="ecran donjon">
      <h1>
        <Ico n="donjon" /> {t('sets.titre')}
      </h1>
      <p class="contexte">{t('sets.intro')}</p>
      <div class="rangee">
        <Bouton icone="ajouter" onClick={() => setEdite(nouveauSet(t('sets.nouveauNom')))}>
          {t('sets.nouveau')}
        </Bouton>
        <Bouton discret icone="importer" onClick={() => fichier.current?.click()}>
          {t('sets.importer')}
        </Bouton>
        <input ref={fichier} type="file" accept=".json,application/json" hidden onChange={(e) => {
          const f = (e.target as HTMLInputElement).files?.[0];
          if (f) void importer(f);
          (e.target as HTMLInputElement).value = '';
        }} />
      </div>
      {erreur && <p class="carte info">{erreur}</p>}
      <div class="bloc">
        <div class="ligne-donjon">
          <div class="ligne">
            <span class="ligne-texte">
              <span class="ligne-resume">{t('sets.classique')}</span>
              <span class="ligne-joueur">{t('sets.classiqueAide')}</span>
            </span>
          </div>
          <div class="rangee">{parDefaut('')}</div>
        </div>
        {sets?.map((s) => {
          const faites = PIECES.filter((p) => s.pieces[p]?.face.length || s.pieces[p]?.gauche?.length || s.pieces[p]?.droite?.length);
          return (
            <div key={s.id} class="ligne-donjon">
              <button class="ligne" onClick={() => setEdite(s)}>
                <span class="ligne-texte">
                  <span class="ligne-resume">{s.nom}</span>
                  <span class="ligne-joueur">
                    {faites.length ? faites.map((p) => (p === 'libre' && s.nomLibre ? s.nomLibre : t(`sets.piece.${p}`))).join(' · ') : t('sets.vide')}
                  </span>
                </span>
                <span class="ligne-heure">▶</span>
              </button>
              <div class="rangee">
                {parDefaut(s.id)}
                <Bouton discret icone="partager" onClick={() => exporter(s)}>
                  {t('sets.exporter')}
                </Bouton>
                <Bouton
                  discret
                  icone="effacer"
                  onClick={async () => {
                    if (!confirm(t('sets.effacerQ', { nom: s.nom }))) return;
                    await supprimerSet(base, s.id);
                    if (reg.donjonSet === s.id) changerReglage('donjonSet', '');
                    await recharger();
                  }}
                >
                  {t('sets.effacer')}
                </Bouton>
              </div>
            </div>
          );
        })}
      </div>
      <Bouton discret icone="retour" onClick={onFini}>
        {t('sets.retourDonjons')}
      </Bouton>
    </section>
  );
}

/** Le choix du set d'un donjon : celui des Réglages, le Classique, ou un set dessiné. */
export function ChoixSet({ valeur, onChange }: { valeur: string | undefined; onChange: (id: string | undefined) => void }) {
  const [sets, setSets] = useState<SetMurs[]>([]);
  useEffect(() => {
    void listerSets(base).then(setSets);
  }, []);
  return (
    <label class="champ">
      <span class="champ-titre">{t('sets.duDonjon')}</span>
      <select class="saisie" value={valeur ?? ''} onChange={(e) => onChange((e.target as HTMLSelectElement).value || undefined)}>
        <option value="">{t('sets.selonReglages')}</option>
        <option value="classique">{t('sets.classique')}</option>
        {sets.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nom}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Le set par défaut des donjons, dans les Réglages. */
export function ChoixSetDefaut() {
  const reg = useReglages();
  const [sets, setSets] = useState<SetMurs[]>([]);
  useEffect(() => {
    void listerSets(base).then(setSets);
  }, []);
  return (
    <label class="champ">
      <span class="champ-titre">{t('reglages.donjonSet')}</span>
      <select class="saisie" value={reg.donjonSet} onChange={(e) => changerReglage('donjonSet', (e.target as HTMLSelectElement).value)}>
        <option value="">{t('sets.classique')}</option>
        {sets.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nom}
          </option>
        ))}
      </select>
    </label>
  );
}
