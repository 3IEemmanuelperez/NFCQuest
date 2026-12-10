// Le Donjon (3.0) : un dungeon crawler à l'ancienne, en fil de fer vert, comme sur le PicoCalc.
// Une liste de donjons (au hasard, importés en CSV, dessinés), la partie en vue subjective,
// et un petit éditeur. Les rencontres, les coffres et les pièges passent par ce que l'app
// sait déjà faire : le Bestiaire et le Combat, les trouvailles, les dés.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  bouger,
  effacerDonjon,
  enregistrerDonjon,
  evenementSur,
  genererDonjon,
  grilleVide,
  indice,
  lireCsv,
  listerDonjons,
  LIEUX_DONJON,
  marquerFait,
  NOMS_CAPS,
  position,
  noterDonjon,
  nouveauDonjon,
  poserCase,
  relative,
  reposerRencontres,
  tirerPiege,
  versCsv,
  donjonDuLieu,
  type Case,
  type Donjon,
  type Evenement,
  type Geste,
  type Piege,
} from '../domaine/donjon';
import { surpriseRencontre, type Bestiaire, type Creature, type Rencontre, NOMS_DIFFICULTES } from '../domaine/bestiaire';
import { chargerBestiaireComplet, SRD, universDe, type Univers } from '../domaine/univers';
import { niveauxCompagnie } from '../domaine/compagnie';
import { proposerTrouvailles, libelleTrouvaille, type Trouvaille } from '../domaine/trouvailles';
import { ajouterTrouvaille } from '../domaine/jeu';
import { libelleFp, type Fp } from '../domaine/combat';
import { choisir } from '../domaine/hasard';
import { base } from '../donnees/base';
import { lirePortrait } from '../domaine/portraits';
import { Bouton } from './commun';
import { jeterD20, jeterFormule } from './des';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { FicheCreature } from './bestiaire';
import { Pastille } from './creatures';
import { Ico } from './icones';
import { useReglages } from './reglages';
import { FACTEUR_RENCONTRES } from '../domaine/reglages';

// ---------------------------------------------------------------- la vue en fil de fer

const W = 320;
/** La taille apparente d'une case selon sa distance (0 = la case du héros). */
const ECHELLES = [1, 0.56, 0.33, 0.21, 0.14, 0.095];
const PROFONDEUR = ECHELLES.length - 1;
type Rect = { l: number; t: number; r: number; b: number };
const rect = (k: number): Rect => {
  const i = (W / 2) * (1 - ECHELLES[Math.min(k, PROFONDEUR)]!);
  return { l: i, t: i, r: W - i, b: W - i };
};
/** Le rectangle à mi-chemin entre deux profondeurs : le centre d'une case. */
const milieu = (k: number): Rect => {
  const a = rect(k);
  const b = rect(k + 1);
  return { l: (a.l + b.l) / 2, t: (a.t + b.t) / 2, r: (a.r + b.r) / 2, b: (a.b + b.b) / 2 };
};

type Ligne = [number, number, number, number, number?]; // x1 y1 x2 y2 opacité

