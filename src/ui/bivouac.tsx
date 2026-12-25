// 6.83 : l'écran de Bivouac. En haut, le tableau : notre moteur de terrain, en première personne, là où la cordée
// est arrivée (on tourne la tête, on sort la longue-vue, mais on ne se déplace pas). En bas, l'étape : la marche et
// ses trois chemins, la pente et la paroi aux dés, la nuit sous la tente, le sommet et son donjon.
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  avancer,
  bonusCordee,
  estNuit,
  etageDuSommet,
  exigence,
  glissade,
  nouvelleAscension,
  piegeEnGrimpe,
  pointsDeLaVoie,
  reculer,
  resteAvant,
  sectionDe,
  tirerChemins,
  tirerPiege,
  type Ascension,
  type Chemin,
  type Piege,
} from '../domaine/bivouac';
import type { Rencontre } from '../domaine/bestiaire';
import { changerPv, herosPresents, niveauxCompagnie } from '../domaine/compagnie';
import { enregistrerDonjon, genererDonjon, noterDonjon, nouveauDonjon, type Donjon } from '../domaine/donjon';
import { calculer } from '../domaine/heros';
import { borneSite, champ, ZOOMS } from '../domaine/interieurs';
import { METRES_PAR_CASE, type Nature } from '../domaine/nature';
import { rencontreDuDonjon } from '../domaine/peuplement';
import type { Heros } from '../domaine/heros';
import { chargerBestiaireComplet } from '../domaine/univers';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { armerAerien, POSE_AVION, solEn, type MoteurAerien, type SceneAerienne, type V3 } from './aerien';
import { astres, astresMaintenant } from './aLaBarre';
import { cielActuel } from './cielVivant';
import { Bouton } from './commun';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { POSE } from './zeppelin';
import { usePleinEcran } from './pleinEcran';

const d20 = () => 1 + Math.floor(Math.random() * 20);
const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);

/**
 * Où regarder pour que le tableau soit beau : vers le paysage le plus ouvert (là où le relief descend le plus,
 * à quelques centaines de mètres), jamais le nez contre la pente. Renvoie l'angle (radians, monde) et la hauteur
 * des yeux, un peu au-dessus de tout ce qui est tout près.
 */
export function regardOuvert(nat: Nature, x: number, z: number): { cap: number; oeil: number } {
  const M = METRES_PAR_CASE;
  let best = 0;
  let bas = Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    let somme = 0;
    for (const r of [3, 6, 12, 20]) somme += solEn(nat, x + Math.cos(a) * r * M, z + Math.sin(a) * r * M) * (r <= 6 ? 2 : 1);
    if (somme < bas) {
      bas = somme;
      best = a;
    }
  }
  // Les yeux au-dessus de tout ce qui est tout près (le maillage du relief et ses pentes raides), avec une marge.
  let proche = solEn(nat, x, z);
  for (const r of [0.5, 1, 1.6, 2.4])
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      proche = Math.max(proche, solEn(nat, x + Math.cos(a) * M * r, z + Math.sin(a) * M * r));
    }
  return { cap: best, oeil: proche + 6 };
}

