// 6.111 : le vrai voyage, côté écran : le départ depuis la fiche d'un véhicule du Garage (le terrain, la durée,
// « Partir »), le temps qui passe pendant qu'on voyage (et le rappel à la fin), et le passage d'un pays à l'autre.
import { useEffect, useRef, useState } from 'preact/hooks';
import { base } from '../donnees/base';
import { choisir } from '../domaine/hasard';
import { effacerDonjon, enregistrerDonjon, noterDonjon, nouveauDonjon, type Donjon } from '../domaine/donjon';
import { departInfini } from '../domaine/espaceInfini';
import { nouvelleMer } from '../domaine/mer';
import { NAVIRES_MER, nouvelleNavigation, type NavireMer } from '../domaine/navigation';
import type { Nature } from '../domaine/nature';
import { lireVehicule, type Vehicule } from '../domaine/vehicules';
import {
  aBordDuVoyage,
  DUREES_VOYAGE,
  dureeLisible,
  entreeDuPays,
  paysDeVoyage,
  resteDuVoyage,
  sortieDuPays,
  styleEspace,
  terrainsDe,
  type TerrainVoyage,
} from '../domaine/voyageLibre';
import { t } from '../i18n';
import { Bouton } from './commun';
import { genererMonde } from './monde';
import { routePres } from './conduite';

// ---------------------------------------------------------------- le temps du voyage (sur l'appareil)

/** Le temps passé à voyager (en secondes), les pays traversés, et le prochain rappel (en secondes écoulées). */
export interface TempsVoyage {
  ecoule: number;
  pays: number;
  rappel: number;
}

const cle = (id: string) => `questaria.voyage.${id}`;

export function lireTemps(d: Pick<Donjon, 'id' | 'voyage'>): TempsVoyage {
  const defaut = { ecoule: 0, pays: 1, rappel: (d.voyage?.duree ?? 0) * 60 };
  try {
    const x = JSON.parse(localStorage.getItem(cle(d.id)) ?? 'null') as Partial<TempsVoyage> | null;
    return x ? { ...defaut, ...x } : defaut;
  } catch {
    return defaut;
  }
}

export function ecrireTemps(id: string, x: TempsVoyage): void {
  try {
    localStorage.setItem(cle(id), JSON.stringify(x));
  } catch {
    /* sans stockage, le voyage continue sans compter */
  }
}

const oublierTemps = (id: string) => {
  try {
    localStorage.removeItem(cle(id));
  } catch {
    /* rien */
  }
};

// ---------------------------------------------------------------- le départ

/** Crée le donjon-support du voyage, le véhicule déjà à bord. */
export async function creerVoyage(v: Vehicule, terrain: TerrainVoyage, duree: number): Promise<Donjon | undefined> {
  const voyage = { vehicule: v.id, terrain, duree, depart: new Date().toISOString() };
  const nom = t('voyageLibre.nom', { vehicule: v.nom });
  let d: Donjon;
  if (terrain === 'mer') {
    const n = 65;
    const nav = nouvelleNavigation(Math.random, 'flibustier', new Date(), 4);
    d = {
      ...nouveauDonjon({ largeur: n, hauteur: n, cases: 'O'.repeat(n * n) }, nom, 'hasard'),
      // Les navires d'origine à leur barre ; les siens, avec leur modèle 3D, sous leur forme.
      mer: { ...nouvelleMer(Math.random, n), nav: { ...nav, ...((NAVIRES_MER as readonly string[]).includes(v.id) ? { navire: v.id as NavireMer } : v.modele3d ? { navirePerso: v.id } : {}) } },
      voyage,
    };
  } else {
    let nat: Nature | undefined;
    for (let i = 0; i < 4 && !nat; i++) nat = paysDeVoyage(terrain === 'espace' ? 'campagne' : terrain, Math.random);
    if (!nat) return undefined;
    const grille = { largeur: nat.n, hauteur: nat.nh ?? nat.n, cases: 'O'.repeat(nat.n * (nat.nh ?? nat.n)) };
    if (terrain === 'espace') {
      const graine = Math.floor(Math.random() * 4294967295) >>> 0;
      const espace = departInfini(graine, styleEspace(v), genererMonde);
      const perso = v.modele3d && !['questaberge', 'questerprise', 'quest-of-the-stars', 'quest-of-shadows'].includes(v.id);
      d = { ...nouveauDonjon(grille, nom, 'hasard'), nature: { ...nat, espaceInfini: true, espace, ...(perso ? { vaisseauPerso: v.id } : {}) }, voyage };
    } else {
      const nature = aBordDuVoyage(nat, v, terrain);
      // 6.112 : au volant, on part d'un endroit où l'on peut rouler (ni dans l'eau, ni sur la roche).
      if (nature.auVolant) nature.auVolant = { ...nature.auVolant, ...routePres(nature, nature.auVolant.x, nature.auVolant.y) };
      d = { ...nouveauDonjon(grille, nom, 'hasard'), nature, voyage };
    }
  }
  oublierTemps(d.id);
  const x = await enregistrerDonjon(base, d);
  void noterDonjon(base, t('voyageLibre.journalDepart', { vehicule: v.nom, terrain: t(`voyageLibre.terrain.${terrain}`).toLocaleLowerCase() }), 'lieu').catch(() => undefined);
  return x;
}

