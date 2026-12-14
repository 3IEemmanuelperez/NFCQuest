// L'écran « Oups » : au lieu d'une page muette, l'erreur s'affiche en clair, pour pouvoir la transmettre.
import { useEffect, useState } from 'preact/hooks';
import { useErrorBoundary } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Ico } from './icones';
import { connexionPerdue, reouvrirBase } from '../donnees/base';

/** 5.5.2 : la base s'était endormie (Safari) ; elle est déjà rouverte, il reste à recharger l'écran. */
function Reveil() {
  return (
    <div class="carte oups" role="alert">
      <p>
        <strong>La base s'était endormie.</strong>
      </p>
      <p class="contexte">
        Safari coupe parfois le lien avec tes données quand l'app reste longtemps en veille. Rien n'est perdu : la base est
        rouverte, touche « Reprendre » pour recharger l'écran.
      </p>
      <button class="choix" onClick={() => location.reload()}>
        <Ico n="relancer" />
        Reprendre
      </button>
    </div>
  );
}

function Message({ erreur, onReset }: { erreur: unknown; onReset?: () => void }) {
  const e = erreur instanceof Error ? erreur : new Error(String(erreur));
  return (
    <div class="carte oups" role="alert">
      <p>
        <strong>Oups, cet écran a rencontré une erreur.</strong>
      </p>
      <p class="contexte">Fais une capture d'écran de ce cadre et envoie-la : elle dit où chercher.</p>
      <pre class="oups-detail">
        {__APP_VERSION__} · {e.name}: {e.message}
        {'\n'}
        {(e.stack ?? '').split('\n').slice(0, 6).join('\n')}
      </pre>
      {onReset && (
        <button class="choix" onClick={onReset}>
          <Ico n="relancer" />
          Réessayer
        </button>
      )}
    </div>
  );
}

/** Protège une partie de l'app : une erreur d'affichage n'emporte plus tout l'écran. */
export function Garde({ children, cle }: { children: ComponentChildren; cle?: unknown }) {
  const [erreur, reset] = useErrorBoundary((e) => {
    console.error(e);
    if (connexionPerdue(e)) void reouvrirBase();
  });
  useEffect(() => {
    if (erreur) reset();
  }, [cle]);
  if (erreur && connexionPerdue(erreur)) return <Reveil />;
  if (erreur) return <Message erreur={erreur} onReset={reset} />;
  return <>{children}</>;
}

/** Les erreurs hors affichage (chargements, base de données) : un bandeau en haut de l'écran. */
export function ErreursGlobales() {
  const [erreur, setErreur] = useState<unknown>();
  useEffect(() => {
    const noter = (e: unknown) => {
      if (connexionPerdue(e)) void reouvrirBase();
      setErreur(e);
    };
    const surErreur = (ev: ErrorEvent) => noter(ev.error ?? ev.message);
    const surRejet = (ev: PromiseRejectionEvent) => noter(ev.reason);
    window.addEventListener('error', surErreur);
    window.addEventListener('unhandledrejection', surRejet);
    return () => {
      window.removeEventListener('error', surErreur);
      window.removeEventListener('unhandledrejection', surRejet);
    };
  }, []);
  if (!erreur) return null;
  if (connexionPerdue(erreur)) return <Reveil />;
  return <Message erreur={erreur} onReset={() => setErreur(undefined)} />;
}

/** Pendant l'enregistrement du badge : rien d'abord, puis un message si cela traîne (on saura où). */
export function Attente() {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(true), 4000);
    return () => clearTimeout(t);
  }, []);
  if (!long) return null;
  return (
    <div class="carte oups">
      <p>
        <strong>L'enregistrement du badge ne se termine pas.</strong>
      </p>
      <p class="contexte">
        Version {__APP_VERSION__}. Ferme complètement l'app (et les autres onglets ouverts sur Questaria), puis rouvre-la. Si
        cela recommence, envoie une capture de ce message.
      </p>
    </div>
  );
}
