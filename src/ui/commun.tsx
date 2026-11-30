import type { ComponentChildren } from 'preact';
import { NOMS_BADGES } from '../badges';
import { NOMS_MODES, NOMS_MOMENTS, type Entree } from '../domaine/types';

export function Ecran({ titre, children }: { titre: string; children: ComponentChildren }) {
  return (
    <section class="ecran">
      <h1>{titre}</h1>
      {children}
    </section>
  );
}

export function Bouton({
  children,
  onClick,
  discret = false,
  desactive = false,
}: {
  children: ComponentChildren;
  onClick: () => void;
  discret?: boolean;
  desactive?: boolean;
}) {
  return (
    <button class={discret ? 'bouton discret' : 'bouton'} onClick={onClick} disabled={desactive}>
      {children}
    </button>
  );
}

/** « jour 2, matin, en route » */
export function texteContexte(e: Entree): string {
  const morceaux = [e.contexte.jour > 0 ? `jour ${e.contexte.jour}` : 'hors quête', NOMS_MOMENTS[e.contexte.moment]];
  const mode = NOMS_MODES[e.contexte.mode];
  if (mode) morceaux.push(mode);
  return morceaux.join(', ');
}

export function heure(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function LigneEntree({ e, onClick }: { e: Entree; onClick?: () => void }) {
  const contenu = (
    <>
      <span class={`pastille b-${e.badge}`} aria-hidden="true" />
      <span class="ligne-texte">
        <span class="ligne-resume">{e.resume}</span>
        {e.texteJoueur && <span class="ligne-joueur">{e.texteJoueur}</span>}
      </span>
      <span class="ligne-heure">{heure(e.creeLe)}</span>
    </>
  );
  return onClick ? (
    <button class="ligne" onClick={onClick} aria-label={`Modifier : ${e.resume}`}>
      {contenu}
    </button>
  ) : (
    <div class="ligne">{contenu}</div>
  );
}

export const LIENS_TEST = Object.entries(NOMS_BADGES);
