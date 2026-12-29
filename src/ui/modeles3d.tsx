// 6.80 : les modèles 3D au Garage. Le modèle d'un véhicule (le nôtre, ou celui qu'on a importé) tourne sur lui-même
// dans un petit cadre ; on l'exporte en .glb pour Blender ; on importe le sien (.glb, .gltf + .bin, .obj + .mtl) sur
// un véhicule à soi : réduit s'il a trop de faces, centré, mis à la taille, et tourné comme il faut avant de le garder.
import { oublierSilhouette } from './silhouetteVehicule';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  compacter,
  compacterInterieur,
  deplier,
  foyersEmissifs,
  depuisMaille,
  lireFichier3D,
  LONGUEUR_MODELE,
  METRES_PAR_UNITE,
  nbTriangles,
  plusLongCote,
  poser,
  reduire,
  tourner,
  TRIANGLES_INTERIEUR_MAX,
  TRIANGLES_MAX,
  TRIANGLES_VISES,
  versGlb,
  versNef,
  type Triangles,
  auMouillage,
} from '../domaine/modele3d';
import { enregistrerVehicule, type Vehicule } from '../domaine/vehicules';
import { VisiteInterieur3D } from './visiteInterieur3d';
import { base } from '../donnees/base';
import { aerienVersNef, construireAvion, zeppelinPourNef } from './aerien';
import { construireQuestOfShadows, construireQuestOfTheStars } from './corsairesEspace';
import { construireGalion, construirePavillons } from './galion';
import { armerNef, modeleQuestaberge, type ModeleVaisseau, type Nef, type VueNef } from './nef';
import { construireAnneauQuestanilus, construireQuestanilus, ANNEAU_QUESTANILUS, AXE_QUESTANILUS } from './questanilus';
import { construireQuesterprise } from './questerprise';
import { Bouton } from './commun';
import { t } from '../i18n';

type V3 = [number, number, number];

/** Les triangles d'une maille de la Nef (11 flottants par sommet, la couleur au 7e). */
const deNef = (f: Float32Array) => depuisMaille(f, 11, 6);
/** Ceux d'une maille de la Mer (14 flottants par sommet, la couleur au 7e) ; décalée de `dz` le long de l'axe. */
function deMer(f: Float32Array, dy = 0, dz = 0): Triangles {
  const t = depuisMaille(f, 14, 6);
  if (dy || dz) for (let i = 0; i < t.p.length; i += 3) (t.p[i + 1]! += dy), (t.p[i + 2]! += dz);
  return t;
}
const joindre = (...ts: Triangles[]): Triangles => {
  const p = new Float32Array(ts.reduce((n, x) => n + x.p.length, 0));
  const c = new Float32Array(ts.reduce((n, x) => n + x.c.length, 0));
  let a = 0;
  let b = 0;
  for (const x of ts) {
    p.set(x.p, a);
    c.set(x.c, b);
    a += x.p.length;
    b += x.c.length;
  }
  return { p, c };
};

/** Les triangles du modèle d'un véhicule : celui qu'on a importé, ou celui d'origine (s'il en a un). */
export function trianglesDuVehicule(v: Pick<Vehicule, 'id'> & { modele3d?: Vehicule['modele3d'] }): Triangles | undefined {
  if (v.modele3d) return deplier(v.modele3d);
  switch (v.id) {
    case 'questaberge':
      return deNef(modeleQuestaberge().faces);
    case 'questerprise':
      return deNef(construireQuesterprise());
    case 'quest-of-the-stars':
      return deNef(construireQuestOfTheStars());
    case 'quest-of-shadows':
      return deNef(construireQuestOfShadows());
    case 'zeppelin':
      return deNef(zeppelinPourNef('moderne'));
    case 'zeppelin-vapeur':
      return deNef(zeppelinPourNef('steampunk'));
    case 'questagolfiere':
      return deNef(zeppelinPourNef('montgolfiere'));
    case 'avion':
      return deNef(aerienVersNef(construireAvion()));
    case 'questanilus':
      return joindre(deMer(construireQuestanilus()), deMer(construireAnneauQuestanilus(), AXE_QUESTANILUS, ANNEAU_QUESTANILUS));
    case 'questacorsaire':
      return joindre(deMer(construireGalion(true).tri), deMer(construirePavillons('pirate')));
    default:
      return undefined;
  }
}

