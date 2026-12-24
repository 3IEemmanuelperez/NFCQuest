// 6.32 : le banc de montage, sous les songes. On enchaîne photos et courtes vidéos : chaque photo dans un
// tableau du Songe pour quelques secondes, chaque vidéo pour quelques tours. Puis on rejoue en plein écran.
import { Fragment } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FAMILLES, lireImage, type Famille } from '../domaine/images';
import {
  deplacer,
  dureeMontage,
  dureePlan,
  dureeTour,
  DUREES_PHOTO,
  effacerMontage,
  enregistrerMontage,
  FOIS,
  listerMontages,
  nouveauMontage,
  nouveauPlan,
  type Montage,
  type PlanMontage,
  DECOUPES,
  masques,
  couleurDuPlan,
  type Decoupe,
  dureeDansMontage,
  lignesDuGenerique,
  GENERIQUE,
  dureeGenerique,
  type LigneGenerique,
  collerPlans,
  couperPlans,
  plansChoisis,
} from '../domaine/montage';

/** 6.51 : la photo d'un plan, en grand, pour l'aperçu des sous-titres. */
function PhotoDuPlan({ f }: { f: { famille: Famille; cibleId: string } }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let lien: string | undefined;
    void lireImage(base, f.famille, f.cibleId).then((p) => {
      if (!p) return;
      lien = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
      setUrl(lien);
    });
    return () => {
      if (lien) URL.revokeObjectURL(lien);
    };
  }, [f.famille, f.cibleId]);
  return url ? <img src={url} alt="" /> : null;
}

/**
 * 6.51 : l'établi des sous-titres d'un plan. L'aperçu du plan à l'instant du curseur ; la ligne de temps
 * (au dixième de seconde) et ses marques ; « ＋ Ici » pose un sous-titre au curseur ; on l'écrit (600 caractères
 * au plus), on le décale, on le cale sur le curseur. « ▶ Lire » joue la ligne de temps pour vérifier le rythme.
 */
