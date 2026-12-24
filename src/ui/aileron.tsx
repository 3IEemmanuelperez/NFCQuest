// 6.62 : l'aileron du haut du zeppelin, à nos couleurs : une image par côté, choisie dans le téléphone ou
// prise sur le moment, recadrée au centre en rectangle (16:10) et peinte sur l'empennage, cerclée d'or.
import { useEffect, useState } from 'preact/hooks';
import { COTES_AILERON, ecrireAileron, lireAileron, PROPORTION_AILERON, recadrage, type CoteAileron } from '../domaine/aileron';
import { base } from '../donnees/base';
import { t } from '../i18n';

/** Une image choisie, recadrée (16:10, 640 × 400) et redonnée en JPEG. */
export async function recadrerPourAileron(f: Blob): Promise<string> {
  const bmp = await createImageBitmap(f);
  const r = recadrage(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = Math.round(640 / PROPORTION_AILERON);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', 0.86);
}

/** Une data URL, prête pour une texture. */
export const imageDe = (url: string) =>
  new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = url;
  });

export function PanneauAileron({ onChange }: { onChange: (cote: CoteAileron, url: string | undefined) => void }) {
  const [images, setImages] = useState<Partial<Record<CoteAileron, string>>>({});
  useEffect(() => {
    void Promise.all(COTES_AILERON.map(async (c) => [c, await lireAileron(base, c)] as const)).then((l) => setImages(Object.fromEntries(l.filter(([, v]) => v))));
  }, []);
  const changer = async (c: CoteAileron, f: File | undefined) => {
    if (!f) return;
    const url = await recadrerPourAileron(f);
    await ecrireAileron(base, c, url);
    setImages((x) => ({ ...x, [c]: url }));
    onChange(c, url);
  };
  return (
    <div class="carte aileron">
      <p class="meteo-titre">🎨 {t('zep.aileron')}</p>
      <p class="contexte">{t('zep.aileronAide')}</p>
      {COTES_AILERON.map((c) => (
        <div key={c} class="aileron-cote">
          <span class="aileron-nom">{t(`zep.cote.${c}`)}</span>
          <div class="aileron-apercu">{images[c] ? <img src={images[c]} alt="" /> : <span>{t('zep.aileronVide')}</span>}</div>
          <div class="rangee">
            <label class="choix mini">
              {t('zep.aileronChoisir')}
              <input type="file" accept="image/*" hidden onChange={(e) => void changer(c, (e.target as HTMLInputElement).files?.[0])} />
            </label>
            <label class="choix mini">
              {t('zep.aileronPhoto')}
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => void changer(c, (e.target as HTMLInputElement).files?.[0])} />
            </label>
            {images[c] && (
              <button
                class="choix mini"
                onClick={async () => {
                  await ecrireAileron(base, c, undefined);
                  setImages((x) => {
                    const y = { ...x };
                    delete y[c];
                    return y;
                  });
                  onChange(c, undefined);
                }}
              >
                {t('zep.aileronRetirer')}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