/** Le modèle importé, prêt pour les cinématiques spatiales : une tuyère au milieu de la poupe. */
export function modeleImporte(v: { modele3d?: Vehicule['modele3d'] }): ModeleVaisseau | undefined {
  if (!v.modele3d) return undefined;
  const tr = deplier(v.modele3d);
  // 6.100 : s'il a des réacteurs (matière émissive), les halos naissent sur eux, de leur couleur.
  const f = foyersEmissifs(tr);
  if (f) {
    const [r, g, b] = f.couleur;
    return { faces: versNef(tr), sorties: f.centres, metal: 1, soleil: [0.35, 0.7, 0.62], teinte: [r, g, b], coeur: [0.6 + r * 0.4, 0.6 + g * 0.4, 0.6 + b * 0.4], halo: f.taille * 2.2 };
  }
  let minZ = Infinity;
  let y = 0;
  for (let i = 2; i < tr.p.length; i += 3) if (tr.p[i]! < minZ) (minZ = tr.p[i]!), (y = tr.p[i - 1]!);
  return { faces: versNef(tr), sorties: [[0, y, minZ - 0.6]], metal: 1, soleil: [0.35, 0.7, 0.62] };
}

/** Donner un fichier à l'utilisateur (sur iPhone : la feuille de partage, « Enregistrer dans Fichiers »). */
function telecharger(nom: string, octets: Uint8Array, type = 'model/gltf-binary') {
  const url = URL.createObjectURL(new Blob([octets as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Un numéro par modèle : un modèle neuf a une toile neuve (une toile dont le contexte WebGL est perdu ne revit pas). */
const numeros = new WeakMap<Triangles, number>();
let dernier = 0;
const numeroDe = (t: Triangles) => numeros.get(t) ?? (numeros.set(t, ++dernier), dernier);

/** Le modèle qui tourne sur lui-même, dans un cadre ; on le fait tourner du doigt. */
export function Apercu3D({ triangles }: { triangles: Triangles }) {
  return <Toile3D key={numeroDe(triangles)} triangles={triangles} />;
}

function Toile3D({ triangles }: { triangles: Triangles }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const angle = useRef(0.6);
  const glisse = useRef<number | undefined>(undefined);
  useEffect(() => {
    const c = toile.current;
    if (!c || !nbTriangles(triangles)) return;
    // 6.112 : un navire s'y montre au mouillage (ses voiles serrées).
    const faces = versNef(auMouillage(triangles));
    let nef: Nef | undefined;
    try {
      nef = armerNef(c, undefined, { faces, sorties: [], metal: 1, soleil: [0.35, 0.7, 0.62] });
    } catch {
      nef = undefined;
    }
    if (!nef) return;
    const min: V3 = [Infinity, Infinity, Infinity];
    const max: V3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < triangles.p.length; i += 3)
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k]!, triangles.p[i + k]!);
        max[k] = Math.max(max[k]!, triangles.p[i + k]!);
      }
    const centre: V3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    const rayon = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 || 1;
    const D = rayon / Math.tan((40 / 2) * (Math.PI / 180)) * 1.05;
    let id = 0;
    let avant = performance.now();
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (glisse.current === undefined) angle.current += ((ms - avant) / 1000) * 0.45;
      avant = ms;
      const a = angle.current;
      const pente = 0.32;
      // Le repère du modèle vu de la caméra : il tourne autour de son axe vertical, la caméra un peu au-dessus.
      const cap: V3 = [Math.sin(a), -Math.sin(pente) * Math.cos(a), -Math.cos(a) * Math.cos(pente)];
      const droite: V3 = [Math.cos(a), Math.sin(pente) * Math.sin(a), Math.sin(a) * Math.cos(pente)];
      const haut: V3 = [0, Math.cos(pente), -Math.sin(pente)];
      const T: V3 = [
        -(droite[0] * centre[0] + haut[0] * centre[1] + cap[0] * centre[2]),
        -(droite[1] * centre[0] + haut[1] * centre[1] + cap[1] * centre[2]),
        -D - (droite[2] * centre[0] + haut[2] * centre[1] + cap[2] * centre[2]),
      ];
      const vue: VueNef = { droite, haut, cap, T, tour: 0, halo: 0, champ: 40 };
      const dpr = Math.min(2, devicePixelRatio || 1);
      const L = Math.round(c.clientWidth * dpr);
      const H = Math.round(c.clientHeight * dpr);
      if (c.width !== L || c.height !== H) {
        c.width = L;
        c.height = H;
      }
      nef!.dessinerVue(vue, ms / 1000);
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      nef?.detruire();
    };
  }, [triangles]);
  return (
    <canvas
      ref={toile}
      class="apercu-3d"
      role="img"
      aria-label={t('modele3d.apercu')}
      onPointerDown={(e) => {
        glisse.current = e.clientX;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (glisse.current === undefined) return;
        angle.current += (e.clientX - glisse.current) * 0.012;
        glisse.current = e.clientX;
      }}
      onPointerUp={() => (glisse.current = undefined)}
      onPointerCancel={() => (glisse.current = undefined)}
    />
  );
}

