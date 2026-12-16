// 5.9 : échanger des héros entre joueurs (ou entre deux téléphones) : un fichier « nfcquest-heros ».
// La fiche entière part, avec les XP gagnés jusqu'ici et le portrait ; rien de la quête (journal, combats).
import type { BaseQuete } from '../donnees/base';
import { listerHeros, xpDesHeros } from './compagnie';
import { normaliserHeros, type Heros } from './heros';
import { depuisBase64, versBase64 } from './photos';

export interface HerosExporte {
  fiche: Heros;
  portrait?: { type: string; base64: string };
}

export interface FichierHeros {
  format: 'nfcquest-heros';
  version: 1;
  exporteLe: string;
  heros: HerosExporte[];
}

/** Les héros choisis, prêts à partir : leurs XP gagnés deviennent leurs XP de départ. */
export async function exporterHeros(db: BaseQuete, ids: string[], maintenant = new Date()): Promise<FichierHeros> {
  const xp = await xpDesHeros(db);
  const heros: HerosExporte[] = [];
  for (const h of (await listerHeros(db)).filter((x) => ids.includes(x.id))) {
    const { antagoniste: _a, ...fiche } = h;
    const img = await db.images.get(`heros:${h.id}`);
    heros.push({
      fiche: { ...fiche, xpDepart: xp.get(h.id) ?? h.xpDepart },
      ...(img ? { portrait: { type: img.type, base64: versBase64(img.donnees) } } : {}),
    });
  }
  return { format: 'nfcquest-heros', version: 1, exporteLe: maintenant.toISOString(), heros };
}

/** Lit un fichier de héros ; refuse ce qui n'en est pas un. */
export function lireFichierHeros(texte: string): FichierHeros {
  let f: unknown;
  try {
    f = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n’est pas un fichier de héros Questaria.');
  }
  const x = f as Partial<FichierHeros>;
  if (x?.format !== 'nfcquest-heros' || !Array.isArray(x.heros)) throw new Error('Ce fichier n’est pas un fichier de héros Questaria.');
  if (x.version !== 1) throw new Error('Ce fichier de héros vient d’une version plus récente de Questaria.');
  const bons = x.heros.filter((h) => h && typeof h.fiche === 'object' && typeof h.fiche.nom === 'string' && typeof h.fiche.classe === 'string');
  if (!bons.length) throw new Error('Ce fichier ne contient aucun héros.');
  return { ...(x as FichierHeros), heros: bons };
}

/**
 * Ajoute les héros du fichier : chacun reçoit un nouvel identifiant (on peut importer deux fois le même)
 * et arrive au repos, pour ne pas changer la Compagnie d'une quête en cours.
 */
export async function importerHeros(db: BaseQuete, f: FichierHeros, maintenant = new Date()): Promise<Heros[]> {
  const faits: Heros[] = [];
  await db.transaction('rw', db.heros, db.images, async () => {
    for (const { fiche, portrait } of f.heros) {
      const id = crypto.randomUUID();
      const { antagoniste: _a, ...reste } = fiche as Heros;
      const h = normaliserHeros({ ...reste, id, creeLe: maintenant.toISOString(), actif: false });
      await db.heros.put(h);
      if (portrait?.base64) {
        await db.images.put({ id: `heros:${id}`, famille: 'heros', cibleId: id, type: portrait.type, donnees: depuisBase64(portrait.base64), priseLe: maintenant.toISOString() });
      }
      faits.push(h);
    }
  });
  return faits;
}

/** Le nom du fichier : « Questaria - héros - Aldric, Mira.json ». */
export const nomFichierHeros = (f: FichierHeros) =>
  `Questaria - héros - ${f.heros
    .map((h) => h.fiche.nom.trim() || 'Sans nom')
    .join(', ')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .slice(0, 80)}.json`;
