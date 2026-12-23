// 6.11 : le carnet de la fiche. Une zone repliée « Mes notes » sous la description ; elle s'ouvre
// d'elle-même quand la fiche porte déjà une note. On écrit, ça s'enregistre (petite pause ou sortie
// du champ) ; vider le champ efface la note.
import { useEffect, useRef, useState } from 'preact/hooks';
import { base } from '../donnees/base';
import { ecrireNote, lireNote, LONGUEUR_NOTE, type FamilleNote } from '../domaine/notes';
import { ajouterPhotoNote, ajouterVideoNote, commeVideo, COTE_PHOTO_NOTE, MEDIAS_PAR_NOTE, mediasDeLaNote, retirerMediaNote, type MediaNote } from '../domaine/mediasNotes';
import { tailleFond } from '../domaine/fonds';
import { t } from '../i18n';
import { EditeurVideo, VideoVivante } from './video';

export function NotesFiche({ famille, cibleId }: { famille: FamilleNote; cibleId: string }) {
  const [texte, setTexte] = useState<string>();
  const [etat, setEtat] = useState<'' | 'attente' | 'ok'>('');
  const minuteur = useRef<number | undefined>(undefined);
  const aEcrire = useRef<string | undefined>(undefined);

  const enregistrer = async () => {
    window.clearTimeout(minuteur.current);
    const v = aEcrire.current;
    if (v === undefined) return;
    aEcrire.current = undefined;
    await ecrireNote(base, famille, cibleId, v);
    setEtat('ok');
  };

  useEffect(() => {
    setTexte(undefined);
    setEtat('');
    void lireNote(base, famille, cibleId).then((n) => setTexte(n?.texte ?? ''));
    // En quittant la fiche, ce qui n'est pas encore écrit l'est.
    return () => void enregistrer();
  }, [famille, cibleId]);

  // 6.38 : l'album de la note.
  const [medias, setMedias] = useState<MediaNote[]>();
  const relireMedias = () => void mediasDeLaNote(base, famille, cibleId).then(setMedias);
  useEffect(() => {
    setMedias(undefined);
    relireMedias();
  }, [famille, cibleId]);

  if (texte === undefined || medias === undefined) return null;
  return (
    <details class="fiche-section notes-fiche" open={texte.trim() !== '' || medias.length > 0}>
      <summary>{t('notes.titre')}</summary>
      <textarea
        class="saisie notes-texte"
        rows={4}
        maxLength={LONGUEUR_NOTE}
        value={texte}
        placeholder={t('notes.indice')}
        aria-label={t('notes.titre')}
        onInput={(e) => {
          const v = (e.target as HTMLTextAreaElement).value;
          setTexte(v);
          aEcrire.current = v;
          setEtat('attente');
          window.clearTimeout(minuteur.current);
          minuteur.current = window.setTimeout(() => void enregistrer(), 700);
        }}
        onBlur={() => void enregistrer()}
      />
      <p class="contexte notes-etat" aria-live="polite">
        {etat === 'ok' ? (texte.trim() ? t('notes.gardee') : t('notes.effacee')) : t('notes.chezToi')}
      </p>
      <AlbumNote famille={famille} cibleId={cibleId} medias={medias} onChange={relireMedias} />
    </details>
  );
}