function EditeurSousTitres({ p, video, onFini }: { p: PlanMontage; video?: VideoFiche; onFini: (l: SousTitre[]) => void }) {
  const d = dureePlan(p, video);
  const [l, setL] = useState<SousTitre[]>(trier(p.sousTitres ?? []));
  const [tps, setTps] = useState(0);
  const [choisi, setChoisi] = useState<string | undefined>(l[0]?.id);
  const [lecture, setLecture] = useState(false);
  useEffect(() => {
    if (!lecture) return;
    let id = 0;
    let avant = performance.now();
    const tour = (ms: number) => {
      const dt = (ms - avant) / 1000;
      avant = ms;
      let fini = false;
      setTps((x) => {
        const n = x + dt;
        if (n >= d) {
          fini = true;
          return d;
        }
        return n;
      });
      if (fini) setLecture(false);
      else id = requestAnimationFrame(tour);
    };
    id = requestAnimationFrame(tour);
    return () => cancelAnimationFrame(id);
  }, [lecture]);
  const sel = l.find((s) => s.id === choisi);
  const affiche = sousTitreAffiche(l, tps, d);
  const tour = video ? dureeTour(video) : d;
  const caler = (x: number) => setTps(Math.max(0, Math.min(d, Math.round(x * 10) / 10)));
  return (
    <section class="editeur-songe editeur-sous-titres">
      <h1>{t('montage.st.titre', { nom: p.nom })}</h1>
      <p class="contexte">{t('montage.st.aide')}</p>
      <div class="st-apercu">
        {video ? <VideoAuTemps v={video} t={tps % tour} alt={p.nom} /> : <PhotoDuPlan f={p} />}
        {affiche && (
          <p class="mt-st" style={{ opacity: affiche.alpha }}>
            {affiche.texte}
          </p>
        )}
      </div>
      <div class="st-ligne">
        <div class="st-marques" aria-hidden="true">
          {l.map((s) => (
            <button
              key={s.id}
              tabIndex={-1}
              class={`st-marque${s.id === choisi ? ' actif' : ''}${s.texte.trim() ? '' : ' vide'}`}
              style={{ left: `${(s.debut / Math.max(d, 0.1)) * 100}%` }}
              onClick={() => {
                setChoisi(s.id);
                caler(s.debut);
              }}
            />
          ))}
        </div>
        <input
          type="range"
          class="st-curseur"
          min={0}
          max={d}
          step={PAS_SOUS_TITRE}
          value={tps}
          aria-label={t('montage.st.curseur')}
          onInput={(e) => {
            setLecture(false);
            caler(Number((e.target as HTMLInputElement).value));
          }}
        />
        <div class="st-temps">
          <span>{instant(tps)}</span>
          <span>{t('montage.st.duree', { d: instant(d) })}</span>
        </div>
      </div>
      <div class="rangee st-commandes">
        <button class="choix mini" aria-label={t('montage.st.moins')} onClick={() => caler(tps - PAS_SOUS_TITRE)}>
          −0,1
        </button>
        <button class="choix mini" onClick={() => (tps >= d ? (setTps(0), setLecture(true)) : setLecture((x) => !x))}>
          {lecture ? t('montage.st.pause') : t('montage.st.lire')}
        </button>
        <button class="choix mini" aria-label={t('montage.st.plus')} onClick={() => caler(tps + PAS_SOUS_TITRE)}>
          +0,1
        </button>
        <button
          class="choix mini actif"
          onClick={() => {
            const n = ajouterSousTitre(l, tps, d);
            const nouveau = n.find((s) => !l.some((x) => x.id === s.id))!;
            setL(n);
            setChoisi(nouveau.id);
            setLecture(false);
          }}
        >
          {t('montage.st.ici', { t: instant(tps) })}
        </button>
      </div>
      {sel ? (
        <div class="carte st-choisi">
          <p class="meteo-titre">{t('montage.st.a', { t: instant(sel.debut) })}</p>
          <textarea
            class="saisie"
            rows={3}
            maxLength={MAX_SOUS_TITRE}
            placeholder={t('montage.st.silence')}
            aria-label={t('montage.st.texte')}
            value={sel.texte}
            onInput={(e) => setL(ecrireSousTitre(l, sel.id, (e.target as HTMLTextAreaElement).value))}
          />
          <p class="contexte st-compteur">{t('montage.st.compteur', { n: sel.texte.length, max: MAX_SOUS_TITRE })}</p>
          <div class="rangee">
            <button class="choix mini" onClick={() => setL(placerSousTitre(l, sel.id, sel.debut - PAS_SOUS_TITRE, d))}>
              {t('montage.st.plusTot')}
            </button>
            <button class="choix mini" onClick={() => setL(placerSousTitre(l, sel.id, sel.debut + PAS_SOUS_TITRE, d))}>
              {t('montage.st.plusTard')}
            </button>
            <button class="choix mini" onClick={() => setL(placerSousTitre(l, sel.id, tps, d))}>
              {t('montage.st.caler')}
            </button>
            <button
              class="choix mini"
              onClick={() => {
                setL(retirerSousTitre(l, sel.id));
                setChoisi(undefined);
              }}
            >
              {t('montage.st.retirer')}
            </button>
          </div>
        </div>
      ) : (
        !l.length && <p class="contexte">{t('montage.st.aucun')}</p>
      )}
      {l.length > 0 && (
        <div class="bloc st-liste">
          {l.map((s) => (
            <button
              key={s.id}
              class={`ligne${s.id === choisi ? ' actif' : ''}`}
              onClick={() => {
                setChoisi(s.id);
                caler(s.debut);
              }}
            >
              <span class="ligne-heure">{instant(s.debut)}</span>
              <span class="ligne-texte">
                <span class="ligne-resume">{s.texte.trim() ? s.texte : t('montage.st.silence')}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <div class="rangee">
        <Bouton onClick={() => onFini(l.some((s) => s.texte.trim()) ? l : [])}>{t('montage.st.fini')}</Bouton>
      </div>
    </section>
  );
}

/** 6.51 : les sous-titres d'un plan qui se joue : leur horloge suit le plan, et s'arrête avec la pause. */
function SousTitresVivants({ l, d, pause }: { l: SousTitre[]; d: number; pause: boolean }) {
  const [tps, setTps] = useState(0);
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  useEffect(() => {
    let id = 0;
    let avant = performance.now();
    let t0 = 0;
    const tour = (ms: number) => {
      if (!pauseRef.current) t0 += (ms - avant) / 1000;
      avant = ms;
      setTps(t0);
      if (t0 < d) id = requestAnimationFrame(tour);
    };
    id = requestAnimationFrame(tour);
    return () => cancelAnimationFrame(id);
  }, []);
  const a = sousTitreAffiche(l, tps, d);
  return a ? (
    <p class="mt-st" style={{ opacity: a.alpha }}>
      {a.texte}
    </p>
  ) : null;
}

/** 6.49 : le presse-papiers des plans, gardé tant que l'app est ouverte : on peut coller dans un autre montage. */
let pressePapiers: PlanMontage[] = [];

/** 6.34 : les rôles proposés pour un nouveau carton (on peut tous les changer). */
const GENERIQUE_DEPART = ['montage.generique.presente', 'montage.generique.interprete', 'montage.generique.realise'] as const;
import { PALETTE_NEON } from '../domaine/filtres';
import { dureeTransition, TRANSITIONS, type Transition } from '../domaine/transitions';
import {
  ajouterSousTitre,
  ecrireSousTitre,
  instant,
  MAX_SOUS_TITRE,
  PAS_SOUS_TITRE,
  placerSousTitre,
  retirerSousTitre,
  sousTitreAffiche,
  trier,
  type SousTitre,
} from '../domaine/sousTitres';
import { cle, preparer, type Pret } from './montagePrets';
import { ExportFilm } from './exportFilm';
import { CoucheDemo } from './demoQuest';
import { CoucheHub } from './hub';
import { contexte } from './intemperies';
import type { Photo } from '../domaine/questadex';
import { TABLEAUX, type Tableau } from '../domaine/songe';
import type { VideoFiche } from '../domaine/videos';
import { base } from '../donnees/base';
import { t, tp } from '../i18n';
import { Bouton } from './commun';
import { CoucheSonge, ordreHasard, type Couche } from './songe';
import { VideoAuTemps, VideoVivante } from './video';
import { AvecEffets, EntreeEffets } from './effets';
import { AtelierVivant } from './combatVivant';
import { demanderVivant, effacerCombatVivant, enregistrerCombatVivant, listerCombatsVivants, montageDuCombat, nombreActions, nombreMedias, type CombatVivant } from '../domaine/combatVivant';
import { allerA, useNavigation } from './navigation';
import { useReglages } from './reglages';

const duree = (s: number) => (s < 60 ? t('montage.secondes', { n: Math.round(s) }) : t('montage.minutes', { m: Math.floor(s / 60), s: String(Math.round(s % 60)).padStart(2, '0') }));

/** Toutes les vidéos, par clé (`famille:cibleId`). */
export function useVideos(): Map<string, VideoFiche> | undefined {
  const [m, setM] = useState<Map<string, VideoFiche>>();
  useEffect(() => {
    void base.videos.toArray().then((l) => setM(new Map(l.map((v) => [v.id, v]))));
  }, []);
  return m;
}

/** Une miniature, lue quand elle arrive à l'écran. */
export function Miniature({ f, video }: { f: { famille: Famille; cibleId: string; nom: string }; video?: VideoFiche }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let lien: string | undefined;
    let vivant = true;
    const vue = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || lien) return;
      vue.disconnect();
      void lireImage(base, f.famille, f.cibleId).then((p) => {
        if (!p || !vivant) return;
        lien = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
        setUrl(lien);
      });
    });
    if (ref.current) vue.observe(ref.current);
    return () => {
      vivant = false;
      vue.disconnect();
      if (lien) URL.revokeObjectURL(lien);
    };
  }, [f.famille, f.cibleId]);
  return (
    <span ref={ref} class="mt-mini">
      {url && <img src={url} alt="" />}
      {video && <span class="mt-badge" aria-label={t('montage.video')}>▶</span>}
    </span>
  );
}

/** 6.33 : la petite image d'une découpe : un carré, la part de chaque média, la ligne. */
/** 6.46 : le choix d'une transition, d'entrée (en haut du plan) ou de sortie (en bas). */
function ChoixTransition({ sens, valeur, onChoix }: { sens: 'entree' | 'sortie'; valeur?: Transition | undefined; onChoix: (x?: Transition) => void }) {
  return (
    <label class={`mt-transition ${sens}${valeur ? ' actif' : ''}`}>
      <span>{t(`montage.transition.${sens}`)}</span>
      <select class="saisie" value={valeur ?? ''} onChange={(e) => onChoix(((e.target as HTMLSelectElement).value || undefined) as Transition | undefined)}>
        <option value="">{t('montage.transition.aucune')}</option>
        {TRANSITIONS.map((x) => (
          <option key={x} value={x}>
            {t(`montage.transition.${x}`)}
          </option>
        ))}
      </select>
    </label>
  );
}

