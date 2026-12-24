// 6.31 : les courtes vidéos. On en choisit 1 à 10 secondes (6.71) dans une prise, on les réduit en un carré de
// petites images (20 par seconde, muettes), et on les rejoue sur une toile : une fois, en boucle, ou en
// boucle fondue, où la fin se fond dans le début et la couture disparaît.
import { useEffect, useRef, useState } from 'preact/hooks';
import { carreCentre } from '../domaine/portraits';
import {
  COTE_VIDEO,
  DUREE_MAX,
  DUREE_MIN,
  fonduMax,
  FONDU_MIN,
  imageAuTemps,
  IMAGES_PAR_SECONDE,
  type Boucle,
  type VideoFiche,
} from '../domaine/videos';
import { t } from '../i18n';

const calme = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- de la prise aux images

/** Attendre un événement d'un élément vidéo (avec un délai de grâce : certains téléphones l'oublient). */
function attendre(v: HTMLVideoElement, ev: string, delai = 4000): Promise<void> {
  return new Promise((ok, ko) => {
    const fini = () => {
      clearTimeout(id);
      v.removeEventListener(ev, fini);
      ok();
    };
    const id = setTimeout(() => {
      v.removeEventListener(ev, fini);
      ev === 'seeked' ? ok() : ko(new Error(ev));
    }, delai);
    v.addEventListener(ev, fini);
  });
}

/** Ouvrir une prise dans un élément vidéo muet, prêt à être parcouru. */
export async function ouvrirPrise(f: Blob): Promise<{ video: HTMLVideoElement; url: string; duree: number }> {
  const url = URL.createObjectURL(f);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');
  // 6.53.1 : posée dans la page (invisible) : Safari charge plus sûrement une vidéo qui y est.
  video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1';
  document.body.appendChild(video);
  video.src = url;
  video.load();
  try {
    if (video.readyState < 2) {
      try {
        await attendre(video, 'loadeddata', 8000);
      } catch {
        // Safari ne charge parfois rien tant qu'on ne lit pas : on lance (muet), puis on arrête.
        await video.play().catch(() => undefined);
        if (video.readyState < 2) await attendre(video, 'loadeddata', 12000);
        video.pause();
      }
    }
  } catch (e) {
    video.remove();
    URL.revokeObjectURL(url);
    throw e;
  }
  return { video, url, duree: Number.isFinite(video.duration) ? video.duration : DUREE_MAX };
}

/**
 * Découper `duree` secondes à partir de `debut` en images carrées (le plus grand carré centré), JPEG.
 * `progres` reçoit l'avancement, de 0 à 1.
 */
export async function preparerVideo(
  video: HTMLVideoElement,
  debut: number,
  duree: number,
  progres: (p: number) => void = () => undefined,
): Promise<{ images: ArrayBuffer[]; fps: number; cote: number }> {
  const fps = IMAGES_PAR_SECONDE;
  const n = Math.max(2, Math.round(Math.max(DUREE_MIN, Math.min(DUREE_MAX, duree)) * fps));
  const { sx, sy, cote } = carreCentre(video.videoWidth, video.videoHeight);
  const sortie = Math.min(COTE_VIDEO, cote);
  const toile = document.createElement('canvas');
  toile.width = sortie;
  toile.height = sortie;
  const ctx = toile.getContext('2d');
  if (!ctx) throw new Error(t('carteM.toile'));
  ctx.imageSmoothingQuality = 'high';
  const images: ArrayBuffer[] = [];
  for (let i = 0; i < n; i++) {
    const tps = Math.min(video.duration - 0.01, debut + i / fps);
    if (Math.abs(video.currentTime - tps) > 0.001) {
      video.currentTime = tps;
      await attendre(video, 'seeked', 2500);
    }
    ctx.drawImage(video, sx, sy, cote, cote, 0, 0, sortie, sortie);
    const b = await new Promise<Blob>((ok, ko) => toile.toBlob((x) => (x ? ok(x) : ko(new Error(t('carteM.illisible')))), 'image/jpeg', 0.82));
    images.push(await b.arrayBuffer());
    progres((i + 1) / n);
  }
  return { images, fps, cote: sortie };
}

// ---------------------------------------------------------------- la lecture

