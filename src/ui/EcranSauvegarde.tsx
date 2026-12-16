// Sauvegarde vers Fichiers / iCloud Drive (menu Partager d'iOS) et restauration.
import { useEffect, useRef, useState } from 'preact/hooks';
import { base } from '../donnees/base';
import {
  derniereSauvegarde,
  enTexte,
  exporterSauvegarde,
  importerSauvegarde,
  lireSauvegarde,
  marquerSauvegarde,
  nomFichier,
  resumer,
  sauvegardeConseillee,
  SauvegardeInvalide,
  type Sauvegarde,
} from '../donnees/sauvegarde';
import { Bouton, Ecran, Gras } from './commun';
import { ConfirmerEffacement, Menage, type Effacement } from './menage';
import { locale, t, tp } from '../i18n';

/** « aujourd'hui », « hier », « il y a 4 jours », « jamais ». */
export function depuis(d: Date | undefined, maintenant = new Date()): string {
  if (!d) return t('sauvegarde.jamais');
  const jour = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((jour(maintenant) - jour(d)) / 86_400_000);
  if (ecart <= 0) return t('sauvegarde.aujourdhui');
  if (ecart === 1) return t('sauvegarde.hier');
  return t('sauvegarde.ilYa', { n: ecart });
}

function dateLisible(iso: string): string {
  return new Date(iso).toLocaleString(locale(), { dateStyle: 'long', timeStyle: 'short' });
}

export function EcranSauvegarde({ onTermine }: { onTermine: () => void }) {
  const [fichier, setFichier] = useState<File>();
  const [nbEntrees, setNbEntrees] = useState(0);
  const [derniere, setDerniere] = useState<Date>();
  const [message, setMessage] = useState<string>();
  const [erreur, setErreur] = useState<string>();
  const [aRestaurer, setARestaurer] = useState<Sauvegarde>();
  const [aEffacer, setAEffacer] = useState<Effacement>();
  const [rev, setRev] = useState(0);
  const choixFichier = useRef<HTMLInputElement>(null);

  // Le fichier est préparé à l'avance : Safari n'ouvre le menu Partager
  // que si l'appel suit immédiatement le toucher du bouton.
  const preparer = async () => {
    const s = await exporterSauvegarde(base, __APP_VERSION__);
    setFichier(new File([enTexte(s)], nomFichier(new Date()), { type: 'application/json' }));
    setNbEntrees(s.entrees.length);
    setDerniere(await derniereSauvegarde(base));
  };

  useEffect(() => {
    preparer();
  }, []);

  const reussi = async () => {
    await marquerSauvegarde(base);
    setDerniere(new Date());
    setErreur(undefined);
    setMessage(t('sauvegarde.faite'));
  };

  const telecharger = (f: File) => {
    const url = URL.createObjectURL(f);
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    reussi();
  };

  const sauvegarder = () => {
    if (!fichier) return;
    if (navigator.canShare?.({ files: [fichier] })) {
      navigator
        .share({ files: [fichier] })
        .then(reussi)
        .catch((e: unknown) => {
          // Menu fermé sans choisir : rien n'est sauvegardé, rien à signaler.
          if (e instanceof DOMException && e.name === 'AbortError') return;
          telecharger(fichier);
        });
    } else {
      telecharger(fichier);
    }
  };

  const lireFichier = async (ev: Event) => {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = ''; // permet de rechoisir le même fichier
    if (!f) return;
    setMessage(undefined);
    try {
      setARestaurer(lireSauvegarde(await f.text(), base.verno));
      setErreur(undefined);
    } catch (e) {
      setErreur(e instanceof SauvegardeInvalide ? e.message : t('sauvegarde.illisible'));
    }
  };

  const restaurer = async () => {
    if (!aRestaurer) return;
    await importerSauvegarde(base, aRestaurer);
    setARestaurer(undefined);
    setMessage(t('sauvegarde.restauree'));
    await preparer();
  };

  if (aEffacer) {
    return (
      <ConfirmerEffacement
        e={aEffacer}
        onAnnuler={() => setAEffacer(undefined)}
        onFait={async (m) => {
          setAEffacer(undefined);
          setErreur(undefined);
          setMessage(m);
          setRev((r) => r + 1);
          await preparer();
        }}
      />
    );
  }

  if (aRestaurer) {
    const r = resumer(aRestaurer);
    return (
      <Ecran titre={t('sauvegarde.restaurer.titre')}>
        <div class="carte">
          <p>{t('sauvegarde.du', { date: dateLisible(r.creeLe) })}</p>
          <p class="contexte">
            {tp('sauvegarde.quetes', r.quetes)} · {tp('sauvegarde.journees', r.journees)} · {tp('sauvegarde.entrees', r.entrees)}
          </p>
        </div>
        <p>
          <Gras
            texte={
              nbEntrees > 0
                ? t('sauvegarde.remplacerAvec', { entrees: tp('sauvegarde.entrees', nbEntrees) })
                : t('sauvegarde.remplacer')
            }
          />
        </p>
        <Bouton onClick={restaurer}>{t('sauvegarde.restaurerCette')}</Bouton>
        <Bouton discret onClick={() => setARestaurer(undefined)}>
          {t('sauvegarde.annuler')}
        </Bouton>
      </Ecran>
    );
  }

  return (
    <Ecran titre={t('sauvegarde.titre')}>
      <p class="contexte">{t('sauvegarde.derniere', { quand: depuis(derniere) })}</p>
      {message && <p class="carte info">{message}</p>}
      {erreur && <p class="carte alerte">{erreur}</p>}

      <h2>{t('sauvegarde.sauvegarder')}</h2>
      <p>{t('sauvegarde.sauvegarder.aide')}</p>
      <Bouton onClick={sauvegarder} desactive={!fichier}>
        {t('sauvegarde.maintenant')}
      </Bouton>

      <h2>{t('sauvegarde.restaurer')}</h2>
      <p>{t('sauvegarde.restaurer.aide')}</p>
      <input
        ref={choixFichier}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={lireFichier}
      />
      <Bouton discret onClick={() => choixFichier.current?.click()}>
        {t('sauvegarde.choisir')}
      </Bouton>

      <Menage key={rev} onEffacer={setAEffacer} />

      <Bouton discret onClick={onTermine}>
        {t('sauvegarde.retour')}
      </Bouton>
    </Ecran>
  );
}

/** Rappel affiché au Crépuscule si la dernière sauvegarde a plus de 3 jours. */
export function RappelSauvegarde({ onSauvegarder }: { onSauvegarder: () => void }) {
  const [conseillee, setConseillee] = useState(false);
  const [derniere, setDerniere] = useState<Date>();
  useEffect(() => {
    sauvegardeConseillee(base).then(setConseillee);
    derniereSauvegarde(base).then(setDerniere);
  }, []);
  if (!conseillee) return null;
  return (
    <div class="carte info">
      <p>{t('sauvegarde.rappel', { quand: depuis(derniere) })}</p>
      <Bouton onClick={onSauvegarder}>{t('sauvegarde.maintenant')}</Bouton>
    </div>
  );
}
