// État technique de l'app : réseau, hors ligne, stockage protégé, version.
import { useEffect, useState } from 'preact/hooks';
import { Ico } from './icones';

type EtatStockage = 'verification' | 'accorde' | 'refuse' | 'indisponible';

const TEXTE_STOCKAGE: Record<EtatStockage, string> = {
  verification: 'vérification…',
  accorde: 'protégé contre l’effacement',
  refuse: 'non garanti par le navigateur',
  indisponible: 'non disponible sur ce navigateur',
};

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

export function StatutApp({ onNotice }: { onNotice?: () => void }) {
  const stockage = useStockagePersistant();
  const enLigne = useEnLigne();
  const horsLigne = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  return (
    <dl class="statut">
      <dt>Réseau</dt>
      <dd>{enLigne ? 'en ligne' : 'hors ligne'}</dd>
      <dt>Sans réseau</dt>
      <dd>{horsLigne ? 'prêt' : 'au prochain lancement'}</dd>
      <dt>Stockage</dt>
      <dd>{TEXTE_STOCKAGE[stockage]}</dd>
      <dt>Version</dt>
      <dd>{__APP_VERSION__}</dd>
      {onNotice && (
        <dd class="statut-notice">
          <button class="lien" onClick={onNotice}>
            <Ico n="notice" />
            Lire la notice
          </button>
        </dd>
      )}
    </dl>
  );
}