export function lignesVue(d: Donjon): Ligne[] {
  const L: Ligne[] = [];
  const seg = (x1: number, y1: number, x2: number, y2: number, o = 1) => L.push([x1, y1, x2, y2, o]);
  const fade = (k: number) => Math.max(0.35, 1 - k * 0.16);
  for (let k = 0; k < PROFONDEUR; k++) {
    const a = rect(k);
    const b = rect(k + 1);
    const o = fade(k);
    // Les côtés.
    for (const cote of [-1, 1] as const) {
      const xa = cote < 0 ? a.l : a.r;
      const xb = cote < 0 ? b.l : b.r;
      if (relative(d, k, cote) === '#') {
        seg(xa, a.t, xb, b.t, o);
        seg(xa, a.b, xb, b.b, o);
        seg(xb, b.t, xb, b.b, o);
        if (k === 0) seg(xa, a.t, xa, a.b, o);
      } else {
        // Un passage : on voit le mur du fond du couloir de côté, s'il y en a un.
        if (relative(d, k + 1, cote) === '#' || relative(d, k, cote * 2) === '#') {
          seg(xa, b.t, xb, b.t, o);
          seg(xa, b.b, xb, b.b, o);
          seg(xa, b.t, xa, b.b, o);
          seg(xb, b.t, xb, b.b, o);
        }
        // Le sol du passage.
        seg(xa, a.b, xb, b.b, o * 0.45);
      }
    }
    // Le sol et le plafond, en lignes fines, pour la profondeur.
    seg(b.l, b.b, b.r, b.b, o * 0.45);
    seg(b.l, b.t, b.r, b.t, o * 0.3);
    // Ce qui se trouve dans la case devant (coffre, escalier, piège découvert).
    if (k >= 1) objet(d, k, L, o);
    // Le mur d'en face.
    if (relative(d, k + 1, 0) === '#') {
      seg(b.l, b.t, b.r, b.t, o);
      seg(b.l, b.b, b.r, b.b, o);
      seg(b.l, b.t, b.l, b.b, o);
      seg(b.r, b.t, b.r, b.b, o);
      // Quelques pierres, pour le mur d'à côté.
      if (k <= 1) {
        const h = (b.b - b.t) / 4;
        for (let j = 1; j < 4; j++) seg(b.l, b.t + j * h, b.r, b.t + j * h, o * 0.35);
      }
      return L;
    }
  }
  return L;
}

/** Un coffre, un escalier ou un piège découvert, posé au sol de la case k. */
function objet(d: Donjon, k: number, L: Ligne[], o: number) {
  const c = relative(d, k, 0);
  const cap = d.cap;
  const DX = [0, 1, 0, -1][cap]!;
  const DY = [-1, 0, 1, 0][cap]!;
  const i = indice(d, d.x + DX * k, d.y + DY * k);
  const m = milieu(k);
  const cx = (m.l + m.r) / 2;
  const w = (m.r - m.l) * 0.28;
  const sol = m.b;
  const seg = (x1: number, y1: number, x2: number, y2: number) => L.push([x1, y1, x2, y2, o]);
  if (c === 'C' && !d.faits.includes(i)) {
    const h = w * 0.6;
    seg(cx - w, sol, cx + w, sol);
    seg(cx - w, sol - h, cx + w, sol - h);
    seg(cx - w, sol, cx - w, sol - h);
    seg(cx + w, sol, cx + w, sol - h);
    seg(cx - w, sol - h, cx - w * 0.8, sol - h * 1.5);
    seg(cx + w, sol - h, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.8, sol - h * 1.5, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.15, sol - h * 0.7, cx + w * 0.15, sol - h * 0.7);
  } else if (c === 'S') {
    for (let j = 0; j < 4; j++) {
      const y = sol - (j * w) / 3;
      const r = w * (1.4 - j * 0.25);
      seg(cx - r, y, cx + r, y);
    }
    seg(cx - w * 1.4, sol, cx - w * 0.65, sol - w);
    seg(cx + w * 1.4, sol, cx + w * 0.65, sol - w);
  } else if (c === 'T' && d.faits.includes(i)) {
    seg(cx - w, sol - w * 0.2, cx + w, sol + w * 0.05);
    seg(cx + w, sol - w * 0.2, cx - w, sol + w * 0.05);
  }
}

