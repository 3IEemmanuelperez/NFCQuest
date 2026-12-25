// 6.86 : Orbites, le jeu de plateau du bord : contre l'ordinateur ou à deux sur le même téléphone. Deux habits :
// « laiton » dans le zeppelin (bois, laiton, créatures sépia), « holo » dans les vaisseaux (hologrammes bleus).
import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  actionsPossibles,
  anneau,
  choixOrdinateur,
  cibles,
  deplacements,
  ESPECES,
  jouer,
  nouvellePartie,
  pousseeOrdinateur,
  pousser,
  rayon,
  TOURS_NULLE,
  type Camp,
  type Combat,
  type Partie,
  type Piece,
} from '../domaine/orbites';
import { t } from '../i18n';
import { Ico } from './icones';

export type HabitOrbites = 'laiton' | 'holo';
type Mode = 'ordi' | 'deux';

/** La partie en cours survit à la fermeture du plateau (le temps de la session). */
let enCours: { partie: Partie; mode: Mode } | undefined;

const R0 = 22;
const R1 = 58;
const R2 = 96;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** Le centre d'une case, en coordonnées du plateau (−100 à 100). */
function centre(c: number): [number, number] {
  if (c === 0) return [0, 0];
  const r = anneau(c) === 1 ? (R0 + R1) / 2 : (R1 + R2) / 2;
  const a = rad(rayon(c) * 30 - 75);
  return [Math.cos(a) * r, Math.sin(a) * r];
}
/** Le chemin d'une case : un secteur d'anneau. */
function secteur(c: number): string {
  if (c === 0) return `M ${R0} 0 A ${R0} ${R0} 0 1 1 ${-R0} 0 A ${R0} ${R0} 0 1 1 ${R0} 0 Z`;
  const [ri, re] = anneau(c) === 1 ? [R0, R1] : [R1, R2];
  const a0 = rad(rayon(c) * 30 - 90);
  const a1 = rad(rayon(c) * 30 - 60);
  const p = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  return `M ${p(ri, a0)} L ${p(re, a0)} A ${re} ${re} 0 0 1 ${p(re, a1)} L ${p(ri, a1)} A ${ri} ${ri} 0 0 0 ${p(ri, a0)} Z`;
}

const nomDe = (pc: Pick<Piece, 'espece'>) => t(`orbites.espece.${pc.espece}` as 'orbites.espece.golem');
const somme = (d: number[]) => d.reduce((a, b) => a + b, 0);