function IconeDecoupe({ d }: { d: Decoupe }) {
  const { ligne } = masques(d);
  const p = (v: number) => 2 + (v / 100) * 16;
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      <rect x="2" y="2" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" />
      <path d={`M ${p(masques(d).ligne[0])} ${p(ligne[1])} L ${p(ligne[2])} ${p(ligne[3])}`} stroke="currentColor" stroke-width="1.5" />
    </svg>
  );
}

// ---------------------------------------------------------------- la liste, sous les songes

export function BancDeMontage({ figures, onOuvert }: { figures: Photo[]; onOuvert?: (oui: boolean) => void }) {
  const [montages, setMontages] = useState<Montage[]>([]);
  const [edite, setEdite] = useState<Montage>();
  const [joue, setJoue] = useState<Montage>();
  // 6.34 : le montage qu'on exporte en film.
  const [exporte, setExporte] = useState<Montage>();
  // 6.33 : l'établi et la projection prennent tout l'écran du Songe.
  // 6.63 : l'atelier d'un combat vivant (le parcourir, après coup, temps par temps).
  const [atelier, setAtelier] = useState<CombatVivant>();
  const ouvert = Boolean(edite || joue || exporte || atelier);
  useEffect(() => {
    onOuvert?.(ouvert);
    if (ouvert) window.scrollTo({ top: 0 });
  }, [ouvert]);
  const videos = useVideos();
  // 6.56 : les combats vivants sont en Bêta.
  const beta = useReglages().beta;
  // 6.53 : les combats vivants, rejoués comme des films.
  const [combats, setCombats] = useState<CombatVivant[]>([]);
  const relire = () => {
    void listerMontages(base).then(setMontages);
    void listerCombatsVivants(base).then(setCombats);
  };
  // Relu à chaque retour (un combat vivant vient peut-être de finir dans l'onglet Combat).
  const nav = useNavigation();
  useEffect(relire, [nav.jeton]);
  useEffect(() => {
    if (!nav.atelierVivant) return;
    void base.combatsVivants.get(nav.atelierVivant).then((c) => c && setAtelier(c));
  }, [nav.jeton]);
  if (exporte && videos) return <ExportFilm m={exporte} videos={videos} onFin={() => setExporte(undefined)} />;
  if (joue && videos) return <LecteurMontage m={joue} videos={videos} onFin={() => setJoue(undefined)} />;
  if (atelier)
    return (
      <AtelierVivant
        initial={atelier}
        onRejouer={(c) => videos && setJoue(montageDuCombat(c, videos))}
        onFini={() => {
          setAtelier(undefined);
          relire();
        }}
      />
    );
  if (edite && videos)
    return (
      <EditeurMontage
        initial={edite}
        figures={figures}
        videos={videos}
        onLire={setJoue}
        onFini={async (m) => {
          if (m) await enregistrerMontage(base, m);
          setEdite(undefined);
          relire();
        }}
      />
    );
  return (
    <div class="bloc banc-montage">
      <h2>{t('montage.titre')}</h2>
      <p class="contexte">{t('montage.intro')}</p>
      {montages.map((m) => (
        <div key={m.id} class="ligne ligne-songe">
          <span class="ligne-texte">
            <span class="ligne-resume">{m.nom}</span>
            <span class="ligne-joueur">
              {tp('montage.plans', m.plans.length)}
              {videos ? ` · ${duree(dureeMontage(m, videos))}` : ''}
            </span>
          </span>
          <span class="rangee">
            <Bouton icone="songe" desactive={!m.plans.length} onClick={() => setJoue(m)}>
              {t('montage.lire')}
            </Bouton>
            <Bouton discret onClick={() => setEdite(m)}>
              {t('montage.monter')}
            </Bouton>
            <Bouton discret desactive={!m.plans.length || !videos} onClick={() => setExporte(m)}>
              {t('montage.exporter')}
            </Bouton>
            <Bouton
              discret
              icone="effacer"
              onClick={async () => {
                if (!confirm(t('montage.effacerQ', { nom: m.nom }))) return;
                await effacerMontage(base, m.id);
                relire();
              }}
            >
              {t('songe.effacer')}
            </Bouton>
          </span>
        </div>
      ))}
      <Bouton icone="ajouter" onClick={() => setEdite(nouveauMontage(t('montage.monMontage')))}>
        {t('montage.nouveau')}
      </Bouton>

      {beta && (
        <>
          <h2 class="cv-titre">⚔ {t('vivant.titre')}</h2>
          <p class="contexte">{t('vivant.intro')}</p>
          {combats.map((c) => (
            <div key={c.id} class="ligne ligne-songe">
              <span class="ligne-texte">
                <span class="ligne-resume">{c.nom}</span>
                <span class="ligne-joueur">{t('vivant.compte', { a: nombreActions(c), m: nombreMedias(c) })}</span>
              </span>
              <span class="rangee">
                <Bouton icone="songe" desactive={!videos} onClick={() => setJoue(montageDuCombat(c, videos))}>
                  {t('vivant.rejouer')}
                </Bouton>
                <Bouton discret onClick={() => setAtelier(c)}>
                  {t('vivant.illustrer')}
                </Bouton>
                <Bouton discret desactive={!videos} onClick={() => setExporte(montageDuCombat(c, videos))}>
                  {t('montage.exporter')}
                </Bouton>
                <Bouton
                  discret
                  onClick={async () => {
                    const nom = prompt(t('vivant.renommerQ'), c.nom)?.trim();
                    if (!nom) return;
                    await enregistrerCombatVivant(base, { ...c, nom });
                    relire();
                  }}
                >
                  {t('vivant.renommer')}
                </Bouton>
                <Bouton
                  discret
                  icone="effacer"
                  onClick={async () => {
                    if (!confirm(t('vivant.effacerQ', { nom: c.nom }))) return;
                    await effacerCombatVivant(base, c.id);
                    relire();
                  }}
                >
                  {t('songe.effacer')}
                </Bouton>
              </span>
            </div>
          ))}
          <Bouton
            icone="combat"
            onClick={() => {
              demanderVivant(true);
              allerA({ onglet: 'grimoire', haut: 'combat' });
            }}
          >
            {t('vivant.nouveau')}
          </Bouton>
          <p class="contexte">{t('vivant.nouveauAide')}</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- l'établi

function EditeurMontage({
  initial,
  figures,
  videos,
  onLire,
  onFini,
}: {
  initial: Montage;
  figures: Photo[];
  videos: Map<string, VideoFiche>;
  onLire: (m: Montage) => void;
  onFini: (m?: Montage) => void;
}) {
  const [m, setM] = useState(initial);
  const [choisir, setChoisir] = useState(false);
  // 6.33 : le plan qui reçoit un second média.
  const [secondPour, setSecondPour] = useState<string>();
  // 6.64 : les plans dont l'entrée « Effets » est ouverte.
  const [effetsOuverts, setEffetsOuverts] = useState<Set<string>>(new Set());
  const basculerOuvert = (id: string) =>
    setEffetsOuverts((x) => {
      const y = new Set(x);
      if (y.has(id)) y.delete(id);
      else y.add(id);
      return y;
    });
  // 6.51 : le plan dont on écrit les sous-titres.
  const [stPour, setStPour] = useState<string>();
  const ligne = (i: number, l: Partial<LigneGenerique>) => setM((x) => ({ ...x, generique: (x.generique ?? []).map((y, j) => (j === i ? { ...y, ...l } : y)) }));
  const plan = (id: string, p: Partial<PlanMontage>) => setM((x) => ({ ...x, plans: x.plans.map((y) => (y.id === id ? { ...y, ...p } : y)) }));
  // 6.49 : couper, copier, coller des plans ; « Annuler » revient en arrière, une édition à la fois.
  const [edition, setEdition] = useState(false);
  const [choix, setChoix] = useState<Set<string>>(new Set());
  const [presse, setPresse] = useState<PlanMontage[]>(pressePapiers);
  const [historique, setHistorique] = useState<PlanMontage[][]>([]);
  const garder = (l: PlanMontage[]) => {
    pressePapiers = l;
    setPresse(l);
  };
  const editer = (plans: PlanMontage[]) => {
    setHistorique((h) => [...h.slice(-19), m.plans]);
    setM((x) => ({ ...x, plans }));
    setChoix(new Set());
  };
  const cocher = (id: string) =>
    setChoix((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const coller = (apres: number) => (
    <li class="mt-coller">
      <button class="choix mini" onClick={() => editer(collerPlans(m.plans, presse, apres))}>
        {tp('montage.edition.coller', presse.length)}
      </button>
    </li>
  );
  const planSt = stPour ? m.plans.find((x) => x.id === stPour) : undefined;
  if (planSt) {
    const v = videos.get(cle(planSt));
    return (
      <EditeurSousTitres
        p={planSt}
        {...(v ? { video: v } : {})}
        onFini={(l) => {
          const { sousTitres: _, ...reste } = planSt;
          setM((x) => ({ ...x, plans: x.plans.map((y) => (y.id === planSt.id ? (l.length ? { ...reste, sousTitres: l } : reste) : y)) }));
          setStPour(undefined);
        }}
      />
    );
  }
  if (secondPour)
    return (
      <ChoixPlans
        unique
        figures={figures}
        videos={videos}
        onFini={([p]) => {
          if (p) plan(secondPour, { second: { famille: p.famille, cibleId: p.cibleId, nom: p.nom, sorte: p.sorte }, decoupe: 'diagonale' });
          setSecondPour(undefined);
        }}
      />
    );
  if (choisir)
    return (
      <ChoixPlans
        figures={figures}
        videos={videos}
        onFini={(l) => {
          setChoisir(false);
          if (l.length) setM((x) => ({ ...x, plans: [...x.plans, ...l] }));
        }}
      />
    );
  return (
    <section class="editeur-songe editeur-montage">
      <h1>{t('montage.unMontage')}</h1>
      <input class="saisie" aria-label={t('montage.nomAria')} value={m.nom} onInput={(e) => setM({ ...m, nom: (e.target as HTMLInputElement).value })} />
      <p class="contexte">
        {tp('montage.plans', m.plans.length)} · {duree(dureeMontage(m, videos))}
      </p>
      {(m.plans.length > 0 || presse.length > 0) &&
        (edition ? (
          <div class="mt-edition">
            <div class="mt-edition-boutons">
              <button
                class="choix mini"
                disabled={!choix.size}
                onClick={() => {
                  const { reste, presse: l } = couperPlans(m.plans, choix);
                  garder(l);
                  editer(reste);
                }}
              >
                {t('montage.edition.couper')}
              </button>
              <button
                class="choix mini"
                disabled={!choix.size}
                onClick={() => {
                  garder(plansChoisis(m.plans, choix));
                  setChoix(new Set());
                }}
              >
                {t('montage.edition.copier')}
              </button>
              <button
                class="choix mini"
                disabled={!historique.length}
                onClick={() => {
                  setM((x) => ({ ...x, plans: historique.at(-1)! }));
                  setHistorique((h) => h.slice(0, -1));
                  setChoix(new Set());
                }}
              >
                {t('montage.edition.annuler')}
              </button>
              <button class="choix mini" disabled={!m.plans.length} onClick={() => setChoix(choix.size === m.plans.length ? new Set() : new Set(m.plans.map((p) => p.id)))}>
                {choix.size === m.plans.length && m.plans.length ? t('montage.edition.rien') : t('montage.edition.tout')}
              </button>
              <button
                class="choix mini actif"
                onClick={() => {
                  setEdition(false);
                  setChoix(new Set());
                }}
              >
                {t('montage.edition.fermer')}
              </button>
            </div>
            <p class="contexte">
              {presse.length ? tp('montage.edition.presse', presse.length) : t('montage.edition.aide')}
            </p>
          </div>
        ) : (
          <button class="choix mini mt-edition-ouvrir" onClick={() => setEdition(true)}>
            {t('montage.edition.ouvrir')}
          </button>
        ))}
      <ol class="mt-plans">
        {edition && presse.length > 0 && coller(-1)}
        {m.plans.map((p, i) => {
          const v = videos.get(cle(p));
          return (
            <Fragment key={p.id}>
            <li class={edition && choix.has(p.id) ? 'mt-plan choisi' : 'mt-plan'}>
              <Miniature f={p} {...(v ? { video: v } : {})} />
              <div class="mt-corps">
                <p class="mt-nom">
                  {edition && (
                    <input
                      type="checkbox"
                      class="mt-coche"
                      checked={choix.has(p.id)}
                      aria-label={t('montage.edition.choisir', { nom: p.nom })}
                      onChange={() => cocher(p.id)}
                    />
                  )}
                  <span class="mt-rang">{i + 1}.</span> {p.nom}
                </p>
                <ChoixTransition sens="entree" valeur={p.entree} onChoix={(x) => plan(p.id, { entree: x })} />
                {p.sorte === 'video' && v ? (
                  <div class="mt-reglage">
                    <span>{t('montage.tours')}</span>
                    <button class="choix mini" disabled={p.fois <= FOIS.min} onClick={() => plan(p.id, { fois: p.fois - 1 })} aria-label={t('montage.moins')}>
                      −
                    </button>
                    <strong>×{p.fois}</strong>
                    <button class="choix mini" disabled={p.fois >= FOIS.max} onClick={() => plan(p.id, { fois: p.fois + 1 })} aria-label={t('montage.plus')}>
                      +
                    </button>
                    <span class="contexte">{duree(dureePlan(p, v))}</span>
                  </div>
                ) : (
                  <>
                    {!p.second && (
                    <select class="saisie mt-tableau" value={p.tableau} aria-label={t('montage.tableau')} onChange={(e) => plan(p.id, { tableau: (e.target as HTMLSelectElement).value as Tableau })}>
                      {TABLEAUX.map((x) => (
                        <option key={x.t} value={x.t}>
                          {x.nom}
                        </option>
                      ))}
                    </select>
                    )}
                    <div class="mt-reglage">
                      <span>{t('montage.duree')}</span>
                      <button class="choix mini" disabled={p.duree <= DUREES_PHOTO.min} onClick={() => plan(p.id, { duree: p.duree - 1 })} aria-label={t('montage.moins')}>
                        −
                      </button>
                      <strong>{duree(p.duree)}</strong>
                      <button class="choix mini" disabled={p.duree >= DUREES_PHOTO.max} onClick={() => plan(p.id, { duree: p.duree + 1 })} aria-label={t('montage.plus')}>
                        +
                      </button>
                    </div>
                  </>
                )}
                {/* 6.33 : un second média sur le même plan, et sa découpe. */}
                {p.second ? (
                  <div class="mt-second">
                    <Miniature f={p.second} {...(videos.get(cle(p.second)) ? { video: videos.get(cle(p.second))! } : {})} />
                    <div class="mt-decoupes" role="radiogroup" aria-label={t('montage.decoupe')}>
                      {DECOUPES.map((d) => (
                        <button
                          key={d}
                          role="radio"
                          aria-checked={p.decoupe === d}
                          aria-label={t(`montage.decoupe.${d}`)}
                          title={t(`montage.decoupe.${d}`)}
                          class={p.decoupe === d ? 'choix mini actif' : 'choix mini'}
                          onClick={() => plan(p.id, { decoupe: d })}
                        >
                          <IconeDecoupe d={d} />
                        </button>
                      ))}
                    </div>
                    <button class="choix mini" aria-label={t('montage.retirerSecond')} onClick={() => plan(p.id, { second: undefined, decoupe: undefined })}>
                      ✕
                    </button>
                  </div>
                ) : (
                  <button class="choix mini mt-ajout-second" onClick={() => setSecondPour(p.id)}>
                    {t('montage.second')}
                  </button>
                )}
                {/* 6.64 : une seule entrée « Effets », qui s'ouvre et se ferme ; on y combine les effets. */}
                <EntreeEffets
                  p={p}
                  ouvert={effetsOuverts.has(p.id)}
                  onOuvrir={() => basculerOuvert(p.id)}
                  onPlan={(x) => plan(p.id, x)}
                  apercu={<ApercuPlan f={p} {...(videos.get(cle(p)) ? { video: videos.get(cle(p))! } : {})} />}
                  onTous={(b) => setM((x) => ({ ...x, plans: x.plans.map((y) => ({ ...y, bandes: { ...b } })) }))}
                />
                <button class="choix mini mt-st-bouton" onClick={() => setStPour(p.id)}>
                  {p.sousTitres?.length ? tp('montage.st.compte', p.sousTitres.length) : t('montage.st.bouton')}
                </button>
                <ChoixTransition sens="sortie" valeur={p.sortie} onChoix={(x) => plan(p.id, { sortie: x })} />
              </div>
              <div class="mt-ordre">
                <button class="choix mini" disabled={i === 0} aria-label={t('montage.avant')} onClick={() => setM({ ...m, plans: deplacer(m.plans, p.id, -1) })}>
                  ↑
                </button>
                <button class="choix mini" disabled={i === m.plans.length - 1} aria-label={t('montage.apres')} onClick={() => setM({ ...m, plans: deplacer(m.plans, p.id, 1) })}>
                  ↓
                </button>
                <button class="choix mini" aria-label={t('montage.retirer')} onClick={() => setM({ ...m, plans: m.plans.filter((x) => x.id !== p.id) })}>
                  ✕
                </button>
              </div>
            </li>
            {edition && presse.length > 0 && coller(i)}
            </Fragment>
          );
        })}
      </ol>
      {!m.plans.length && <p class="contexte">{t('montage.vide')}</p>}
      <Bouton icone="ajouter" onClick={() => setChoisir(true)}>
        {t('montage.ajouter')}
      </Bouton>
      {/* 6.34 : le carton du début, posé sur le premier plan. */}
      <p class="champ-titre">{t('montage.generique')}</p>
      <p class="contexte">{t('montage.generique.aide')}</p>
      <div class="mt-generique-lignes">
        {(m.generique ?? []).map((l, i) => (
          <div key={i} class="mt-generique-ligne">
            <input
              class="saisie mt-role"
              aria-label={t('montage.generique.role')}
              value={l.role}
              onInput={(e) => ligne(i, { role: (e.target as HTMLInputElement).value })}
            />
            <input
              class="saisie mt-qui"
              aria-label={t('montage.generique.nom')}
              placeholder={t('montage.generique.nomExemple')}
              value={l.nom}
              onInput={(e) => ligne(i, { nom: (e.target as HTMLInputElement).value })}
            />
            <button class="choix mini" aria-label={t('montage.generique.retirer')} onClick={() => setM((x) => ({ ...x, generique: (x.generique ?? []).filter((_, j) => j !== i) }))}>
              ✕
            </button>
          </div>
        ))}
      </div>
      {!m.generique?.length ? (
        <button class="choix mini" onClick={() => setM((x) => ({ ...x, generique: GENERIQUE_DEPART.map((k) => ({ role: t(k), nom: '' })) }))}>
          {t('montage.generique.creer')}
        </button>
      ) : (
        <button class="choix mini" onClick={() => setM((x) => ({ ...x, generique: [...(x.generique ?? []), { role: '', nom: '' }] }))}>
          {t('montage.generique.ajouter')}
        </button>
      )}
      {/* 6.33 : la musique du montage. */}
      <p class="champ-titre">{t('montage.musique')}</p>
      {m.musique ? (
        <div class="rangee mt-musique">
          <span>♪ {m.musique.nom}</span>
          <button class="choix mini" aria-label={t('montage.retirerMusique')} onClick={() => setM(({ musique: _, ...reste }) => reste)}>
            ✕
          </button>
        </div>
      ) : (
        <label class="bouton discret mt-charger">
          ♪ {t('montage.chargerMusique')}
          <input
            type="file"
            accept="audio/*,.mp3,.m4a,.aac,.wav,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav"
            hidden
            onChange={async (e) => {
              const input = e.target as HTMLInputElement;
              const f = input.files?.[0];
              input.value = '';
              if (!f) return;
              setM((x) => ({ ...x }));
              const donnees = await f.arrayBuffer();
              setM((x) => ({ ...x, musique: { nom: f.name.replace(/\.[a-z0-9]+$/i, ''), type: f.type || 'audio/mpeg', donnees } }));
            }}
          />
        </label>
      )}
      <label class="case">
        <input type="checkbox" checked={m.legendes} onChange={(e) => setM({ ...m, legendes: (e.target as HTMLInputElement).checked })} />
        {t('montage.legendes')}
      </label>
      <label class="case">
        <input type="checkbox" checked={m.boucle} onChange={(e) => setM({ ...m, boucle: (e.target as HTMLInputElement).checked })} />
        {t('montage.boucle')}
      </label>
      <div class="rangee">
        <Bouton icone="songe" desactive={!m.plans.length} onClick={() => onLire(m)}>
          {t('montage.lire')}
        </Bouton>
        <Bouton icone="noter" onClick={() => onFini(m)}>
          {t('montage.garder')}
        </Bouton>
        <Bouton discret onClick={() => onFini()}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </section>
  );
}

/** Choisir des photos et des vidéos à ajouter, dans l'ordre où on les touche. */
export function ChoixPlans({ figures, videos, onFini, unique = false }: { figures: Photo[]; videos: Map<string, VideoFiche>; onFini: (l: PlanMontage[]) => void; unique?: boolean }) {
  const [famille, setFamille] = useState<Famille | 'video' | 'tout'>('tout');
  const [pris, setPris] = useState<Photo[]>([]);
  const liste = useMemo(
    () => figures.filter((f) => famille === 'tout' || (famille === 'video' ? videos.has(cle(f)) : f.famille === famille)),
    [figures, famille, videos],
  );
  const rang = (f: Photo) => pris.findIndex((x) => cle(x) === cle(f));
  return (
    <section class="editeur-songe choix-plans">
      <h1>{t(unique ? 'montage.choisirSecond' : 'montage.choisir')}</h1>
      <div class="univers-filtre">
        <button class={famille === 'tout' ? 'puce actif' : 'puce'} onClick={() => setFamille('tout')}>
          {t('montage.tout')}
        </button>
        {videos.size > 0 && (
          <button class={famille === 'video' ? 'puce actif' : 'puce'} onClick={() => setFamille('video')}>
            ▶ {t('montage.videos')}
          </button>
        )}
        {FAMILLES.filter((x) => figures.some((f) => f.famille === x.f)).map((x) => (
          <button key={x.f} class={famille === x.f ? 'puce actif' : 'puce'} onClick={() => setFamille(x.f)}>
            {x.nom}
          </button>
        ))}
      </div>
      <div class="mt-grille">
        {liste.map((f) => {
          const r = rang(f);
          const v = videos.get(cle(f));
          return (
            <button
              key={cle(f)}
              class={r >= 0 ? 'mt-tuile actif' : 'mt-tuile'}
              aria-pressed={r >= 0}
              onClick={() => (unique ? onFini([nouveauPlan(f, videos.has(cle(f)))]) : setPris((l) => (r >= 0 ? l.filter((_, i) => i !== r) : [...l, f])))}
            >
              <Miniature f={f} {...(v ? { video: v } : {})} />
              <span class="mt-tuile-nom">{f.nom}</span>
              {r >= 0 && <span class="mt-ordre-pris">{r + 1}</span>}
            </button>
          );
        })}
      </div>
      <div class="rangee mt-pied">
        {!unique && (
        <Bouton icone="ajouter" desactive={!pris.length} onClick={() => onFini(pris.map((f) => nouveauPlan(f, videos.has(cle(f)))))}>
          {t('montage.ajouterN', { n: pris.length })}
        </Bouton>
        )}
        <Bouton discret onClick={() => onFini([])}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- la projection

interface Projete {
  n: number;
  k: number;
  plan: PlanMontage;
  a: Pret;
  b?: Pret;
  couche?: Couche;
  carton?: boolean;
}

/** 6.72 : le plan en grand dans l'établi (sa photo, ou sa vidéo qui tourne), pour régler les bandes noires. */
function ApercuPlan({ f, video }: { f: { famille: Famille; cibleId: string; nom: string }; video?: VideoFiche }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (video) return;
    let lien: string | undefined;
    let vivant = true;
    void lireImage(base, f.famille, f.cibleId).then((p) => {
      if (!p || !vivant) return;
      lien = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
      setUrl(lien);
    });
    return () => {
      vivant = false;
      if (lien) URL.revokeObjectURL(lien);
    };
  }, [f.famille, f.cibleId, video]);
  if (video) return <VideoVivante v={{ ...video, boucle: video.boucle === 'non' ? 'simple' : video.boucle }} alt={f.nom} classe="mt-remplit" />;
  return url ? <img class="mt-remplit" src={url} alt={f.nom} /> : null;
}

/** Un média qui remplit sa part du plan (une photo posée, ou une vidéo qui tourne). */
function Media({ p, nom }: { p: Pret; nom: string }) {
  if (p.video) return <VideoVivante v={{ ...p.video, boucle: p.video.boucle === 'non' ? 'simple' : p.video.boucle }} alt={nom} classe="mt-remplit" />;
  return p.url ? <img class="mt-remplit" src={p.url} alt={nom} /> : null;
}

/** 6.53 : l'action d'un combat vivant : en haut de l'image, ou seule au milieu d'un carton. */
function ActionVivante({ lignes, carton }: { lignes: string[]; carton: boolean }) {
  return (
    <div class={`cv-action${carton ? ' cv-action-carton' : ''}`} aria-live="polite">
      {lignes.map((l, i) => (
        <p key={i} style={{ '--retard': `${0.25 + i * 0.6}s` }}>
          {l}
        </p>
      ))}
    </div>
  );
}

function LecteurMontage({ m, videos, onFin }: { m: Montage; videos: Map<string, VideoFiche>; onFin: () => void }) {
  const [prets, setPrets] = useState<{ a: Pret; b?: Pret }[]>();
  const [avance, setAvance] = useState(0);
  const [vues, setVues] = useState<Projete[]>([]);
  const [pause, setPause] = useState(false);
  const [commandes, setCommandes] = useState(false);
  const [fin, setFin] = useState(false);
  const compteur = useRef(0);
  const cartonVu = useRef(false);
  const masquer = useRef<number | undefined>(undefined);
  const son = useRef<{ source: AudioBufferSourceNode; gain: GainNode } | undefined>(undefined);

  // Tout préparer avant de lever le rideau : les filtres prennent un instant.
  useEffect(() => {
    let vivant = true;
    const urls: string[] = [];
    (async () => {
      const l: { a: Pret; b?: Pret }[] = [];
      for (const [i, p] of m.plans.entries()) {
        const neon = p.filtre === 'neon' ? couleurDuPlan(i) : undefined;
        const a = p.carton ? {} : await preparer(p, videos, neon);
        const b = p.second ? await preparer(p.second, videos, neon) : undefined;
        for (const x of [a, b]) if (x?.url) urls.push(x.url);
        l.push({ a, ...(b ? { b } : {}) });
        if (!vivant) return;
        setAvance((i + 1) / m.plans.length);
      }
      if (vivant) setPrets(l);
    })();
    return () => {
      vivant = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, []);

  // La musique : elle monte en douceur, et s'éteint à la fin.
  const taireMusique = (duree: number) => {
    const s = son.current;
    const a = contexte();
    if (!s || !a) return;
    son.current = undefined;
    const t0 = a.currentTime;
    s.gain.gain.cancelScheduledValues(t0);
    s.gain.gain.setValueAtTime(s.gain.gain.value, t0);
    s.gain.gain.linearRampToValueAtTime(0, t0 + duree);
    s.source.stop(t0 + duree + 0.05);
  };
  useEffect(() => {
    if (!prets || !m.musique) return;
    const a = contexte();
    if (!a) return;
    let vivant = true;
    void a.decodeAudioData(m.musique.donnees.slice(0)).then((b) => {
      if (!vivant) return;
      const source = a.createBufferSource();
      source.buffer = b;
      source.loop = m.boucle;
      const gain = a.createGain();
      gain.gain.setValueAtTime(0.0001, a.currentTime);
      gain.gain.linearRampToValueAtTime(0.8, a.currentTime + 1.5);
      source.connect(gain).connect(a.destination);
      source.start();
      son.current = { source, gain };
    }).catch(() => undefined);
    return () => {
      vivant = false;
      taireMusique(0.6);
    };
  }, [prets]);
  useEffect(() => {
    const a = contexte();
    if (!a || !son.current) return;
    void (pause ? a.suspend() : a.resume()).catch(() => undefined);
  }, [pause]);

  const montrer = (k: number) => {
    if (!prets) return;
    const plan = m.plans[k];
    if (!plan) {
      if (m.boucle) return montrer(0);
      setFin(true);
      taireMusique(2.4);
      window.setTimeout(onFin, 2600);
      return;
    }
    const { a, b } = prets[k]!;
    let couche: Couche | undefined;
    if (!plan.second && a.url) {
      const r = Math.random;
      couche = {
        cle: ++compteur.current,
        plan: { figure: { famille: plan.famille, cibleId: plan.cibleId, nom: plan.nom, detail: '' } as Photo, tableau: plan.tableau },
        url: a.url,
        ordre: ordreHasard(),
        derive: { x0: (r() - 0.5) * 8, y0: (r() - 0.5) * 8, s0: 1.02 + r() * 0.06, x1: (r() - 0.5) * 8, y1: (r() - 0.5) * 8, s1: 1.14 + r() * 0.1 },
      };
    }
    if (!a.url && !a.video && !plan.carton) return montrer(k + 1);
    // 6.34 : le carton, au premier passage seulement.
    const carton = k === 0 && !cartonVu.current && lignesDuGenerique(m).length > 0;
    if (carton) cartonVu.current = true;
    const v: Projete = { n: ++compteur.current, k, plan, a, ...(b ? { b } : {}), ...(couche ? { couche } : {}), ...(carton ? { carton } : {}) };
    setVues((l) => [...l.slice(-1), v]);
  };
  useEffect(() => {
    if (prets) montrer(0);
  }, [prets]);
  const courant = vues.at(-1);
  useEffect(() => {
    if (!courant || pause || fin) return;
    const d = dureeDansMontage(m, courant.k, courant.a.video) * 1000;
    const id = window.setTimeout(() => montrer(courant.k + 1), d);
    return () => window.clearTimeout(id);
  }, [courant?.n, pause, fin]);
  useEffect(() => () => taireMusique(0.4), []);
  const toucher = () => {
    setCommandes(true);
    window.clearTimeout(masquer.current);
    masquer.current = window.setTimeout(() => setCommandes(false), 3500);
  };
  const quitter = () => {
    taireMusique(0.5);
    onFin();
  };
  // 6.46 : les transitions d'entrée et de sortie du plan, en deux enveloppes (la sortie, puis l'entrée).
  const rendu = (v: Projete) => {
    const corps = renduPlan(v);
    const { entree, sortie } = v.plan;
    const d = dureeDansMontage(m, v.k, v.a.video);
    // 6.51 : les sous-titres du plan, par-dessus tout, tant qu'il est le plan courant.
    const st = v.plan.sousTitres?.length && v === courant ? <SousTitresVivants l={v.plan.sousTitres} d={d} pause={pause} /> : null;
    // 6.53 : l'action d'un combat vivant, en surimpression (seule au milieu du noir pour un carton).
    const act = v.plan.action?.length && v === courant ? <ActionVivante lignes={v.plan.action} carton={!!v.plan.carton} /> : null;
    if (!corps) return corps;
    if (!entree && !sortie && !st && !act) return corps;
    if (!entree && !sortie)
      return (
        <div key={v.n} class="mt-tr">
          {corps}
          {st}
          {act}
        </div>
      );
    const style = { '--tr-d': `${dureeTransition(d)}s`, '--tr-retard': `${d - dureeTransition(d)}s` };
    const dedans = entree ? <div class={`mt-tr mt-tr-e mt-tr-${entree}`}>{corps}</div> : corps;
    return (
      <div key={v.n} class="mt-tr" style={style}>
        {sortie ? <div class={`mt-tr mt-tr-s mt-tr-${sortie}`}>{dedans}</div> : dedans}
        {st}
        {act}
      </div>
    );
  };
  const renduPlan = (v: Projete) => {
    const sortie = v !== courant;
    const neon = v.plan.filtre === 'neon';
    const legende = m.legendes && (
      <div class="sg-legende">
        <p class="sg-nom">{v.b && v.plan.second ? `${v.plan.nom} · ${v.plan.second.nom}` : v.plan.nom}</p>
      </div>
    );
    let corps;
    if (v.b && v.plan.second) {
      const { a: ma, b: mb, ligne } = masques(v.plan.decoupe ?? 'diagonale');
      corps = (
        <div class={`songe-couche mt-double${sortie ? ' sortie' : ''}`}>
          <div class="sg-fond" />
          <div class="mt-cadre">
            <div class="mt-moitie a" style={{ clipPath: ma }}>
              <Media p={v.a} nom={v.plan.nom} />
            </div>
            <div class="mt-moitie b" style={{ clipPath: mb }}>
              <Media p={v.b} nom={v.plan.second.nom} />
            </div>
            <svg class="mt-coupe" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <line x1={ligne[0]} y1={ligne[1]} x2={ligne[2]} y2={ligne[3]} />
            </svg>
          </div>
          <div class="sg-vignette" />
          {legende}
        </div>
      );
    } else if (v.a.video) {
      corps = (
        <div class={`songe-couche sg-film${sortie ? ' sortie' : ''}`}>
          <div class="sg-fond" />
          <VideoVivante v={{ ...v.a.video, boucle: v.a.video.boucle === 'non' ? 'simple' : v.a.video.boucle }} alt={v.plan.nom} classe="sg-portrait" />
          <div class="sg-vignette" />
          {legende}
        </div>
      );
    } else if (v.couche) corps = <CoucheSonge c={v.couche} sortie={sortie} legende={m.legendes ? 'nom' : 'aucune'} />;
    else if (v.plan.carton)
      corps = (
        <div class={`songe-couche cv-carton${sortie ? ' sortie' : ''}`}>
          <div class="sg-fond" />
          <div class="sg-vignette" />
        </div>
      );
    const lignes = v.carton ? lignesDuGenerique(m) : [];
    const carton = lignes.length > 0 && (
      <div class="mt-carton" style={{ '--fin-carton': `${dureeGenerique(lignes.length) - 1}s` }} aria-live="polite">
        {lignes.map((l, i) => (
          <p key={i} class="mt-carton-ligne" style={{ '--retard': `${GENERIQUE.entree + i * GENERIQUE.parLigne}s` }}>
            {l.role && <span class="mt-carton-role">{l.role}</span>}
            <span class="mt-carton-nom">{l.nom}</span>
          </p>
        ))}
      </div>
    );
    const demo = v.plan.filtre === 'demo' && <CoucheDemo texte={(v.plan.scroll ?? '').replace(/\s+/g, ' ')} pause={pause} />;
    if (neon) {
      // 6.37 : le HUB effect. Derrière, l'image filtrée, en plein cadre, glisse lentement ; devant, le plan
      // noir et ses cases, des masques qui s'ouvrent puis se referment.
      const couleur = PALETTE_NEON[couleurDuPlan(v.k) % PALETTE_NEON.length]!;
      const plein = (p: Pret, nom: string) =>
        p.video ? (
          <VideoVivante v={{ ...p.video, boucle: p.video.boucle === 'non' ? 'simple' : p.video.boucle }} alt={nom} classe="mt-hub-media" />
        ) : p.url ? (
          <img class="mt-hub-media" src={p.url} alt={nom} />
        ) : null;
      let fond;
      if (v.b && v.plan.second) {
        const { a: ma, b: mb } = masques(v.plan.decoupe ?? 'diagonale');
        fond = (
          <>
            <div class="mt-hub-moitie" style={{ clipPath: ma }}>
              {plein(v.a, v.plan.nom)}
            </div>
            <div class="mt-hub-moitie" style={{ clipPath: mb }}>
              {plein(v.b, v.plan.second.nom)}
            </div>
          </>
        );
      } else fond = plein(v.a, v.plan.nom);
      return (
        <div key={v.n} class={`mt-hub${sortie ? ' sortie' : ''}`}>
          <AvecEffets plan={v.plan} pause={pause}>
            <div class={`mt-hub-fond${v.k % 2 ? ' inverse' : ''}`}>{fond}</div>
            <CoucheHub k={v.k} duree={dureeDansMontage(m, v.k, v.a.video)} couleur={couleur} pause={pause} />
          </AvecEffets>
          {legende}
          {carton}
        </div>
      );
    }
    return (
      <div key={v.n} class={`mt-plein${demo ? ' mt-plein-demo' : ''}`}>
        <AvecEffets plan={v.plan} pause={pause}>
          {corps}
        </AvecEffets>
        {demo}
        {carton}
      </div>
    );
  };
  return (
    <div
      class={`songe montage${pause ? ' en-pause' : ''}`}
      style={{ '--duree': `${courant ? Math.max(2, dureeDansMontage(m, courant.k, courant.a.video)) : 5}s` }}
      onClick={toucher}
    >
      {!prets && (
        <div class="songe-ouverture">
          <p class="songe-orne">✦</p>
          <p class="songe-titre">{m.nom}</p>
          <p class="songe-sous-titre">{t('montage.preparation', { p: Math.round(avance * 100) })}</p>
        </div>
      )}
      {vues.map(rendu)}
      {fin && <p class="montage-fin">{t('montage.fin')}</p>}
      {commandes && !fin && prets && (
        <div class="songe-commandes" onClick={(e) => e.stopPropagation()}>
          <button disabled={!courant || courant.k <= 0} aria-label={t('montage.precedent')} onClick={() => courant && montrer(Math.max(0, courant.k - 1))}>
            ⏮
          </button>
          <button onClick={() => setPause((x) => !x)}>{pause ? t('songe.reprendre') : t('songe.pause')}</button>
          <button aria-label={t('montage.suivant')} onClick={() => courant && montrer(courant.k + 1)}>
            ⏭
          </button>
          <button onClick={quitter}>{t('montage.quitter')}</button>
          <span class="montage-rang">
            {(courant?.k ?? 0) + 1} / {m.plans.length}
          </span>
        </div>
      )}
    </div>
  );
}
