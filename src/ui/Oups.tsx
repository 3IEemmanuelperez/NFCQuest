// L'écran « Oups » : au lieu d'une page muette, l'erreur s'affiche en clair, pour pouvoir la transmettre.
import { useEffect, useState } from 'preact/hooks';
import { useErrorBoundary } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { Ico } from './icones';
import { connexionPerdue, reouvrirBase } from '../donnees/base';
import { surBaseMuette } from '../donnees/veille';
import { t } from '../i18n';

/** 5.5.2 : la base s'était endormie (Safari) ; elle est déjà rouverte, il reste à recharger l'écran. */
function Reveil() {
  return (
    <div class="carte oups" role="alert">
      <p>
        <strong>{t('oups.reveil.titre')}</strong>
      </p>
      <p class="contexte">{t('oups.reveil.texte')}</p>
      <button class="choix" onClick={() => location.reload()}>
        <Ico n="relancer" />
        {t('oups.reprendre')}
      </button>
    </div>
  );
}

function Message({ erreur, onReset }: { erreur: unknown; onReset?: () => void }) {
  const e = erreur instanceof Error ? erreur : new Error(String(erreur));
  return (
    <div class="carte oups" role="alert">
      <p>
        <strong>{t('oups.titre')}</strong>
      </p>
      <p class="contexte">{t('oups.capture')}</p>
      <pre class="oups-detail">
        {__APP_VERSION__} · {e.name}: {e.message}
        {'\n'}
        {(e.stack ?? '').split('\n').slice(0, 6).join('\n')}
      </pre>
      {onReset && (
        <button class="choix" onClick={onReset}>
          <Ico n="relancer" />
          {t('oups.reessayer')}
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
        <strong>{t('oups.attente.titre')}</strong>
      </p>
      <p class="contexte">{t('oups.attente.texte', { version: __APP_VERSION__ })}</p>
    </div>
  );
}

/** 6.65 : la base ne répond plus, même après réouverture et rechargement : on le dit, et quoi faire. */
export function BaseMuette() {
  const [etat, setEtat] = useState<'muette' | 'bloquee'>();
  useEffect(() => surBaseMuette(setEtat), []);
  if (!etat) return null;
  return (
    <div class="carte oups" role="alert">
      <p>
        <strong>{t('oups.muette.titre')}</strong>
      </p>
      <p class="contexte">{t(etat === 'bloquee' ? 'oups.bloquee.texte' : 'oups.muette.texte')}</p>
      <button class="choix" onClick={() => location.reload()}>
        <Ico n="relancer" />
        {t('oups.reprendre')}
      </button>
    </div>
  );
}