/** Réduire une photo d'album (sans recadrer), en JPEG. */
async function preparerPhoto(f: Blob): Promise<{ type: string; donnees: ArrayBuffer }> {
  const bmp = await createImageBitmap(f);
  const { w, h } = tailleFond(bmp.width, bmp.height, COTE_PHOTO_NOTE);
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

/** L'adresse d'une photo d'album, le temps qu'elle est affichée. */
function useUrl(m: MediaNote): string | undefined {
  const [u, setU] = useState<string>();
  useEffect(() => {
    if (m.sorte !== 'photo' || !m.donnees) return;
    const x = URL.createObjectURL(new Blob([m.donnees], { type: m.type ?? 'image/jpeg' }));
    setU(x);
    return () => URL.revokeObjectURL(x);
  }, [m.id]);
  return u;
}

function Vue({ m, petit }: { m: MediaNote; petit: boolean }) {
  const u = useUrl(m);
  if (m.sorte === 'video') return <VideoVivante v={commeVideo(m)} petit={petit} alt={t('notes.video')} classe="album-media" />;
  return u ? <img class="album-media" src={u} alt={t('notes.photo')} /> : null;
}

/** 6.38 : l'album d'une note : des photos et des courtes vidéos, en vignettes ; on les agrandit d'un toucher. */
function AlbumNote({ famille, cibleId, medias, onChange }: { famille: FamilleNote; cibleId: string; medias: MediaNote[]; onChange: () => void }) {
  const [prise, setPrise] = useState<File>();
  const [grand, setGrand] = useState<number>();
  const [attente, setAttente] = useState(false);
  const plein = medias.length >= MEDIAS_PAR_NOTE;
  const ouvert = grand !== undefined ? medias[grand] : undefined;
  return (
    <div class="album-note">
      {medias.length > 0 && (
        <div class="album-grille">
          {medias.map((m, i) => (
            <span key={m.id} class="album-case">
              <button class="album-vignette" aria-label={t(m.sorte === 'video' ? 'notes.video' : 'notes.photo')} onClick={() => setGrand(i)}>
                <Vue m={m} petit />
              </button>
              {/* 6.53.1 : retirer d'un geste, sans ouvrir. */}
              <button
                class="cv-retirer album-retirer"
                aria-label={t('notes.retirer')}
                onClick={async () => {
                  if (!confirm(t('notes.retirerQ'))) return;
                  await retirerMediaNote(base, m.id);
                  onChange();
                }}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <label class={`choix mini album-ajout${attente ? ' attente' : ''}${plein ? ' desactive' : ''}`}>
        {plein ? t('notes.albumPlein', { n: MEDIAS_PAR_NOTE }) : t('notes.ajouterMedia')}
        <input
          type="file"
          accept="image/*,video/*,.mp4,.m4v,.mov,.webm"
          hidden
          disabled={attente || plein}
          onChange={async (e) => {
            const input = e.target as HTMLInputElement;
            const f = input.files?.[0];
            input.value = '';
            if (!f) return;
            if (f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm)$/i.test(f.name)) return setPrise(f);
            setAttente(true);
            try {
              await ajouterPhotoNote(base, famille, cibleId, await preparerPhoto(f));
              onChange();
            } catch {
              alert(t('notes.illisible'));
            } finally {
              setAttente(false);
            }
          }}
        />
      </label>
      {prise && (
        <EditeurVideo
          fichier={prise}
          onAnnuler={() => setPrise(undefined)}
          onGarder={async (v) => {
            await ajouterVideoNote(base, famille, cibleId, v);
            setPrise(undefined);
            onChange();
          }}
        />
      )}
      {ouvert && grand !== undefined && (
        <div class="portrait-grand album-grand" role="dialog" aria-label={t('notes.album')} onClick={() => setGrand(undefined)}>
          <div class="portrait-grand-boite" onClick={(e) => e.stopPropagation()}>
            <div class="album-grand-cadre">
              <Vue key={ouvert.id} m={ouvert} petit={false} />
            </div>
            <div class="rangee album-grand-commandes">
              <button class="choix" disabled={grand <= 0} aria-label={t('notes.precedent')} onClick={() => setGrand(grand - 1)}>
                ‹
              </button>
              <span class="contexte">
                {grand + 1} / {medias.length}
              </span>
              <button class="choix" disabled={grand >= medias.length - 1} aria-label={t('notes.suivant')} onClick={() => setGrand(grand + 1)}>
                ›
              </button>
            </div>
            <div class="rangee">
              <button
                class="choix"
                onClick={async () => {
                  if (!confirm(t('notes.retirerQ'))) return;
                  await retirerMediaNote(base, ouvert.id);
                  setGrand(medias.length > 1 ? Math.max(0, grand - (grand === medias.length - 1 ? 1 : 0)) : undefined);
                  onChange();
                }}
              >
                {t('notes.retirer')}
              </button>
              <button class="choix" onClick={() => setGrand(undefined)}>
                {t('commun.fermer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
