// 6.28 : l'écran des Statistiques, dans l'onglet des Dés. Une longue page qu'on fait défiler, faite de
// cartes à la manière du widget Météo de l'iPhone : de grands chiffres qui montent, des courbes qui se
// tracent, des barres qui poussent. Pour commencer, une section : les combats.
import { fonctionsEveillees, palier } from '../domaine/apprentissageCiel';
import { CONSTELLATIONS } from '../domaine/cielReel';
import { useCiel } from './ongletCiel';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { moyenne, repartitionD20, type BilanCombat } from '../domaine/chronique';
import { libelleAdversaires, nomIssue, type Combat } from '../domaine/combat';
import { lireEtat } from '../domaine/jeu';
import { lignesHeros, statistiques, type LigneHeros, type Statistiques } from '../domaine/statistiques';
import { base } from '../donnees/base';
import { langue, locale, t, tp } from '../i18n';
import { PageBestiaire } from './statsBestiaire';

const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Un nombre qui monte jusqu'à sa valeur (sauf si le téléphone demande moins d'animations). */
function useCompte(cible: number, duree = 1100): number {
  const [v, setV] = useState(calme() ? cible : 0);
  useEffect(() => {
    if (calme()) return setV(cible);
    let id = 0;
    const t0 = performance.now();
    const pas = (ms: number) => {
      const u = Math.min(1, (ms - t0) / duree);
      setV(cible * (1 - Math.pow(1 - u, 3)));
      if (u < 1) id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [cible]);
  return v;
}

export const nf = (n: number, dec = 0) => n.toLocaleString(locale(), { minimumFractionDigits: dec, maximumFractionDigits: dec });

export function Chiffre({ n, dec = 0 }: { n: number; dec?: number }) {
  return <>{nf(useCompte(n), dec)}</>;
}

// ---------------------------------------------------------------- les petits graphiques

/** Une courbe douce (Catmull-Rom) passant par les points, et son aire dégradée dessous. */
function Courbe({ valeurs, hauteur = 90, couleur = 'chaud', etiquettes }: { valeurs: number[]; hauteur?: number; couleur?: 'chaud' | 'froid'; etiquettes?: string[] }) {
  const W = 320;
  const H = hauteur;
  if (valeurs.length < 2) return null;
  const max = Math.max(1, ...valeurs);
  const pts = valeurs.map((v, i) => [8 + (i * (W - 16)) / (valeurs.length - 1), H - 14 - (v / max) * (H - 30)] as const);
  let d = `M ${pts[0]![0]} ${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
  }
  const id = `g${couleur}${valeurs.length}${Math.round(max)}`;
  const fin = pts.at(-1)!;
  return (
    <svg class="stat-courbe" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">
      <defs>
        <linearGradient id={`${id}l`} x1="0" x2="1">
          <stop offset="0" stop-color={couleur === 'chaud' ? '#f6c35b' : '#f3dcc0'} />
          <stop offset="1" stop-color={couleur === 'chaud' ? '#e8573a' : '#a3653a'} />
        </linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={couleur === 'chaud' ? '#e8873a' : '#c9a27e'} stop-opacity="0.45" />
          <stop offset="1" stop-color={couleur === 'chaud' ? '#e8873a' : '#c9a27e'} stop-opacity="0" />
        </linearGradient>
      </defs>
      <path class="stat-aire" d={`${d} L ${fin[0]} ${H - 14} L ${pts[0]![0]} ${H - 14} Z`} fill={`url(#${id}a)`} />
      <path class="stat-trace" d={d} pathLength={1} fill="none" stroke={`url(#${id}l)`} stroke-width="3" stroke-linecap="round" />
      <circle class="stat-point" cx={fin[0]} cy={fin[1]} r="4.5" />
      {etiquettes?.map((e, i) => (
        <text key={i} x={pts[i]![0]} y={H - 1} text-anchor={i === 0 ? 'start' : i === etiquettes.length - 1 ? 'end' : 'middle'} class="stat-etiquette">
          {e}
        </text>
      ))}
    </svg>
  );
}

/** Des barres qui poussent, l'une après l'autre ; une ligne pointillée pour la moyenne. */
function Barres({ valeurs, etiquettes, marques = [], moy }: { valeurs: number[]; etiquettes?: string[]; marques?: number[]; moy?: number }) {
  const W = 320;
  const H = 110;
  const max = Math.max(1, ...valeurs, moy ?? 0);
  const l = (W - 8) / Math.max(1, valeurs.length);
  const y = (v: number) => H - 18 - (v / max) * (H - 34);
  return (
    <svg class="stat-barres" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">
      <defs>
        <linearGradient id="statBarre" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f6c35b" />
          <stop offset="1" stop-color="#e8573a" />
        </linearGradient>
        <linearGradient id="statBarreFroide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f3dcc0" />
          <stop offset="1" stop-color="#8a7f99" />
        </linearGradient>
      </defs>
      {valeurs.map((v, i) => (
        <g key={i}>
          <rect
            class="stat-barre"
            style={{ animationDelay: `${i * 40}ms` }}
            x={4 + i * l + l * 0.18}
            y={y(v)}
            width={l * 0.64}
            height={Math.max(1.5, H - 18 - y(v))}
            rx={Math.min(5, l * 0.25)}
            fill={marques.includes(i) ? 'url(#statBarreFroide)' : 'url(#statBarre)'}
          />
          {etiquettes?.[i] && (
            <text x={4 + i * l + l / 2} y={H - 4} text-anchor="middle" class="stat-etiquette">
              {etiquettes[i]}
            </text>
          )}
        </g>
      ))}
      {moy !== undefined && moy > 0 && <line class="stat-moyenne" x1="4" x2={W - 4} y1={y(moy)} y2={y(moy)} />}
    </svg>
  );
}

/** Un anneau : une part (de 0 à 1), comme l'indice UV ou l'humidité. */
export function Anneau({ part }: { part: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, part));
  return (
    <svg class="stat-anneau" viewBox="0 0 64 64" role="img">
      <circle cx="32" cy="32" r={r} class="stat-anneau-fond" />
      <circle cx="32" cy="32" r={r} class="stat-anneau-plein" stroke-dasharray={`${c * p} ${c}`} transform="rotate(-90 32 32)" />
    </svg>
  );
}

/** Une jauge en demi-cercle, de `min` à `max`, avec son repère (la moyenne au d20, 10,5 attendu). */
function Jauge({ valeur, min, max, attendu }: { valeur: number; min: number; max: number; attendu?: number }) {
  const angle = (v: number) => Math.PI * (1 - (Math.max(min, Math.min(max, v)) - min) / (max - min));
  const pt = (v: number, r: number) => [60 + Math.cos(angle(v)) * r, 60 - Math.sin(angle(v)) * r] as const;
  const [x, y] = pt(valeur, 46);
  return (
    <svg class="stat-jauge" viewBox="0 0 120 70" role="img">
      <defs>
        <linearGradient id="statJauge" x1="0" x2="1">
          <stop offset="0" stop-color="#8a7f99" />
          <stop offset="0.5" stop-color="#f6c35b" />
          <stop offset="1" stop-color="#e8573a" />
        </linearGradient>
      </defs>
      <path d="M 14 60 A 46 46 0 0 1 106 60" fill="none" stroke="url(#statJauge)" stroke-width="7" stroke-linecap="round" />
      {attendu !== undefined && (() => {
        const [a1, b1] = pt(attendu, 38);
        const [a2, b2] = pt(attendu, 54);
        return <line x1={a1} y1={b1} x2={a2} y2={b2} class="stat-attendu" />;
      })()}
      <circle cx={x} cy={y} r="6.5" class="stat-repere" />
    </svg>
  );
}

// ---------------------------------------------------------------- les cartes

export function Carte({ icone, titre, large = true, children }: { icone: string; titre: string; large?: boolean; children: preact.ComponentChildren }) {
  return (
    <section class={large ? 'stat-carte large' : 'stat-carte'}>
      <h3 class="stat-titre">
        <span aria-hidden="true">{icone}</span> {titre}
      </h3>
      {children}
    </section>
  );
}

export function Rien({ texte }: { texte: string }) {
  return <p class="stat-rien">{texte}</p>;
}

/** Le dernier combat, round après round, comme les prévisions heure par heure. */
function DernierCombat({ c }: { c: Combat }) {
  const b = c.bilan;
  const duree = b ? Math.max(1, Math.round((b.fin - b.debut) / 60000)) : undefined;
  return (
    <Carte icone="⚔" titre={t('stats.dernier')}>
      <p class="stat-phrase">
        {libelleAdversaires(c.adversaires) || t('stats.inconnus')} · {nomIssue(c.issue)}
        {c.rounds ? ` · ${tp('stats.rounds', c.rounds)}` : ''}
        {duree ? ` · ${t('stats.minutes', { n: duree })}` : ''}
      </p>
      {b && b.parRound.length ? (
        <div class="stat-heures">
          {b.parRound.map((r) => (
            <div key={r.round} class="stat-heure">
              <span class="stat-heure-nom">{r.round > 0 ? t('stats.r', { n: r.round }) : t('stats.avant')}</span>
              <span class="stat-heure-icone" aria-hidden="true">
                {r.nous > r.eux ? '⚔' : r.eux > 0 ? '🛡' : '·'}
              </span>
              <span class="stat-heure-chaud">{r.nous}</span>
              <span class="stat-heure-froid">{r.eux}</span>
            </div>
          ))}
        </div>
      ) : (
        <Rien texte={t('stats.sansChronique')} />
      )}
      {b && b.parRound.length > 0 && <p class="stat-legende">{t('stats.legendeRounds')}</p>}
    </Carte>
  );
}

/** Les PV perdus par la Compagnie au fil des rounds du dernier combat : la courbe. */
function CourbePv({ b }: { b: BilanCombat }) {
  if (b.pvCompagnie.length < 2) return null;
  const total = b.pvCompagnie.at(-1)!;
  return (
    <Carte icone="♥" titre={t('stats.pvCompagnie')}>
      <p class="stat-grand">
        <Chiffre n={total} /> <small>{t('stats.pv')}</small>
      </p>
      <Courbe valeurs={b.pvCompagnie} couleur="froid" etiquettes={b.pvCompagnie.map((_, i) => (i === 0 ? t('stats.debut') : t('stats.r', { n: b.parRound[i - 1]?.round ?? i })))} />
    </Carte>
  );
}

/** Les héros, comme les prévisions sur dix jours : infligés à gauche, la barre, subis à droite. */
function Heros({ s }: { s: Statistiques }) {
  const [portee, setPortee] = useState<'dernier' | 'tous'>('dernier');
  const dernierBilan = s.chroniques.at(-1)?.bilan;
  const lignes: LigneHeros[] = portee === 'tous' ? s.heros : dernierBilan ? lignesHeros([dernierBilan]) : [];
  const max = Math.max(1, ...lignes.map((l) => Math.max(l.infliges, l.subis)));
  return (
    <Carte icone="◆" titre={t('stats.heros')}>
      <div class="stat-bascule" role="tablist">
        {(['dernier', 'tous'] as const).map((p) => (
          <button key={p} role="tab" aria-selected={portee === p} class={portee === p ? 'actif' : ''} onClick={() => setPortee(p)}>
            {t(p === 'dernier' ? 'stats.porteeDernier' : 'stats.porteeTous')}
          </button>
        ))}
      </div>
      {!lignes.length ? (
        <Rien texte={t('stats.sansChronique')} />
      ) : (
        <ul class="stat-jours" key={portee}>
          {lignes.map((l, i) => (
            <li key={l.nom} style={{ animationDelay: `${i * 70}ms` }}>
              <span class="stat-jour-nom">
                {l.nom}
                {l.critiques ? <small class="stat-crit"> ✦{l.critiques}</small> : null}
              </span>
              <span class="stat-jour-chaud">{l.infliges}</span>
              <span class="stat-jour-barre">
                <span class="stat-jour-in" style={{ width: `${(l.infliges / max) * 100}%` }} />
                <span class="stat-jour-sub" style={{ width: `${(l.subis / max) * 100}%` }} />
              </span>
              <span class="stat-jour-froid">{l.subis}</span>
            </li>
          ))}
        </ul>
      )}
      {lignes.length > 0 && <p class="stat-legende">{t('stats.legendeHeros')}</p>}
    </Carte>
  );
}

/** Le d20 : ses vingt faces, combien de fois chacune. Le 1 en froid, le 20 en chaud. */
function LeD20({ d20 }: { d20: number[] }) {
  const r = repartitionD20(d20);
  return (
    <Carte icone="⚄" titre={t('stats.d20')}>
      {d20.length ? (
        <>
          <p class="stat-phrase">{tp('stats.d20Jets', d20.length)}</p>
          <Barres valeurs={r} etiquettes={r.map((_, i) => (i === 0 || i === 19 || (i + 1) % 5 === 0 ? String(i + 1) : ''))} marques={[0]} moy={d20.length / 20} />
          <p class="stat-legende">{t('stats.legendeD20')}</p>
        </>
      ) : (
        <Rien texte={t('stats.sansChronique')} />
      )}
    </Carte>
  );
}

function Tuiles({ s }: { s: Statistiques }) {
  const dernierBilan = s.chroniques.at(-1)?.bilan;
  const moyD20 = moyenne(s.d20);
  const tauxCrit = s.d20.length ? s.d20.filter((x) => x === 20).length / s.d20.length : 0;
  return (
    <div class="stat-tuiles">
      <Carte icone="✦" titre={t('stats.critiques')} large={false}>
        <div class="stat-tuile-anneau">
          <p class="stat-grand">
            <Chiffre n={s.critiques} />
          </p>
          <Anneau part={tauxCrit / 0.1} />
        </div>
        <p class="stat-petit">{s.d20.length ? t('stats.taux20', { p: nf(tauxCrit * 100, 1) }) : t('stats.aVenir')}</p>
      </Carte>
      <Carte icone="☄" titre={t('stats.plusGrosCoup')} large={false}>
        <p class="stat-grand">{s.plusGrosCoup ? <Chiffre n={s.plusGrosCoup.degats} /> : '—'}</p>
        <p class="stat-petit">{s.plusGrosCoup ? `${s.plusGrosCoup.auteur ?? t('stats.quelquun')} → ${s.plusGrosCoup.cible}` : t('stats.aVenir')}</p>
      </Carte>
      <Carte icone="+" titre={t('stats.bonus')} large={false}>
        <p class="stat-grand">
          <Chiffre n={s.bonusDegats} />
        </p>
        <p class="stat-petit">{s.coups ? t('stats.bonusMoyen', { n: nf(s.bonusDegats / s.coups, 1) }) : t('stats.aVenir')}</p>
      </Carte>
      <Carte icone="◐" titre={t('stats.moyenneD20')} large={false}>
        <p class="stat-grand">{s.d20.length ? <Chiffre n={moyD20} dec={1} /> : '—'}</p>
        <Jauge valeur={s.d20.length ? moyD20 : 10.5} min={1} max={20} attendu={10.5} />
        <p class="stat-petit">{t('stats.attendu')}</p>
      </Carte>
      <Carte icone="⚑" titre={t('stats.victoires')} large={false}>
        <div class="stat-tuile-anneau">
          <p class="stat-grand">
            <Chiffre n={s.combats.length ? (s.victoires / s.combats.length) * 100 : 0} />
            <small>%</small>
          </p>
          <Anneau part={s.combats.length ? s.victoires / s.combats.length : 0} />
        </div>
        <p class="stat-petit">{t('stats.surCombats', { v: s.victoires, n: s.combats.length })}</p>
      </Carte>
      <Carte icone="★" titre={t('stats.xp')} large={false}>
        <p class="stat-grand">
          <Chiffre n={s.xp} />
        </p>
        <p class="stat-petit">{s.combats.length ? t('stats.xpMoyen', { n: nf(s.xp / s.combats.length) }) : ''}</p>
      </Carte>
      <Carte icone="♥" titre={t('stats.soins')} large={false}>
        <p class="stat-grand">
          <Chiffre n={s.soins} />
        </p>
        <p class="stat-petit">{dernierBilan ? t('stats.soinsDernier', { n: dernierBilan.soins }) : t('stats.aVenir')}</p>
      </Carte>
      <Carte icone="⧗" titre={t('stats.duree')} large={false}>
        <p class="stat-grand">
          {s.dureeMoyenne !== undefined ? <Chiffre n={s.dureeMoyenne} /> : '—'} <small>{t('stats.min')}</small>
        </p>
        <p class="stat-petit">{s.rounds.length ? t('stats.roundsMoyen', { n: nf(moyenne(s.rounds), 1) }) : t('stats.aVenir')}</p>
      </Carte>
      <Carte icone="⚔" titre={t('stats.degats')} large={false}>
        <p class="stat-grand">
          <Chiffre n={s.degatsNous} />
        </p>
        <p class="stat-petit">{t('stats.degatsSubis', { n: s.degatsEux })}</p>
      </Carte>
      <Carte icone="◎" titre={t('stats.precision')} large={false}>
        <div class="stat-tuile-anneau">
          <p class="stat-grand">
            <Chiffre n={s.touches + s.rates ? (s.touches / (s.touches + s.rates)) * 100 : 0} />
            <small>%</small>
          </p>
          <Anneau part={s.touches + s.rates ? s.touches / (s.touches + s.rates) : 0} />
        </div>
        <p class="stat-petit">{s.touches + s.rates ? t('stats.touches', { t: s.touches, n: s.touches + s.rates }) : t('stats.precisionAuto')}</p>
      </Carte>
    </div>
  );
}

/** De combat en combat : les rounds (barres) et les PV perdus (courbe). */
function DeCombatEnCombat({ s }: { s: Statistiques }) {
  const derniers = s.combats.slice(-12);
  const rounds = derniers.map((c) => c.rounds ?? 0);
  const etiquettes = derniers.map((c) => t('stats.jour', { n: c.jour }));
  return (
    <>
      {rounds.some((r) => r > 0) && (
        <Carte icone="⟳" titre={t('stats.roundsParCombat')}>
          <p class="stat-phrase">{t('stats.roundsMinMax', { min: Math.min(...s.rounds), max: Math.max(...s.rounds), moy: nf(moyenne(s.rounds), 1) })}</p>
          <Barres valeurs={rounds} etiquettes={etiquettes} moy={moyenne(s.rounds)} />
        </Carte>
      )}
      {derniers.length >= 2 && (
        <Carte icone="♥" titre={t('stats.pvParCombat')}>
          <p class="stat-phrase">{t('stats.pvTotal', { n: s.pvPerdus.reduce((a, b) => a + b, 0) })}</p>
          <Courbe valeurs={derniers.map((c) => c.pvPerdus ?? 0)} etiquettes={etiquettes} />
        </Carte>
      )}
    </>
  );
}

function Adversaires({ s }: { s: Statistiques }) {
  const top = s.adversaires.slice(0, 6);
  if (!top.length) return null;
  const max = Math.max(1, ...top.map((a) => a.nombre));
  return (
    <Carte icone="☠" titre={t('stats.adversaires')}>
      <ul class="stat-jours">
        {top.map((a, i) => (
          <li key={a.nom} style={{ animationDelay: `${i * 70}ms` }} class="stat-adv">
            <span class="stat-jour-nom">{a.nom}</span>
            <span class="stat-jour-barre">
              <span class="stat-jour-in" style={{ width: `${(a.nombre / max) * 100}%` }} />
            </span>
            <span class="stat-jour-chaud">{a.nombre}</span>
          </li>
        ))}
      </ul>
    </Carte>
  );
}

// ---------------------------------------------------------------- l'écran

// 6.54 : les pages des Statistiques (1 : les combats, 2 : le Bestiaire…), retrouvées au retour d'une fiche.
const PAGES = [
  { titre: 'stats.pageCombats', icone: '⚔' },
  { titre: 'stats.pageBestiaire', icone: '☠' },
  { titre: 'stats.pageCiel', icone: '✶' },
] as const;
let pageGardee = 0;

export function OngletStats() {
  const [page, setPage] = useState(pageGardee);
  const aller = (i: number) => {
    pageGardee = i;
    setPage(i);
    window.scrollTo?.(0, 0);
  };
  return (
    <>
      <nav class="stat-pages" role="tablist" aria-label={t('stats.pages')}>
        {PAGES.map((p, i) => (
          <button key={i} role="tab" aria-selected={page === i} class={page === i ? 'stat-page actif' : 'stat-page'} onClick={() => aller(i)}>
            <span class="stat-page-n">{i + 1}</span>
            <span aria-hidden="true">{p.icone}</span> {t(p.titre)}
          </button>
        ))}
      </nav>
      <div class="stat-page-corps" key={page}>
        {page === 0 ? <PageCombats /> : page === 1 ? <PageBestiaire /> : <PageCiel />}
      </div>
    </>
  );
}

/** 6.92 : la page 3 : le ciel : le palier atteint, le guide et son avantage, les constellations et leurs révisions. */
function PageCiel() {
  const e = useCiel();
  const p = palier(e);
  const [guide, setGuide] = useState<string>();
  useEffect(() => {
    if (e.guide) void base.heros.get(e.guide).then((h) => setGuide(h?.nom));
    else setGuide(undefined);
  }, [e.guide]);
  return (
    <Carte icone="✶" titre={t('stats.pageCiel')} large>
      <p>
        <strong>{p > 0 ? t(`ciel.palier.${p}` as 'ciel.palier.1') : t('ciel.aucunPalier')}</strong> · {t('ciel.palierN', { n: p })}
      </p>
      <p>{guide ? t('stats.cielGuide', { nom: guide }) : t('stats.cielSansGuide')}</p>
      {guide && p > 0 && <p class="contexte">{t('stats.cielAvantage')}</p>}
      <ul class="stat-liste">
        {CONSTELLATIONS.map((k) => {
          const f = e.fiches[k.id];
          return (
            <li key={k.id}>
              ✶ {t(`ciel.constellation.${k.id}` as 'ciel.constellation.chariot')} · {f && f.boite > 0 ? t('stats.cielBoite', { n: f.boite, date: new Date(f.prochaine).toLocaleDateString(langue()) }) : t('ciel.aApprendre')}
            </li>
          );
        })}
      </ul>
      <p class="contexte">{e.meteograph ? t('stats.cielMeteograph', { n: fonctionsEveillees(p).length }) : t('stats.cielSansMeteograph')}</p>
    </Carte>
  );
}

/** La page 1 : les combats (6.28). */
function PageCombats() {
  const [combats, setCombats] = useState<Combat[]>();
  const [queteId, setQueteId] = useState<string>();
  const [portee, setPortee] = useState<'quete' | 'toutes'>('quete');
  useEffect(() => {
    void base.combats.toArray().then(setCombats);
    void lireEtat(base).then((e) => setQueteId(e.quete?.id));
  }, []);
  const s = useMemo(() => statistiques((combats ?? []).filter((c) => portee === 'toutes' || !queteId || c.queteId === queteId)), [combats, portee, queteId]);
  if (!combats) return null;
  const dernier = s.dernier;
  return (
    <div class="stats" key={portee}>
      <header class="stat-entete">
        <p class="stat-lieu">{t('stats.combats')}</p>
        <p class="stat-enorme">
          <Chiffre n={s.combats.length} />
        </p>
        <p class="stat-sous">{dernier ? t('stats.dernierResume', { issue: nomIssue(dernier.issue), jour: dernier.jour }) : t('stats.aucun')}</p>
        {s.rounds.length > 0 && <p class="stat-sous">{t('stats.hautBas', { max: Math.max(...s.rounds), min: Math.min(...s.rounds) })}</p>}
        <div class="stat-bascule" role="tablist">
          {(['quete', 'toutes'] as const).map((p) => (
            <button key={p} role="tab" aria-selected={portee === p} class={portee === p ? 'actif' : ''} onClick={() => setPortee(p)}>
              {t(p === 'quete' ? 'stats.cetteQuete' : 'stats.toutes')}
            </button>
          ))}
        </div>
      </header>
      {!s.combats.length ? (
        <Carte icone="⚔" titre={t('stats.combats')}>
          <Rien texte={t('stats.vide')} />
        </Carte>
      ) : (
        <>
          {dernier && <DernierCombat c={dernier} />}
          {dernier?.bilan && <CourbePv b={dernier.bilan} />}
          <Heros s={s} />
          <Tuiles s={s} />
          <DeCombatEnCombat s={s} />
          <LeD20 d20={s.d20} />
          <Adversaires s={s} />
          {!s.chroniques.length && <p class="stat-legende">{t('stats.depuis')}</p>}
        </>
      )}
    </div>
  );
}
