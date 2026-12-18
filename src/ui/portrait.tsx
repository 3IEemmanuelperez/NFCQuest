// Le portrait d'une fiche, en haut à droite : un cadre doré, comme un tableau accroché au mur d'un
// château. Vide, il attend sa photo ; plein, un toucher l'agrandit. Depuis la 4.0, toutes les
// familles en ont un : créatures, héros, PNJ, lieux, objets magiques, haltes et événements,
// donjons, aventures, quêtes. Le petit cadre se glisse dans une ligne de liste.
import { useEffect, useState } from 'preact/hooks';
import { avecImage, enregistrerImage, lireImage, retirerImage, type Famille, type ImageLue } from '../domaine/images';
import { carreCentre } from '../domaine/portraits';
import { base } from '../donnees/base';
import { Ico } from './icones';
import { t, locale } from '../i18n';

/** Garder le plus grand carré centré de la photo, réduit, en JPEG. */
async function preparerPortrait(f: File): Promise<{ type: string; donnees: ArrayBuffer }> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { sx, sy, cote, sortie } = carreCentre(img.naturalWidth, img.naturalHeight);
    const toile = document.createElement('canvas');
    toile.width = sortie;
    toile.height = sortie;
    const ctx = toile.getContext('2d');
    if (!ctx) throw new Error(t('carteM.toile'));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cote, cote, 0, 0, sortie, sortie);
    const blob = await new Promise<Blob>((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error(t('carteM.illisible')))), 'image/jpeg', 0.86));
    return { type: 'image/jpeg', donnees: await blob.arrayBuffer() };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Les listes du Bestiaire écrivent en orange le nom des créatures qui ont leur photo ; le
// Questadex et le Songe suivent aussi chaque photo prise ou retirée.
const ecouteurs = new Set<() => void>();
export function signalerImages() {
  for (const f of ecouteurs) f();
}
/** Être prévenu quand une photo change, n'importe où. */
export function surImages(f: () => void): () => void {
  ecouteurs.add(f);
  return () => ecouteurs.delete(f);
}
export function useAvecPortrait(famille: Famille = 'creature'): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let vivant = true;
    const relire = () => void avecImage(base, famille).then((s) => vivant && setIds(s));
    relire();
    ecouteurs.add(relire);
    return () => {
      vivant = false;
      ecouteurs.delete(relire);
    };
  }, []);
  return ids;
}

export function useLien(p: ImageLue | undefined): string | undefined {
  const [lien, setLien] = useState<string>();
  useEffect(() => {
    if (!p) return setLien(undefined);
    const u = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
    setLien(u);
    return () => URL.revokeObjectURL(u);
  }, [p?.priseLe]);
  return lien;
}

/** Un appareil photo dessiné, pour un bouton sans texte. */
function AppareilPhoto() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" class="appareil">
      <path
        d="M8.5 5.5 9.8 3.8h4.4l1.3 1.7H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linejoin="round"
      />
      <circle cx="12" cy="12.5" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6" />
    </svg>
  );
}

/** Le choix d'une photo : l'appareil ou la photothèque, au choix du téléphone. */
function ChoixPortrait({
  famille,
  cibleId,
  nom,
  children,
  classe,
  onFait,
}: {
  famille: Famille;
  cibleId: string;
  nom: string;
  children: preact.ComponentChildren;
  classe: string;
  onFait: () => void;
}) {
  const [attente, setAttente] = useState(false);
  return (
    <label class={`${classe}${attente ? ' attente' : ''}`} aria-label={`Photographier ${nom}`} title={`Photographier ${nom}`}>
      {children}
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
            await enregistrerImage(base, famille, cibleId, await preparerPortrait(f));
            signalerImages();
            onFait();
          } catch {
            // Une image illisible : rien ne change, le cadre reste tel quel.
          } finally {
            setAttente(false);
          }
        }}
      />
    </label>
  );
}

/** Le cadre doré et ses quatre coins. */
function Cadre({ children, vide = false, petit = false }: { children: preact.ComponentChildren; vide?: boolean; petit?: boolean }) {
  return (
    <span class={`portrait${vide ? ' vide' : ''}${petit ? ' petit' : ''}`}>
      <span class="portrait-coin hg" aria-hidden="true" />
      <span class="portrait-coin hd" aria-hidden="true" />
      <span class="portrait-coin bg" aria-hidden="true" />
      <span class="portrait-coin bd" aria-hidden="true" />
      <span class="portrait-toile">{children}</span>
    </span>
  );
}

export function PortraitCreature({ creatureId, nom }: { creatureId: string; nom: string }) {
  return <PortraitDe famille="creature" cibleId={creatureId} nom={nom} />;
}

/** Le cadre d'une fiche, de n'importe quelle famille ; `petit` pour une ligne de liste. */
export function PortraitDe({ famille, cibleId, nom, petit = false }: { famille: Famille; cibleId: string; nom: string; petit?: boolean }) {
  const [p, setP] = useState<ImageLue | null>();
  const [grand, setGrand] = useState(false);
  const relire = () => void lireImage(base, famille, cibleId).then((x) => setP(x ?? null));
  useEffect(() => {
    relire();
    setGrand(false);
  }, [famille, cibleId]);
  const lien = useLien(p ?? undefined);
  if (p === undefined) return <span class={petit ? 'portrait-place petit' : 'portrait-place'} />;
  if (!p)
    return (
      <ChoixPortrait famille={famille} cibleId={cibleId} nom={nom} classe={petit ? 'portrait-bouton petit' : 'portrait-bouton'} onFait={relire}>
        <Cadre vide petit={petit}>
          <AppareilPhoto />
        </Cadre>
      </ChoixPortrait>
    );
  return (
    <>
      <button
        class={petit ? 'portrait-bouton petit' : 'portrait-bouton'}
        aria-label={t('portrait.voir', { nom })}
        onClick={(e) => {
          e.stopPropagation();
          setGrand(true);
        }}
      >
        <Cadre petit={petit}>{lien && <img src={lien} alt={t('portrait.photo', { nom })} />}</Cadre>
      </button>
      {grand && (
        <div class="portrait-grand" role="dialog" aria-label={t('portrait.portrait', { nom })} onClick={() => setGrand(false)}>
          <div class="portrait-grand-boite" onClick={(e) => e.stopPropagation()}>
            <Cadre>{lien && <img src={lien} alt={t('portrait.photo', { nom })} />}</Cadre>
            <p class="portrait-legende">
              {nom}
              <span class="contexte"> · {new Date(p.priseLe).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </p>
            <div class="rangee">
              <ChoixPortrait
                famille={famille}
                cibleId={cibleId}
                nom={nom}
                classe="choix"
                onFait={() => {
                  relire();
                  setGrand(false);
                }}
              >
                <AppareilPhoto /> {t('portrait.changer')}
              </ChoixPortrait>
              <button
                class="choix"
                onClick={async () => {
                  await retirerImage(base, famille, cibleId);
                  signalerImages();
                  setGrand(false);
                  relire();
                }}
              >
                <Ico n="annuler" /> {t('portrait.retirer')}
              </button>
              <button class="choix" onClick={() => setGrand(false)}>
                {t('commun.fermer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
