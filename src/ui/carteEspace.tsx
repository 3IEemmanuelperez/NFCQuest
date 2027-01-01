import { DUREES_SAUT_GALACTIQUE, GALACTIQUE, GALAXIE_NOUVELLE, nomDeGalaxie } from '../domaine/galaxie';
import { dureeLisible } from '../domaine/voyageLibre';
// 6.103 : l'espace infini d'un donjon Espace : la fenêtre du saut (sa durée, en temps réel), la carte de l'espace
// (les systèmes visités, reliés par nos sauts ; toucher un système montre ses planètes), le choix du vaisseau.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t } from '../i18n';
import { base } from '../donnees/base';
import type { Corps, EtatEspace, Systeme, SystemeCarte } from '../domaine/espace';
import { DUREES_SAUT_INFINI, etatPlanete, systemeCourant, systemeInfini } from '../domaine/espaceInfini';
import type { AspectPlanete, MondePlanete } from '../domaine/lieux';
import { Bouton } from './commun';
import { chargerVaisseauxPerso, type VaisseauPerso } from './vaisseauxPerso';

type FabriqueMonde = (h: () => number, base: AspectPlanete) => MondePlanete;

/** Le saut : vers un système nouveau (ou celui de la carte qu'on a choisi), pour 3, 7, 20 ou 30 minutes réelles. */
/** 6.127 : une galaxie connue, proposée au saut galactique. */
export interface GalaxieProposee {
  graine: number;
  systemes: number;
  decouvertes: number;
}

export function SautInfini({
  nom,
  auBord,
  onSauter,
  onRester,
  galaxies,
  ici,
}: {
  nom: string;
  auBord: boolean;
  onSauter: (minutes: number, vers?: string) => void;
  onRester: () => void;
  /** 6.127 : les autres galaxies connues (en vrai voyage) ; absent : pas de saut galactique (donjon Espace ordinaire). */
  galaxies?: GalaxieProposee[];
  /** La galaxie où l'on est. */
  ici?: number;
}) {
  const [minutes, setMinutes] = useState<number>(DUREES_SAUT_INFINI[1]);
  // 6.127 : le saut stellaire (un autre système, dans cette galaxie) ou le saut galactique (le grand saut).
  const [sorte, setSorte] = useState<'stellaire' | 'galactique'>('stellaire');
  const [vers, setVers] = useState<string>(GALAXIE_NOUVELLE);
  const galactiquePossible = !!galaxies && !nom;
  const choisirSorte = (x: 'stellaire' | 'galactique') => {
    setSorte(x);
    setMinutes(x === 'galactique' ? DUREES_SAUT_GALACTIQUE[1] : DUREES_SAUT_INFINI[1]);
  };
  const durees: readonly number[] = sorte === 'galactique' ? DUREES_SAUT_GALACTIQUE : DUREES_SAUT_INFINI;
  return (
    <div class="carte hyper-saut">
      {galactiquePossible && (
        <div class="univers-filtre" role="group" aria-label={t('infini.sorteSaut')}>
          <button class={sorte === 'stellaire' ? 'puce actif' : 'puce'} onClick={() => choisirSorte('stellaire')}>
            ✨ {t('infini.sautStellaire')}
          </button>
          <button class={sorte === 'galactique' ? 'puce actif' : 'puce'} onClick={() => choisirSorte('galactique')}>
            🌌 {t('infini.sautGalactique')}
          </button>
        </div>
      )}
      {sorte === 'stellaire' ? (
        <p class="meteo-titre">🌀 {nom ? t('infini.questionRetour', { nom }) : auBord ? t('infini.questionBord') : t('infini.question')}</p>
      ) : (
        <>
          <p class="meteo-titre">🌌 {t('infini.questionGalaxie', { ici: nomDeGalaxie(ici ?? 0) })}</p>
          <div class="liste-galaxies">
            <button class={vers === GALAXIE_NOUVELLE ? 'puce actif' : 'puce'} onClick={() => setVers(GALAXIE_NOUVELLE)}>
              ❔ {t('infini.galaxieInconnue')}
            </button>
            {galaxies!.map((g) => (
              <button key={g.graine} class={vers === `${GALACTIQUE}${g.graine}` ? 'puce actif' : 'puce'} onClick={() => setVers(`${GALACTIQUE}${g.graine}`)}>
                🌌 {t('infini.galaxieConnue', { nom: nomDeGalaxie(g.graine), s: g.systemes, d: g.decouvertes })}
              </button>
            ))}
          </div>
          <p class="contexte">{t(vers === GALAXIE_NOUVELLE ? 'infini.grandSaut' : 'infini.retourGalaxie')}</p>
        </>
      )}
      <p class="contexte">{t('infini.combien')}</p>
      <div class="univers-filtre">
        {durees.map((m) => (
          <button key={m} class={m === minutes ? 'puce actif' : 'puce'} onClick={() => setMinutes(m)}>
            {m >= 60 ? dureeLisible(m * 60) : t('infini.minutes', { n: m })}
          </button>
        ))}
      </div>
      <div class="rangee">
        <Bouton onClick={() => onSauter(minutes, sorte === 'galactique' ? vers : undefined)}>{sorte === 'galactique' ? '🌌' : '🌀'} {t('infini.sauter')}</Bouton>
        <Bouton discret onClick={onRester}>
          {t('infini.rester')}
        </Bouton>
      </div>
    </div>
  );
}

