// Le portrait d'une créature, en haut à droite de sa fiche : un cadre doré, comme un tableau
// accroché au mur d'un château. Vide, il attend sa photo ; plein, un toucher l'agrandit.
import { useEffect, useState } from 'preact/hooks';
import { carreCentre, creaturesAvecPortrait, enregistrerPortrait, lirePortrait, retirerPortrait, type Portrait } from '../domaine/portraits';
import { base } from '../donnees/base';
import { Ico } from './icones';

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
    if (!ctx) throw new Error('Toile indisponible');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cote, cote, 0, 0, sortie, sortie);
    const blob = await new Promise<Blob>((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error('Image illisible'))), 'image/jpeg', 0.86));
    return { type: 'image/jpeg', donnees: await blob.arrayBuffer() };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Les listes du Bestiaire écrivent en orange le nom des créatures qui ont leur photo.
const ecouteurs = new Set<() => void>();
function signalerPortraits() {
  for (const f of ecouteurs) f();
}
export function useAvecPortrait(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    let vivant = true;
    const relire = () => void creaturesAvecPortrait(base).then((s) => vivant && setIds(s));
    relire();
    ecouteurs.add(relire);
    return () => {
      vivant = false;
      ecouteurs.delete(relire);
    };
  }, []);
  return ids;
}

function useLien(p: Portrait | undefined): string | undefined {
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
function ChoixPortrait({ creatureId, nom, children, classe, onFait }: { creatureId: string; nom: string; children: preact.ComponentChildren; classe: string; onFait: () => void }) {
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
            await enregistrerPortrait(base, creatureId, await preparerPortrait(f));
            signalerPortraits();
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
function Cadre({ children, vide = false }: { children: preact.ComponentChildren; vide?: boolean }) {
  return (
    <span class={vide ? 'portrait vide' : 'portrait'}>
      <span class="portrait-coin hg" aria-hidden="true" />
      <span class="portrait-coin hd" aria-hidden="true" />
      <span class="portrait-coin bg" aria-hidden="true" />
      <span class="portrait-coin bd" aria-hidden="true" />
      <span class="portrait-toile">{children}</span>
    </span>
  );
}

export function PortraitCreature({ creatureId, nom }: { creatureId: string; nom: string }) {
  const [p, setP] = useState<Portrait | null>();
  const [grand, setGrand] = useState(false);
  const relire = () => void lirePortrait(base, creatureId).then((x) => setP(x ?? null));
  useEffect(() => {
    relire();
    setGrand(false);
  }, [creatureId]);
  const lien = useLien(p ?? undefined);
  if (p === undefined) return <span class="portrait-place" />;
  if (!p)
    return (
      <ChoixPortrait creatureId={creatureId} nom={nom} classe="portrait-bouton" onFait={relire}>
        <Cadre vide>
          <AppareilPhoto />
        </Cadre>
      </ChoixPortrait>
    );
  return (
    <>
      <button class="portrait-bouton" aria-label={`Voir le portrait de ${nom}`} onClick={() => setGrand(true)}>
        <Cadre>{lien && <img src={lien} alt={`Portrait de ${nom}`} />}</Cadre>
      </button>
      {grand && (
        <div class="portrait-grand" role="dialog" aria-label={`Portrait de ${nom}`} onClick={() => setGrand(false)}>
          <div class="portrait-grand-boite" onClick={(e) => e.stopPropagation()}>
            <Cadre>{lien && <img src={lien} alt={`Portrait de ${nom}`} />}</Cadre>
            <p class="portrait-legende">
              {nom}
              <span class="contexte"> · {new Date(p.priseLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </p>
            <div class="rangee">
              <ChoixPortrait
                creatureId={creatureId}
                nom={nom}
                classe="choix"
                onFait={() => {
                  relire();
                  setGrand(false);
                }}
              >
                <AppareilPhoto /> Changer
              </ChoixPortrait>
              <button
                class="choix"
                onClick={async () => {
                  await retirerPortrait(base, creatureId);
                  signalerPortraits();
                  setGrand(false);
                  relire();
                }}
              >
                <Ico n="annuler" /> Retirer
              </button>
              <button class="choix" onClick={() => setGrand(false)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
