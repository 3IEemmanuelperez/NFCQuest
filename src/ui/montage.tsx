// 6.32 : le banc de montage, sous les songes. On enchaîne photos et courtes vidéos : chaque photo dans un
// tableau du Songe pour quelques secondes, chaque vidéo pour quelques tours. Puis on rejoue en plein écran.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FAMILLES, lireImage, type Famille } from '../domaine/images';
import {
  deplacer,
  dureeMontage,
  dureePlan,
  DUREES_PHOTO,
  effacerMontage,
  enregistrerMontage,
  FOIS,
  listerMontages,
  nouveauMontage,
  nouveauPlan,
  type Montage,
  type PlanMontage,
} from '../domaine/montage';
import type { Photo } from '../domaine/questadex';
import { TABLEAUX, type Tableau } from '../domaine/songe';
import type { VideoFiche } from '../domaine/videos';
import { base } from '../donnees/base';
import { t, tp } from '../i18n';
import { Bouton } from './commun';
import { CoucheSonge, ordreHasard, urlDe, type Couche } from './songe';
import { VideoVivante } from './video';

const cle = (p: { famille: Famille; cibleId: string }) => `${p.famille}:${p.cibleId}`;
const duree = (s: number) => (s < 60 ? t('montage.secondes', { n: Math.round(s) }) : t('montage.minutes', { m: Math.floor(s / 60), s: String(Math.round(s % 60)).padStart(2, '0') }));

/** Toutes les vidéos, par clé (`famille:cibleId`). */
function useVideos(): Map<string, VideoFiche> | undefined {
  const [m, setM] = useState<Map<string, VideoFiche>>();
  useEffect(() => {
    void base.videos.toArray().then((l) => setM(new Map(l.map((v) => [v.id, v]))));
  }, []);
  return m;
}

/** Une miniature, lue quand elle arrive à l'écran. */
function Miniature({ f, video }: { f: { famille: Famille; cibleId: string; nom: string }; video?: VideoFiche }) {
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

// ---------------------------------------------------------------- la liste, sous les songes

export function BancDeMontage({ figures }: { figures: Photo[] }) {
  const [montages, setMontages] = useState<Montage[]>([]);
  const [edite, setEdite] = useState<Montage>();
  const [joue, setJoue] = useState<Montage>();
  const videos = useVideos();
  const relire = () => void listerMontages(base).then(setMontages);
  useEffect(relire, []);
  if (joue && videos) return <LecteurMontage m={joue} videos={videos} onFin={() => setJoue(undefined)} />;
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
  const plan = (id: string, p: Partial<PlanMontage>) => setM((x) => ({ ...x, plans: x.plans.map((y) => (y.id === id ? { ...y, ...p } : y)) }));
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
      <ol class="mt-plans">
        {m.plans.map((p, i) => {
          const v = videos.get(cle(p));
          return (
            <li key={p.id} class="mt-plan">
              <Miniature f={p} {...(v ? { video: v } : {})} />
              <div class="mt-corps">
                <p class="mt-nom">
                  <span class="mt-rang">{i + 1}.</span> {p.nom}
                </p>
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
                    <select class="saisie mt-tableau" value={p.tableau} aria-label={t('montage.tableau')} onChange={(e) => plan(p.id, { tableau: (e.target as HTMLSelectElement).value as Tableau })}>
                      {TABLEAUX.map((x) => (
                        <option key={x.t} value={x.t}>
                          {x.nom}
                        </option>
                      ))}
                    </select>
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
          );
        })}
      </ol>
      {!m.plans.length && <p class="contexte">{t('montage.vide')}</p>}
      <Bouton icone="ajouter" onClick={() => setChoisir(true)}>
        {t('montage.ajouter')}
      </Bouton>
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
function ChoixPlans({ figures, videos, onFini }: { figures: Photo[]; videos: Map<string, VideoFiche>; onFini: (l: PlanMontage[]) => void }) {
  const [famille, setFamille] = useState<Famille | 'video' | 'tout'>('tout');
  const [pris, setPris] = useState<Photo[]>([]);
  const liste = useMemo(
    () => figures.filter((f) => famille === 'tout' || (famille === 'video' ? videos.has(cle(f)) : f.famille === famille)),
    [figures, famille, videos],
  );
  const rang = (f: Photo) => pris.findIndex((x) => cle(x) === cle(f));
  return (
    <section class="editeur-songe choix-plans">
      <h1>{t('montage.choisir')}</h1>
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
              onClick={() => setPris((l) => (r >= 0 ? l.filter((_, i) => i !== r) : [...l, f]))}
            >
              <Miniature f={f} {...(v ? { video: v } : {})} />
              <span class="mt-tuile-nom">{f.nom}</span>
              {r >= 0 && <span class="mt-ordre-pris">{r + 1}</span>}
            </button>
          );
        })}
      </div>
      <div class="rangee mt-pied">
        <Bouton icone="ajouter" desactive={!pris.length} onClick={() => onFini(pris.map((f) => nouveauPlan(f, videos.has(cle(f)))))}>
          {t('montage.ajouterN', { n: pris.length })}
        </Bouton>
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
  plan: PlanMontage;
  couche?: Couche;
  video?: VideoFiche;
}

