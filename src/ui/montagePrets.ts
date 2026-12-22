// 6.34 : préparer les médias d'un montage (photos, vidéos, filtre HUB), pour la projection et pour l'export.
import { neonComics, PALETTE_NEON } from '../domaine/filtres';
import { lireImage, type Famille } from '../domaine/images';
import type { MediaPlan } from '../domaine/montage';
import type { VideoFiche } from '../domaine/videos';
import { base } from '../donnees/base';

export const cle = (p: { famille: Famille; cibleId: string }) => `${p.famille}:${p.cibleId}`;

/** Ce qu'il faut pour montrer un média : l'adresse de sa photo, ou sa vidéo (filtrées s'il le faut). */
export interface Pret {
  url?: string;
  video?: VideoFiche;
}

/** 6.33 : passer une image (JPEG) au filtre HUB effect ; rendue en JPEG. */
async function filtrer(donnees: ArrayBuffer, couleur: number): Promise<ArrayBuffer> {
  const bmp = await createImageBitmap(new Blob([donnees], { type: 'image/jpeg' }));
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(bmp, 0, 0);
  bmp.close();
  const img = x.getImageData(0, 0, c.width, c.height);
  neonComics(img.data, c.width, c.height, PALETTE_NEON[couleur % PALETTE_NEON.length]!);
  x.putImageData(img, 0, 0);
  const b = await new Promise<Blob>((ok, ko) => c.toBlob((v) => (v ? ok(v) : ko(new Error('toile'))), 'image/jpeg', 0.88));
  return b.arrayBuffer();
}

/** Préparer un média d'un plan : sa photo (adresse), ou sa vidéo ; le filtre passe sur chaque image. */
export async function preparer(f: MediaPlan, videos: Map<string, VideoFiche>, neon: number | undefined): Promise<Pret> {
  const v = f.sorte === 'video' ? videos.get(cle(f)) : undefined;
  if (v) {
    if (neon === undefined) return { video: v };
    const images: ArrayBuffer[] = [];
    for (const im of v.images) images.push(await filtrer(im, neon));
    return { video: { ...v, images, id: `${v.id}#neon${neon}` } };
  }
  const p = await lireImage(base, f.famille, f.cibleId);
  if (!p) return {};
  const donnees = neon === undefined ? p.donnees : await filtrer(p.donnees, neon);
  return { url: URL.createObjectURL(new Blob([donnees], { type: neon === undefined ? p.type : 'image/jpeg' })) };
}
