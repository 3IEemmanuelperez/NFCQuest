import { useEffect, useState } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { NOMS_BADGES, type LectureBadge } from './badges';

type EtatStockage = 'verification' | 'accorde' | 'refuse' | 'indisponible';

function useStockagePersistant(): EtatStockage {
  const [etat, setEtat] = useState<EtatStockage>('verification');
  useEffect(() => {
    const storage = navigator.storage;
    if (!storage?.persist) {
      setEtat('indisponible');
      return;
    }
    storage
      .persisted()
      .then((deja) => (deja ? true : storage.persist()))
      .then((ok) => setEtat(ok ? 'accorde' : 'refuse'))
      .catch(() => setEtat('indisponible'));
  }, []);
  return etat;
}

function useEnLigne(): boolean {
  const [enLigne, setEnLigne] = useState(navigator.onLine);
  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine);
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    return () => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
    };
  }, []);
  return enLigne;
}

function MessageBadge({ lecture }: { lecture: LectureBadge }) {
  switch (lecture.kind) {
    case 'aucun':
      return null;
    case 'badge':
      return (
        <p class="carte badge">
          Badge <strong>{NOMS_BADGES[lecture.badge]}</strong> bien reçu.
        </p>
      );
    case 'inconnu':
      return <p class="carte alerte">Ce badge (« {lecture.brut} ») n'est pas reconnu.</p>;
    case 'version':
      return (
        <p class="carte alerte">
          Badge {NOMS_BADGES[lecture.badge]} écrit pour une version plus récente de l'app
          (v{lecture.version}). Mets l'app à jour.
        </p>
      );
  }
}

const TEXTE_STOCKAGE: Record<EtatStockage, string> = {
  verification: 'vérification…',
  accorde: 'protégé contre l’effacement',
  refuse: 'non garanti par le navigateur',
  indisponible: 'non disponible sur ce navigateur',
};

export function App({ lecture }: { lecture: LectureBadge }) {
  const stockage = useStockagePersistant();
  const enLigne = useEnLigne();
  const {
    needRefresh: [majDispo],
    offlineReady: [horsLignePret],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <main>
      <h1>Bonjour, aventurier</h1>
      <p class="sous-titre">Gestionnaire de quête — étape 1</p>

      <MessageBadge lecture={lecture} />

      {majDispo && (
        <button class="carte maj" onClick={() => updateServiceWorker(true)}>
          Nouvelle version disponible — toucher pour recharger
        </button>
      )}

      <dl class="carte etat">
        <dt>Réseau</dt>
        <dd>{enLigne ? 'en ligne' : 'hors ligne'}</dd>
        <dt>Mode avion</dt>
        <dd>{horsLignePret ? 'prêt' : 'au prochain lancement'}</dd>
        <dt>Stockage</dt>
        <dd>{TEXTE_STOCKAGE[stockage]}</dd>
      </dl>

      <p class="version">Version {__APP_VERSION__}</p>
    </main>
  );
}