/** Les vaisseaux qu'on peut prendre : ceux d'origine, puis les siens (du Garage, avec un modèle 3D). */
export const VAISSEAUX_ORIGINE = ['questerprise', 'etoiles', 'ombres'] as const;
const NOM_ORIGINE = { questerprise: 'zep.versionQuesterprise', etoiles: 'zep.versionEtoiles', ombres: 'zep.versionOmbres' } as const;
export const nomVaisseauOrigine = (s: string) => t(NOM_ORIGINE[(s in NOM_ORIGINE ? s : 'questerprise') as keyof typeof NOM_ORIGINE]);

/** Choisir un vaisseau (à la création d'un donjon Espace, ou à quai). La valeur : le style d'origine, ou l'id du sien. */
export function ListeVaisseaux({ actuel, onChoisir }: { actuel: string; onChoisir: (style: string, perso?: string) => void }) {
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base).then(setPersos);
  }, []);
  return (
    <div class="univers-filtre">
      {VAISSEAUX_ORIGINE.map((s) => (
        <button key={s} class={actuel === s ? 'puce actif' : 'puce'} onClick={() => onChoisir(s)}>
          🚀 {nomVaisseauOrigine(s)}
        </button>
      ))}
      {persos.map((p) => (
        <button key={p.id} class={actuel === p.id ? 'puce actif' : 'puce'} onClick={() => onChoisir('questerprise', p.id)}>
          🛸 {p.nom}
        </button>
      ))}
    </div>
  );
}

export function ChoixVaisseauEspace({ actuel, onChoisir, onFermer }: { actuel: string; onChoisir: (style: string, perso?: string) => void; onFermer: () => void }) {
  return (
    <div class="carte">
      <p class="meteo-titre">🚀 {t('infini.changerVaisseau')}</p>
      <ListeVaisseaux actuel={actuel} onChoisir={onChoisir} />
      <Bouton discret onClick={onFermer}>
        {t('espace.plusTard')}
      </Bouton>
    </div>
  );
}

/** Les deux niveaux de la carte : les systèmes (reliés par nos sauts), et un système vu de haut. */
export type NiveauCarte = 'systemes' | 'systeme';

/** La couleur d'un astre sur la carte : sa terre, ses bandes ; gris pour une lune. */
const couleurCorps = (c: Corps) => {
  const P = c.monde.palette;
  const k = c.sorte === 'gazeuse' ? (P.bandes?.[0] ?? P.terres[1]) : c.sorte === 'lune' ? ([170, 170, 170] as const) : P.niveau > 0.55 ? P.creux[1] : P.terres[1];
  return `rgb(${k.join(',')})`;
};

/**
 * 6.121.1 : un système vu de haut : l'étoile au centre, les orbites, chaque planète à sa place (et ses lunes autour) ;
 * un « ? » pour celles qu'on n'a pas encore découvertes ; nous, si l'on est dans ce système. Toucher une planète du
 * système où l'on est : on met le cap dessus.
 */