/** Les images d'une vidéo, décodées (réduites pour une vignette). */
function useImages(v: VideoFiche, taille?: number): ImageBitmap[] | undefined {
  const [imgs, setImgs] = useState<ImageBitmap[]>();
  useEffect(() => {
    let vivant = true;
    const opts = taille ? { resizeWidth: taille, resizeHeight: taille, resizeQuality: 'medium' as const } : undefined;
    Promise.all(v.images.map((d) => createImageBitmap(new Blob([d], { type: 'image/jpeg' }), opts ?? {})))
      .then((x) => {
        if (vivant) setImgs(x);
        else x.forEach((b) => b.close());
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
      setImgs((x) => {
        x?.forEach((b) => b.close());
        return undefined;
      });
    };
  }, [v.id, v.priseLe, taille]);
  return imgs;
}

/** 6.51 : l'image d'une vidéo à l'instant t (en secondes depuis le début du tour) : pour placer un sous-titre. */
export function VideoAuTemps({ v, t: tps, alt }: { v: VideoFiche; t: number; alt: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const imgs = useImages(v);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !imgs?.length) return;
    cv.width = imgs[0]!.width;
    cv.height = imgs[0]!.height;
    const { a, b, w } = imageAuTemps(tps, imgs.length, v.fps, v.boucle, v.fondu);
    ctx.globalAlpha = 1;
    ctx.drawImage(imgs[a]!, 0, 0);
    if (b !== undefined && w > 0) {
      ctx.globalAlpha = w;
      ctx.drawImage(imgs[b]!, 0, 0);
      ctx.globalAlpha = 1;
    }
  }, [imgs, tps]);
  return <canvas ref={ref} class="video-vivante" role="img" aria-label={alt} />;
}

/**
 * Une vidéo vivante sur une toile. Elle ne joue que lorsqu'elle est à l'écran ; si le téléphone demande
 * moins d'animations, elle reste sur sa première image. `jeton` change : on rejoue depuis le début.
 */
export function VideoVivante({ v, petit = false, alt, jeton = 0, classe = '' }: { v: VideoFiche; petit?: boolean; alt: string; jeton?: number; classe?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const imgs = useImages(v, petit ? 128 : undefined);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx || !imgs?.length) return;
    cv.width = imgs[0]!.width;
    cv.height = imgs[0]!.height;
    const peindre = (tps: number) => {
      const { a, b, w } = imageAuTemps(tps, imgs.length, v.fps, v.boucle, v.fondu);
      ctx.globalAlpha = 1;
      ctx.drawImage(imgs[a]!, 0, 0);
      if (b !== undefined && w > 0) {
        ctx.globalAlpha = w;
        ctx.drawImage(imgs[b]!, 0, 0);
        ctx.globalAlpha = 1;
      }
    };
    peindre(0);
    if (calme()) return;
    let id = 0;
    let visible = true;
    let depart = performance.now();
    let pause = 0;
    const vue = new IntersectionObserver(([e]) => {
      const etait = visible;
      visible = !!e?.isIntersecting;
      if (visible && !etait) {
        depart += performance.now() - pause;
        id = requestAnimationFrame(tour);
      } else if (!visible && etait) {
        pause = performance.now();
        cancelAnimationFrame(id);
      }
    });
    vue.observe(cv);
    const tour = (ms: number) => {
      const tps = (ms - depart) / 1000;
      peindre(tps);
      // Une fois : on s'arrête sur la dernière image.
      if (v.boucle === 'non' && tps * v.fps >= imgs.length) return;
      if (visible) id = requestAnimationFrame(tour);
    };
    id = requestAnimationFrame(tour);
    return () => {
      cancelAnimationFrame(id);
      vue.disconnect();
    };
  }, [imgs, v.boucle, v.fondu, jeton]);
  return <canvas ref={ref} class={`video-vivante ${classe}`} role="img" aria-label={alt} />;
}

// ---------------------------------------------------------------- les réglages