/** Les voyages en cours de ce véhicule (on peut les reprendre). */
export async function voyagesDe(vehiculeId: string): Promise<Donjon[]> {
  return (await base.donjons.toArray()).filter((d) => d.voyage?.vehicule === vehiculeId);
}

/** Sur la fiche d'un véhicule : le terrain, la durée, et « Partir » ; ou reprendre le voyage en cours. */
export function PanneauVoyage({ v, onPartir }: { v: Vehicule; onPartir: (d: Donjon) => void }) {
  const terrains = terrainsDe(v.famille);
  const [terrain, setTerrain] = useState<TerrainVoyage>(terrains[0]!);
  const [duree, setDuree] = useState<number>(60);
  const [enCours, setEnCours] = useState<Donjon[]>([]);
  const [patience, setPatience] = useState(false);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    void voyagesDe(v.id).then(setEnCours);
  }, [v.id]);
  const partir = async () => {
    setPatience(true);
    // Laisser l'écran dire « En route… » avant de créer le pays (une fraction de seconde).
    await new Promise((r) => setTimeout(r, 30));
    const d = await creerVoyage(v, terrain, duree);
    setPatience(false);
    if (!d) return setErreur(true);
    onPartir(d);
  };
  return (
    <div class="bloc voyage-depart">
      <p class="meteo-titre">🧭 {t('voyageLibre.titre')}</p>
      {enCours.map((d) => (
        <Bouton key={d.id} icone="route" onClick={() => onPartir(d)}>
          {t('voyageLibre.reprendre', { terrain: t(`voyageLibre.terrain.${d.voyage!.terrain}`).toLocaleLowerCase() })}
        </Bouton>
      ))}
      <p class="contexte">{t('voyageLibre.terrainLib')}</p>
      <div class="univers-filtre" role="group" aria-label={t('voyageLibre.terrainLib')}>
        {terrains.map((x) => (
          <button key={x} class={x === terrain ? 'puce actif' : 'puce'} onClick={() => setTerrain(x)}>
            {t(`voyageLibre.terrain.${x}`)}
          </button>
        ))}
      </div>
      <p class="contexte">{t('voyageLibre.dureeLib')}</p>
      <div class="univers-filtre" role="group" aria-label={t('voyageLibre.dureeLib')}>
        {DUREES_VOYAGE.map((m) => (
          <button key={m} class={m === duree ? 'puce actif' : 'puce'} onClick={() => setDuree(m)}>
            {m ? dureeLisible(m * 60) : t('voyageLibre.sansLimite')}
          </button>
        ))}
      </div>
      <Bouton icone="route" desactive={patience} onClick={() => void partir()}>
        {patience ? t('voyageLibre.enRoute') : t('voyageLibre.partir')}
      </Bouton>
      {erreur && <p class="contexte">{t('nature.pasDeChemin')}</p>}
      <p class="contexte">{t('voyageLibre.aide')}</p>
    </div>
  );
}

// ---------------------------------------------------------------- d'un pays à l'autre

/**
 * Juste avant le bord, le pays suivant : du même terrain, l'appareil y entre par le côté opposé (`placer` le pose,
 * à sa façon). Le donjon est gardé avec ce nouveau pays ; on compte un pays de plus.
 */
export async function paysSuivant(initial: Donjon, nat: Nature, x: number, y: number, cap: number, placer: (neuf: Nature, entree: { x: number; y: number }) => Nature, marge = 10): Promise<Donjon | undefined> {
  const v = initial.voyage;
  const sortie = sortieDuPays(nat, x, y, cap, marge);
  if (!v || !sortie || v.terrain === 'mer' || v.terrain === 'espace') return undefined;
  let neuf: Nature | undefined;
  for (let i = 0; i < 4 && !neuf; i++) neuf = paysDeVoyage(v.terrain, Math.random);
  if (!neuf) return undefined;
  const { zep: _z, av: _a, aBord: _b, aBordAvion: _c, auVolant: _w, ...pays } = neuf;
  const garde: Partial<Nature> = {
    ...(nat.zepStyle ? { zepStyle: nat.zepStyle } : {}),
    ...(nat.vaisseauPerso ? { vaisseauPerso: nat.vaisseauPerso } : {}),
    ...(nat.avionPerso ? { avionPerso: nat.avionPerso } : {}),
  };
  const entree = entreeDuPays(nat, neuf, x, y, sortie, 10);
  const nature = placer({ ...pays, ...garde }, entree);
  const tps = lireTemps(initial);
  ecrireTemps(initial.id, { ...tps, pays: tps.pays + 1 });
  return enregistrerDonjon(base, {
    ...initial,
    largeur: nature.n,
    hauteur: nature.nh ?? nature.n,
    cases: 'O'.repeat(nature.n * (nature.nh ?? nature.n)),
    nature,
  });
}

