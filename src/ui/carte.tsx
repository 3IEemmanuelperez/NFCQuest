// La carte du monde : une fenêtre plein écran, ouverte depuis l'accueil, Lieu ou Route.
// On la parcourt du doigt (glisser, pincer, toucher deux fois), on y épingle les lieux du carnet.
import { assurerCarteMer } from '../domaine/carteMer';
import { assurerCarteNature } from '../domaine/carteNature';
import { enregistrerDonjon } from '../domaine/donjon';
import { dessinerFondMer, positionNavireCarte, SurcoucheMer, useNavVivante } from './carteMer';
import { dessinerFondNature, SurcoucheNature } from './carteNature';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MeteoBattlemap } from './meteoCarte';
import { METEOS_CARTE, type MeteoCarte, ajouterCarte, ajouterPion, ajouterRepere, barreEchelle, BATAILLE, type Camp, CAMPS, type Carte, carteAOuvrir, choisirCarte, cotePion, devoiles, dimensionsReduites, type FamilleCarte, familleDe, FAMILLES_CARTES, effacerCarte, type ImagePrete, initialeDe, KM_PAR_MILE, placerLieu, lieuDuJour, lieuxDeLaCarte, lireImage, listerCartes, modifierCarte, modifierPion, modifierRepere, enMiles, nomDepuisFichier, nomSuivant, type Pion, type Position, trajet, remettreEnPlace, remplacerImage, type Repere, roundDe, terrainDe, estBataille, type TaillePion, TAILLES_PION, type Terrain, TERRAINS, exploration } from '../domaine/cartes';
import { lireEtat, listerLieux } from '../domaine/jeu';
import { nomTypeLieu, type Lieu } from '../domaine/lieux';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { Bouton, Gras } from './commun';
import { Ico } from './icones';
import { allerA } from './navigation';
import { useReglages } from './reglages';
import { locale, t, tp } from '../i18n';

// ---------------------------------------------------------------- ouvrir et fermer, de partout

export interface DemandeCarte {
  /** Ouvrir sur ce lieu : centré s'il est épinglé, sinon prêt à l'épingler. */
  lieuId?: string;
  /** Ouvrir cette carte (depuis l'Atlas). */
  carteId?: string;
  /** Ouvrir sur une nouvelle carte, rangée dans cet univers (depuis une porte de l'Atlas). */
  nouvelle?: string;
  jeton: number;
}

let demande: DemandeCarte | undefined;
const abonnes = new Set<(d: DemandeCarte | undefined) => void>();

export function ouvrirCarte(o: { lieuId?: string; carteId?: string; nouvelle?: string } = {}) {
  demande = {
    ...(o.lieuId ? { lieuId: o.lieuId } : {}),
    ...(o.carteId ? { carteId: o.carteId } : {}),
    ...(o.nouvelle ? { nouvelle: o.nouvelle } : {}),
    jeton: Date.now(),
  };
  for (const f of abonnes) f(demande);
}

export function fermerCarte() {
  demande = undefined;
  for (const f of abonnes) f(undefined);
  signalerCartes();
}

// Les cartes ont changé (ajout, fiche, épingles) : l'Atlas se relit.
const surveillants = new Set<() => void>();
export function signalerCartes() {
  for (const f of surveillants) f();
}
export function surCartes(f: () => void): () => void {
  surveillants.add(f);
  return () => surveillants.delete(f);
}

/** Une vignette (360 px au plus) de l'image d'une carte, en data URL JPEG : pour les tuiles de l'Atlas. */
export async function faireVignette(image: { type: string; donnees: ArrayBuffer }): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(new Blob([image.donnees], { type: image.type }));
    const k = Math.min(1, 360 / Math.max(bmp.width, bmp.height));
    const toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(bmp.width * k));
    toile.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = toile.getContext('2d');
    if (!ctx) return undefined;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, toile.width, toile.height);
    bmp.close?.();
    return toile.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

export function useDemandeCarte(): DemandeCarte | undefined {
  const [d, setD] = useState(demande);
  useEffect(() => {
    abonnes.add(setD);
    return () => {
      abonnes.delete(setD);
    };
  }, []);
  return d;
}

// ---------------------------------------------------------------- préparer une image choisie

/** L'image choisie dans Fichiers, réduite (4000 px au plus, ou le côté demandé) et recompressée en JPEG. */
export async function preparerImage(f: File, cote?: number): Promise<ImagePrete> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { largeur, hauteur } = dimensionsReduites(img.naturalWidth, img.naturalHeight, cote);
    const toile = document.createElement('canvas');
    toile.width = largeur;
    toile.height = hauteur;
    const ctx = toile.getContext('2d');
    if (!ctx) throw new Error(t('carteM.toile'));
    ctx.fillStyle = '#ffffff'; // une carte au fond transparent reste lisible
    ctx.fillRect(0, 0, largeur, hauteur);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, largeur, hauteur);
    const blob = await new Promise<Blob>((ok, ko) =>
      toile.toBlob((b) => (b ? ok(b) : ko(new Error(t('carteM.illisible')))), 'image/jpeg', 0.85),
    );
    return { type: 'image/jpeg', donnees: await blob.arrayBuffer(), largeur, hauteur };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Un bouton qui ouvre le choix d'une image dans Fichiers (ou Photos). */
function ChoixImage({ libelle, onImage, discret = false }: { libelle: string; onImage: (i: ImagePrete) => void; discret?: boolean }) {
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  return (
    <>
      <label class={discret ? 'bouton discret choix-image' : 'bouton choix-image'}>
        <Ico n="importer" />
        {attente ? t('carteM.preparation') : libelle}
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
            setErreur('');
            try {
              onImage(await preparerImage(f));
            } catch {
              setErreur(t('carteM.imageErreur'));
            } finally {
              setAttente(false);
            }
          }}
        />
      </label>
      {erreur && <p class="alerte">{erreur}</p>}
    </>
  );
}

// ---------------------------------------------------------------- la fenêtre

type Mode =
  | { type: 'voir' }
  | { type: 'choisir-lieu' }
  | { type: 'placer'; lieu: Lieu }
  | { type: 'nommer-repere' }
  | { type: 'placer-repere'; nom: string; id?: string }
  | { type: 'reglages' }
  | { type: 'meteo' }
  | { type: 'nouvelle' }
  | { type: 'nommer-pion' }
  | { type: 'placer-pion'; pion: Omit<Pion, 'id' | 'x' | 'y'> }
  | { type: 'remettre' };

type Epingle = Lieu & { position: Position };

/**
 * 6.21 : la battlemap incrustée dans la colonne des Dés, en mode grimoire, pendant un combat.
 * Le combat lui donne ses combattants (à poser, à terre) et son round ; la carte dit laquelle est choisie.
 */
export interface LienCombat {
  combattants: { cle: string; nom: string; camp: Camp; taille: TaillePion; aTerre: boolean }[];
  /** Le round du combat ; absent tant que le premier round n'a pas commencé. */
  round?: number;
  onRound: (n: number) => void;
  /** La battlemap regardée (ou plus aucune). */
  onCarte: (id: string | undefined) => void;
}

