// Le Songe : l'économiseur d'écran, à l'ancienne. On le lance soi-même (onglet Dés → Songe) ;
// il fait défiler les portraits des monstres en tableaux animés, jusqu'à ce qu'on se réveille.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CATEGORIES, categorieCreature, type Categorie } from '../domaine/bestiaire';
import { libelleFp } from '../domaine/combat';
import type { Fp } from '../domaine/combat';
import { creaturesAvecPortrait, lirePortrait } from '../domaine/portraits';
import {
  DUREES,
  effacerSonge,
  enregistrerSonge,
  listerSonges,
  MIN_PORTRAITS,
  NOMS_LEGENDES,
  NOMS_ORDRES,
  nouveauSonge,
  pret,
  programme,
  retenues,
  SONGE_QUESTARIA,
  TABLEAUX,
  type Figure,
  type Legende,
  type Ordre,
  type Plan,
  type Songe,
  type Tableau,
} from '../domaine/songe';
import { chargerBestiaireComplet, SRD, universDe } from '../domaine/univers';
import { base } from '../donnees/base';
import { Bouton } from './commun';

/** Une figure, avec ce qu'il faut pour sa légende. */
interface FigureUI extends Figure {
  fp: string;
  type: string;
  universNom: string;
}

async function chargerFigures(): Promise<FigureUI[]> {
  const [ids, b] = await Promise.all([creaturesAvecPortrait(base), chargerBestiaireComplet(base)]);
  const noms = new Map(b.univers.map((u) => [u.id, u.nom]));
  const l: FigureUI[] = [];
  for (const id of ids) {
    const c = b.parId.get(id);
    if (!c) continue;
    const u = universDe(c);
    l.push({
      creatureId: id,
      nom: c.nom,
      universId: u,
      universNom: u === SRD.id ? '' : (noms.get(u) ?? ''),
      categorie: categorieCreature(c),
      fp: c.fp,
      type: c.type,
    });
  }
  return l;
}

// ---------------------------------------------------------------- l'onglet