/** Le message à l'arrivée dans un nouveau pays. */
export const messageNouveauPays = (d: Pick<Donjon, 'id' | 'voyage'>) => t('voyageLibre.nouveauPays', { nom: choisir(t('nature.noms').split('|'), Math.random), n: lireTemps(d).pays });

// ---------------------------------------------------------------- pendant le voyage

/** Sous la vue : le temps qui reste, « Terminer le voyage » ; à la fin de la durée, le rappel. */
export function BandeauVoyage({ d, onTerminer }: { d: Donjon; onTerminer: () => void }) {
  const v = d.voyage!;
  const temps = useRef(lireTemps(d));
  const [, battre] = useState(0);
  const [rappel, setRappel] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  useEffect(() => {
    temps.current = lireTemps(d);
    let n = 0;
    const id = setInterval(() => {
      if (document.hidden) return;
      // Relire : le pays suivant a pu compter un pays de plus.
      const x = { ...lireTemps(d), ecoule: temps.current.ecoule + 1, rappel: temps.current.rappel };
      temps.current = x;
      if (++n % 10 === 0) ecrireTemps(d.id, x);
      if (x.rappel && x.ecoule >= x.rappel) setRappel(true);
      battre((k) => k + 1);
    }, 1000);
    return () => {
      clearInterval(id);
      ecrireTemps(d.id, temps.current);
    };
  }, [d.id]);
  const tps = temps.current;
  const reste = resteDuVoyage(tps.rappel / 60, tps.ecoule);
  const terminer = async () => {
    ecrireTemps(d.id, tps);
    const nom = (await lireVehicule(base, v.vehicule))?.nom ?? '';
    await noterDonjon(
      base,
      t('voyageLibre.journalFin', { vehicule: nom, terrain: t(`voyageLibre.terrain.${v.terrain}`).toLocaleLowerCase(), duree: dureeLisible(tps.ecoule), n: tps.pays }),
      'lieu',
    ).catch(() => undefined);
    onTerminer();
    // Après la sortie de la vue (qui garde encore une fois sa position), le support du voyage s'efface.
    setTimeout(() => {
      void effacerDonjon(base, d.id);
      oublierTemps(d.id);
    }, 1500);
  };
  const continuer = () => {
    const x = { ...tps, rappel: v.duree ? tps.ecoule + v.duree * 60 : 0 };
    temps.current = x;
    ecrireTemps(d.id, x);
    setRappel(false);
  };
  return (
    <>
      <div class="bloc voyage-bandeau">
        <p class="contexte">
          🧭 {t('voyageLibre.enCours', { duree: dureeLisible(tps.ecoule), n: tps.pays })}
          {Number.isFinite(reste) ? ` · ${t('voyageLibre.reste', { duree: dureeLisible(reste) })}` : ''}
        </p>
        {confirmer ? (
          <div class="rangee">
            <button class="choix mini" onClick={() => void terminer()}>
              {t('voyageLibre.terminer')}
            </button>
            <button class="choix mini" onClick={() => setConfirmer(false)}>
              {t('voyageLibre.continuer')}
            </button>
          </div>
        ) : (
          <button class="choix mini" onClick={() => setConfirmer(true)}>
            🏁 {t('voyageLibre.terminer')}
          </button>
        )}
      </div>
      {rappel && (
        <div class="voyage-fin" role="dialog" aria-modal="true">
          <div class="carte">
            <p class="meteo-titre">🧭 {t('voyageLibre.finTitre')}</p>
            <p>{t('voyageLibre.finTexte', { duree: dureeLisible(tps.ecoule), n: tps.pays })}</p>
            <Bouton icone="route" onClick={continuer}>
              {v.duree ? t('voyageLibre.encore', { duree: dureeLisible(v.duree * 60) }) : t('voyageLibre.continuer')}
            </Bouton>
            <Bouton discret onClick={() => void terminer()}>
              🏁 {t('voyageLibre.terminer')}
            </Bouton>
          </div>
        </div>
      )}
    </>
  );
}