export function FenetreCarte({ d, incruste }: { d: DemandeCarte; incruste?: LienCombat }) {
  const [cartes, setCartes] = useState<Carte[]>();
  const [univers, setUnivers] = useState<Univers[]>([]);
  const [id, setId] = useState<string>();
  const [url, setUrl] = useState<string | null>();
  const [epingles, setEpingles] = useState<Epingle[]>([]);
  const [ici, setIci] = useState<string>();
  const [mode, setMode] = useState<Mode>({ type: 'voir' });
  const [choisi, setChoisi] = useState<string>();
  const [choisiR, setChoisiR] = useState<string>();
  const [choisiP, setChoisiP] = useState<string>();
  const [lieuxTous, setLieuxTous] = useState<Lieu[]>([]);
  const reg = useReglages();
  const [voyages, setVoyages] = useState(true);
  const [queteId, setQueteId] = useState<string>();
  const [viser, setViser] = useState<{ position: Position; n: number }>();
  const [message, setMessage] = useState('');

  const carte = cartes?.find((c) => c.id === id);

  /**
   * Après qu'une carte est effacée (5.4.1) : on reste dans son univers. La voisine qui la suivait
   * dans les puces s'ouvre ; s'il n'en reste aucune, on revient à la porte de l'univers dans l'Atlas.
   */
  const apresEffacement = async (efface: Carte) => {
    const memes = voisines.filter((c) => c.id !== efface.id);
    const rang = Math.max(0, voisines.findIndex((c) => c.id === efface.id));
    const suivante = memes[Math.min(rang, memes.length - 1)];
    if (suivante) {
      setMessage(t('carteM.effacee', { nom: efface.nom }));
      await relireCartes(suivante.id);
      return;
    }
    if (incruste) return incruste.onCarte(undefined);
    fermerCarte();
    allerA({ onglet: 'grimoire', haut: 'atlas', atlasUnivers: efface.universId });
  };

  const relireCartes = async (prefere?: string) => {
    const cs = await listerCartes(base);
    setCartes(cs);
    setUnivers(await listerUnivers(base));
    setIci(await lieuDuJour(base));
    setQueteId((await lireEtat(base)).quete?.id);
    let cible = prefere && cs.some((c) => c.id === prefere) ? prefere : await carteAOuvrir(base);
    // Incrustée dans le combat : une battlemap, jamais une carte du monde.
    if (incruste && !cs.some((c) => c.id === cible && estBataille(c))) cible = undefined;
    setId(cible);
    if (!cible) setMode({ type: 'nouvelle' });
    return cible;
  };

  // Ouverture (ou nouvelle demande) : la bonne carte, et le lieu demandé.
  useEffect(() => {
    (async () => {
      const cible = await relireCartes(d.carteId);
      if (d.nouvelle) setMode({ type: 'nouvelle' });
      if (!cible || !d.lieuId) return;
      const l = (await listerLieux(base)).find((x) => x.id === d.lieuId);
      if (!l) return;
      const p = l.positions?.[cible];
      if (p) {
        setChoisi(l.id);
        setViser({ position: p, n: Date.now() });
      } else setMode({ type: 'placer', lieu: l });
    })();
  }, [d.jeton]);

  // L'image et les épingles de la carte regardée.
  useEffect(() => {
    if (!id) return;
    let lien: string | undefined;
    let annule = false;
    (async () => {
      await choisirCarte(base, id);
      let img = await lireImage(base, id);
      // 6.60 : la carte d'une mer redessine son image si elle s'est perdue (après une restauration).
      const fiche = await base.cartes.get(id);
      if (!img && (fiche?.mer || fiche?.nature)) {
        const dj = await base.donjons.get((fiche.mer ?? fiche.nature)!);
        if (dj?.mer?.nav) await assurerCarteMer(base, dj, dessinerFondMer);
        else if (dj?.nature) await assurerCarteNature(base, dj, dessinerFondNature);
        img = await lireImage(base, id);
      }
      setEpingles(await lieuxDeLaCarte(base, id));
      setLieuxTous(await listerLieux(base));
      if (annule) return;
      if (img) {
        lien = URL.createObjectURL(new Blob([img.donnees], { type: img.type }));
        setUrl(lien);
      } else setUrl(null);
    })();
    return () => {
      annule = true;
      if (lien) URL.revokeObjectURL(lien);
    };
  }, [id, carte?.largeur]);

  // La fenêtre se ferme avec le bouton retour du geste iOS : rien à faire, elle vit au-dessus de l'app.
  const placer = async (lieu: Lieu, p: Position) => {
    await placerLieu(base, lieu.id, id!, p);
    setEpingles(await lieuxDeLaCarte(base, id!));
    setLieuxTous(await listerLieux(base));
    setChoisi(lieu.id);
    setMode({ type: 'voir' });
    setMessage(t('carteM.epingle', { nom: lieu.nom }));
    signalerCartes();
  };
  const poserRepere = async (nom: string, p: Position, rid?: string) => {
    if (rid) await modifierRepere(base, id!, rid, { x: p.x, y: p.y });
    else rid = (await ajouterRepere(base, id!, nom, p)).id;
    await relireCartes(id);
    setChoisi(undefined);
    setChoisiR(rid);
    setMode({ type: 'voir' });
    setMessage(t('carteM.attend', { nom }));
    signalerCartes();
  };

  const couleur = (c: Carte) => (estBataille(c) ? BATAILLE.couleur : (univers.find((u) => u.id === c.universId)?.couleur ?? SRD.couleur));
  // Une battlemap (5.4) : ni lieux, ni repères, ni voyages, ni brouillard, ni habillage ; des pions.
  const bataille = Boolean(carte && estBataille(carte));
  const pions = carte?.pions ?? [];
  const selP = bataille ? pions.find((x) => x.id === choisiP) : undefined;
  const bougerPion = async (pid: string, champs?: Partial<Omit<Pion, 'id'>>) => {
    await modifierPion(base, carte!.id, pid, champs);
    if (!champs) setChoisiP(undefined);
    await relireCartes(carte!.id);
  };
  const poserPion = async (champs: Omit<Pion, 'id' | 'x' | 'y'>, p: Position) => {
    const n = await ajouterPion(base, id!, { ...champs, x: p.x, y: p.y });
    await relireCartes(id);
    setChoisiP(undefined);
    setMode({ type: 'voir' });
    setMessage(t('carteM.pionPose', { nom: n.nom }));
  };
  const selection = epingles.find((e) => e.id === choisi);
  const reperes = carte?.reperes ?? [];
  const selR = reperes.find((r) => r.id === choisiR);
  const expl = carte ? exploration(carte, lieuxTous) : { decouverts: 0, total: 0 };
  const chemin = carte ? trajet(carte.id, lieuxTous, queteId) : [];
  const brume = carte?.brouillard ? devoiles(carte, lieuxTous, ici) : undefined;
  // Les puces : les cartes de l'univers regardé, la porte de l'Atlas où l'on se trouve.
  const universCourant = incruste ? BATAILLE.id : mode.type === 'nouvelle' ? (d.nouvelle ?? carte?.universId) : carte?.universId;
  const voisines = (cartes ?? []).filter((c) => !universCourant || c.universId === universCourant);
  const nomUnivers =
    universCourant === BATAILLE.id ? BATAILLE.nom : (univers.find((u) => u.id === universCourant)?.nom ?? (universCourant === SRD.id ? SRD.nom : ''));

  // 6.21 : la battlemap regardée devient celle du combat ; ses pions suivent les combattants à terre, et son round celui du combat.
  useEffect(() => {
    if (incruste && carte && estBataille(carte)) incruste.onCarte(carte.id);
  }, [carte?.id]);
  const aTerreCombat = incruste ? incruste.combattants.map((c) => `${c.cle}:${c.aTerre ? 1 : 0}`).join(',') : '';
  useEffect(() => {
    if (!incruste || !carte || !bataille) return;
    (async () => {
      let change = false;
      for (const p of pions) {
        const c = p.combattant ? incruste.combattants.find((x) => x.cle === p.combattant) : undefined;
        if (c && Boolean(p.aTerre) !== c.aTerre) {
          await modifierPion(base, carte.id, p.id, { aTerre: c.aTerre });
          change = true;
        }
      }
      if (incruste.round !== undefined && roundDe(carte) !== incruste.round) {
        await modifierCarte(base, carte.id, { round: incruste.round });
        change = true;
      }
      if (change) await relireCartes(carte.id);
    })();
  }, [aTerreCombat, incruste?.round, carte?.id, pions.length]);
  const aPoser = incruste ? incruste.combattants.filter((c) => !pions.some((p) => p.combattant === c.cle)) : [];
  const changerRound = async (n: number) => {
    if (incruste && incruste.round !== undefined) return incruste.onRound(n);
    await modifierCarte(base, carte!.id, { round: n });
    await relireCartes(carte!.id);
  };

  return (
    <div
      class={incruste ? 'fenetre-carte incrustee' : 'fenetre-carte'}
      role={incruste ? 'region' : 'dialog'}
      aria-label={incruste ? t('carte.bataille') : t('carteM.monde')}
    >
      <div class="carte-haut">
        <button
          class="choix carte-fermer"
          aria-label={incruste ? t('carteM.lacher') : t('carteM.fermer')}
          title={incruste ? t('carteM.lacher') : undefined}
          onClick={() => (incruste ? incruste.onCarte(undefined) : fermerCarte())}
        >
          ✕
        </button>
        {universCourant && !incruste && (
          <button
            class="choix carte-atlas"
            aria-label={t('carteM.retourAtlas', { nom: nomUnivers })}
            title={t('carteM.atlas')}
            onClick={() => {
              fermerCarte();
              allerA({ onglet: 'grimoire', haut: 'atlas', atlasUnivers: universCourant });
            }}
          >
            ✥
          </button>
        )}
        <div class="carte-puces">
          {voisines.map((c) => (
            <button
              key={c.id}
              class={c.id === id && mode.type !== 'nouvelle' ? 'puce actif' : 'puce'}
              onClick={() => (setChoisi(undefined), setChoisiR(undefined), setChoisiP(undefined), setMode({ type: 'voir' }), setId(c.id))}
            >
              <span class="pastille" style={{ background: couleur(c) }} aria-hidden="true" /> {c.nom}
            </button>
          ))}
        </div>
        <button
          class={mode.type === 'nouvelle' ? 'choix actif carte-plus' : 'choix carte-plus'}
          aria-label={t('carteM.ajouter')}
          onClick={() => setMode(mode.type === 'nouvelle' && carte ? { type: 'voir' } : { type: 'nouvelle' })}
        >
          +
        </button>
      </div>

      {mode.type === 'nouvelle' || !carte ? (
        cartes && (
          <NouvelleCarte
            univers={univers}
            {...(incruste ? { universDepart: BATAILLE.id } : d.nouvelle ? { universDepart: d.nouvelle } : {})}
            premiere={!cartes.length}
            onCree={async (c) => {
              await relireCartes(c.id);
              setMode({ type: 'voir' });
            }}
            {...(carte ? { onAnnuler: () => setMode({ type: 'voir' }) } : incruste ? { onAnnuler: () => incruste.onCarte(undefined) } : {})}
          />
        )
      ) : url === null ? (
        <div class="carte-manque">
          <p>{t('carteM.manque', { nom: carte.nom })}</p>
          <ChoixImage
            libelle={t('carteM.choisirImage')}
            onImage={async (i) => {
              await remplacerImage(base, carte.id, i, await faireVignette(i));
              await relireCartes(carte.id);
            }}
          />
        </div>
      ) : url ? (
        <Visionneuse
          key={carte.id}
          url={url}
          carte={carte}
          epingles={bataille ? [] : epingles}
          reperes={bataille ? [] : reperes}
          chemin={voyages && !bataille ? chemin : []}
          {...(brume && !bataille ? { brume } : {})}
          pions={bataille ? pions : []}
          ici={ici}
          choisi={choisi ?? choisiR ?? choisiP}
          viser={viser}
          surcouche={
            carte.mer
              ? (s) => <SurcoucheMer carte={carte} donjonId={carte.mer!} s={s} />
              : carte.nature
                ? (s) => <SurcoucheNature carte={carte} donjonId={carte.nature!} s={s} />
                : undefined
          }
          placement={mode.type === 'placer' || mode.type === 'placer-repere' || mode.type === 'placer-pion'}
          {...(reg.carteHabillage && !bataille
            ? { habillage: { univers: nomUnivers, couleur: couleur(carte), ...expl, ...(carte.echelleKm ? { echelleKm: carte.echelleKm } : {}) } }
            : {})}
          onPion={(pid, p) => void bougerPion(pid, { x: p.x, y: p.y })}
          onTouche={(p, cible) => {
            setMessage('');
            if (mode.type === 'placer') void placer(mode.lieu, p);
            else if (mode.type === 'placer-repere') void poserRepere(mode.nom, p, mode.id);
            else if (mode.type === 'placer-pion') void poserPion(mode.pion, p);
            else {
              setChoisi(cible?.startsWith('l:') ? cible.slice(2) : undefined);
              setChoisiR(cible?.startsWith('r:') ? cible.slice(2) : undefined);
              setChoisiP(cible?.startsWith('p:') ? cible.slice(2) : undefined);
            }
          }}
        />
      ) : (
        <p class="contexte carte-attente">{t('carteM.ouverture')}</p>
      )}

      {carte && url && mode.type !== 'nouvelle' && bataille && (
        <div class="carte-bas">
          {mode.type === 'nommer-pion' ? (
            <NouveauPion pions={pions} onPret={(pion) => setMode({ type: 'placer-pion', pion })} onAnnuler={() => setMode({ type: 'voir' })} />
          ) : mode.type === 'placer-pion' ? (
            <div class="carte-feuille">
              <p>
                <span class={`pion-signe camp-${mode.pion.camp}`}>{mode.pion.initiale}</span> <Gras texte={t('carteM.toucheTient', { nom: mode.pion.nom })} />
              </p>
              <Bouton discret onClick={() => setMode({ type: 'voir' })}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          ) : mode.type === 'remettre' ? (
            <div class="carte-feuille">
              <p>{tp('carteM.remettreQ', pions.length)}</p>
              <Bouton
                icone="effacer"
                onClick={async () => {
                  await remettreEnPlace(base, carte.id);
                  setChoisiP(undefined);
                  setMode({ type: 'voir' });
                  await relireCartes(carte.id);
                  setMessage(t('carteM.prete'));
                }}
              >
                {t('carteM.ouiRemettre')}
              </Bouton>
              <Bouton discret onClick={() => setMode({ type: 'voir' })}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          ) : mode.type === 'meteo' ? (
            <ChoixMeteo
              valeur={carte.meteo}
              onChange={async (m) => {
                await modifierCarte(base, carte.id, { meteo: m });
                await relireCartes(carte.id);
              }}
              onFermer={() => setMode({ type: 'voir' })}
            />
) : mode.type === 'reglages' ? (
            <Reglages
              carte={carte}
              univers={univers}
              onFini={async (efface) => {
                setMode({ type: 'voir' });
                if (efface) await apresEffacement(carte);
                else await relireCartes(carte.id);
              }}
            />
          ) : selP ? (
            <FeuillePion p={selP} onChange={(champs) => void bougerPion(selP.id, champs)} onFermer={() => setChoisiP(undefined)} />
          ) : (
            <>
              {message && <p class="contexte carte-message">{message}</p>}
              {aPoser.length > 0 && (
                <div class="carte-a-poser">
                  <span class="contexte">{t('carteM.aPoser')}</span>
                  {aPoser.map((c) => (
                    <button
                      key={c.cle}
                      class="puce"
                      onClick={() =>
                        setMode({
                          type: 'placer-pion',
                          pion: { nom: c.nom, initiale: initialeDe(c.nom), camp: c.camp, taille: c.taille, combattant: c.cle, ...(c.aTerre ? { aTerre: true } : {}) },
                        })
                      }
                    >
                      <span class={`pion-signe camp-${c.camp}`}>{initialeDe(c.nom)}</span> {c.nom}
                    </button>
                  ))}
                </div>
              )}
              <div class="carte-actions bataille">
                <div class="round" aria-label={t('carteM.roundN', { n: roundDe(carte) })}>
                  <button
                    class="choix"
                    aria-label={t('carteM.roundPrec')}
                    disabled={roundDe(carte) <= 1}
                    onClick={() => void changerRound(roundDe(carte) - 1)}
                  >
                    −
                  </button>
                  <span class="round-n">
                    <span class="contexte">{t('carteM.round')}</span> {roundDe(carte)}
                  </span>
                  <button
                    class="choix"
                    aria-label={t('carteM.roundSuiv')}
                    onClick={() => void changerRound(roundDe(carte) + 1)}
                  >
                    +
                  </button>
                </div>
                <button class="choix" onClick={() => setMode({ type: 'nommer-pion' })}>
                  {t('carteM.pion')}
                </button>
                <button
                  class="choix"
                  aria-label={t('carteM.remettre')}
                  title={t('carteM.remettre')}
                  disabled={!pions.length}
                  onClick={() => setMode({ type: 'remettre' })}
                >
                  ↺
                </button>
                <button class={carte.meteo ? 'choix actif' : 'choix'} aria-label={t('carteM.meteo')} title={t('carteM.meteo')} onClick={() => setMode({ type: 'meteo' })}>
                  {carte.meteo ? METEOS_CARTE.find((m) => m.id === carte.meteo)!.signe : '☁︎'}
                </button>
                <button class="choix" aria-label={t('carteM.reglages')} onClick={() => setMode({ type: 'reglages' })}>
                  ⚙︎
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {carte?.mer && url && mode.type === 'voir' && <BarreMer donjonId={carte.mer} onViser={(p) => setViser({ position: p, n: Date.now() })} />}
      {carte && url && mode.type !== 'nouvelle' && !bataille && (
        <div class="carte-bas">
          {mode.type === 'nommer-repere' ? (
            <NommerRepere onNom={(nom) => setMode({ type: 'placer-repere', nom })} onAnnuler={() => setMode({ type: 'voir' })} />
          ) : mode.type === 'placer-repere' ? (
            <div class="carte-feuille">
              <p>
                <span class="repere-signe">◯</span> <Gras texte={t('carteM.toucheTrouve', { nom: mode.nom })} />
              </p>
              <Bouton discret onClick={() => setMode({ type: 'voir' })}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          ) : mode.type === 'placer' ? (
            <div class="carte-feuille">
              <p>
                <Ico n="lieu" />
                <Gras texte={t('carteM.toucheTrouve', { nom: mode.lieu.nom })} />
              </p>
              <Bouton discret onClick={() => setMode({ type: 'voir' })}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          ) : mode.type === 'choisir-lieu' ? (
            <ChoixLieu
              carteId={carte.id}
              onChoisi={(l) => setMode({ type: 'placer', lieu: l })}
              onRepere={() => setMode({ type: 'nommer-repere' })}
              onAnnuler={() => setMode({ type: 'voir' })}
            />
          ) : mode.type === 'reglages' ? (
            <Reglages
              carte={carte}
              univers={univers}
              onFini={async (efface) => {
                setMode({ type: 'voir' });
                if (efface) await apresEffacement(carte);
                else await relireCartes(carte.id);
              }}
            />
          ) : selR ? (
            <FeuilleRepere
              r={selR}
              onChange={async (champs) => {
                await modifierRepere(base, carte.id, selR.id, champs);
                if (!champs) setChoisiR(undefined);
                await relireCartes(carte.id);
                signalerCartes();
              }}
              onDeplacer={() => setMode({ type: 'placer-repere', nom: selR.nom, id: selR.id })}
              onFermer={() => setChoisiR(undefined)}
            />
          ) : selection ? (
            <div class="carte-feuille">
              <p class="meteo-titre">
                {selection.id === ici && <span class="carte-ici-mot">{t('carteM.tuEsIci')}</span>}
                {selection.nom}
              </p>
              <p class="contexte">
                {nomTypeLieu(selection.type)}
                {selection.visites.length ? tp('carteM.visites', selection.visites.length) : t('carteM.jamais')}
              </p>
              <div class="rangee">
                <Bouton discret icone="lieu" onClick={() => setMode({ type: 'placer', lieu: selection })}>
                  {t('carteM.deplacer')}
                </Bouton>
                <Bouton
                  discret
                  icone="annuler"
                  onClick={async () => {
                    await placerLieu(base, selection.id, carte.id);
                    setEpingles(await lieuxDeLaCarte(base, carte.id));
                    setLieuxTous(await listerLieux(base));
                    setChoisi(undefined);
                    signalerCartes();
                  }}
                >
                  {t('carteM.retirer')}
                </Bouton>
                <button class="choix carte-fermer-feuille" aria-label={t('carteM.fermerFeuille')} onClick={() => setChoisi(undefined)}>
                  ✕
                </button>
              </div>
            </div>
          ) : (
            <>
              {message && <p class="contexte carte-message">{message}</p>}
              <div class="carte-actions">
                <button
                  class={voyages && chemin.length > 1 ? 'choix actif' : 'choix'}
                  aria-pressed={voyages}
                  disabled={chemin.length < 2}
                  aria-label={t('carteM.trace')}
                  title={t('carteM.trace')}
                  onClick={() => setVoyages(!voyages)}
                >
                  ⟿
                </button>
                <button class="choix" onClick={() => setMode({ type: 'choisir-lieu' })}>
                  <Ico n="lieu" />
                  {t('carteM.epingler')}
                </button>
                <button
                  class="choix"
                  disabled={!epingles.some((e) => e.id === ici)}
                  onClick={() => {
                    const e = epingles.find((x) => x.id === ici);
                    if (e) (setChoisi(e.id), setViser({ position: e.position, n: Date.now() }));
                  }}
                >
                  {t('carteM.ici')}
                </button>
                <button class="choix" aria-label={t('carteM.reglages')} onClick={() => setMode({ type: 'reglages' })}>
                  ⚙︎
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- glisser, pincer, toucher

interface Vue {
  s: number;
  x: number;
  y: number;
}

interface Habillage {
  univers: string;
  couleur: string;
  decouverts: number;
  total: number;
  echelleKm?: number;
}

function Visionneuse({
  url,
  carte,
  epingles,
  reperes,
  chemin,
  brume,
  ici,
  choisi,
  viser,
  placement,
  habillage,
  pions = [],
  onPion,
  onTouche,
  surcouche,
}: {
  url: string;
  carte: Carte;
  epingles: Epingle[];
  reperes: Repere[];
  chemin: Position[];
  brume?: Position[];
  ici: string | undefined;
  choisi: string | undefined;
  viser: { position: Position; n: number } | undefined;
  placement: boolean;
  habillage?: Habillage;
  pions?: Pion[];
  onPion?: (id: string, p: Position) => void;
  onTouche: (p: Position, cible: string | undefined) => void;
  /** 6.60 : ce qui se dessine par-dessus l'image (la mer : le navire, les îles), selon le zoom. */
  surcouche?: ((s: number) => preact.ComponentChildren) | undefined;
}) {
  const [legende, setLegende] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  const [vue, setVue] = useState<Vue>();
  const vueRef = useRef<Vue | undefined>(undefined);
  vueRef.current = vue;
  const doigts = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<{ debut: number; x: number; y: number; bouge: boolean; cible: string | undefined; pion?: string } | undefined>(undefined);
  // Un pion qu'on fait glisser (5.4) : sa position suit le doigt, la carte ne bouge pas.
  const [traine, setTraine] = useState<{ id: string } & Position>();
  const dernierTap = useRef<{ t: number; x: number; y: number } | undefined>(undefined);

  const taille = () => {
    const r = boite.current!.getBoundingClientRect();
    return { W: r.width, H: r.height, gauche: r.left, haut: r.top };
  };
  const ajuste = () => {
    const { W, H } = taille();
    return Math.min(W / carte.largeur, H / carte.hauteur);
  };
  const borner = (v: Vue): Vue => {
    const { W, H } = taille();
    const min = ajuste();
    const s = Math.min(Math.max(v.s, min), Math.max(min * 12, 2));
    const w = carte.largeur * s;
    const h = carte.hauteur * s;
    // L'image garde toujours un morceau au centre de l'écran.
    const x = Math.min(W / 2, Math.max(W / 2 - w, v.x));
    const y = Math.min(H / 2, Math.max(H / 2 - h, v.y));
    return { s, x, y };
  };
  const centrer = () => {
    const { W, H } = taille();
    const s = ajuste();
    setVue({ s, x: (W - carte.largeur * s) / 2, y: (H - carte.hauteur * s) / 2 });
  };
  const zoomer = (k: number, px: number, py: number) => {
    const v = vueRef.current!;
    const n = borner({ ...v, s: v.s * k });
    const kk = n.s / v.s;
    setVue(borner({ s: n.s, x: px - (px - v.x) * kk, y: py - (py - v.y) * kk }));
  };

  useEffect(() => {
    centrer();
    const el = boite.current!;
    // Safari zoome la page entière sur un pincement : on le lui interdit ici.
    const bloquer = (e: Event) => e.preventDefault();
    el.addEventListener('gesturestart', bloquer);
    const roue = (e: WheelEvent) => {
      e.preventDefault();
      const { gauche, haut } = taille();
      zoomer(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - gauche, e.clientY - haut);
    };
    el.addEventListener('wheel', roue, { passive: false });
    return () => {
      el.removeEventListener('gesturestart', bloquer);
      el.removeEventListener('wheel', roue);
    };
  }, [url]);

  // Aller voir un lieu : zoom raisonnable, centré dessus.
  useEffect(() => {
    if (!viser || !boite.current) return;
    const { W, H } = taille();
    const s = Math.max(ajuste() * 3, vueRef.current?.s ?? 0);
    setVue(borner({ s, x: W / 2 - viser.position.x * carte.largeur * s, y: H / 2 - viser.position.y * carte.hauteur * s }));
  }, [viser?.n]);

  const local = (e: PointerEvent) => {
    const { gauche, haut } = taille();
    return { x: e.clientX - gauche, y: e.clientY - haut };
  };

  const appui = (e: PointerEvent) => {
    boite.current!.setPointerCapture(e.pointerId);
    const p = local(e);
    doigts.current.set(e.pointerId, p);
    if (doigts.current.size === 1) {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-lieu],[data-repere],[data-pion]');
      const cible = el?.dataset.lieu
        ? `l:${el.dataset.lieu}`
        : el?.dataset.repere
          ? `r:${el.dataset.repere}`
          : el?.dataset.pion
            ? `p:${el.dataset.pion}`
            : undefined;
      geste.current = { debut: Date.now(), x: p.x, y: p.y, bouge: false, cible, ...(el?.dataset.pion && !placement ? { pion: el.dataset.pion } : {}) };
    } else if (geste.current) {
      geste.current.bouge = true;
      // Un second doigt pendant qu'on traîne un pion : on lâche le pion, on pince la carte.
      delete geste.current.pion;
      setTraine(undefined);
    }
  };

  const glisse = (e: PointerEvent) => {
    const avant = doigts.current.get(e.pointerId);
    if (!avant || !vueRef.current) return;
    const p = local(e);
    const v = vueRef.current;
    if (doigts.current.size === 1) {
      if (geste.current && Math.hypot(p.x - geste.current.x, p.y - geste.current.y) > 6) geste.current.bouge = true;
      if (geste.current?.pion) {
        if (geste.current.bouge) setTraine({ id: geste.current.pion, x: (p.x - v.x) / v.s / carte.largeur, y: (p.y - v.y) / v.s / carte.hauteur });
        doigts.current.set(e.pointerId, p);
        return;
      }
      if (geste.current?.bouge) setVue(borner({ s: v.s, x: v.x + p.x - avant.x, y: v.y + p.y - avant.y }));
      doigts.current.set(e.pointerId, p);
      return;
    }
    // Deux doigts : l'écart donne le zoom, le milieu suit les doigts.
    const [a, b] = [...doigts.current.entries()];
    const autre = a![0] === e.pointerId ? b![1] : a![1];
    const dAvant = Math.hypot(avant.x - autre.x, avant.y - autre.y) || 1;
    const dApres = Math.hypot(p.x - autre.x, p.y - autre.y) || 1;
    const mAvant = { x: (avant.x + autre.x) / 2, y: (avant.y + autre.y) / 2 };
    const mApres = { x: (p.x + autre.x) / 2, y: (p.y + autre.y) / 2 };
    const n = borner({ ...v, s: (v.s * dApres) / dAvant });
    const kk = n.s / v.s;
    setVue(borner({ s: n.s, x: mApres.x - (mAvant.x - v.x) * kk, y: mApres.y - (mAvant.y - v.y) * kk }));
    doigts.current.set(e.pointerId, p);
  };

  const leve = (e: PointerEvent) => {
    doigts.current.delete(e.pointerId);
    const g = geste.current;
    if (doigts.current.size > 0 || !g) return;
    geste.current = undefined;
    if (g.pion && g.bouge && traine?.id === g.pion) {
      onPion?.(g.pion, { x: Math.min(1, Math.max(0, traine.x)), y: Math.min(1, Math.max(0, traine.y)) });
      setTraine(undefined);
      return;
    }
    setTraine(undefined);
    if (g.bouge || Date.now() - g.debut > 500 || !vueRef.current) return;
    // Un toucher : deux de suite zooment, un seul choisit une épingle ou place un lieu.
    const t = dernierTap.current;
    if (!placement && !g.cible && t && Date.now() - t.t < 320 && Math.hypot(g.x - t.x, g.y - t.y) < 30) {
      dernierTap.current = undefined;
      zoomer(2, g.x, g.y);
      return;
    }
    dernierTap.current = { t: Date.now(), x: g.x, y: g.y };
    const v = vueRef.current;
    onTouche({ x: (g.x - v.x) / v.s / carte.largeur, y: (g.y - v.y) / v.s / carte.hauteur }, g.cible);
  };

  return (
    <div
      ref={boite}
      class={placement ? 'carte-vue placement' : 'carte-vue'}
      onPointerDown={appui}
      onPointerMove={glisse}
      onPointerUp={leve}
      onPointerCancel={leve}
    >
      {vue && (
        <div
          class="carte-plan"
          style={{
            width: `${carte.largeur}px`,
            height: `${carte.hauteur}px`,
            transform: `translate(${vue.x}px, ${vue.y}px) scale(${vue.s})`,
          }}
        >
          <img src={url} alt={carte.nom} draggable={false} width={carte.largeur} height={carte.hauteur} />
          {surcouche?.(vue.s)}
          {/* 6.133 : la météo d'une battlemap, sous les pions. */}
          {carte.meteo && estBataille(carte) && <MeteoBattlemap meteo={carte.meteo} largeur={carte.largeur} hauteur={carte.hauteur} />}
          {brume && <Brume carte={carte} points={brume} chemin={chemin} />}
          {chemin.length > 1 && (
            <svg class="trace" width={carte.largeur} height={carte.hauteur} viewBox={`0 0 ${carte.largeur} ${carte.hauteur}`} aria-hidden="true">
              <polyline
                class="trace-ombre"
                points={chemin.map((p) => `${p.x * carte.largeur},${p.y * carte.hauteur}`).join(' ')}
                vector-effect="non-scaling-stroke"
              />
              <polyline
                class="trace-ligne"
                points={chemin.map((p) => `${p.x * carte.largeur},${p.y * carte.hauteur}`).join(' ')}
                vector-effect="non-scaling-stroke"
              />
            </svg>
          )}
          {reperes.map((r) => (
            <div
              key={r.id}
              data-repere={r.id}
              class={`epingle repere ${r.decouvert ? 'decouvert' : ''} ${r.id === choisi ? 'choisie' : ''}`}
              style={{ left: `${r.x * carte.largeur}px`, top: `${r.y * carte.hauteur}px`, transform: `scale(${1 / vue.s})` }}
            >
              <span class="epingle-point" />
              <span class="epingle-nom">{r.nom}</span>
            </div>
          ))}
          {pions.map((pn) => {
            const ici = traine?.id === pn.id ? traine : pn;
            const cote = cotePion(pn.taille, carte.cases);
            // Avec les cases de la carte, le pion a la taille de la créature ; sans, une pastille lisible à tout zoom.
            const px = cote ? cote * carte.largeur : 34;
            return (
              <div
                key={pn.id}
                data-pion={pn.id}
                class={`pion camp-${pn.camp} ${pn.aTerre ? 'a-terre' : ''} ${pn.id === choisi ? 'choisi' : ''} ${traine?.id === pn.id ? 'traine' : ''}`}
                style={{
                  left: `${ici.x * carte.largeur}px`,
                  top: `${ici.y * carte.hauteur}px`,
                  width: `${px}px`,
                  height: `${px}px`,
                  fontSize: `${px * 0.42}px`,
                  transform: `translate(-50%, -50%)${cote ? '' : ` scale(${1 / vue.s})`}`,
                }}
                aria-label={pn.nom}
              >
                <span class="pion-initiale">{pn.initiale}</span>
                {(pn.id === choisi || traine?.id === pn.id) && (
                  <span class="pion-nom" style={{ transform: `translateX(-50%) scale(${cote ? 1 / vue.s : 1})` }}>
                    {pn.nom}
                  </span>
                )}
              </div>
            );
          })}
          {epingles.map((e) => (
            <div
              key={e.id}
              data-lieu={e.id}
              class={`epingle ${e.id === ici ? 'ici' : ''} ${e.id === choisi ? 'choisie' : ''} ${e.visites.length ? '' : 'jamais'}`}
              style={{
                left: `${e.position.x * carte.largeur}px`,
                top: `${e.position.y * carte.hauteur}px`,
                transform: `scale(${1 / vue.s})`,
              }}
            >
              <span class="epingle-point" />
              <span class="epingle-nom">{e.nom}</span>
            </div>
          ))}
        </div>
      )}
      {habillage && vue && (
        <>
          <RoseDesVents />
          <button
            class="cartouche"
            style={{ '--porte': habillage.couleur }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setLegende(!legende)}
            aria-label={t('carteM.cartouche')}
          >
            <span class="cartouche-nom">{carte.nom}</span>
            <span class="cartouche-univers">{habillage.univers}</span>
            {habillage.total > 0 && (
              <span class="cartouche-compte">
                {tp('carteM.decouverts', habillage.decouverts, { d: habillage.decouverts, n: habillage.total })}
              </span>
            )}
          </button>
          {legende && (
            <div class="legende" onPointerDown={(e) => e.stopPropagation()}>
              <p>
                <span class="legende-point ici" /> {t('carteM.legende.ici')}
              </p>
              <p>
                <span class="legende-point" /> {t('carteM.legende.visite')}
              </p>
              <p>
                <span class="legende-point jamais" /> {t('carteM.legende.jamais')}
              </p>
              <p>
                <span class="legende-point repere" /> {t('carteM.legende.repere')}
              </p>
              <p>
                <span class="legende-point repere decouvert" /> {t('carteM.legende.decouvert')}
              </p>
            </div>
          )}
          {habillage.echelleKm && <Echelle kmParPixel={habillage.echelleKm / (carte.largeur * vue.s)} />}
        </>
      )}
    </div>
  );
}

/**
 * Les terres inconnues : un voile de vieux parchemin, percé là où la Compagnie est passée.
 * Peint une fois dans une petite toile (1 200 px au plus), puis étiré sous les épingles : léger à faire glisser.
 */
function Brume({ carte, points, chemin }: { carte: Carte; points: Position[]; chemin: Position[] }) {
  const [image, setImage] = useState<string>();
  const cle = JSON.stringify([carte.largeur, carte.hauteur, points, chemin]);
  useEffect(() => {
    const k = Math.min(1, 1200 / Math.max(carte.largeur, carte.hauteur));
    const W = Math.round(carte.largeur * k);
    const H = Math.round(carte.hauteur * k);
    const toile = document.createElement('canvas');
    toile.width = W;
    toile.height = H;
    const ctx = toile.getContext('2d');
    if (!ctx) return;
    const fond = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    fond.addColorStop(0, 'rgba(58, 48, 36, 0.94)');
    fond.addColorStop(1, 'rgba(28, 23, 18, 0.96)');
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, W, H);
    // un grain de parchemin, toujours le même pour une carte
    let graine = carte.largeur * 31 + carte.hauteur;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${hasard() < 0.5 ? '90, 74, 52' : '20, 16, 12'}, ${0.08 + hasard() * 0.1})`;
      const r = 2 + hasard() * 10;
      ctx.beginPath();
      ctx.arc(hasard() * W, hasard() * H, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (points.length === 0) {
      ctx.fillStyle = 'rgba(232, 220, 192, 0.55)';
      ctx.font = `600 ${Math.round(Math.max(W, H) * 0.045)}px Cinzel, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('Terra incognita', W / 2, H / 2);
    }
    // les trous, aux bords adoucis
    const R = Math.max(W, H) * 0.1;
    ctx.globalCompositeOperation = 'destination-out';
    const trou = (x: number, y: number, r: number) => {
      const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
      g.addColorStop(0, 'rgba(0, 0, 0, 1)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const p of points) trou(p.x * W, p.y * H, R);
    for (let i = 1; i < chemin.length; i++) {
      const a = chemin[i - 1]!;
      const b = chemin[i]!;
      const d = Math.hypot((b.x - a.x) * W, (b.y - a.y) * H);
      const n = Math.max(1, Math.ceil(d / (R * 0.25)));
      for (let j = 0; j <= n; j++) trou((a.x + ((b.x - a.x) * j) / n) * W, (a.y + ((b.y - a.y) * j) / n) * H, R * 0.6);
    }
    setImage(toile.toDataURL('image/png'));
  }, [cle]);
  if (!image) return null;
  return <img class="brume" src={image} alt="" draggable={false} width={carte.largeur} height={carte.hauteur} />;
}

/** La rose des vents : huit pointes, le nord en or. */
function RoseDesVents() {
  const branche = (a: number, long: number, cls: string) => {
    const r = (d: number) => (d * Math.PI) / 180;
    const p = (d: number, l: number) => `${50 + l * Math.sin(r(d))},${50 - l * Math.cos(r(d))}`;
    return <polygon class={cls} points={`${p(a, long)} ${p(a + 90, 7)} 50,50 ${p(a - 90, 7)}`} />;
  };
  return (
    <svg class="rose-vents" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="30" class="rose-cercle" />
      {[45, 135, 225, 315].map((a) => branche(a, 30, 'rose-petite'))}
      {[90, 180, 270].map((a) => branche(a, 44, 'rose-grande'))}
      {branche(0, 44, 'rose-nord')}
      <text x="50" y="9" class="rose-n">
        N
      </text>
    </svg>
  );
}

function Echelle({ kmParPixel }: { kmParPixel: number }) {
  const b = barreEchelle(kmParPixel);
  return (
    <div class="echelle" aria-label={t('carteM.echelle', { texte: b.texte })}>
      <span class="echelle-barre" style={{ width: `${b.pixels}px` }}>
        <span />
        <span />
      </span>
      <span class="echelle-texte">{b.texte}</span>
    </div>
  );
}

// ---------------------------------------------------------------- feuilles du bas

function NommerRepere({ onNom, onAnnuler }: { onNom: (nom: string) => void; onAnnuler: () => void }) {
  const [nom, setNom] = useState('');
  return (
    <div class="carte-feuille">
      <p class="meteo-titre">{t('carteM.unRepere')}</p>
      <p class="contexte">{t('carteM.repereAide')}</p>
      <label class="champ">
        {t('carteM.nom')}
        <input class="saisie" placeholder={t('carteM.exempleRepere')} value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      </label>
      <div class="rangee">
        <Bouton icone="lieu" onClick={() => nom.trim() && onNom(nom.trim())}>
          {t('carteM.poser')}
        </Bouton>
        <Bouton discret onClick={onAnnuler}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </div>
  );
}

function FeuilleRepere({
  r,
  onChange,
  onDeplacer,
  onFermer,
}: {
  r: Repere;
  onChange: (champs?: Partial<Omit<Repere, 'id'>>) => void;
  onDeplacer: () => void;
  onFermer: () => void;
}) {
  return (
    <div class="carte-feuille">
      <p class="meteo-titre">
        <span class={r.decouvert ? 'repere-signe decouvert' : 'repere-signe'}>{r.decouvert ? '●' : '◯'}</span> {r.nom}
      </p>
      <p class="contexte">{r.decouvert ? t('carteM.legende.decouvert') : t('carteM.legende.repere')}</p>
      <div class="rangee">
        <Bouton discret icone={r.decouvert ? 'annuler' : 'valider'} onClick={() => onChange({ decouvert: !r.decouvert })}>
          {r.decouvert ? t('carteM.pasEncore') : t('carteM.decouvert')}
        </Bouton>
        <Bouton discret icone="lieu" onClick={onDeplacer}>
          {t('carteM.deplacer')}
        </Bouton>
        <Bouton discret icone="annuler" onClick={() => onChange()}>
          {t('carteM.retirer')}
        </Bouton>
        <button class="choix carte-fermer-feuille" aria-label={t('carteM.fermerFeuille')} onClick={onFermer}>
          ✕
        </button>
      </div>
    </div>
  );
}

function ChoixLieu({
  carteId,
  onChoisi,
  onRepere,
  onAnnuler,
}: {
  carteId: string;
  onChoisi: (l: Lieu) => void;
  onRepere: () => void;
  onAnnuler: () => void;
}) {
  const [lieux, setLieux] = useState<Lieu[]>();
  useEffect(() => {
    listerLieux(base).then(setLieux);
  }, []);
  if (!lieux) return null;
  return (
    <div class="carte-feuille carte-liste">
      <p class="meteo-titre">{t('carteM.quelLieu')}</p>
      <button class="ligne repere-ajout" onClick={onRepere}>
        <span class="ligne-texte">
          <span class="ligne-resume">{t('carteM.unRepereSigne')}</span>
          <span class="ligne-joueur">{t('carteM.pasCarnet')}</span>
        </span>
      </button>
      {lieux.length === 0 ? (
        <p class="contexte">{t('carteM.carnetVide')}</p>
      ) : (
        <div class="bloc">
          {lieux.map((l) => (
            <button key={l.id} class="ligne" onClick={() => onChoisi(l)}>
              <span class="ligne-texte">
                <span class="ligne-resume">{l.nom}</span>
                <span class="ligne-joueur">{nomTypeLieu(l.type)}</span>
              </span>
              <span class="ligne-heure">{l.positions?.[carteId] ? t('carteM.epingleCourt') : ''}</span>
            </button>
          ))}
        </div>
      )}
      <Bouton discret onClick={onAnnuler}>
        {t('commun.annuler')}
      </Bouton>
    </div>
  );
}

function ChoixUnivers({ univers, valeur, onChange }: { univers: Univers[]; valeur: string; onChange: (id: string) => void }) {
  return (
    <div class="univers-filtre">
      {[...univers, BATAILLE].map((u) => (
        <button key={u.id} class={valeur === u.id ? 'puce actif' : 'puce'} onClick={() => onChange(u.id)}>
          <span class="pastille" style={{ background: u.couleur }} aria-hidden="true" /> {u.id === BATAILLE.id ? '⚔ ' : ''}
          {u.nom}
        </button>
      ))}
    </div>
  );
}

/** 6.133 : la météo d'une battlemap : aucune, ou l'une des météos, posée en voile animé sur la carte. */
function ChoixMeteo({ valeur, onChange, onFermer }: { valeur: MeteoCarte | undefined; onChange: (m: MeteoCarte | undefined) => void; onFermer: () => void }) {
  return (
    <div class="carte-feuille">
      <p class="meteo-titre">{t('carteM.meteo')}</p>
      <div class="univers-filtre">
        <button class={!valeur ? 'puce actif' : 'puce'} onClick={() => onChange(undefined)}>
          ☀︎ {t('carteM.meteoAucune')}
        </button>
        {METEOS_CARTE.map((m) => (
          <button key={m.id} class={valeur === m.id ? 'puce actif' : 'puce'} onClick={() => onChange(m.id)}>
            {m.signe} {t(`carteM.meteo.${m.id}` as 'carteM.meteo.pluie')}
          </button>
        ))}
      </div>
      <p class="contexte">{t('carteM.meteoAide')}</p>
      <div class="rangee">
        <button class="choix" onClick={onFermer}>
          {t('carteM.meteoFini')}
        </button>
      </div>
    </div>
  );
}

function ChoixTerrain({ valeur, onChange }: { valeur: Terrain; onChange: (t: Terrain) => void }) {
  return (
    <div class="univers-filtre">
      {TERRAINS.map((x) => (
        <button key={x.id} class={valeur === x.id ? 'puce actif' : 'puce'} onClick={() => onChange(x.id)}>
          <span aria-hidden="true">{x.signe}</span> {x.nom}
        </button>
      ))}
    </div>
  );
}

function ChoixCamp({ valeur, onChange }: { valeur: Camp; onChange: (c: Camp) => void }) {
  return (
    <div class="univers-filtre">
      {CAMPS.map((c) => (
        <button key={c.id} class={valeur === c.id ? 'puce actif' : 'puce'} onClick={() => onChange(c.id)}>
          <span class={`pion-signe petit camp-${c.id}`} aria-hidden="true" /> {c.nom}
        </button>
      ))}
    </div>
  );
}

function ChoixTaille({ valeur, onChange }: { valeur: TaillePion; onChange: (t: TaillePion) => void }) {
  return (
    <div class="univers-filtre">
      {TAILLES_PION.map((x) => (
        <button key={x.id} class={valeur === x.id ? 'puce actif' : 'puce'} onClick={() => onChange(x.id)}>
          {x.nom}
        </button>
      ))}
    </div>
  );
}

/** Un nouveau pion (5.4) : son nom (l'initiale suit), son camp, sa taille ; puis on le pose d'un toucher. */
function NouveauPion({
  pions,
  onPret,
  onAnnuler,
}: {
  pions: Pion[];
  onPret: (p: Omit<Pion, 'id' | 'x' | 'y'>) => void;
  onAnnuler: () => void;
}) {
  const [nom, setNom] = useState('');
  const [initiale, setInitiale] = useState('');
  const [camp, setCamp] = useState<Camp>('ennemi');
  const [taille, setTaille] = useState<TaillePion>('M');
  const nomFinal = nom.trim() ? nomSuivant(nom, pions) : '';
  const valider = () => void (nomFinal && onPret({ nom: nomFinal, initiale: initiale.trim() || initialeDe(nomFinal), camp, taille }));
  return (
    <div class="carte-feuille carte-liste">
      <label class="champ">
        {t('carteM.nomPion')}
        <input
          class="saisie"
          placeholder={t('carteM.exemplePion')}
          value={nom}
          autoFocus
          onInput={(e) => setNom((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && valider()}
        />
      </label>
      {nomFinal && nomFinal !== nom.trim() && <p class="contexte">{t('carteM.dejaUn', { nom: nomFinal })}</p>}
      <label class="champ en-ligne">
        {t('carteM.pastille')}
        <input
          class="saisie nombre"
          maxLength={3}
          placeholder={nomFinal ? initialeDe(nomFinal) : 'G2'}
          value={initiale}
          onInput={(e) => setInitiale((e.target as HTMLInputElement).value)}
        />
      </label>
      <p class="champ-titre">{t('carteM.camp')}</p>
      <ChoixCamp valeur={camp} onChange={setCamp} />
      <p class="champ-titre">{t('carteM.taille')}</p>
      <ChoixTaille valeur={taille} onChange={setTaille} />
      <Bouton icone="valider" desactive={!nomFinal} onClick={valider}>
        {t('carteM.poser')}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        {t('commun.annuler')}
      </Bouton>
    </div>
  );
}

/** La fiche d'un pion touché : le renommer, changer son camp ou sa taille, le mettre à terre, le retirer. */
function FeuillePion({ p, onChange, onFermer }: { p: Pion; onChange: (champs?: Partial<Omit<Pion, 'id'>>) => void; onFermer: () => void }) {
  const [modifier, setModifier] = useState(false);
  const [nom, setNom] = useState(p.nom);
  const [initiale, setInitiale] = useState(p.initiale);
  useEffect(() => (setNom(p.nom), setInitiale(p.initiale), setModifier(false)), [p.id]);
  return (
    <div class="carte-feuille">
      <p class="meteo-titre">
        <span class={`pion-signe camp-${p.camp} ${p.aTerre ? 'a-terre' : ''}`}>{p.initiale}</span> {p.nom}
      </p>
      <p class="contexte">
        {CAMPS.find((c) => c.id === p.camp)?.nom} · {TAILLES_PION.find((x) => x.id === p.taille)?.nom}
        {p.aTerre ? t('carteM.aTerreCourt') : ''}
      </p>
      {modifier ? (
        <div class="carte-liste">
          <label class="champ">
            {t('carteM.nom')}
            <input class="saisie" value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
          </label>
          <label class="champ en-ligne">
            {t('carteM.pastille')}
            <input class="saisie nombre" maxLength={3} value={initiale} onInput={(e) => setInitiale((e.target as HTMLInputElement).value)} />
          </label>
          <p class="champ-titre">{t('carteM.camp')}</p>
          <ChoixCamp valeur={p.camp} onChange={(camp) => onChange({ camp })} />
          <p class="champ-titre">{t('carteM.taille')}</p>
          <ChoixTaille valeur={p.taille} onChange={(taille) => onChange({ taille })} />
          <Bouton
            icone="valider"
            onClick={() => {
              const n = nom.trim() || p.nom;
              onChange({ nom: n, initiale: initiale.trim() || initialeDe(n) });
              setModifier(false);
            }}
          >
            {t('carteM.enregistrer')}
          </Bouton>
        </div>
      ) : (
        <div class="rangee">
          <Bouton discret icone={p.aTerre ? 'valider' : 'annuler'} onClick={() => onChange({ aTerre: !p.aTerre })}>
            {p.aTerre ? t('carteM.debout') : t('carteM.aTerre')}
          </Bouton>
          <Bouton discret onClick={() => setModifier(true)}>
            {t('carteM.modifier')}
          </Bouton>
          <Bouton discret icone="effacer" onClick={() => onChange()}>
            {t('carteM.retirer')}
          </Bouton>
          <button class="choix carte-fermer-feuille" aria-label={t('carteM.fermerFeuille')} onClick={onFermer}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

function ChoixFamille({ valeur, onChange }: { valeur: FamilleCarte; onChange: (f: FamilleCarte) => void }) {
  return (
    <div class="univers-filtre">
      {FAMILLES_CARTES.map((f) => (
        <button key={f.id} class={valeur === f.id ? 'puce actif' : 'puce'} onClick={() => onChange(f.id)}>
          <span aria-hidden="true">{f.signe}</span> {f.nom}
        </button>
      ))}
    </div>
  );
}

/**
 * Plusieurs cartes d'un coup (5.2.0) : chaque image devient une carte, nommée d'après son fichier,
 * dans l'univers et la famille choisis. Les images se préparent une à une, pour ménager le téléphone.
 */
function ImportLot({
  universId,
  options,
  onCree,
}: {
  universId: string;
  options: { famille: FamilleCarte } | { terrain: Terrain };
  onCree: (c: Carte) => void;
}) {
  const [avance, setAvance] = useState<{ fait: number; total: number } | null>(null);
  const [bilan, setBilan] = useState('');
  return (
    <>
      <label class="bouton discret choix-image">
        <Ico n="importer" />
        {avance ? t('carteM.lotEnCours', { i: Math.min(avance.fait + 1, avance.total), n: avance.total }) : t('carteM.lot')}
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={Boolean(avance)}
          onChange={async (e) => {
            const input = e.target as HTMLInputElement;
            const fichiers = [...(input.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, locale(), { numeric: true }));
            input.value = '';
            if (!fichiers.length) return;
            setBilan('');
            const rates: string[] = [];
            let derniere: Carte | undefined;
            for (const [n, f] of fichiers.entries()) {
              setAvance({ fait: n, total: fichiers.length });
              try {
                const i = await preparerImage(f);
                const vignette = await faireVignette(i);
                derniere = await ajouterCarte(base, nomDepuisFichier(f.name), universId, i, new Date(), {
                  ...options,
                  ...(vignette ? { vignette } : {}),
                });
              } catch {
                rates.push(f.name);
              }
            }
            setAvance(null);
            signalerCartes();
            const faites = fichiers.length - rates.length;
            if (rates.length) setBilan(tp('carteM.ajoutees', faites, { rates: rates.join(', ') }));
            if (derniere && !rates.length) onCree(derniere);
          }}
        />
      </label>
      <p class="contexte">{'famille' in options ? t('carteM.lotAideFamille') : t('carteM.lotAideTerrain')}</p>
      {bilan && <p class="alerte">{bilan}</p>}
    </>
  );
}

function NouvelleCarte({
  univers,
  universDepart,
  premiere,
  onCree,
  onAnnuler,
}: {
  univers: Univers[];
  universDepart?: string;
  premiere: boolean;
  onCree: (c: Carte) => void;
  onAnnuler?: () => void;
}) {
  const [nom, setNom] = useState('');
  const [universId, setUniversId] = useState(universDepart ?? (univers.at(-1) ?? SRD).id);
  const [famille, setFamille] = useState<FamilleCarte>('monde');
  const [terrain, setTerrain] = useState<Terrain>('autre');
  const bataille = universId === BATAILLE.id;
  const options = bataille ? { terrain } : { famille };
  return (
    <div class="carte-nouvelle">
      <h1>{premiere ? t('carteM.premiere') : t('carteM.nouvelle')}</h1>
      {premiere && <p class="contexte">{t('carteM.premiereAide')}</p>}
      <label class="champ">
        {t('carteM.nom')}
        <input class="saisie" placeholder={t('carteM.exempleNom')} value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      </label>
      <p class="champ-titre">{t('carteM.univers')}</p>
      <ChoixUnivers univers={univers} valeur={universId} onChange={setUniversId} />
      {bataille ? (
        <>
          <p class="champ-titre">{t('carteM.terrain')}</p>
          <ChoixTerrain valeur={terrain} onChange={setTerrain} />
        </>
      ) : (
        <>
          <p class="champ-titre">{t('carteM.famille')}</p>
          <ChoixFamille valeur={famille} onChange={setFamille} />
        </>
      )}
      <ChoixImage
        libelle={t('carteM.choisirImage')}
        onImage={async (i) => {
          const vignette = await faireVignette(i);
          onCree(await ajouterCarte(base, nom, universId, i, new Date(), { ...options, ...(vignette ? { vignette } : {}) }));
          signalerCartes();
        }}
      />
      <ImportLot universId={universId} options={options} onCree={onCree} />
      {onAnnuler && (
        <Bouton discret onClick={onAnnuler}>
          {t('commun.annuler')}
        </Bouton>
      )}
    </div>
  );
}

function Reglages({ carte, univers, onFini }: { carte: Carte; univers: Univers[]; onFini: (efface: boolean) => void }) {
  const [nom, setNom] = useState(carte.nom);
  const [universId, setUniversId] = useState(carte.universId);
  const [famille, setFamille] = useState<FamilleCarte>(familleDe(carte));
  const [notes, setNotes] = useState(carte.notes ?? '');
  // 5.33 : en anglais, la largeur se saisit en miles (gardée en km).
  const [echelle, setEchelle] = useState(carte.echelleKm ? String(enMiles() ? Math.round((carte.echelleKm / KM_PAR_MILE) * 100) / 100 : carte.echelleKm) : '');
  const [brouillard, setBrouillard] = useState(Boolean(carte.brouillard));
  const [terrain, setTerrain] = useState<Terrain>(terrainDe(carte));
  const [cases, setCases] = useState(carte.cases ? String(carte.cases) : '');
  const [effacer, setEffacer] = useState(false);
  const bataille = universId === BATAILLE.id;
  return (
    <div class="carte-feuille carte-liste">
      <label class="champ">
        {t('carteM.nom')}
        <input class="saisie" value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      </label>
      <p class="champ-titre">{t('carteM.univers')}</p>
      <ChoixUnivers univers={univers} valeur={universId} onChange={setUniversId} />
      {bataille ? (
        <>
          <p class="champ-titre">{t('carteM.terrain')}</p>
          <ChoixTerrain valeur={terrain} onChange={setTerrain} />
          <label class="champ">
            {t('carteM.cases')}
            <input
              class="saisie"
              inputMode="numeric"
              placeholder={t('carteM.exempleCases')}
              value={cases}
              onInput={(e) => setCases((e.target as HTMLInputElement).value)}
            />
          </label>
        </>
      ) : (
        <>
          <p class="champ-titre">{t('carteM.famille')}</p>
          <ChoixFamille valeur={famille} onChange={setFamille} />
        </>
      )}
      <label class="champ">
        {t('carteM.notes')}
        <textarea class="saisie" rows={3} placeholder={t('carteM.exempleNotes')} value={notes} onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)} />
      </label>
      {!bataille && (
        <>
          <label class="champ">
            {t('carteM.largeur')}
            <input
              class="saisie"
              inputMode="decimal"
              placeholder={t('carteM.exempleLargeur')}
              value={echelle}
              onInput={(e) => setEchelle((e.target as HTMLInputElement).value)}
            />
          </label>
          <label class="case">
            <input type="checkbox" checked={brouillard} onChange={(e) => setBrouillard((e.target as HTMLInputElement).checked)} />
            {t('carteM.brouillard')}
          </label>
        </>
      )}
      <Bouton
        icone="valider"
        onClick={async () => {
          // En anglais, la virgule sépare les milliers (« 2,500 ») ; ailleurs, elle est décimale (« 1,5 »).
          const saisi = enMiles() ? Number(echelle.replace(/[\s,]/g, '')) : Number(echelle.replace(/\s/g, '').replace(',', '.'));
          const km = enMiles() ? saisi * KM_PAR_MILE : saisi;
          const nCases = Math.round(Number(cases.replace(/\s/g, '').replace(',', '.')));
          if (bataille) {
            await modifierCarte(base, carte.id, {
              nom: nom.trim() || carte.nom,
              universId,
              terrain,
              notes: notes.trim(),
              ...(nCases > 0 ? { cases: nCases } : {}),
            });
            if (!(nCases > 0) && carte.cases) await base.cartes.where('id').equals(carte.id).modify((c) => void delete c.cases);
            signalerCartes();
            onFini(false);
            return;
          }
          await modifierCarte(base, carte.id, {
            nom: nom.trim() || carte.nom,
            universId,
            famille,
            notes: notes.trim(),
            brouillard,
            ...(km > 0 ? { echelleKm: km } : {}),
          });
          if (!(km > 0) && carte.echelleKm) await base.cartes.where('id').equals(carte.id).modify((c) => void delete c.echelleKm);
          signalerCartes();
          onFini(false);
        }}
      >
        {t('carteM.enregistrer')}
      </Bouton>
      <ChoixImage
        discret
        libelle={t('carteM.remplacer')}
        onImage={async (i) => {
          await remplacerImage(base, carte.id, i, await faireVignette(i));
          signalerCartes();
          onFini(false);
        }}
      />
      {effacer ? (
        <Bouton
          icone="effacer"
          onClick={async () => {
            await effacerCarte(base, carte.id);
            signalerCartes();
            onFini(true);
          }}
        >
          {t('carteM.ouiEffacer', { nom: carte.nom })}
        </Bouton>
      ) : (
        <Bouton discret onClick={() => setEffacer(true)}>
          {t('carteM.effacer')}
        </Bouton>
      )}
      <Bouton discret onClick={() => onFini(false)}>
        {t('commun.retour')}
      </Bouton>
    </div>
  );
}

/** 6.60 : sur la carte d'une mer, épingler son navire (il avance alors sous nos yeux) et viser sur lui. */
function BarreMer({ donjonId, onViser }: { donjonId: string; onViser: (p: Position) => void }) {
  const { d, nav } = useNavVivante(donjonId);
  if (!d || !nav) return null;
  const epingler = async () => {
    const actuel = await base.donjons.get(donjonId);
    if (!actuel?.mer?.nav) return;
    const epingle = !actuel.mer.nav.epingle;
    await enregistrerDonjon(base, { ...actuel, mer: { ...actuel.mer, nav: { ...actuel.mer.nav, epingle } } });
    if (epingle) onViser(positionNavireCarte(nav));
  };
  return (
    <div class="barre-mer">
      <button class={nav.epingle ? 'choix mini actif' : 'choix mini'} aria-pressed={!!nav.epingle} onClick={() => void epingler()}>
        ⛵ {nav.epingle ? t('carteMer.desepingler') : t('carteMer.epingler')}
      </button>
      {nav.epingle && (
        <button class="choix mini" onClick={() => onViser(positionNavireCarte(nav))}>
          {t('carteMer.centrer')}
        </button>
      )}
    </div>
  );
}