function VueSysteme({ sys, etat, ici, onViser }: { sys: Systeme; etat: EtatEspace; ici: boolean; onViser?: (id: string) => void }) {
  const W = 340;
  const H = 340;
  const planetes = sys.corps.filter((c) => !c.parent);
  const ds = planetes.map((c) => Math.hypot(c.pos[0], c.pos[2]));
  const dmin = Math.min(...ds);
  const dmax = Math.max(...ds, dmin + 1);
  // Les orbites régulièrement espacées, de la plus proche de l'étoile à la plus lointaine (au-delà : nous, au loin).
  const R = (d: number) => 46 + ((d - dmin) / (dmax - dmin)) * (W / 2 - 80);
  const P = (p: readonly [number, number, number]) => {
    const d = Math.hypot(p[0], p[2]);
    const a = Math.atan2(p[2], p[0]);
    return [W / 2 + Math.cos(a) * R(d), H / 2 + Math.sin(a) * R(d)] as const;
  };
  const nous = ici ? P(etat.pos) : undefined;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="carte-espace-svg" role="img" aria-label={t('infini.vueSystemeAria', { n: planetes.length })}>
      <rect x="0" y="0" width={W} height={H} fill="#05060f" rx="8" />
      {planetes.map((c) => (
        <circle key={`o${c.id}`} cx={W / 2} cy={H / 2} r={R(Math.hypot(c.pos[0], c.pos[2]))} fill="none" stroke="#26304f" stroke-width="0.8" />
      ))}
      <circle cx={W / 2} cy={H / 2} r={9} fill={`rgb(${sys.etoile.couleur.join(',')})`} />
      <circle cx={W / 2} cy={H / 2} r={15} fill={`rgba(${sys.etoile.couleur.join(',')},0.18)`} />
      {sys.stations.map((st) => {
        const [x, y] = P(st.pos);
        return <rect key={st.id} x={x - 1.5} y={y - 1.5} width={3} height={3} fill="#8fd" transform={`rotate(45 ${x} ${y})`} opacity="0.55" />;
      })}
      {planetes.map((c, i) => {
        const [x, y] = P(c.pos);
        const e = etatPlanete(etat, c.id);
        const inconnue = e === 'inconnue';
        const r = c.sorte === 'gazeuse' ? 8 : 5.5;
        const lunes = sys.corps.filter((l) => l.parent === c.id);
        const vise = !!onViser && ici;
        return (
          <g key={c.id} onClick={vise ? () => onViser!(c.id) : undefined} style={vise ? 'cursor:pointer' : undefined}>
            <circle cx={x} cy={y} r={18} fill="transparent" />
            {!inconnue && c.anneaux && <ellipse cx={x} cy={y} rx={r * 1.9} ry={r * 0.7} fill="none" stroke={`rgb(${c.anneaux.couleur.join(',')})`} stroke-width="1.3" opacity="0.8" />}
            {inconnue ? (
              <>
                <circle cx={x} cy={y} r={r + 1} fill="#1b2136" stroke="#5a6690" stroke-width="1" />
                <text x={x} y={y + 4} fill="#cfd6ee" font-size="11" font-weight="bold" text-anchor="middle">
                  ?
                </text>
              </>
            ) : (
              <circle cx={x} cy={y} r={r} fill={couleurCorps(c)} />
            )}
            {!inconnue &&
              lunes.map((l, k) => {
                const a = (k / Math.max(1, lunes.length)) * Math.PI * 2 + 0.6;
                return <circle key={l.id} cx={x + Math.cos(a) * (r + 6)} cy={y + Math.sin(a) * (r + 6)} r={1.8} fill="#aaa" />;
              })}
            {e === 'posee' && (
              <text x={x + r + 3} y={y - r} font-size="9">
                🛬
              </text>
            )}
            {!inconnue && (
              <text x={x} y={i % 2 ? y - r - 5 : y + r + 12} fill="#cfd6ee" font-size="9.5" text-anchor="middle">
                {`${c.maison ? '🏠 ' : ''}${c.nom}`}
              </text>
            )}
          </g>
        );
      })}
      {nous && (
        <g pointer-events="none">
          <polygon points={`${nous[0]},${nous[1] - 7} ${nous[0] + 5},${nous[1] + 5} ${nous[0] - 5},${nous[1] + 5}`} fill="#9fe" transform={`rotate(${((etat.cap + Math.PI / 2) * 180) / Math.PI} ${nous[0]} ${nous[1]})`} />
          <text x={nous[0]} y={nous[1] - 10} fill="#9fe" font-size="9" text-anchor="middle">
            {t('infini.nous')}
          </text>
        </g>
      )}
    </svg>
  );
}

/**
 * La carte de l'espace, à deux niveaux. Les systèmes, nos sauts entre eux (un système touché devient le système
 * choisi) ; puis (6.121.1) le système choisi vu de haut, chaque planète à sa place, « ? » pour les inconnues.
 */