export function OngletSonge() {
  const [figures, setFigures] = useState<FigureUI[]>();
  const [songes, setSonges] = useState<Songe[]>([SONGE_QUESTARIA]);
  const [edite, setEdite] = useState<Songe>();
  const [reve, setReve] = useState<Songe>();
  const relire = () => void listerSonges(base).then(setSonges);
  useEffect(() => {
    void chargerFigures().then(setFigures);
    relire();
  }, []);

  if (reve && figures) return <Reverie songe={reve} figures={figures} onReveil={() => setReve(undefined)} />;
  if (edite && figures)
    return (
      <EditeurSonge
        initial={edite}
        figures={figures}
        onFini={async (s) => {
          if (s) await enregistrerSonge(base, s);
          setEdite(undefined);
          relire();
        }}
      />
    );

  const n = figures?.length ?? 0;
  return (
    <>
      <h1>Le Songe</h1>
      <p class="contexte">
        L’économiseur d’écran de Questaria, à l’ancienne : les portraits de tes monstres défilent en tableaux animés. Mets ta musique, lance-le, et laisse-toi
        emporter. Touche l’écran pour te réveiller.
      </p>
      {figures === undefined ? (
        <p class="contexte">Les portraits arrivent…</p>
      ) : n < MIN_PORTRAITS ? (
        <div class="carte songe-attente">
          <p class="meteo-titre">
            {n} portrait{n > 1 ? 's' : ''} sur {MIN_PORTRAITS}
          </p>
          <div class="jauge-songe" role="progressbar" aria-valuemin={0} aria-valuemax={MIN_PORTRAITS} aria-valuenow={n}>
            <span style={{ width: `${(100 * n) / MIN_PORTRAITS}%` }} />
          </div>
          <p class="presage">
            Le Songe s’éveille à {MIN_PORTRAITS} portraits. Après chaque victoire, photographie le monstre (la figurine, le croquis du carnet) : sur sa fiche
            du Bestiaire, « Ajouter son portrait ».
          </p>
        </div>
      ) : null}

      <div class="bloc">
        {songes.map((s) => {
          const p = pret(s, figures ?? []);
          return (
            <div key={s.id} class="ligne ligne-songe">
              <span class="ligne-texte">
                <span class="ligne-resume">{s.nom}</span>
                <span class="ligne-joueur">
                  {p.n} portrait{p.n > 1 ? 's' : ''} · {s.tableaux.length === TABLEAUX.length ? 'tous les tableaux' : s.tableaux.map((t) => TABLEAUX.find((x) => x.t === t)?.nom).join(', ')} ·{' '}
                  {s.duree} s
                </span>
              </span>
              <span class="rangee">
                <Bouton icone="songe" desactive={!p.ok} onClick={() => setReve(s)}>
                  Lancer
                </Bouton>
                {s.id === SONGE_QUESTARIA.id ? (
                  <Bouton discret onClick={() => setEdite({ ...nouveauSonge(), nom: 'Mon songe' })}>
                    Nouveau
                  </Bouton>
                ) : (
                  <>
                    <Bouton discret onClick={() => setEdite(s)}>
                      Modifier
                    </Bouton>
                    <Bouton
                      discret
                      icone="effacer"
                      onClick={async () => {
                        if (!confirm(`Effacer « ${s.nom} » ?`)) return;
                        await effacerSonge(base, s.id);
                        relire();
                      }}
                    >
                      Effacer
                    </Bouton>
                  </>
                )}
              </span>
              {!p.ok && figures && n >= MIN_PORTRAITS && <span class="contexte">{p.raison}</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- l'éditeur

function EditeurSonge({ initial, figures, onFini }: { initial: Songe; figures: FigureUI[]; onFini: (s?: Songe) => void }) {
  const [s, setS] = useState(initial);
  const set = (m: Partial<Songe>) => setS((v) => ({ ...v, ...m }));
  const univers = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of figures) m.set(f.universId, f.universId === SRD.id ? 'SRD 5.2.1' : f.universNom || f.universId);
    return [...m];
  }, [figures]);
  const n = retenues(s, figures).length;
  const bascule = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  return (
    <section class="editeur-songe">
      <h1>Un songe</h1>
      <input class="saisie" aria-label="Nom du songe" value={s.nom} onInput={(e) => set({ nom: (e.target as HTMLInputElement).value })} />

      <p class="champ-titre">Les tableaux</p>
      <div class="tableaux-songe">
        {TABLEAUX.map((t) => (
          <button
            key={t.t}
            class={s.tableaux.includes(t.t) ? 'tableau-choix actif' : 'tableau-choix'}
            aria-pressed={s.tableaux.includes(t.t)}
            onClick={() => {
              const l = bascule(s.tableaux, t.t);
              if (l.length) set({ tableaux: l });
            }}
          >
            <span class={`apercu-tableau apercu-${t.t}`} aria-hidden="true" />
            <strong>{t.nom}</strong>
            <span>{t.texte}</span>
          </button>
        ))}
      </div>

      <p class="champ-titre">Chaque portrait reste</p>
      <div class="univers-filtre">
        {DUREES.map((d) => (
          <button key={d} class={s.duree === d ? 'puce actif' : 'puce'} onClick={() => set({ duree: d })}>
            {d} s
          </button>
        ))}
      </div>

      <p class="champ-titre">L’ordre</p>
      <div class="univers-filtre">
        {(Object.keys(NOMS_ORDRES) as Ordre[]).map((o) => (
          <button key={o} class={s.ordre === o ? 'puce actif' : 'puce'} onClick={() => set({ ordre: o })}>
            {NOMS_ORDRES[o]}
          </button>
        ))}
      </div>

      <p class="champ-titre">La légende</p>
      <div class="univers-filtre">
        {(Object.keys(NOMS_LEGENDES) as Legende[]).map((l) => (
          <button key={l} class={s.legende === l ? 'puce actif' : 'puce'} onClick={() => set({ legende: l })}>
            {NOMS_LEGENDES[l]}
          </button>
        ))}
      </div>

      <p class="champ-titre">Poussière, braises, étoiles</p>
      <div class="univers-filtre">
        {(['Aucune', 'Un peu', 'Normal', 'Beaucoup'] as const).map((nom, k) => (
          <button key={nom} class={s.particules === k ? 'puce actif' : 'puce'} onClick={() => set({ particules: k as Songe['particules'] })}>
            {nom}
          </button>
        ))}
      </div>

      <label class="case">
        <input type="checkbox" checked={s.horloge} onChange={(e) => set({ horloge: (e.target as HTMLInputElement).checked })} />
        L’heure, discrète, dans un coin
      </label>

      <p class="champ-titre">Seulement ces univers (aucun choisi : tous)</p>
      <div class="univers-filtre">
        {univers.map(([id, nom]) => (
          <button key={id} class={s.univers.includes(id) ? 'puce actif' : 'puce'} onClick={() => set({ univers: bascule(s.univers, id) })}>
            {nom}
          </button>
        ))}
      </div>

      <p class="champ-titre">Seulement ces catégories (aucune choisie : toutes)</p>
      <div class="univers-filtre">
        {(Object.keys(CATEGORIES) as Categorie[]).map((c) => (
          <button key={c} class={`puce rang-${c}${s.categories.includes(c) ? ' actif' : ''}`} onClick={() => set({ categories: bascule(s.categories, c) })}>
            {CATEGORIES[c]}
          </button>
        ))}
      </div>

      <p class={n >= MIN_PORTRAITS ? 'contexte' : 'contexte alerte-texte'}>
        {n} portrait{n > 1 ? 's' : ''} retenu{n > 1 ? 's' : ''}
        {n < MIN_PORTRAITS ? ` : il en faut au moins ${MIN_PORTRAITS} pour le lancer.` : '.'}
      </p>

      <div class="rangee">
        <Bouton onClick={() => onFini({ ...s, nom: s.nom.trim() || 'Mon songe' })}>Enregistrer</Bouton>
        <Bouton discret onClick={() => onFini()}>
          Annuler
        </Bouton>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- le lecteur

/** Le portrait d'une créature, en adresse d'image (à rendre avec URL.revokeObjectURL). */
async function urlDe(id: string): Promise<string | undefined> {
  const p = await lirePortrait(base, id);
  if (!p) return undefined;
  const url = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
  // On attend que l'image soit décodée : pas de portrait qui s'affiche à moitié.
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    /* tant pis : elle s'affichera quand même */
  }
  return url;
}

interface Couche {
  cle: number;
  plan: Plan & { figure: FigureUI };
  url: string;
  /** Les tirages de la lente dérive : d'où l'on part, où l'on arrive. */
  derive: { x0: number; y0: number; s0: number; x1: number; y1: number; s1: number };
}

const PARTICULES: Record<Tableau, Mode> = { derive: 'poussiere', braises: 'braises', brume: 'aucune', vitrail: 'poussiere', phosphore: 'aucune', astres: 'etoiles' };

function Reverie({ songe, figures, onReveil }: { songe: Songe; figures: FigureUI[]; onReveil: () => void }) {
  const [couches, setCouches] = useState<Couche[]>([]);
  const [ouverture, setOuverture] = useState(true);
  const [pause, setPause] = useState(false);
  const [commandes, setCommandes] = useState(false);
  const [heure, setHeure] = useState(() => new Date());
  const file = useRef<Plan[]>([]);
  const compteur = useRef(0);
  const ecoule = useRef(0);
  const suivantEnCours = useRef(false);
  const masquer = useRef<number | undefined>(undefined);
  const racine = useRef<HTMLDivElement>(null);
  const duree = songe.duree;

  const tirer = (): Plan => {
    if (!file.current.length) {
      const avant = couches[couches.length - 1]?.plan.figure.creatureId;
      let p = programme(songe, figures, Math.random);
      // Un nouveau tour ne recommence pas par le portrait qu'on vient de voir.
      if (p.length > 1 && p[0]!.figure.creatureId === avant) p = [...p.slice(1), p[0]!];
      file.current = p;
    }
    return file.current.shift()!;
  };

  const suivant = async () => {
    if (suivantEnCours.current) return;
    suivantEnCours.current = true;
    ecoule.current = 0;
    let plan = tirer();
    let url = await urlDe(plan.figure.creatureId);
    for (let essai = 0; !url && essai < 5; essai++) {
      plan = tirer();
      url = await urlDe(plan.figure.creatureId);
    }
    suivantEnCours.current = false;
    if (!url) return;
    const r = Math.random;
    const c: Couche = {
      cle: ++compteur.current,
      plan: plan as Couche['plan'],
      url,
      derive: { x0: (r() - 0.5) * 8, y0: (r() - 0.5) * 8, s0: 1.02 + r() * 0.06, x1: (r() - 0.5) * 8, y1: (r() - 0.5) * 8, s1: 1.14 + r() * 0.1 },
    };
    setCouches((l) => {
      // On garde la couche qui s'efface le temps du fondu ; les plus anciennes partent.
      const garde = l.slice(-1);
      for (const x of l.slice(0, -1)) URL.revokeObjectURL(x.url);
      return [...garde, c];
    });
    ecoule.current = 0;
  };

  // L'ouverture, puis le premier tableau.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setOuverture(false);
      void suivant();
    }, 3200);
    return () => window.clearTimeout(t);
  }, []);

  // Le temps qui passe (sauf en pause) ; l'heure se met à jour.
  useEffect(() => {
    const t = window.setInterval(() => {
      setHeure(new Date());
      if (pause || ouverture) return;
      ecoule.current += 0.25;
      if (ecoule.current >= duree) void suivant();
    }, 250);
    return () => window.clearInterval(t);
  }, [pause, ouverture, duree]);

  // L'écran reste allumé ; le plein écran si le téléphone le permet.
  useEffect(() => {
    type Verrou = { release: () => Promise<void> };
    let verrou: Verrou | undefined;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Verrou> } };
    const prendre = () =>
      void nav.wakeLock
        ?.request('screen')
        .then((v) => (verrou = v))
        .catch(() => undefined);
    prendre();
    const vis = () => document.visibilityState === 'visible' && prendre();
    document.addEventListener('visibilitychange', vis);
    try {
      void racine.current?.requestFullscreen?.().catch(() => undefined);
    } catch {
      /* rien */
    }
    const sortiePleinEcran = () => {
      if (!document.fullscreenElement) quitterRef.current();
    };
    document.addEventListener('fullscreenchange', sortiePleinEcran);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      document.removeEventListener('fullscreenchange', sortiePleinEcran);
      void verrou?.release().catch(() => undefined);
    };
  }, []);

  const quitter = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    setCouches((l) => {
      for (const x of l) URL.revokeObjectURL(x.url);
      return [];
    });
    onReveil();
  };
  const quitterRef = useRef(quitter);
  quitterRef.current = quitter;

  const montrer = () => {
    setCommandes(true);
    window.clearTimeout(masquer.current);
    masquer.current = window.setTimeout(() => setCommandes(false), 4000);
  };

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') quitter();
      else if (e.key === ' ') {
        e.preventDefault();
        setPause((p) => !p);
      } else if (e.key === 'ArrowRight') void suivant();
      else montrer();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });

  const derniere = couches[couches.length - 1];
  const mode: Mode = derniere && !ouverture ? PARTICULES[derniere.plan.tableau] : 'poussiere';

  return (
    <div ref={racine} class={`songe${pause ? ' en-pause' : ''}`} style={{ '--duree': `${duree}s` }} onClick={() => (commandes ? setCommandes(false) : montrer())}>
      {couches.map((c) => (
        <CoucheSonge key={c.cle} c={c} sortie={c !== derniere} legende={songe.legende} />
      ))}
      {songe.particules > 0 && <Particules mode={mode} intensite={songe.particules} pause={pause} />}
      {ouverture && (
        <div class="songe-ouverture">
          <p class="songe-orne">✦</p>
          <p class="songe-titre">{songe.nom}</p>
          <p class="songe-sous-titre">
            {retenues(songe, figures).length} portraits · touche l’écran pour te réveiller
          </p>
        </div>
      )}
      {songe.horloge && <p class="songe-heure">{heure.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>}
      {commandes && (
        <div class="songe-commandes" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setPause((p) => !p)}>{pause ? '▶ Reprendre' : '❚❚ Pause'}</button>
          <button
            onClick={() => {
              void suivant();
              montrer();
            }}
          >
            ⏭ Suivant
          </button>
          <button onClick={quitter}>✕ Se réveiller</button>
        </div>
      )}
    </div>
  );
}

