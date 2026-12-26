// 6.98 : visiter l'intérieur importé d'un vaisseau, depuis sa fiche au Garage. L'intérieur vient d'un fichier 3D à
// part (fait dans Blender) ; ses caméras sont les points de vue. Par les vitres, l'espace : des étoiles, un soleil,
// une planète, qui tournent avec la tête.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { vuesInterieur, type Interieur3D } from '../domaine/modele3d';
import { borneSite, type PointDeVue } from '../domaine/interieurs';
import { geometrieImportee, vueVersRepere, type V3 } from './interieur';
import { allerA, CommandesInterieur, dessinerVisite, nouvelleVisite, regardDe, ToileInterieure, tournerTete, type Visite } from './vueInterieure';
import { usePleinEcran } from './pleinEcran';
import { Bouton } from './commun';

/** Le soleil et la planète, vus du vaisseau (repère du véhicule : x l'avant, y le haut, z tribord). */
const SOLEIL: V3 = norme([0.55, 0.35, -0.75]);
const PLANETE: V3 = norme([0.8, -0.35, 0.5]);
function norme(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Des étoiles semées sur la sphère du ciel (toujours les mêmes). */
function semerEtoiles(n: number): { d: V3; b: number }[] {
  let g = 7;
  const r = () => ((g = (g * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, () => {
    const z = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    return { d: [s * Math.cos(a), z, s * Math.sin(a)] as V3, b: Math.pow(r(), 3) };
  });
}

/** Les points de vue d'un intérieur importé, pour la visite. */
function pointsDeVue(i: Interieur3D): { pdvs: PointDeVue[]; noms: string[] } {
  const vues = vuesInterieur(i);
  return {
    pdvs: vues.map((v, k) => {
      const d = vueVersRepere(v.dir);
      return { id: String(k), pos: vueVersRepere(v.pos), regard: Math.atan2(d[2], d[0]), site: borneSite(Math.asin(Math.max(-1, Math.min(1, d[1])))), niveau: 0 };
    }),
    noms: vues.map((v) => v.nom.replace(/^(vue|camera|caméra)?[ _.:-]*\d*[ _.:-]*/i, '').replace(/[_.]+/g, ' ').trim()),
  };
}

/** 6.99 : un intérieur importé, prêt pour une visite (au Garage, en vol, dans l'espace). */
export const persoDeVisite = (i: Interieur3D) => ({ geo: geometrieImportee(i), ...pointsDeVue(i) });
/** La couleur des lampes d'un vaisseau importé : froide, comme les écrans. */
export const LAMPES_VAISSEAU: V3 = [0.78, 0.88, 1];

export function VisiteInterieur3D({ interieur, onFermer }: { interieur: Interieur3D; onFermer: () => void }) {
  const visite = useRef<Visite>(nouvelleVisite('spatial')).current;
  const perso = useMemo(() => persoDeVisite(interieur), [interieur]);
  if (visite.perso !== perso) {
    visite.perso = perso;
    visite.actif = true;
    allerA(visite, 0);
  }
  const [, maj] = useState(0);
  const [fondu, setFondu] = useState(0);
  const fond = useRef<HTMLCanvasElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const { classe, boutons } = usePleinEcran();
  const etoiles = useMemo(() => semerEtoiles(900), []);
  useEffect(() => {
    let raf = 0;
    let avant = performance.now();
    const image = (maintenant: number) => {
      raf = requestAnimationFrame(image);
      const dt = Math.min(0.1, (maintenant - avant) / 1000);
      avant = maintenant;
      tournerTete(visite, dt);
      const c = fond.current;
      const box = cadre.current?.getBoundingClientRect();
      if (!c || !box) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const L = Math.round(box.width * dpr);
      const H = Math.round(box.height * dpr);
      if (c.width !== L || c.height !== H) {
        c.width = L;
        c.height = H;
      }
      dessinerEspace(c, regardDe(visite), etoiles);
      dessinerVisite(visite, { soleil: SOLEIL, coulSoleil: [1, 0.96, 0.9], ciel: [0.06, 0.07, 0.12], nuit: 0.55, t: maintenant / 1000, lampes: LAMPES_VAISSEAU }, L, H);
    };
    raf = requestAnimationFrame(image);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div class="visite-3d">
      <div ref={cadre} class={`cadre-vue visite-3d-cadre${classe}`}>
        <canvas ref={fond} class="interieur-toile visite-3d-espace" aria-hidden="true" />
        <ToileInterieure visite={visite} fondu={fondu} />
        {boutons}
      </div>
      <CommandesInterieur
        visite={visite}
        onChange={(f) => {
          if (f) setFondu((x) => x + 1);
          maj((x) => x + 1);
        }}
        onSortir={onFermer}
      />
      <div class="rangee">
        <Bouton discret onClick={onFermer}>
          {t('modele3d.quitterInterieur')}
        </Bouton>
      </div>
    </div>
  );
}

/** L'espace par les vitres : le noir, les étoiles, le soleil, une planète ; projetés avec le regard. */
function dessinerEspace(c: HTMLCanvasElement, r: { dir: V3; champ: number }, etoiles: { d: V3; b: number }[]) {
  const x = c.getContext('2d');
  if (!x) return;
  const L = c.width;
  const H = c.height;
  x.fillStyle = '#03040a';
  x.fillRect(0, 0, L, H);
  const f = r.dir;
  // Tribord (z) à droite : droite = regard × haut ; le haut de l'écran = droite × regard.
  const droite = norme([-f[2], 0, f[0]]);
  const haut: V3 = [droite[1] * f[2] - droite[2] * f[1], droite[2] * f[0] - droite[0] * f[2], droite[0] * f[1] - droite[1] * f[0]];
  const tan = Math.tan(r.champ / 2);
  const proj = (d: V3): [number, number, number] | undefined => {
    const z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    if (z <= 0.01) return undefined;
    const sx = (d[0] * droite[0] + d[1] * droite[1] + d[2] * droite[2]) / z;
    const sy = (d[0] * haut[0] + d[1] * haut[1] + d[2] * haut[2]) / z;
    return [L / 2 + (sx * (H / 2)) / tan, H / 2 - (sy * (H / 2)) / tan, z];
  };
  const k = H / 900;
  for (const e of etoiles) {
    const p = proj(e.d);
    if (!p) continue;
    const a = 0.35 + e.b * 0.65;
    x.fillStyle = `rgba(230,235,255,${a})`;
    const s = (0.8 + e.b * 1.8) * k * 1.4;
    x.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
  }
  // La planète : un disque éclairé du côté du soleil.
  const pp = proj(PLANETE);
  if (pp) {
    const R = (0.32 / tan) * (H / 2);
    const g = x.createRadialGradient(pp[0] - R * 0.35, pp[1] - R * 0.45, R * 0.1, pp[0], pp[1], R);
    g.addColorStop(0, '#9fc4e8');
    g.addColorStop(0.55, '#3a6ea8');
    g.addColorStop(1, '#0a1626');
    x.fillStyle = g;
    x.beginPath();
    x.arc(pp[0], pp[1], R, 0, Math.PI * 2);
    x.fill();
  }
  const ps = proj(SOLEIL);
  if (ps) {
    const R = (0.05 / tan) * (H / 2);
    const g = x.createRadialGradient(ps[0], ps[1], 0, ps[0], ps[1], R * 6);
    g.addColorStop(0, 'rgba(255,252,240,1)');
    g.addColorStop(0.15, 'rgba(255,236,200,0.9)');
    g.addColorStop(1, 'rgba(255,220,170,0)');
    x.fillStyle = g;
    x.fillRect(ps[0] - R * 6, ps[1] - R * 6, R * 12, R * 12);
  }
}
