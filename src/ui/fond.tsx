// 6.36 : le fond d'écran. La photo de l'écran qu'on regarde, derrière tout, voilée pour que le texte reste
// lisible. Elle déborde de l'écran ; si on le veut, elle va et vient : deux balancements lents, de périodes
// différentes (l'un en largeur, l'autre en hauteur), qui ne repassent jamais tout à fait par le même chemin.
import { useEffect, useState } from 'preact/hooks';
import { ECRANS_FOND, enregistrerFond, lireFond, oublierFond, tailleFond, type EcranFond } from '../domaine/fonds';
import { base } from '../donnees/base';
import { changerReglage } from '../domaine/reglages';
import { t } from '../i18n';
import { useReglages } from './reglages';

// Les adresses des photos, gardées tant que l'app vit ; prévenir quand l'une change.
const adresses = new Map<EcranFond, string | null>();
const ecouteurs = new Set<() => void>();
const prevenir = () => ecouteurs.forEach((f) => f());

async function adresse(id: EcranFond): Promise<string | null> {
  if (adresses.has(id)) return adresses.get(id)!;
  const f = await lireFond(base, id).catch(() => undefined);
  const u = f ? URL.createObjectURL(new Blob([f.donnees], { type: f.type })) : null;
  adresses.set(id, u);
  return u;
}
function oublierAdresse(id: EcranFond) {
  const u = adresses.get(id);
  if (u) URL.revokeObjectURL(u);
  adresses.delete(id);
}

function useAdresse(id: EcranFond | undefined): string | null | undefined {
  const [u, setU] = useState<string | null>();
  useEffect(() => {
    if (!id) return setU(undefined);
    let vivant = true;
    const lire = () => void adresse(id).then((x) => vivant && setU(x));
    lire();
    ecouteurs.add(lire);
    return () => {
      vivant = false;
      ecouteurs.delete(lire);
    };
  }, [id]);
  return u;
}

/** Réduire une photo choisie à la taille d'un fond (sans recadrer), en JPEG. */
async function preparerFond(f: Blob): Promise<{ type: string; donnees: ArrayBuffer }> {
  const bmp = await createImageBitmap(f);
  const { w, h } = tailleFond(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const b = await new Promise<Blob>((ok, ko) => c.toBlob((v) => (v ? ok(v) : ko(new Error('toile'))), 'image/jpeg', 0.85));
  return { type: 'image/jpeg', donnees: await b.arrayBuffer() };
}

/** La couche du fond, derrière tout l'écran. */
export function FondDEcran({ ecran }: { ecran: EcranFond }) {
  const r = useReglages();
  const u = useAdresse(r.fondsEcran ? ecran : undefined);
  if (!r.fondsEcran || !u) return null;
  return (
    <div class={`fond-ecran${r.fondsBouge ? ' bouge' : ''}`} aria-hidden="true">
      <div class="fond-large">
        <div class="fond-haut">
          <img key={u} src={u} alt="" />
        </div>
      </div>
      <div class="fond-voile" />
    </div>
  );
}

function LigneFond({ id }: { id: EcranFond }) {
  const u = useAdresse(id);
  const [attente, setAttente] = useState(false);
  return (
    <div class="ligne-fond">
      <span class="fond-vignette">{u && <img src={u} alt="" />}</span>
      <span class="ligne-fond-nom">{t(`fonds.ecran.${id}`)}</span>
      <label class={`choix mini${attente ? ' attente' : ''}`}>
        {u ? t('fonds.changer') : t('fonds.choisir')}
        <input
          type="file"
          accept="image/*"
          hidden
          disabled={attente}
          onChange={async (e) => {
            const input = e.target as HTMLInputElement;
            const f = input.files?.[0];
            input.value = '';
            if (!f) return;
            setAttente(true);
            try {
              await enregistrerFond(base, id, await preparerFond(f));
              oublierAdresse(id);
              prevenir();
            } catch {
              alert(t('fonds.illisible'));
            } finally {
              setAttente(false);
            }
          }}
        />
      </label>
      {u && (
        <button
          class="choix mini"
          aria-label={t('fonds.retirer', { ecran: t(`fonds.ecran.${id}`) })}
          onClick={async () => {
            await oublierFond(base, id);
            oublierAdresse(id);
            prevenir();
          }}
        >
          ✕
        </button>
      )}
    </div>
  );
}

/** Les réglages des fonds : la case, le balancement, et une photo par écran. */
export function ReglagesFonds() {
  const r = useReglages();
  return (
    <>
      <label class="case">
        <input type="checkbox" checked={r.fondsEcran} onChange={(e) => changerReglage('fondsEcran', (e.target as HTMLInputElement).checked)} />
        {t('reglages.fondsEcran')}
      </label>
      {r.fondsEcran && (
        <>
          <label class="case">
            <input type="checkbox" checked={r.fondsBouge} onChange={(e) => changerReglage('fondsBouge', (e.target as HTMLInputElement).checked)} />
            {t('reglages.fondsBouge')}
          </label>
          <div class="fonds-liste">
            {ECRANS_FOND.map((id) => (
              <LigneFond key={id} id={id} />
            ))}
          </div>
          <p class="contexte">{t('reglages.fonds.aide')}</p>
        </>
      )}
    </>
  );
}