/** Un tableau : le fond flouté, le portrait dans son effet, et sa légende. */
function CoucheSonge({ c, sortie, legende }: { c: Couche; sortie: boolean; legende: Legende }) {
  const t = c.plan.tableau;
  const f = c.plan.figure;
  const d = c.derive;
  const vars = {
    '--img': `url("${c.url}")`,
    '--x0': `${d.x0}%`,
    '--y0': `${d.y0}%`,
    '--s0': String(d.s0),
    '--x1': `${d.x1}%`,
    '--y1': `${d.y1}%`,
    '--s1': String(d.s1),
  };
  return (
    <div class={`songe-couche sg-${t}${sortie ? ' sortie' : ''}`} style={vars}>
      <div class="sg-fond" />
      {t === 'derive' && <img class="sg-portrait" src={c.url} alt="" />}
      {t === 'braises' && <img class="sg-portrait" src={c.url} alt="" />}
      {t === 'brume' && (
        <>
          <img class="sg-portrait" src={c.url} alt="" />
          <div class="sg-nappe b1" />
          <div class="sg-nappe b2" />
          <div class="sg-nappe b3" />
        </>
      )}
      {t === 'vitrail' && (
        <div class="sg-lames">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} style={{ '--i': String(i) }} />
          ))}
        </div>
      )}
      {t === 'phosphore' && (
        <div class="sg-ecran">
          <img class="sg-portrait" src={c.url} alt="" />
          <div class="sg-balayage" />
        </div>
      )}
      {t === 'astres' && (
        <div class="sg-medaillon">
          <div class="sg-anneau" />
          <img class="sg-portrait" src={c.url} alt="" />
        </div>
      )}
      <div class="sg-vignette" />
      {legende !== 'aucune' && (
        <div class={`sg-legende${t === 'phosphore' ? ' terminal' : ''}`}>
          <p class={`sg-nom rang-${f.categorie}`} aria-label={f.nom}>
            {t === 'phosphore'
              ? `> ${f.nom.toUpperCase()}`
              : [...f.nom].map((ch, i) => (
                  <span key={i} style={{ '--l': String(i) }}>
                    {ch}
                  </span>
                ))}
          </p>
          {legende === 'complete' && (
            <p class="sg-detail">
              FP {libelleFp(f.fp as Fp)} · {f.type}
              {f.universNom ? ` · ${f.universNom}` : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- les particules

type Mode = 'poussiere' | 'braises' | 'etoiles' | 'aucune';

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vie: number;
  phase: number;
}

/** Poussière d'or, braises qui montent, étoiles qui scintillent (et parfois une filante). */
function Particules({ mode, intensite, pause }: { mode: Mode; intensite: number; pause: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const etat = useRef({ mode, pause });
  etat.current = { mode, pause };
  useEffect(() => {
    const cv = toile.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    const taille = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    taille();
    window.addEventListener('resize', taille);
    const r = Math.random;
    const nb = [0, 35, 70, 120][intensite]!;
    const neuf = (m: Mode, partout: boolean): Grain => {
      if (m === 'braises') return { x: r() * W, y: partout ? r() * H : H + 10, vx: (r() - 0.5) * 0.3, vy: -(0.4 + r() * 1.1), r: 0.8 + r() * 2.2, vie: r(), phase: r() * 6.28 };
      if (m === 'etoiles') return { x: r() * W, y: r() * H, vx: 0, vy: 0, r: 0.3 + r() * 1.3, vie: r(), phase: r() * 6.28 };
      return { x: r() * W, y: partout ? r() * H : -10, vx: (r() - 0.5) * 0.15, vy: 0.05 + r() * 0.25, r: 0.5 + r() * 1.8, vie: r(), phase: r() * 6.28 };
    };
    let courant: Mode = etat.current.mode;
    let grains = Array.from({ length: courant === 'aucune' ? 0 : nb }, () => neuf(courant, true));
    let filante: { x: number; y: number; t: number } | undefined;
    let image = 0;
    let t = 0;
    const tour = () => {
      image = requestAnimationFrame(tour);
      const { mode: m, pause: p } = etat.current;
      if (m !== courant) {
        courant = m;
        grains = Array.from({ length: m === 'aucune' ? 0 : nb }, () => neuf(m, true));
      }
      if (p) return;
      t += 1 / 60;
      ctx.clearRect(0, 0, W, H);
      for (const g of grains) {
        if (!calme) {
          g.x += g.vx + (m === 'braises' ? Math.sin(t * 2 + g.phase) * 0.35 : Math.sin(t * 0.5 + g.phase) * 0.12);
          g.y += g.vy;
        }
        if (m === 'braises') {
          g.vie += 0.004;
          if (g.y < -20 || g.vie > 1.6) Object.assign(g, neuf(m, false), { vie: 0 });
          const a = Math.max(0, 1 - g.vie / 1.6) * (0.6 + 0.4 * Math.sin(t * 9 + g.phase));
          const grad = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r * 4);
          grad.addColorStop(0, `rgba(255, 214, 120, ${a})`);
          grad.addColorStop(0.35, `rgba(255, 120, 40, ${a * 0.7})`);
          grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r * 4, 0, 6.283);
          ctx.fill();
        } else if (m === 'etoiles') {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + g.vie) + g.phase));
          ctx.fillStyle = `rgba(230, 236, 255, ${a})`;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, 6.283);
          ctx.fill();
        } else {
          if (g.y > H + 10 || g.x < -10 || g.x > W + 10) Object.assign(g, neuf(m, false));
          const a = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.3 + g.phase));
          ctx.fillStyle = `rgba(240, 205, 120, ${a})`;
          ctx.beginPath();
          ctx.arc(g.x, g.y, g.r, 0, 6.283);
          ctx.fill();
        }
      }
      // Une étoile filante, de temps en temps.
      if (m === 'etoiles' && !calme) {
        if (!filante && r() < 0.003) filante = { x: r() * W * 0.7, y: r() * H * 0.4, t: 0 };
        if (filante) {
          filante.t += 1;
          const x = filante.x + filante.t * 7;
          const y = filante.y + filante.t * 3;
          const grad = ctx.createLinearGradient(x - 70, y - 30, x, y);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(1, `rgba(255,255,255,${Math.max(0, 0.9 - filante.t / 50)})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x - 70, y - 30);
          ctx.lineTo(x, y);
          ctx.stroke();
          if (filante.t > 45) filante = undefined;
        }
      }
    };
    tour();
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', taille);
    };
  }, [intensite]);
  return <canvas ref={toile} class="songe-particules" aria-hidden="true" />;
}