function VueFilDeFer({ d, alerte }: { d: Donjon; alerte?: boolean }) {
  const lignes = useMemo(() => lignesVue(d), [d.x, d.y, d.cap, d.cases, d.faits.length]);
  return (
    <svg class={alerte ? 'fildefer alerte' : 'fildefer'} viewBox={`0 0 ${W} ${W}`} role="img" aria-label={`Vue du donjon, face au ${NOMS_CAPS[d.cap]}`}>
      <rect x="0.5" y="0.5" width={W - 1} height={W - 1} class="cadre" />
      {lignes.map(([x1, y1, x2, y2, o], n) => (
        <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} opacity={o ?? 1} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- la carte (cases vues)

function Carte({ d }: { d: Donjon }) {
  const c = Math.max(4, Math.min(14, Math.floor(300 / Math.max(d.largeur, d.hauteur))));
  const fleche = ['▲', '▶', '▼', '◀'][d.cap];
  const cases: preact.JSX.Element[] = [];
  for (let y = 0; y < d.hauteur; y++)
    for (let x = 0; x < d.largeur; x++) {
      const i = indice(d, x, y);
      if (d.vues[i] !== '1') continue;
      const k = d.cases[i] as Case;
      const cls = k === '#' ? 'mur' : k === 'S' ? 'escalier' : k === 'C' && !d.faits.includes(i) ? 'coffre' : 'sol';
      cases.push(<rect key={i} x={x * c} y={y * c} width={c} height={c} class={cls} />);
    }
  return (
    <svg class="carte-donjon" viewBox={`0 0 ${d.largeur * c} ${d.hauteur * c}`} role="img" aria-label="Carte des cases déjà vues">
      {cases}
      <text x={d.x * c + c / 2} y={d.y * c + c * 0.8} class="heros" font-size={c}>
        {fleche}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------- la partie

const NOMS_ORIGINES = { hasard: 'au hasard', csv: 'importé', dessin: 'dessiné' } as const;
const NOMS_DONJONS = ['La crypte oubliée', 'Les galeries du roi nain', 'Le terrier des ombres', 'Les catacombes', 'La mine abandonnée', 'Le temple englouti', 'Les oubliettes', 'Le dédale de givre', 'La tanière du ver', 'Les caves du baron'];

type Etat =
  | { type: 'rien' }
  | { type: 'rencontre'; r: Rencontre }
  | { type: 'coffre'; i: number; choix?: Trouvaille[] }
  | { type: 'piege'; i: number; p: Piege }
  | { type: 'escalier' };

function Partie({ initial, onSortir }: { initial: Donjon; onSortir: () => void }) {
  const [d, setD] = useState(initial);
  const reg = useReglages();
  const [etat, setEtat] = useState<Etat>({ type: 'rien' });
  const [carte, setCarte] = useState(false);
  const [fiche, setFiche] = useState<Creature>();
  const [message, setMessage] = useState<string>();
  const [b, setB] = useState<Bestiaire & { univers: Univers[] }>();
  const [niveaux, setNiveaux] = useState<number[]>([1]);
  const touche = useRef<{ x: number; y: number } | undefined>(undefined);

  useEffect(() => {
    void chargerBestiaireComplet(base).then(setB);
    void niveauxCompagnie(base).then((n) => setNiveaux(n.length ? n : [1]));
  }, []);
  useEffect(() => {
    void enregistrerDonjon(base, d);
  }, [d]);

  const niveau = Math.max(...niveaux);
  const bloque = etat.type !== 'rien';

  const declencher = (x: Donjon, e: Evenement | undefined) => {
    if (!e) return;
    if (e.type === 'coffre') setEtat({ type: 'coffre', i: e.i });
    else if (e.type === 'escalier') setEtat({ type: 'escalier' });
    else if (e.type === 'piege') {
      setEtat({ type: 'piege', i: e.i, p: tirerPiege(niveau, x.etage, Math.random) });
      setD(marquerFait(x, e.i));
    } else if (e.type === 'rencontre' && b) {
      const r = rencontre(b, x, niveaux);
      setD(reposerRencontres(x));
      if (r) {
        setEtat({ type: 'rencontre', r });
        void noterDonjon(base, `Donjon « ${x.nom} » : ${r.nombre > 1 ? `${r.nombre} × ` : ''}${r.creature.nom} surgit.`);
      }
    }
  };

  const geste = (g: Geste) => {
    if (bloque) return;
    setMessage(undefined);
    const r = bouger(d, g);
    setD(r.d);
    if (r.deplace) declencher(r.d, evenementSur(r.d, Math.random, FACTEUR_RENCONTRES[reg.donjonRencontres]));
    else if (g === 'avancer' || g === 'reculer') setMessage('Un mur.');
  };

  // Le clavier : flèches ou ZQSD / WASD, A et E pour pivoter.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement | null)?.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      const g: Geste | undefined =
        k === 'arrowup' || k === 'z' || k === 'w' ? 'avancer' : k === 'arrowdown' || k === 's' ? 'reculer' : k === 'arrowleft' || k === 'q' || k === 'a' ? 'gauche' : k === 'arrowright' || k === 'd' || k === 'e' ? 'droite' : undefined;
      if (g) {
        e.preventDefault();
        geste(g);
      } else if (k === 'm') setCarte((c) => !c);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });

  // Glisser du doigt sur la vue : haut avance, bas recule, côtés pivotent.
  const debut = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) touche.current = { x: t.clientX, y: t.clientY };
  };
  const fin = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    const a = touche.current;
    touche.current = undefined;
    if (!t || !a) return;
    const dx = t.clientX - a.x;
    const dy = t.clientY - a.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    geste(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy < 0 ? 'avancer' : 'reculer');
  };

  if (fiche) return <FicheCreature c={fiche} onRetour={() => setFiche(undefined)} retour="Retour au donjon" />;

  const descendre = () => {
    const x = nouveauDonjon(genererDonjon(d.etage + 1, Math.random), d.nom, 'hasard', {
      etage: d.etage + 1,
      ...(d.universId ? { universId: d.universId } : {}),
      ...(d.lieuId ? { lieuId: d.lieuId } : {}),
    });
    setD({ ...x, id: d.id, creeLe: d.creeLe });
    setEtat({ type: 'rien' });
    void noterDonjon(base, `Donjon « ${d.nom} » : on descend à l’étage ${d.etage + 1}.`, 'lieu');
  };

  return (
    <section class="ecran donjon">
      <h1>{d.nom}</h1>
      <p class="contexte">
        Étage {d.etage}
        {reg.donjonPosition ? '' : ` · face au ${NOMS_CAPS[d.cap]}`}
        {b && d.universId && d.universId !== SRD.id ? ` · ${b.univers.find((u) => u.id === d.universId)?.nom ?? ''}` : ''}
      </p>
      <div class="cadre-vue" onTouchStart={debut} onTouchEnd={fin}>
        {carte ? <Carte d={d} /> : <VueFilDeFer d={d} alerte={etat.type === 'rencontre' || etat.type === 'piege'} />}
        {reg.donjonPosition && <p class="hud-donjon">{position(d)}</p>}
        {etat.type === 'rencontre' && !carte && <Adversaire r={etat.r} />}
        {message && <p class="message-donjon">{message}</p>}
      </div>

      {etat.type === 'rien' && (
        <div class="croix-donjon" aria-label="Se déplacer">
          <button class="pas" aria-label="Pas à gauche" onClick={() => geste('pas-gauche')}>
            ⇤
          </button>
          <button aria-label="Avancer" onClick={() => geste('avancer')}>
            ▲
          </button>
          <button class="pas" aria-label="Pas à droite" onClick={() => geste('pas-droite')}>
            ⇥
          </button>
          <button aria-label="Pivoter à gauche" onClick={() => geste('gauche')}>
            ↶
          </button>
          <button aria-label="Reculer" onClick={() => geste('reculer')}>
            ▼
          </button>
          <button aria-label="Pivoter à droite" onClick={() => geste('droite')}>
            ↷
          </button>
        </div>
      )}

      {etat.type === 'rencontre' && (
        <div class="carte rencontre-b">
          <p class="presage">{etat.r.signe}</p>
          <p class="meteo-titre">
            {etat.r.nombre > 1 ? `${etat.r.nombre} × ` : ''}
            {etat.r.creature.nom}
          </p>
          <p class="contexte">
            FP {libelleFp(etat.r.creature.fp as Fp)} · {etat.r.xp} PX · difficulté {NOMS_DIFFICULTES[etat.r.difficulte]}
          </p>
          <div class="rangee">
            <Bouton discret onClick={() => setFiche(etat.r.creature)}>
              Voir la fiche
            </Bouton>
            <Bouton
              icone="combat"
              onClick={() => {
                void engagerCreature(etat.r.creature, etat.r.nombre);
                setEtat({ type: 'rien' });
                allerA({ onglet: 'grimoire', haut: 'combat' });
              }}
            >
              Combattre
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                setD(bouger(d, 'reculer').d);
                setEtat({ type: 'rien' });
                setMessage('Tu recules dans l’ombre…');
              }}
            >
              Fuir
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'coffre' && (
        <div class="carte">
          <p class="meteo-titre">Un coffre</p>
          {!etat.choix ? (
            <>
              <p class="presage">{choisir(['Couvert de poussière, cerclé de fer rouillé.', 'Un coffre de chêne, à demi enfoui sous les gravats.', 'Une malle au couvercle orné d’une tête de lion.', 'Un petit coffret de pierre, scellé à la cire.'], () => (etat.i % 97) / 97)}</p>
              <div class="rangee">
                <Bouton onClick={() => setEtat({ ...etat, choix: proposerTrouvailles({ typeLieu: 'souterrain' }, niveau, Math.random, 3) })}>Ouvrir</Bouton>
                <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
                  Le laisser
                </Bouton>
              </div>
            </>
          ) : (
            <>
              <p class="contexte">Tu en gardes une :</p>
              <div class="bloc">
                {etat.choix.map((t) => (
                  <button
                    key={libelleTrouvaille(t)}
                    class="ligne"
                    onClick={async () => {
                      const entree = await noterDonjon(base, `Trouvaille : ${libelleTrouvaille(t)} (donjon « ${d.nom} »)`, 'trouvaille');
                      await ajouterTrouvaille(base, entree, t);
                      setD(marquerFait(d, etat.i));
                      setEtat({ type: 'rien' });
                      setMessage(`Gardé : ${libelleTrouvaille(t)}.`);
                    }}
                  >
                    <span class="ligne-texte">
                      <span class="ligne-resume">{libelleTrouvaille(t)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {etat.type === 'piege' && (
        <div class="carte">
          <p class="meteo-titre">Piège : {etat.p.nom}</p>
          <p class="presage">{etat.p.texte}</p>
          <p>
            Jet de sauvegarde de {etat.p.carac} DD {etat.p.dd} ; sinon {etat.p.degats} dégâts {etat.p.type}, la moitié en cas de réussite.
          </p>
          <div class="rangee">
            <Bouton icone="des" onClick={() => jeterD20(`JS ${etat.p.carac} DD ${etat.p.dd}`, 0)}>
              Le jet
            </Bouton>
            <Bouton icone="des" onClick={() => jeterFormule(`${etat.p.nom} : dégâts ${etat.p.type}`, etat.p.degats)}>
              Les dégâts
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                void noterDonjon(base, `Donjon « ${d.nom} » : ${etat.p.nom} (JS ${etat.p.carac} DD ${etat.p.dd}).`);
                setEtat({ type: 'rien' });
              }}
            >
              Continuer
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'escalier' && (
        <div class="carte">
          <p class="meteo-titre">Un escalier</p>
          <p class="presage">Des marches usées s’enfoncent dans le noir. Un souffle froid remonte d’en bas.</p>
          <div class="rangee">
            <Bouton onClick={descendre}>Descendre (étage {d.etage + 1})</Bouton>
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              Rester ici
            </Bouton>
          </div>
        </div>
      )}

      <div class="rangee">
        <Bouton discret icone="carte" onClick={() => setCarte((c) => !c)}>
          {carte ? 'La vue' : 'La carte'}
        </Bouton>
        <Bouton discret icone="retour" onClick={onSortir}>
          Remonter
        </Bouton>
      </div>
    </section>
  );
}

/** L'adversaire, au fond du couloir : son portrait s'il en a un, sinon son nom en lettres vertes. */
function Adversaire({ r }: { r: Rencontre }) {
  const [lien, setLien] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    void lirePortrait(base, r.creature.id).then((p) => {
      if (!p) return;
      u = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
      setLien(u);
    });
    return () => u && URL.revokeObjectURL(u);
  }, [r.creature.id]);
  return (
    <div class="adversaire" aria-hidden="true">
      {lien && <img src={lien} alt="" />}
      <span>
        {r.nombre > 1 ? `${r.nombre} × ` : ''}
        {r.creature.nom.toUpperCase()}
      </span>
    </div>
  );
}

/** Une rencontre à la mesure de la Compagnie : les habitants des souterrains, ou ceux d'un univers. */
function rencontre(b: Bestiaire & { univers: Univers[] }, d: Donjon, niveaux: number[]): Rencontre | undefined {
  if (d.universId && d.universId !== SRD.id) {
    const creatures = b.creatures.filter((c) => universDe(c) === d.universId);
    if (creatures.length) return surpriseRencontre({ ...b, creatures, parId: new Map(creatures.map((c) => [c.id, c])) }, { niveaux }, Math.random);
  }
  return surpriseRencontre(b, { typeLieu: 'souterrain', niveaux }, Math.random);
}

// ---------------------------------------------------------------- l'éditeur

const PINCEAUX: { c: Case; nom: string }[] = [
  { c: '#', nom: 'Mur' },
  { c: '.', nom: 'Couloir' },
  { c: 'C', nom: 'Coffre' },
  { c: 'T', nom: 'Piège' },
  { c: 'S', nom: 'Escalier' },
  { c: 'D', nom: 'Départ' },
];

function Editeur({ initial, onFini }: { initial: Donjon; onFini: (d?: Donjon) => void }) {
  const [d, setD] = useState(initial);
  const [pinceau, setPinceau] = useState<Case>('#');
  const peint = useRef(false);
  const c = Math.max(10, Math.min(24, Math.floor(340 / d.largeur)));
  const poser = (x: number, y: number) => setD((v) => ({ ...v, cases: poserCase(v, x, y, pinceau) }));
  const sous = (e: PointerEvent) => {
    const svg = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = Math.floor(((e.clientX - svg.left) / svg.width) * d.largeur);
    const y = Math.floor(((e.clientY - svg.top) / svg.height) * d.hauteur);
    poser(x, y);
  };
  return (
    <section class="ecran donjon">
      <h1>Dessiner un donjon</h1>
      <input class="saisie" value={d.nom} aria-label="Nom du donjon" onInput={(e) => setD({ ...d, nom: (e.target as HTMLInputElement).value })} />
      <div class="univers-filtre">
        {PINCEAUX.map((p) => (
          <button key={p.c} class={pinceau === p.c ? 'puce actif' : 'puce'} onClick={() => setPinceau(p.c)}>
            {p.nom}
          </button>
        ))}
      </div>
      <p class="contexte">Touche ou glisse sur les cases. Les bords restent des murs ; un seul départ.</p>
      <svg
        class="editeur-donjon"
        viewBox={`0 0 ${d.largeur * c} ${d.hauteur * c}`}
        onPointerDown={(e) => {
          peint.current = true;
          (e.currentTarget as SVGSVGElement).setPointerCapture?.(e.pointerId);
          sous(e);
        }}
        onPointerMove={(e) => peint.current && sous(e)}
        onPointerUp={() => (peint.current = false)}
      >
        {[...d.cases].map((k, i) => (
          <g key={i}>
            <rect x={(i % d.largeur) * c} y={Math.floor(i / d.largeur) * c} width={c} height={c} class={`ed-${{ '#': 'mur', '.': 'sol', C: 'coffre', T: 'piege', S: 'escalier', D: 'depart' }[k as Case]}`} />
            {k !== '#' && k !== '.' && (
              <text x={(i % d.largeur) * c + c / 2} y={Math.floor(i / d.largeur) * c + c * 0.72} font-size={c * 0.6} text-anchor="middle">
                {{ C: '◈', T: '✕', S: '≡', D: '★' }[k as 'C' | 'T' | 'S' | 'D']}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div class="rangee">
        <Bouton
          onClick={() => {
            if (!d.cases.includes('D') && !d.cases.includes('.')) return;
            const x = nouveauDonjon(d, d.nom.trim() || 'Donjon sans nom', d.origine === 'csv' ? 'csv' : 'dessin', { ...(d.universId ? { universId: d.universId } : {}) });
            onFini({ ...x, id: initial.id, creeLe: initial.creeLe });
          }}
        >
          Enregistrer
        </Bouton>
        <Bouton discret onClick={() => onFini()}>
          Annuler
        </Bouton>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- la liste

type Vue = { type: 'liste' } | { type: 'jeu'; d: Donjon } | { type: 'editeur'; d: Donjon };

export function EcranDonjons({ onTermine, lieu }: { onTermine: () => void; lieu?: { id: string; nom: string } }) {
  const [vue, setVue] = useState<Vue>({ type: 'liste' });
  const [liste, setListe] = useState<Donjon[]>();
  const [univers, setUnivers] = useState<Univers[]>([SRD]);
  const [choixUnivers, setChoixUnivers] = useState(SRD.id);
  const [taille, setTaille] = useState(1);
  const [plus, setPlus] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const fichier = useRef<HTMLInputElement>(null);

  const recharger = () => listerDonjons(base).then(setListe);
  useEffect(() => {
    void recharger();
    void chargerBestiaireComplet(base).then((b) => setUnivers([SRD, ...b.univers.filter((u) => u.id !== SRD.id)]));
  }, []);
  // Arrivé par le badge Lieu : le dessous de ce lieu, existant ou neuf.
  useEffect(() => {
    if (!lieu) return;
    void (async () => {
      const deja = await donjonDuLieu(base, lieu.id);
      const d = deja ?? nouveauDonjon(genererDonjon(1, Math.random), `Sous ${lieu.nom}`, 'hasard', { lieuId: lieu.id });
      if (!deja) {
        await enregistrerDonjon(base, d);
        await noterDonjon(base, `Donjon « ${d.nom} » : on descend.`, 'lieu');
      }
      setVue({ type: 'jeu', d });
    })();
  }, [lieu?.id]);

  if (vue.type === 'jeu')
    return (
      <Partie
        key={vue.d.id}
        initial={vue.d}
        onSortir={() => {
          void recharger();
          setVue({ type: 'liste' });
        }}
      />
    );
  if (vue.type === 'editeur')
    return (
      <Editeur
        initial={vue.d}
        onFini={async (d) => {
          if (d) await enregistrerDonjon(base, d);
          await recharger();
          setVue({ type: 'liste' });
        }}
      />
    );

  const creer = async () => {
    const d = nouveauDonjon(genererDonjon(1, Math.random, [15, 23, 31][taille]), choisir(NOMS_DONJONS, Math.random), 'hasard', { universId: choixUnivers });
    await enregistrerDonjon(base, d);
    await noterDonjon(base, `Donjon « ${d.nom} » : on descend.`, 'lieu');
    setVue({ type: 'jeu', d });
  };
  const importer = async (f: File) => {
    try {
      const g = lireCsv(await f.text());
      const d = nouveauDonjon(g, f.name.replace(/\.[^.]+$/, ''), 'csv', { universId: choixUnivers });
      await enregistrerDonjon(base, d);
      setErreur(undefined);
      await recharger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    }
  };
  const exporter = (d: Donjon) => {
    const url = URL.createObjectURL(new Blob([versCsv(d)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${d.nom}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const nomUnivers = (id?: string) => univers.find((u) => u.id === (id ?? SRD.id));

  return (
    <section class="ecran donjon">
      <h1>
        <Ico n="donjon" /> Donjons
      </h1>
      <p class="contexte">En fil de fer, à l’ancienne : on avance case par case. Les monstres, les coffres et les pièges passent par le Bestiaire, le Combat et l’inventaire.</p>

      <p class="champ-titre">Les monstres viennent de</p>
      <div class="univers-filtre">
        {univers.map((u) => (
          <button key={u.id} class={choixUnivers === u.id ? 'puce actif' : 'puce'} onClick={() => setChoixUnivers(u.id)}>
            <Pastille couleur={u.couleur} /> {u.id === SRD.id ? 'les souterrains (SRD)' : u.nom}
          </button>
        ))}
      </div>

      <div class="compte-creatures">
        <span>{liste?.length ?? 0} donjon{(liste?.length ?? 0) > 1 ? 's' : ''}</span>
        <button class={plus ? 'bouton discret actif' : 'bouton'} aria-label="Nouveau donjon" onClick={() => setPlus(!plus)}>
          {plus ? '×' : '+'}
        </button>
      </div>
      {plus && (
        <div class="propositions">
          <div class="proposition">
            <span class="proposition-titre">Au hasard</span>
            <span class="proposition-texte">Un labyrinthe neuf, avec ses salles, ses coffres, ses pièges et un escalier vers l’étage suivant.</span>
            <div class="univers-filtre">
              {['Petit', 'Moyen', 'Grand'].map((t, i) => (
                <button key={t} class={taille === i ? 'puce actif' : 'puce'} onClick={() => setTaille(i)}>
                  {t}
                </button>
              ))}
            </div>
            <Bouton onClick={() => void creer()}>Descendre</Bouton>
          </div>
          <button class="proposition" onClick={() => fichier.current?.click()}>
            <span class="proposition-titre">Un fichier CSV</span>
            <span class="proposition-texte">Le format du PicoCalc : 0 couloir, 1 mur ; en plus, 2 coffre, 3 piège, 4 escalier, 5 départ. Jusqu’à 100 × 100.</span>
          </button>
          <button class="proposition" onClick={() => setVue({ type: 'editeur', d: { ...nouveauDonjon(grilleVide(15, 15), 'Mon donjon', 'dessin'), universId: choixUnivers } })}>
            <span class="proposition-titre">Le dessiner</span>
            <span class="proposition-texte">Une grille de 15 × 15 : touche les cases pour poser murs, couloirs, coffres, pièges et escaliers.</span>
          </button>
          <input ref={fichier} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) void importer(f);
            (e.target as HTMLInputElement).value = '';
          }} />
        </div>
      )}
      {erreur && <p class="carte info">{erreur}</p>}

      <div class="bloc">
        {liste?.map((d) => (
          <div key={d.id} class="ligne-donjon">
            <button class="ligne" onClick={() => setVue({ type: 'jeu', d })}>
              <Pastille couleur={nomUnivers(d.universId)?.couleur ?? SRD.couleur} />
              <span class="ligne-texte">
                <span class="ligne-resume">{d.nom}</span>
                <span class="ligne-joueur">
                  {NOMS_ORIGINES[d.origine]} · {d.largeur} × {d.hauteur} · étage {d.etage}
                  {d.lieuId ? ' · sous un lieu' : ''}
                </span>
              </span>
              <span class="ligne-heure">▶</span>
            </button>
            <div class="rangee">
              {d.origine !== 'hasard' && (
                <Bouton discret icone="modifier" onClick={() => setVue({ type: 'editeur', d })}>
                  Modifier
                </Bouton>
              )}
              <Bouton discret icone="partager" onClick={() => exporter(d)}>
                CSV
              </Bouton>
              <Bouton
                discret
                icone="effacer"
                onClick={async () => {
                  if (!confirm(`Effacer « ${d.nom} » ?`)) return;
                  await effacerDonjon(base, d.id);
                  await recharger();
                }}
              >
                Effacer
              </Bouton>
            </div>
          </div>
        ))}
      </div>
      {liste?.length === 0 && <p class="contexte">Aucun donjon pour l’instant : touche « + ».</p>}
      <Bouton discret icone="retour" onClick={onTermine}>
        Retour
      </Bouton>
    </section>
  );
}

/** Pour le badge Lieu : ce lieu a-t-il un dessous à explorer ? */
export const aUnDessous = (type: string) => (LIEUX_DONJON as readonly string[]).includes(type);