export function CarteEspace({
  etat,
  monde,
  niveau,
  onNiveau,
  onRetour,
  onViser,
  onFermer,
}: {
  etat: EtatEspace;
  monde: FabriqueMonde;
  niveau: NiveauCarte;
  onNiveau: (n: NiveauCarte) => void;
  onRetour: (s: SystemeCarte) => void;
  onViser: (id: string) => void;
  onFermer: () => void;
}) {
  const inf = etat.infini!;
  const ici = systemeCourant(inf);
  const [choisi, setChoisi] = useState<SystemeCarte>(ici);
  const sys = useMemo(() => systemeInfini(choisi, monde), [choisi.id]);
  // Le cadre : tous les systèmes, avec une marge.
  const xs = inf.systemes.map((s) => s.x);
  const ys = inf.systemes.map((s) => s.y);
  const x0 = Math.min(...xs) - 0.8;
  const x1 = Math.max(...xs) + 0.8;
  const y0 = Math.min(...ys) - 0.8;
  const y1 = Math.max(...ys) + 0.8;
  const W = 340;
  const k = Math.min(W / (x1 - x0), 260 / (y1 - y0), 90);
  const Hc = Math.max(160, (y1 - y0) * k);
  const X = (x: number) => (x - x0) * k + (W - (x1 - x0) * k) / 2;
  const Y = (y: number) => (y - y0) * k + (Hc - (y1 - y0) * k) / 2;
  const planetes = sys.corps.filter((c) => !c.parent);
  const connues = planetes.filter((c) => etatPlanete(etat, c.id) !== 'inconnue').length;
  return (
    <div class="carte carte-espace">
      <p class="meteo-titre">🗺 {t(niveau === 'systemes' ? 'infini.carte' : 'infini.carteSysteme', { nom: choisi.nom })}</p>
      <p class="contexte">🌌 {t('infini.galaxieIci', { nom: nomDeGalaxie(etat.graine) })}</p>
      <div class="univers-filtre" role="group" aria-label={t('infini.niveauAria')}>
        <button class={niveau === 'systemes' ? 'puce actif' : 'puce'} onClick={() => onNiveau('systemes')}>
          🌌 {t('infini.vueSystemes')}
        </button>
        <button class={niveau === 'systeme' ? 'puce actif' : 'puce'} onClick={() => onNiveau('systeme')}>
          🪐 {t('infini.vueSysteme')}
        </button>
      </div>
      {niveau === 'systemes' ? (
        <svg viewBox={`0 0 ${W} ${Hc}`} class="carte-espace-svg" role="img" aria-label={t('infini.carteAria', { n: inf.systemes.length })}>
          <rect x="0" y="0" width={W} height={Hc} fill="#05060f" rx="8" />
          {inf.systemes.map((s) => {
            const d = s.depuis ? inf.systemes.find((x) => x.id === s.depuis) : undefined;
            return d ? <line key={`l${s.id}`} x1={X(d.x)} y1={Y(d.y)} x2={X(s.x)} y2={Y(s.y)} stroke="#4a5a8a" stroke-width="1.2" stroke-dasharray="3 3" /> : null;
          })}
          {inf.systemes.map((s) => (
            <g key={s.id} onClick={() => setChoisi(s)} style="cursor:pointer">
              <circle cx={X(s.x)} cy={Y(s.y)} r={14} fill="transparent" />
              <circle cx={X(s.x)} cy={Y(s.y)} r={s.id === choisi.id ? 6 : 4.5} fill={`rgb(${s.etoile.join(',')})`} />
              {s.id === ici.id && <circle cx={X(s.x)} cy={Y(s.y)} r={9} fill="none" stroke="#9fe" stroke-width="1.3" />}
              <text x={X(s.x)} y={Y(s.y) + 17} fill="#cfd6ee" font-size="10" text-anchor="middle">
                {s.nom}
              </text>
            </g>
          ))}
        </svg>
      ) : (
        <VueSysteme sys={sys} etat={etat} ici={choisi.id === ici.id} onViser={onViser} />
      )}
      <p class="meteo-titre">
        ✦ {t('infini.systeme', { nom: choisi.nom })}
        {choisi.id === ici.id ? ` · ${t('infini.ici')}` : ''}
      </p>
      <p class="contexte">
        {t('infini.decouvertes', { n: connues, total: planetes.length })}
        {niveau === 'systeme' && choisi.id === ici.id ? ` · ${t('infini.toucherViser')}` : ''}
      </p>
      <div class="rangee">
        {choisi.id !== ici.id && <Bouton onClick={() => onRetour(choisi)}>🌀 {t('infini.yRetourner')}</Bouton>}
        <Bouton discret onClick={onFermer}>
          {t('infini.fermer')}
        </Bouton>
      </div>
    </div>
  );
}