export function ReglagesVideo({ v, onChange, onRejouer }: { v: VideoFiche; onChange: (r: { boucle?: Boucle; fondu?: number }) => void; onRejouer: () => void }) {
  const max = fonduMax(v.images.length, v.fps);
  const duree = v.images.length / v.fps;
  return (
    <div class="video-reglages">
      <div class="grille-choix trois" role="radiogroup" aria-label={t('video.boucle')}>
        {(['non', 'simple', 'fondue'] as const).map((b) => (
          <button key={b} role="radio" aria-checked={v.boucle === b} class={v.boucle === b ? 'choix actif' : 'choix'} onClick={() => onChange({ boucle: b })}>
            {t(`video.boucle.${b}`)}
          </button>
        ))}
      </div>
      {v.boucle === 'fondue' && (
        <label class="video-fondu">
          <span>{t('video.fondu', { s: v.fondu.toFixed(1).replace('.', t('video.virgule')) })}</span>
          <input type="range" min={FONDU_MIN} max={max} step={0.1} value={v.fondu} onInput={(e) => onChange({ fondu: Number((e.target as HTMLInputElement).value) })} />
        </label>
      )}
      <p class="contexte">
        {t('video.duree', { s: duree.toFixed(1).replace('.', t('video.virgule')) })} · {t(`video.aide.${v.boucle}`)}
      </p>
      {v.boucle === 'non' && (
        <button class="choix" onClick={onRejouer}>
          {t('video.rejouer')}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- le choix des secondes

/** Après la prise : choisir 1 à 10 secondes, voir l'extrait, puis garder. */
export function EditeurVideo({ fichier, onGarder, onAnnuler }: { fichier: File; onGarder: (v: { images: ArrayBuffer[]; fps: number; cote: number }) => Promise<void>; onAnnuler: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [prise, setPrise] = useState<{ video: HTMLVideoElement; url: string; duree: number }>();
  /** 6.53.1 : la prise ne s'ouvre pas, ou l'extrait n'a pas pu être gardé. */
  const [erreur, setErreur] = useState<'ouverture' | 'garde'>();
  const [debut, setDebut] = useState(0);
  const [longueur, setLongueur] = useState(DUREE_MAX);
  const [progres, setProgres] = useState<number>();
  useEffect(() => {
    let p: { url: string; video: HTMLVideoElement } | undefined;
    ouvrirPrise(fichier)
      .then((x) => {
        p = x;
        setPrise(x);
        setLongueur(Math.max(DUREE_MIN, Math.min(DUREE_MAX, Math.floor(x.duree * 10) / 10)));
      })
      .catch((e) => {
        console.error('vidéo : ouverture', e);
        setErreur('ouverture');
      });
    return () => {
      if (p) {
        p.video.remove();
        URL.revokeObjectURL(p.url);
      }
    };
  }, [fichier]);
  // L'aperçu : l'extrait choisi, en boucle, muet.
  useEffect(() => {
    const v = ref.current;
    if (!v || !prise) return;
    v.currentTime = debut;
    void v.play().catch(() => undefined);
    const garde = () => {
      if (v.currentTime >= debut + longueur || v.currentTime < debut) v.currentTime = debut;
    };
    v.addEventListener('timeupdate', garde);
    return () => v.removeEventListener('timeupdate', garde);
  }, [prise, debut, longueur]);
  const dureePrise = prise?.duree ?? 0;
  const longueurMax = Math.max(DUREE_MIN, Math.min(DUREE_MAX, dureePrise));
  const debutMax = Math.max(0, dureePrise - longueur);
  const garder = async () => {
    if (!prise) return;
    ref.current?.pause();
    setProgres(0);
    try {
      await onGarder(await preparerVideo(prise.video, debut, longueur, setProgres));
    } catch (e) {
      console.error('vidéo : garde', e);
      setErreur('garde');
      setProgres(undefined);
    }
  };
  const fmt = (s: number) => s.toFixed(1).replace('.', t('video.virgule'));
  return (
    <div class="portrait-grand" role="dialog" aria-label={t('video.titre')} onClick={(e) => e.stopPropagation()}>
      <div class="portrait-grand-boite video-editeur">
        <h2>{t('video.titre')}</h2>
        {erreur ? (
          <p class="contexte">{t(erreur === 'garde' ? 'video.pasGardee' : 'video.illisible')}</p>
        ) : !prise ? (
          <p class="contexte">{t('video.ouverture')}</p>
        ) : (
          <>
            <div class="video-apercu">
              <video ref={ref} src={prise.url} muted playsInline loop={false} />
            </div>
            {dureePrise > DUREE_MIN && (
              <>
                <label class="video-fondu">
                  <span>{t('video.longueur', { s: fmt(longueur) })}</span>
                  <input type="range" min={DUREE_MIN} max={longueurMax} step={0.1} value={longueur} onInput={(e) => {
                    const l = Number((e.target as HTMLInputElement).value);
                    setLongueur(l);
                    setDebut((d) => Math.min(d, Math.max(0, dureePrise - l)));
                  }} />
                </label>
                {debutMax > 0.05 && (
                  <label class="video-fondu">
                    <span>{t('video.debut', { s: fmt(debut) })}</span>
                    <input type="range" min={0} max={debutMax} step={0.1} value={debut} onInput={(e) => setDebut(Number((e.target as HTMLInputElement).value))} />
                  </label>
                )}
              </>
            )}
            <p class="contexte">{t('video.muette')}</p>
            {progres !== undefined && (
              <div class="video-progres" role="progressbar" aria-valuenow={Math.round(progres * 100)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${progres * 100}%` }} />
              </div>
            )}
          </>
        )}
        <div class="rangee">
          {prise && !erreur && (
            <button class="choix actif" disabled={progres !== undefined} onClick={garder}>
              {progres !== undefined ? t('video.preparation') : t('video.garder')}
            </button>
          )}
          <button class="choix" disabled={progres !== undefined} onClick={onAnnuler}>
            {t('commun.annuler')}
          </button>
        </div>
      </div>
    </div>
  );
}
