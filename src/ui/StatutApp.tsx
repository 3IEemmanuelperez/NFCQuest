// État technique de l'app : réseau, hors ligne, stockage protégé, version.
import { useEffect, useState } from 'preact/hooks';
import { Ico } from './icones';
import { t, table } from '../i18n';

type EtatStockage = 'verification' | 'accorde' | 'refuse' | 'indisponible';

const TEXTE_STOCKAGE = table<EtatStockage>({
  verification: 'statut.verification',
  accorde: 'statut.accorde',
  refuse: 'statut.refuse',
  indisponible: 'statut.indisponible',
});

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
      <dt>{t('statut.reseau')}</dt>
      <dd>{enLigne ? t('statut.enLigne') : t('statut.horsLigne')}</dd>
      <dt>{t('statut.sansReseau')}</dt>
      <dd>{horsLigne ? t('statut.pret') : t('statut.prochainLancement')}</dd>
      <dt>{t('statut.stockage')}</dt>
      <dd>{TEXTE_STOCKAGE[stockage]}</dd>
      <dt>{t('statut.version')}</dt>
      <dd>{__APP_VERSION__}</dd>
      {onNotice && (
        <dd class="statut-notice">
          <button class="lien" onClick={onNotice}>
            <Ico n="notice" />
            {t('statut.notice')}
          </button>
        </dd>
      )}
    </dl>
  );
}