export function Orbites({ habit, onFermer }: { habit: HabitOrbites; onFermer: () => void }) {
  const [etat, setEtat] = useState(enCours);
  const [choisie, setChoisie] = useState<number>();
  const [regles, setRegles] = useState(false);
  const [recit, setRecit] = useState<string[]>([]);
  const p = etat?.partie;
  const mode = etat?.mode ?? 'ordi';
  const humain = (camp: Camp) => mode === 'deux' || camp === 0;
  const nomCamp = (camp: Camp) => (mode === 'ordi' ? t(camp === 0 ? 'orbites.vous' : 'orbites.ordinateur') : t(camp === 0 ? 'orbites.joueurBleu' : 'orbites.joueurRouge'));

  const maj = (q: Partie, m: Mode = mode) => {
    enCours = { partie: q, mode: m };
    setEtat(enCours);
  };
  const raconter = (avant: Partie, apres: Partie) => {
    const lignes: string[] = [];
    const c: Combat | undefined = apres.dernier && apres.dernier !== avant.dernier ? apres.dernier : undefined;
    if (c) {
      const at = avant.pieces.find((x) => x.id === c.attaquant)!;
      const df = avant.pieces.find((x) => x.id === c.defenseur)!;
      lignes.push(
        t('orbites.combat', {
          a: `${ESPECES[at.espece].icone} ${nomDe(at)}`,
          d: `${ESPECES[df.espece].icone} ${nomDe(df)}`,
          sa: somme(c.desA),
          sd: somme(c.desD),
          issue: t(`orbites.issue.${c.issue}` as 'orbites.issue.poussee'),
        }),
      );
    }
    if (apres.duel && !avant.duel) {
      const fin = apres.duel[apres.duel.length - 1]!;
      lignes.push(t('orbites.duel', { n: apres.duel.length, sa: somme(fin.desA), sd: somme(fin.desD) }));
    }
    if (lignes.length) setRecit((r) => [...lignes, ...r].slice(0, 4));
  };
  const agir = (f: (q: Partie) => Partie) => {
    if (!p) return;
    const q = f(p);
    raconter(p, q);
    setChoisie(undefined);
    maj(q);
  };

  // L'ordinateur joue (une action à la fois, qu'on la voie), et place ses poussées.
  useEffect(() => {
    if (!p || p.gagnant !== undefined || mode !== 'ordi') return;
    const sonTour = p.poussee ? p.poussee.camp === 1 : p.trait === 1;
    if (!sonTour) return;
    const id = setTimeout(() => {
      if (p.poussee) agir((q) => pousser(q, pousseeOrdinateur(q), Math.random));
      else {
        const a = choixOrdinateur(p, Math.random);
        if (a) agir((q) => jouer(q, a, Math.random));
      }
    }, 750);
    return () => clearTimeout(id);
  }, [p, mode]);

  const commencer = (m: Mode) => {
    setRecit([]);
    setChoisie(undefined);
    maj(nouvellePartie(Math.random), m);
  };

  // Ce qu'on peut faire avec la créature choisie.
  const possibles = useMemo(() => {
    if (!p || choisie === undefined || p.poussee || p.gagnant !== undefined) return { cases: [] as number[], cibles: [] as number[] };
    return { cases: deplacements(p, choisie), cibles: cibles(p, choisie) };
  }, [p, choisie]);
  const aMoi = p && p.gagnant === undefined && (p.poussee ? humain(p.poussee.camp) : humain(p.trait));

  const toucherCase = (c: number) => {
    if (!p || !aMoi) return;
    if (p.poussee) {
      if (p.poussee.cases.includes(c)) agir((q) => pousser(q, c, Math.random));
      return;
    }
    const occ = p.pieces.find((x) => x.case === c);
    if (choisie !== undefined && possibles.cases.includes(c)) agir((q) => jouer(q, { type: 'deplacer', piece: choisie, vers: c }, Math.random));
    else if (choisie !== undefined && occ && possibles.cibles.includes(occ.id)) agir((q) => jouer(q, { type: 'attaquer', piece: choisie, cible: occ.id }, Math.random));
    else if (occ && occ.camp === p.trait) setChoisie(occ.id === choisie ? undefined : occ.id);
    else setChoisie(undefined);
  };

  const sel = p && choisie !== undefined ? p.pieces.find((x) => x.id === choisie) : undefined;
  let statut = '';
  if (p) {
    if (p.gagnant === 'nulle') statut = t('orbites.nulle', { n: TOURS_NULLE });
    else if (p.gagnant !== undefined) statut = mode === 'ordi' ? t(p.gagnant === 0 ? 'orbites.victoire' : 'orbites.defaite') : t('orbites.gagne', { camp: nomCamp(p.gagnant) });
    else if (p.poussee) {
      const c = nomDe(p.pieces.find((x) => x.id === p.poussee!.piece)!);
      statut = mode === 'ordi' && p.poussee.camp === 0 ? t('orbites.pousserVous', { c }) : t('orbites.pousser', { camp: nomCamp(p.poussee.camp), c });
    } else statut = mode === 'ordi' && p.trait === 0 ? t('orbites.traitVous', { n: p.actions }) : t('orbites.trait', { camp: nomCamp(p.trait), n: p.actions });
    statut = statut.charAt(0).toUpperCase() + statut.slice(1);
  }

  return (
    <div class={`orbites orbites-${habit}`} role="dialog" aria-modal="true" aria-label={t('orbites.titre')}>
      <div class="orbites-tete">
        <h2>{t('orbites.titre')}</h2>
        <button class="orbites-fermer" onClick={onFermer} aria-label={t('orbites.fermer')}>
          <Ico n="annuler" />
        </button>
      </div>
      {p && <p class="orbites-statut">{statut}</p>}
      {p ? (
        <div class="orbites-plateau">
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            {Array.from({ length: 25 }, (_, c) => {
              const cl = ['orbites-case', c === 0 ? 'coeur' : (rayon(c) + anneau(c)) % 2 ? 'sombre' : 'claire'];
              return <path key={c} d={secteur(c)} class={cl.join(' ')} onClick={() => toucherCase(c)} />;
            })}
            {/* Où l'on peut aller (ou pousser) : une marque au centre de la case. */}
            {[...possibles.cases.map((c) => [c, 'possible'] as const), ...(p.poussee && aMoi ? p.poussee.cases.map((c) => [c, 'poussee'] as const) : [])].map(([c, k]) => {
              const [x, y] = centre(c);
              return <circle key={`m${c}`} cx={x} cy={y} r={c === 0 ? 7 : 5.5} class={`orbites-marque ${k}`} />;
            })}
          </svg>
          {p.pieces.map((pc) => {
            const [x, y] = centre(pc.case);
            const cl = ['orbites-piece', `camp${pc.camp}`];
            if (pc.id === choisie) cl.push('choisie');
            if (possibles.cibles.includes(pc.id)) cl.push('cible');
            if (p.poussee?.piece === pc.id) cl.push('poussee');
            return (
              <button
                key={pc.id}
                class={cl.join(' ')}
                style={{ left: `${50 + x / 2}%`, top: `${50 + y / 2}%` }}
                onClick={() => toucherCase(pc.case)}
                aria-label={`${nomDe(pc)} (${nomCamp(pc.camp)})`}
              >
                <span>{ESPECES[pc.espece].icone}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div class="orbites-accueil">
          <p>{t('orbites.intro')}</p>
          <div class="rangee">
            <button class="choix" onClick={() => commencer('ordi')}>
              🤖 {t('orbites.contreOrdi')}
            </button>
            <button class="choix" onClick={() => commencer('deux')}>
              👥 {t('orbites.aDeux')}
            </button>
          </div>
        </div>
      )}
      {p && p.gagnant === undefined && p.trait === 0 && !p.poussee && actionsPossibles(p).length > 0 && choisie === undefined && recit.length === 0 && <p class="contexte orbites-fiche">{t('orbites.aide')}</p>}
      {sel && (
        <p class="orbites-fiche">
          {ESPECES[sel.espece].icone} <strong>{nomDe(sel)}</strong> · {t('orbites.caracs', { ...ESPECES[sel.espece] })}
        </p>
      )}
      {recit.map((l, i) => (
        <p key={i + l} class={i ? 'orbites-recit ancien' : 'orbites-recit'}>
          {l}
        </p>
      ))}
      <div class="rangee orbites-bas">
        {p && (
          <button class="choix mini" onClick={() => commencer(mode)}>
            {t('orbites.nouvelle')}
          </button>
        )}
        <button class={regles ? 'choix mini actif' : 'choix mini'} aria-pressed={regles} onClick={() => setRegles(!regles)}>
          {t('orbites.regles')}
        </button>
      </div>
      {regles && (
        <div class="orbites-regles">
          <p>{t('orbites.regle1')}</p>
          <p>{t('orbites.regle2')}</p>
          <p>{t('orbites.regle3')}</p>
          <p>{t('orbites.regle4', { n: TOURS_NULLE })}</p>
          <ul>
            {(Object.keys(ESPECES) as (keyof typeof ESPECES)[]).map((e) => (
              <li key={e}>
                {ESPECES[e].icone} {nomDe({ espece: e })} · {t('orbites.caracs', { ...ESPECES[e] })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