function LecteurMontage({ m, videos, onFin }: { m: Montage; videos: Map<string, VideoFiche>; onFin: () => void }) {
  const [vues, setVues] = useState<Projete[]>([]);
  const [i, setI] = useState(-1);
  const [pause, setPause] = useState(false);
  const [commandes, setCommandes] = useState(false);
  const [fin, setFin] = useState(false);
  const compteur = useRef(0);
  const masquer = useRef<number | undefined>(undefined);

  // Préparer le plan `k` (l'image décodée d'une photo), puis le montrer en fondu.
  const montrer = async (k: number) => {
    const plan = m.plans[k];
    if (!plan) {
      if (m.boucle) return void montrer(0);
      setFin(true);
      window.setTimeout(onFin, 2600);
      return;
    }
    const video = plan.sorte === 'video' ? videos.get(cle(plan)) : undefined;
    let couche: Couche | undefined;
    if (!video) {
      const url = await urlDe(plan);
      if (!url) return void montrer(k + 1);
      const r = Math.random;
      couche = {
        cle: ++compteur.current,
        plan: { figure: { famille: plan.famille, cibleId: plan.cibleId, nom: plan.nom, detail: '' } as Photo, tableau: plan.tableau },
        url,
        ordre: ordreHasard(),
        derive: { x0: (r() - 0.5) * 8, y0: (r() - 0.5) * 8, s0: 1.02 + r() * 0.06, x1: (r() - 0.5) * 8, y1: (r() - 0.5) * 8, s1: 1.14 + r() * 0.1 },
      };
    }
    const p: Projete = { n: ++compteur.current, plan, ...(couche ? { couche } : {}), ...(video ? { video } : {}) };
    setVues((l) => {
      for (const x of l.slice(0, -1)) if (x.couche) URL.revokeObjectURL(x.couche.url);
      return [...l.slice(-1), p];
    });
    setI(k);
  };
  useEffect(() => {
    void montrer(0);
  }, []);
  // Le temps de chaque plan, puis le suivant (sauf en pause).
  const courant = vues.at(-1);
  useEffect(() => {
    if (!courant || pause || fin) return;
    const d = dureePlan(courant.plan, courant.video) * 1000;
    const id = window.setTimeout(() => void montrer(i + 1), d);
    return () => window.clearTimeout(id);
  }, [courant?.n, pause, fin]);
  const toucher = () => {
    setCommandes(true);
    window.clearTimeout(masquer.current);
    masquer.current = window.setTimeout(() => setCommandes(false), 3500);
  };
  return (
    <div
      class={`songe montage${pause ? ' en-pause' : ''}`}
      style={{ '--duree': `${courant ? Math.max(2, dureePlan(courant.plan, courant.video)) : 5}s` }}
      onClick={toucher}
    >
      {vues.map((v) =>
        v.video ? (
          <div key={v.n} class={`songe-couche sg-film${v !== courant ? ' sortie' : ''}`}>
            <div class="sg-fond" />
            <VideoVivante v={{ ...v.video, boucle: v.video.boucle === 'non' ? 'simple' : v.video.boucle }} alt={v.plan.nom} classe="sg-portrait" />
            <div class="sg-vignette" />
            {m.legendes && (
              <div class="sg-legende">
                <p class="sg-nom">{v.plan.nom}</p>
              </div>
            )}
          </div>
        ) : (
          v.couche && <CoucheSonge key={v.n} c={v.couche} sortie={v !== courant} legende={m.legendes ? 'nom' : 'aucune'} />
        ),
      )}
      {fin && <p class="montage-fin">{t('montage.fin')}</p>}
      {commandes && !fin && (
        <div class="songe-commandes" onClick={(e) => e.stopPropagation()}>
          <button disabled={i <= 0} aria-label={t('montage.precedent')} onClick={() => void montrer(Math.max(0, i - 1))}>
            ⏮
          </button>
          <button onClick={() => setPause((x) => !x)}>{pause ? t('songe.reprendre') : t('songe.pause')}</button>
          <button aria-label={t('montage.suivant')} onClick={() => void montrer(i + 1)}>
            ⏭
          </button>
          <button onClick={onFin}>{t('montage.quitter')}</button>
          <span class="montage-rang">
            {i + 1} / {m.plans.length}
          </span>
        </div>
      )}
    </div>
  );
}

