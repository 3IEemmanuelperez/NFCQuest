// Le bandeau photo du jour : un paysage en haut de la journée, cadré du doigt.
// Facultatif : sans photo, rien ne s'affiche (sauf le bouton pour en prendre une, là où c'est permis).
import { useEffect, useRef, useState } from 'preact/hooks';
import { cadrerPhoto, COTE_PHOTO, enregistrerPhoto, lirePhoto, retirerPhoto, type Cadrage, type PhotoJour } from '../domaine/photos';
import { lireEtat } from '../domaine/jeu';
import { journeeDeLaVeille } from '../domaine/photos';
import type { Id } from '../domaine/types';
import { base } from '../donnees/base';
import { preparerImage } from './carte';
import { Ico } from './icones';
import { t } from '../i18n';

// Les autres écrans (accueil, journal) se relisent quand une photo change.
const ecouteurs = new Set<() => void>();
const signaler = () => ecouteurs.forEach((f) => f());
export function surModifPhotos(f: () => void) {
  ecouteurs.add(f);
  return () => {
    ecouteurs.delete(f);
  };
}

/** L'image d'une photo, prête pour une balise <img>, libérée quand le bandeau disparaît. */
function useLien(p: PhotoJour | undefined): string | undefined {
  const [lien, setLien] = useState<string>();
  useEffect(() => {
    if (!p) return setLien(undefined);
    const u = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
    setLien(u);
    return () => URL.revokeObjectURL(u);
  }, [p?.priseLe]);
  return lien;
}

/**
 * Le bandeau d'une journée. « modifiable » : à l'Aube (et au départ de nuit), on peut prendre,
 * changer, cadrer ou retirer la photo ; ailleurs, on la regarde.
 */
export function BandeauJour({ journeeId, modifiable = false, petit = false }: { journeeId: Id | undefined; modifiable?: boolean; petit?: boolean }) {
  const [photo, setPhoto] = useState<PhotoJour | null>();
  const relire = () => {
    if (journeeId) lirePhoto(base, journeeId).then((p) => setPhoto(p ?? null));
  };
  useEffect(() => {
    relire();
    return surModifPhotos(relire);
  }, [journeeId]);
  const lien = useLien(photo ?? undefined);
  if (!journeeId || photo === undefined) return null;
  if (!photo) return modifiable ? <ChoixPhoto journeeId={journeeId} libelle={t('photoU.facultatif')} /> : null;
  return (
    <>
      {lien && <Cadre photo={photo} lien={lien} modifiable={modifiable} petit={petit} />}
      {modifiable && (
        <div class="rangee bandeau-actions">
          <ChoixPhoto journeeId={journeeId} libelle={t('photoU.changer')} />
          <button
            class="choix"
            onClick={async () => {
              await retirerPhoto(base, journeeId);
              signaler();
            }}
          >
            <Ico n="annuler" />
            {t('photoU.retirer')}
          </button>
        </div>
      )}
    </>
  );
}

function ChoixPhoto({ journeeId, libelle }: { journeeId: Id; libelle: string }) {
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState('');
  return (
    <>
      <label class="choix choix-image choix-photo">
        <Ico n="photo" />
        {attente ? t('photoU.preparation') : libelle}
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
              await enregistrerPhoto(base, journeeId, await preparerImage(f, COTE_PHOTO));
              signaler();
            } catch {
              setErreur(t('photoU.erreur'));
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

/** Le bandeau 3:1. Modifiable : glisser du doigt choisit la partie visible. */
function Cadre({ photo, lien, modifiable, petit }: { photo: PhotoJour; lien: string; modifiable: boolean; petit: boolean }) {
  const boite = useRef<HTMLDivElement>(null);
  const [cadrage, setCadrage] = useState<Cadrage>(photo.cadrage);
  const depart = useRef<{ x: number; y: number; c: Cadrage } | undefined>(undefined);
  useEffect(() => setCadrage(photo.cadrage), [photo.priseLe, photo.cadrage.x, photo.cadrage.y]);

  // Ce qui dépasse du bandeau, en pixels, une fois la photo étalée pour le couvrir.
  const depasse = () => {
    const r = boite.current!.getBoundingClientRect();
    const k = Math.max(r.width / photo.largeur, r.height / photo.hauteur);
    return { x: photo.largeur * k - r.width, y: photo.hauteur * k - r.height };
  };
  const borner = (v: number) => Math.min(1, Math.max(0, v));

  return (
    <div
      ref={boite}
      class={`bandeau ${petit ? 'petit' : ''} ${modifiable ? 'cadrable' : ''}`}
      {...(modifiable
        ? {
            onPointerDown: (e: PointerEvent) => {
              boite.current!.setPointerCapture(e.pointerId);
              depart.current = { x: e.clientX, y: e.clientY, c: cadrage };
            },
            onPointerMove: (e: PointerEvent) => {
              const d = depart.current;
              if (!d) return;
              const { x, y } = depasse();
              // Le doigt descend : on voit plus haut dans la photo.
              setCadrage({
                x: x > 0 ? borner(d.c.x - (e.clientX - d.x) / x) : 0.5,
                y: y > 0 ? borner(d.c.y - (e.clientY - d.y) / y) : 0.5,
              });
            },
            onPointerUp: () => {
              if (!depart.current) return;
              depart.current = undefined;
              void cadrerPhoto(base, photo.journeeId, cadrage).then(signaler);
            },
          }
        : {})}
    >
      <img
        src={lien}
        alt={t('photoU.alt')}
        draggable={false}
        style={{ objectPosition: `${cadrage.x * 100}% ${cadrage.y * 100}%` }}
      />
      {modifiable && <span class="bandeau-aide">{t('photoU.cadrer')}</span>}
    </div>
  );
}

/** Le bandeau de la journée en cours (ou de la dernière, la nuit). */
export function BandeauDuJourCourant({ modifiable = false }: { modifiable?: boolean }) {
  const [id, setId] = useState<Id>();
  useEffect(() => {
    lireEtat(base).then((e) => setId(e.journee?.id));
  }, []);
  return <BandeauJour journeeId={id} modifiable={modifiable} />;
}

/** Le bandeau de la veille, pour « Précédemment… ». */
export function BandeauDeLaVeille() {
  const [id, setId] = useState<Id>();
  useEffect(() => {
    journeeDeLaVeille(base).then(setId);
  }, []);
  return <BandeauJour journeeId={id} petit />;
}