/** Le message d'une erreur de lecture, dans la langue de l'app. */
function messageErreur(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  if (m.startsWith('extension:')) return t('modele3d.erreurCompresse');
  if (m.startsWith('fichier:')) return t('modele3d.erreurBin', { nom: m.slice(8) });
  if (m === 'format') return t('modele3d.erreurFormat');
  return t('modele3d.erreurLecture');
}

/** Le panneau « Modèle 3D » de la fiche d'un véhicule. */
export function PanneauModele3D({ v, onChange }: { v: Vehicule; onChange: (v: Vehicule) => void }) {
  /** 6.97 : `metres`, la taille du fichier (son plus long côté) ; `reelle` : on la garde, au lieu de la taille d'un véhicule. */
  const [enCours, setEnCours] = useState<{ nom: string; t: Triangles; avant: number; metres: number; reelle: boolean }>();
  const [erreur, setErreur] = useState<string>();
  const [occupe, setOccupe] = useState(false);
  const [effacer, setEffacer] = useState(false);
  const actuel = useMemo(() => trianglesDuVehicule(v), [v]);
  const ouvrir = async (fichiers: FileList | null) => {
    setErreur(undefined);
    if (!fichiers?.length) return;
    const liste = [...fichiers];
    const principal = liste.find((f) => /\.(glb|gltf|obj)$/i.test(f.name));
    if (!principal) return setErreur(t('modele3d.erreurFormat'));
    setOccupe(true);
    try {
      const autres: Record<string, Uint8Array> = {};
      for (const f of liste) if (f !== principal) autres[f.name] = new Uint8Array(await f.arrayBuffer());
      const brut = lireFichier3D(principal.name, new Uint8Array(await principal.arrayBuffer()), autres);
      const n = nbTriangles(brut);
      if (!n) throw new Error('vide');
      // Laisser l'écran respirer avant la réduction (elle peut prendre un moment).
      await new Promise((ok) => setTimeout(ok, 30));
      const reduit = n > TRIANGLES_MAX ? reduire(brut, TRIANGLES_VISES) : brut;
      // 6.112 : une voiture ou un navire garde d'office sa taille réelle (le fichier est en mètres), si elle est plausible.
      const metres = plusLongCote(reduit);
      const reelle = (v.famille === 'terrestre' || v.famille === 'navire') && metres >= 1 && metres <= 400;
      setEnCours({ nom: principal.name, t: poser(reduit, reelle ? metres / METRES_PAR_UNITE : LONGUEUR_MODELE), avant: n, metres, reelle });
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };
  const garder = async () => {
    if (!enCours) return;
    const x = await enregistrerVehicule(base, { ...v, modele3d: compacter(enCours.nom, enCours.t) });
    oublierSilhouette(x.id);
    setEnCours(undefined);
    onChange(x);
  };
  const retirer = async () => {
    const { modele3d: _m, ...reste } = v;
    const x = await enregistrerVehicule(base, reste);
    setEffacer(false);
    onChange(x);
  };
  const montre = enCours?.t ?? actuel;
  return (
    <div class="modele-3d">
      <h3>{t('modele3d.titre')}</h3>
      {montre ? <Apercu3D triangles={montre} /> : <p class="contexte">{t('modele3d.aucun')}</p>}
      {enCours ? (
        <>
          <p class="contexte">
            {enCours.avant > nbTriangles(enCours.t)
              ? t('modele3d.reduit', { nom: enCours.nom, avant: enCours.avant.toLocaleString(), apres: nbTriangles(enCours.t).toLocaleString() })
              : t('modele3d.lu', { nom: enCours.nom, n: nbTriangles(enCours.t).toLocaleString() })}
          </p>
          {/* 6.97 : garder la taille réelle du fichier (en mètres), au lieu de la taille d'un véhicule. */}
          <label class="case">
            <input
              type="checkbox"
              checked={enCours.reelle}
              disabled={!(enCours.metres > 0)}
              onChange={(e) => {
                const reelle = (e.currentTarget as HTMLInputElement).checked;
                setEnCours({ ...enCours, reelle, t: poser(enCours.t, reelle ? enCours.metres / METRES_PAR_UNITE : LONGUEUR_MODELE) });
              }}
            />
            {t('modele3d.tailleReelle')}
          </label>
          <p class="contexte">{t('modele3d.longueur', { m: Math.round(plusLongCote(enCours.t) * METRES_PAR_UNITE).toLocaleString() })}</p>
          <p class="contexte">{t('modele3d.orienter')}</p>
          <div class="rangee">
            <Bouton discret onClick={() => setEnCours({ ...enCours, t: tourner(enCours.t, 'vertical') })}>
              ↻ {t('modele3d.tourner')}
            </Bouton>
            <Bouton discret onClick={() => setEnCours({ ...enCours, t: tourner(enCours.t, 'redresser') })}>
              ⤒ {t('modele3d.redresser')}
            </Bouton>
          </div>
          <div class="rangee">
            <Bouton discret onClick={() => setEnCours(undefined)}>
              {t('commun.annuler')}
            </Bouton>
            <Bouton onClick={() => void garder()}>✓ {t('modele3d.garder')}</Bouton>
          </div>
        </>
      ) : (
        <>
          {v.modele3d && <p class="contexte">{t('modele3d.importe', { nom: v.modele3d.nom, n: (v.modele3d.c.length / 3).toLocaleString() })}</p>}
          {v.modele3d && actuel && <p class="contexte">{t('modele3d.longueur', { m: Math.round(plusLongCote(actuel) * METRES_PAR_UNITE).toLocaleString() })}</p>}
          {actuel && (
            <Bouton discret onClick={() => telecharger(`${v.nom || 'Questaria'}.glb`, versGlb(actuel, 1.25, v.nom))}>
              ⬇ {t('modele3d.exporter')}
            </Bouton>
          )}
          {v.integre ? (
            <p class="contexte">{t('modele3d.integre')}</p>
          ) : (
            <>
              <label class={occupe ? 'bouton discret desactive' : 'bouton discret'}>
                ⬆ {occupe ? t('modele3d.lecture') : t('modele3d.importer')}
                <input
                  type="file"
                  multiple
                  accept=".glb,.gltf,.obj,.bin,.mtl,model/gltf-binary,model/gltf+json"
                  class="cache"
                  disabled={occupe}
                  onChange={(e) => {
                    const i = e.currentTarget as HTMLInputElement;
                    void ouvrir(i.files).then(() => (i.value = ''));
                  }}
                />
              </label>
              <p class="contexte">{t('modele3d.importerAide')}</p>
              {v.modele3d && (
                <Bouton discret onClick={() => (effacer ? void retirer() : setEffacer(true))}>
                  {effacer ? t('modele3d.retirerVraiment') : t('modele3d.retirer')}
                </Bouton>
              )}
            </>
          )}
        </>
      )}
      {erreur && <p class="carte info">{erreur}</p>}
      {/* 6.102 : un vaisseau autonome : on le croise dans l'espace, près des stations. */}
      {!v.integre && v.famille === 'spatial' && v.modele3d && (
        <>
          <label class="case">
            <input
              type="checkbox"
              checked={!!v.autonome}
              onChange={(e) => {
                const oui = (e.target as HTMLInputElement).checked;
                const { autonome: _a, ...reste } = v;
                void enregistrerVehicule(base, oui ? { ...reste, autonome: true } : reste).then(onChange);
              }}
            />
            {t('vehicule.autonome')}
          </label>
          <p class="contexte">{t('vehicule.autonomeAide')}</p>
        </>
      )}
      {!v.integre && <PanneauInterieur3D v={v} onChange={onChange} />}
    </div>
  );
}

/** 6.98 : l'intérieur du vaisseau, importé à part (un second fichier 3D, avec ses caméras pour points de vue). */
function PanneauInterieur3D({ v, onChange }: { v: Vehicule; onChange: (v: Vehicule) => void }) {
  const [erreur, setErreur] = useState<string>();
  const [occupe, setOccupe] = useState(false);
  const [visite, setVisite] = useState(false);
  const [effacer, setEffacer] = useState(false);
  const ouvrir = async (fichiers: FileList | null) => {
    setErreur(undefined);
    if (!fichiers?.length) return;
    const liste = [...fichiers];
    const principal = liste.find((f) => /\.(glb|gltf|obj)$/i.test(f.name));
    if (!principal) return setErreur(t('modele3d.erreurFormat'));
    setOccupe(true);
    try {
      const autres: Record<string, Uint8Array> = {};
      for (const f of liste) if (f !== principal) autres[f.name] = new Uint8Array(await f.arrayBuffer());
      const brut = lireFichier3D(principal.name, new Uint8Array(await principal.arrayBuffer()), autres);
      const n = nbTriangles(brut);
      if (!n) throw new Error('vide');
      if (n > TRIANGLES_INTERIEUR_MAX) return setErreur(t('modele3d.interieurTropLourd', { n: n.toLocaleString(), max: TRIANGLES_INTERIEUR_MAX.toLocaleString() }));
      const x = await enregistrerVehicule(base, { ...v, interieur3d: compacterInterieur(principal.name, brut) });
      onChange(x);
      setVisite(true);
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };
  const retirer = async () => {
    const { interieur3d: _i, ...reste } = v;
    const x = await enregistrerVehicule(base, reste);
    setEffacer(false);
    setVisite(false);
    onChange(x);
  };
  const i = v.interieur3d;
  return (
    <div class="modele-3d-interieur">
      <h3>{t('modele3d.interieurTitre')}</h3>
      {i ? (
        <>
          <p class="contexte">{t('modele3d.interieurImporte', { nom: i.nom, n: i.k.length.toLocaleString(), vues: Math.max(1, i.vues.length) })}</p>
          {visite ? (
            <VisiteInterieur3D interieur={i} onFermer={() => setVisite(false)} />
          ) : (
            <Bouton onClick={() => setVisite(true)}>🚪 {t('modele3d.visiter')}</Bouton>
          )}
        </>
      ) : (
        <p class="contexte">{t('modele3d.interieurAucun')}</p>
      )}
      <label class={occupe ? 'bouton discret desactive' : 'bouton discret'}>
        ⬆ {occupe ? t('modele3d.lecture') : t('modele3d.interieurImporter')}
        <input
          type="file"
          multiple
          accept=".glb,.gltf,.obj,.bin,.mtl,model/gltf-binary,model/gltf+json"
          class="cache"
          disabled={occupe}
          onChange={(e) => {
            const el = e.currentTarget as HTMLInputElement;
            void ouvrir(el.files).then(() => (el.value = ''));
          }}
        />
      </label>
      <p class="contexte">{t('modele3d.interieurAide')}</p>
      {i && (
        <Bouton discret onClick={() => (effacer ? void retirer() : setEffacer(true))}>
          {effacer ? t('modele3d.retirerVraiment') : t('modele3d.interieurRetirer')}
        </Bouton>
      )}
      {erreur && <p class="carte info">{erreur}</p>}
    </div>
  );
}