/** Le tableau : le massif vu de nos yeux, là où la cordée se tient. */
export function Tableau({ nat, asc }: { nat: Nature; asc: Ascension }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const tete = useRef({ yaw: 0, site: 0, zoom: 1, tourne: { yaw: 0, site: 0 } });
  const [zoom, setZoom] = useState(1);
  const p = pointsDeLaVoie(nat, asc);
  const pe = usePleinEcran();
  const cle = `${asc.section}-${asc.etape}`;
  useEffect(() => {
    // À chaque étape, on regarde vers le sommet (vers le haut sur la paroi).
    Object.assign(tete.current, { yaw: 0, site: p.site });
  }, [cle]);
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurAerien | undefined;
    try {
      m = armerAerien(c, nat, 0.3);
    } catch (e) {
      console.error(e);
    }
    if (!m) return;
    const moteur = m;
    let id = 0;
    let avant = performance.now();
    const t0 = avant;
    let vue = { cle: '', cap: 0, oeil: 0 };
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const h = tete.current;
      h.yaw += h.tourne.yaw * dt * (1.2 / h.zoom);
      h.site = borneSite(h.site + h.tourne.site * dt * (1.2 / h.zoom));
      const pv = pointsDeLaVoie(nat, ascRef.current);
      const M = METRES_PAR_CASE;
      const x = pv.x * M;
      const z = pv.y * M;
      const cleIci = `${ascRef.current.section}-${ascRef.current.etape}`;
      if (vue.cle !== cleIci) {
        // Chaque étape a son tableau : on regarde le paysage, un peu à gauche ou à droite d'une étape à l'autre.
        const o = regardOuvert(nat, x, z);
        const n = ascRef.current.section * 7 + ascRef.current.etape;
        vue = { cle: cleIci, cap: o.cap + (n % 3 === 0 ? 0 : n % 3 === 1 ? 0.45 : -0.45), oeil: o.oeil };
      }
      const cam: V3 = [x, vue.oeil, z];
      const g = vue.cap + h.yaw;
      const cible: V3 = [cam[0] + Math.cos(g) * Math.cos(h.site) * 100, cam[1] + Math.sin(h.site) * 100, cam[2] + Math.sin(g) * Math.cos(h.site) * 100];
      const now = new Date();
      const cr = nat.planete ? undefined : cielActuel();
      const as = cr ? astresMaintenant(cr) : astres(now.getHours() + now.getMinutes() / 60);
      const zep = nat.zep;
      const scene: SceneAerienne = {
        t: (ms - t0) / 1000,
        cam,
        cible,
        champ: champ(h.zoom),
        interieur: true,
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul,
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: 4500,
        couverture: 0.3,
        zep: { pos: [0, -1000, 0], cap: 0, tangage: 0, roulis: 0, helices: 0 },
        zepStyle: nat.zepStyle ?? 'moderne',
        // Le dirigeable, resté sur la plateforme : on le voit rapetisser en montant.
        ...(zep?.pose ? { gare: { appareil: 'zep' as const, pos: [zep.x * M, solEn(nat, zep.x * M, zep.y * M) + POSE, zep.y * M] as V3, cap: zep.cap, tangage: 0 } } : {}),
        ombre: 0,
        feu: Math.sin(ms * 0.0073) * 0.5,
      };
      void POSE_AVION;
      const dpr = Math.min(2, devicePixelRatio || 1);
      moteur.dessiner(scene, Math.round(c.clientWidth * dpr), Math.round(c.clientHeight * dpr));
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);
  const ascRef = useRef(asc);
  ascRef.current = asc;
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      const h = tete.current;
      if (e.key === 'ArrowLeft') h.tourne.yaw = -1;
      else if (e.key === 'ArrowRight') h.tourne.yaw = 1;
      else if (e.key === 'ArrowUp') h.tourne.site = 1;
      else if (e.key === 'ArrowDown') h.tourne.site = -1;
      else return;
      e.preventDefault();
    };
    const haut = (e: KeyboardEvent) => {
      const h = tete.current;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') h.tourne.yaw = 0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') h.tourne.site = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
    };
  }, []);
  const glisse = useRef<{ x: number; y: number } | undefined>(undefined);
  const tenir = (axe: 'yaw' | 'site', s: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      tete.current.tourne[axe] = s;
    },
    onPointerUp: () => (tete.current.tourne[axe] = 0),
    onPointerLeave: () => (tete.current.tourne[axe] = 0),
    onContextMenu: (e: Event) => e.preventDefault(),
  });
  const zoomer = (z: number) => {
    tete.current.zoom = z;
    setZoom(z);
  };
  return (
    <>
      <div class={`cadre-vue marine-cadre${pe.classe}`}>
        {pe.boutons}
        <canvas
          ref={toile}
          class="marine-vue"
          role="img"
          aria-label={t('bivouac.tableauAria')}
          style="touch-action:none"
          onPointerDown={(e) => {
            glisse.current = { x: e.clientX, y: e.clientY };
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            const g = glisse.current;
            if (!g) return;
            const h = tete.current;
            h.yaw += (e.clientX - g.x) * (0.006 / h.zoom);
            h.site = borneSite(h.site - (e.clientY - g.y) * (0.006 / h.zoom));
            glisse.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => (glisse.current = undefined)}
        />
        {zoom > 1 && <div class="longue-vue" aria-hidden="true" />}
        <div key={cle} class="interieur-fondu" aria-hidden="true" />
      </div>
      <div class="marine-commandes">
        <button aria-label={t('interieur.teteGauche')} {...tenir('yaw', -1)}>
          ◀
        </button>
        <button aria-label={t('interieur.teteHaut')} {...tenir('site', 1)}>
          ▲
        </button>
        <button aria-label={t('interieur.teteBas')} {...tenir('site', -1)}>
          ▼
        </button>
        <button aria-label={t('interieur.teteDroite')} {...tenir('yaw', 1)}>
          ▶
        </button>
      </div>
      <div class="marine-reglages">
        <button class={zoom > 1 ? 'choix mini actif' : 'choix mini'} aria-pressed={zoom > 1} onClick={() => zoomer(zoom > 1 ? 1 : ZOOMS[0])}>
          🔭 {zoom > 1 ? t('interieur.ranger') : t('interieur.longueVue')}
        </button>
        {zoom > 1 && (
          <span class="double-reglage" role="group" aria-label={t('interieur.longueVue')}>
            <button class="choix mini" aria-label={t('interieur.zoomMoins')} onClick={() => zoomer(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom as 2) - 1)]!)} disabled={zoom === ZOOMS[0]}>
              −
            </button>
            <span class="double-reglage-nom">×{zoom}</span>
            <button class="choix mini" aria-label={t('interieur.zoomPlus')} onClick={() => zoomer(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom as 2) + 1)]!)} disabled={zoom === ZOOMS[ZOOMS.length - 1]}>
              +
            </button>
          </span>
        )}
      </div>
    </>
  );
}

/** Un jet : d20, le modificateur, l'aide de la cordée, et le bonus ou malus du joueur. */
interface Jet {
  de: number;
  total: number;
  dd: number;
  texte: string;
}

export function EcranBivouac({ d, onChange, onDonjon, onQuitter }: { d: Donjon; onChange: (d: Donjon) => void; onDonjon: (d: Donjon) => void; onQuitter: () => void }) {
  const nat = d.nature!;
  const massif = nat.massif!;
  const asc = nat.ascension ?? nouvelleAscension(massif.classe, Math.random);
  const [heros, setHeros] = useState<Heros[]>([]);
  const [ajust, setAjust] = useState(0);
  const [message, setMessage] = useState<string>();
  const [rencontre, setRencontre] = useState<Rencontre>();
  const [piege, setPiege] = useState<Piege>();
  const [, tic] = useState(0);
  useEffect(() => {
    void herosPresents(base).then(setHeros);
    const id = setInterval(() => tic((x) => x + 1), 15000);
    return () => clearInterval(id);
  }, []);
  const maj = (a: Ascension) => onChange({ ...d, nature: { ...nat, ascension: a } });
  const premier = heros.find((h) => h.id === asc.premier);
  const valeurs = premier ? calculer(premier) : undefined;
  const maintenant = new Date();
  const reste = resteAvant(asc, maintenant);
  const nuit = estNuit(maintenant.getHours());
  const s = sectionDe(asc);
  const noter = (texte: string) => void noterDonjon(base, `${d.nom} : ${texte}`, 'lieu');

  /** Lancer : un ou deux jets ; renvoie s'ils sont tous réussis, et le pire écart. */
  const lancer = (mods: { nom: string; mod: number }[], dd: number): { ok: boolean; ecart: number; texte: string } => {
    const aide = bonusCordee(asc);
    const jets: Jet[] = mods.map(({ nom, mod }) => {
      const de = d20();
      const total = de + mod + aide + ajust;
      return { de, total, dd, texte: `${nom} : 🎲 ${de} ${signe(mod)}${aide ? ` ${signe(aide)}` : ''}${ajust ? ` ${signe(ajust)}` : ''} = ${total}` };
    });
    const ok = jets.every((j) => j.total >= dd);
    const ecart = Math.max(...jets.map((j) => dd - j.total));
    return { ok, ecart, texte: `${jets.map((j) => j.texte).join(' · ')} (DD ${dd})` };
  };

  const grimper = async (choix: 'dex' | 'athletisme' | 'deux') => {
    if (!premier || !valeurs) return;
    const ex = exigence(asc);
    const mDex = { nom: t('bivouac.dexterite'), mod: valeurs.mod.dex };
    const mAth = { nom: t('bivouac.athletisme'), mod: valeurs.comp['Athlétisme'] ?? valeurs.mod.for };
    const r = lancer(choix === 'deux' ? [mDex, mAth] : choix === 'dex' ? [mDex] : [mAth], ex.dd);
    if (r.ok) {
      let texte = `${r.texte} — ${t('bivouac.reussi')}`;
      if (piegeEnGrimpe(Math.random)) {
        const p = tirerPiege(asc, Math.random);
        setPiege(p);
        texte += ` ${t('bivouac.piegeSurgit', { piege: t(`bivouac.piege.${p.cle}`) })}`;
      }
      setMessage(texte);
      const a = avancer(asc, new Date());
      if (a.section !== asc.section) noter(t(`bivouac.journal.${s.sorte === 'paroi' ? 'paroi' : 'pente'}`, { qui: premier.nom }));
      maj(a);
    } else {
      const g = glissade(asc, r.ecart, Math.random);
      await changerPv(base, premier.id, -g.degats);
      setMessage(`${r.texte} — ${t(g.recule ? 'bivouac.glisseRecule' : 'bivouac.glisse', { qui: premier.nom, n: g.degats })}`);
      if (g.recule) maj(reculer(asc));
      void herosPresents(base).then(setHeros);
    }
  };

  const subirPiege = async (p: Piege) => {
    if (!premier || !valeurs) return;
    const r = lancer([{ nom: t(`bivouac.js.${p.carac}`), mod: valeurs.js[p.carac] }], p.dd);
    setPiege(undefined);
    if (r.ok) setMessage(`${r.texte} — ${t('bivouac.piegeEvite')}`);
    else {
      let n = 0;
      for (let i = 0; i < p.des; i++) n += d20() % 6 + 1;
      await changerPv(base, premier.id, -n);
      setMessage(`${r.texte} — ${t('bivouac.piegeSubi', { qui: premier.nom, n })}`);
      void herosPresents(base).then(setHeros);
    }
  };

  const chemin = async (c: Chemin) => {
    if (c === 'calme') {
      setMessage(t('bivouac.calme'));
      maj({ ...avancer(asc, new Date()), epuisement: Math.max(0, asc.epuisement - 1) });
    } else if (c === 'piege') {
      const p = tirerPiege(asc, Math.random);
      setPiege(p);
      setMessage(t('bivouac.piegeSurgit', { piege: t(`bivouac.piege.${p.cle}`) }));
      maj(avancer(asc, new Date()));
    } else {
      const b = await chargerBestiaireComplet(base);
      const niveaux = await niveauxCompagnie(base);
      const r = rencontreDuDonjon(b, d, niveaux.length ? niveaux : [1], Math.random, true);
      if (!r) {
        setMessage(t('bivouac.personne'));
        maj(avancer(asc, new Date()));
        return;
      }
      setRencontre(r);
      noter(t('donjon.surgit', { nom: d.nom, qui: `${r.nombre > 1 ? `${r.nombre} × ` : ''}${r.creature.nom}` }));
    }
  };

  const entrerDonjon = async () => {
    const etage = etageDuSommet(massif.classe);
    const g = genererDonjon(etage, Math.random);
    const nom = t('bivouac.nomDonjon', { classe: t(`massif.classe.${massif.classe}`).toLocaleLowerCase() });
    const x = await enregistrerDonjon(base, nouveauDonjon(g, nom, 'hasard', { etage }));
    noter(t('bivouac.journal.donjon', { nom }));
    onDonjon(x);
  };

  const ajusteur = (
    <span class="double-reglage" role="group" aria-label={t('bivouac.ajustement')}>
      <button class="choix mini" aria-label={t('bivouac.malus')} onClick={() => setAjust(Math.max(-10, ajust - 1))}>
        −
      </button>
      <span class="double-reglage-nom">{t('bivouac.bonusMalus', { n: signe(ajust) })}</span>
      <button class="choix mini" aria-label={t('bivouac.bonus')} onClick={() => setAjust(Math.min(10, ajust + 1))}>
        +
      </button>
    </span>
  );

  let panneau;
  if (!asc.premier) {
    // Le départ : le premier de cordée, et le rythme.
    panneau = (
      <div class="carte">
        <p class="meteo-titre">🧗 {t('bivouac.depart', { classe: t(`massif.classe.${massif.classe}`) })}</p>
        <p class="contexte">{t('bivouac.plan', { pente: asc.sections[1]!.etapes, paroi: asc.sections[3]!.etapes })}</p>
        <p>{t('bivouac.choisirPremier')}</p>
        <div class="rangee">
          {heros.map((h) => (
            <Bouton key={h.id} discret onClick={() => maj({ ...asc, premier: h.id, encordes: Math.max(0, heros.length - 1) })}>
              {h.nom}
            </Bouton>
          ))}
        </div>
        {!heros.length && <p class="contexte">{t('bivouac.sansHeros')}</p>}
        <div class="rangee">
          <button class={asc.rythme === 1 ? 'choix mini actif' : 'choix mini'} onClick={() => maj({ ...asc, rythme: 1 })}>
            ⏱ {t('bivouac.tempsReel')}
          </button>
          <button class={asc.rythme === 60 ? 'choix mini actif' : 'choix mini'} onClick={() => maj({ ...asc, rythme: 60 })}>
            ⏩ {t('bivouac.accelere')}
          </button>
        </div>
      </div>
    );
  } else if (premier && premier.pv.actuels <= 0 && !asc.sommet) {
    // Le premier de cordée est hors de combat : un autre prend la tête (ou l'on soigne avant de repartir).
    panneau = (
      <div class="carte">
        <p class="meteo-titre">🩹 {t('bivouac.horsDeCombat', { qui: premier.nom })}</p>
        <p>{t('bivouac.choisirPremier')}</p>
        <div class="rangee">
          {heros
            .filter((h) => h.pv.actuels > 0)
            .map((h) => (
              <Bouton key={h.id} discret onClick={() => maj({ ...asc, premier: h.id })}>
                {h.nom}
              </Bouton>
            ))}
        </div>
      </div>
    );
  } else if (asc.sommet) {
    panneau = (
      <div class="carte">
        <p class="meteo-titre">🏔 {t('bivouac.sommet')}</p>
        <p class="contexte">{t('bivouac.sommetTexte')}</p>
        <Bouton onClick={() => void entrerDonjon()}>🚪 {t('bivouac.entrerDonjon')}</Bouton>
      </div>
    );
  } else if (asc.tente) {
    panneau = (
      <div class="carte">
        <p class="meteo-titre">⛺ {t('bivouac.tente')}</p>
        <p class="contexte">{nuit ? t('bivouac.tenteNuit') : t('bivouac.tenteJour')}</p>
        <Bouton desactive={nuit} onClick={() => maj({ ...asc, tente: false, epuisement: Math.max(0, asc.epuisement - 1) })}>
          ☀️ {t('bivouac.leverCamp')}
        </Bouton>
      </div>
    );
  } else if (reste > 0) {
    panneau = (
      <div class="carte">
        <p class="meteo-titre">⏳ {t(`bivouac.progresse.${s.sorte}`)}</p>
        <p class="contexte">{t('bivouac.reste', { n: reste })}</p>
      </div>
    );
  } else if (nuit) {
    panneau = (
      <div class="carte">
        <p class="meteo-titre">🌙 {t('bivouac.nuitTombe')}</p>
        <Bouton onClick={() => (maj({ ...asc, tente: true }), noter(t('bivouac.journal.tente')))}>⛺ {t('bivouac.monterTente')}</Bouton>
      </div>
    );
  } else if (s.sorte === 'marche') {
    const chemins = asc.chemins ?? tirerChemins(Math.random);
    if (!asc.chemins) queueMicrotask(() => maj({ ...asc, chemins }));
    panneau = (
      <div class="carte">
        <p class="meteo-titre">🥾 {t('bivouac.marche')}</p>
        <p class="contexte">{t('bivouac.troisChemins')}</p>
        <div class="bivouac-chemins">
          {chemins.map((c) => (
            <Bouton key={c} discret onClick={() => void chemin(c)}>
              {c === 'piege' ? '🪨' : c === 'rencontre' ? '⚔️' : '🌿'} {t(`bivouac.chemin.${c}`)}
            </Bouton>
          ))}
        </div>
      </div>
    );
  } else {
    const ex = exigence(asc);
    panneau = (
      <div class="carte">
        <p class="meteo-titre">
          {s.sorte === 'paroi' ? '🧗' : '⛰'} {t(`bivouac.${s.sorte}`)} · {t('bivouac.etape', { n: asc.etape + 1, total: s.etapes })}
        </p>
        <p class="contexte">
          {t(ex.deux ? 'bivouac.exigeDeux' : 'bivouac.exigeUn', { dd: ex.dd })} · {t('bivouac.premier', { qui: premier?.nom ?? '?' })}
          {asc.encordes ? ` · ${t('bivouac.cordee', { n: Math.min(2, asc.encordes) })}` : ''}
          {asc.epuisement ? ` · ${t('bivouac.epuisement', { n: asc.epuisement })}` : ''}
        </p>
        <div class="rangee">
          {ex.deux ? (
            <Bouton onClick={() => void grimper('deux')}>🎲 {t('bivouac.lancerDeux')}</Bouton>
          ) : (
            <>
              <Bouton onClick={() => void grimper('dex')}>🎲 {t('bivouac.dexterite')}</Bouton>
              <Bouton onClick={() => void grimper('athletisme')}>🎲 {t('bivouac.athletisme')}</Bouton>
            </>
          )}
        </div>
        {ajusteur}
      </div>
    );
  }

  return (
    <section class="ecran donjon bivouac">
      <h1>{d.nom}</h1>
      <p class="contexte">
        ⛰ {t(`massif.classe.${massif.classe}`)} · {premier ? `${premier.nom} ${premier.pv.actuels}/${valeurs?.pvMax ?? '?'} PV` : ''}
      </p>
      <Tableau nat={nat} asc={asc} />
      {message && <p class="carte info bivouac-message">{message}</p>}
      {piege && (
        <div class="carte">
          <p class="meteo-titre">🪨 {t(`bivouac.piege.${piege.cle}`)}</p>
          <p class="contexte">{t('bivouac.piegeJet', { js: t(`bivouac.js.${piege.carac}`), dd: piege.dd })}</p>
          <Bouton onClick={() => void subirPiege(piege)}>🎲 {t('bivouac.affronter')}</Bouton>
          {ajusteur}
        </div>
      )}
      {rencontre && (
        <div class="carte rencontre-b">
          <p class="presage">{rencontre.signe}</p>
          <p class="meteo-titre">
            {rencontre.nombre > 1 ? `${rencontre.nombre} × ` : ''}
            {rencontre.creature.nom}
          </p>
          <Bouton
            icone="combat"
            onClick={() => {
              void engagerCreature(rencontre.creature, rencontre.nombre);
              setRencontre(undefined);
              maj(avancer(asc, new Date()));
              allerA({ onglet: 'grimoire', haut: 'combat' });
            }}
          >
            {t('donjon.combattre')}
          </Bouton>
        </div>
      )}
      {!piege && !rencontre && panneau}
      <Bouton discret icone="retour" onClick={onQuitter}>
        {t('bivouac.pause')}
      </Bouton>
    </section>
  );
}
