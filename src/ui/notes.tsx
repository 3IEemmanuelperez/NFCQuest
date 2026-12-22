// 6.11 : le carnet de la fiche. Une zone repliée « Mes notes » sous la description ; elle s'ouvre
// d'elle-même quand la fiche porte déjà une note. On écrit, ça s'enregistre (petite pause ou sortie
// du champ) ; vider le champ efface la note.
import { useEffect, useRef, useState } from 'preact/hooks';
import { base } from '../donnees/base';
import { ecrireNote, lireNote, LONGUEUR_NOTE, type FamilleNote } from '../domaine/notes';
import { t } from '../i18n';

export function NotesFiche({ famille, cibleId }: { famille: FamilleNote; cibleId: string }) {
  const [texte, setTexte] = useState<string>();
  const [etat, setEtat] = useState<'' | 'attente' | 'ok'>('');
  const minuteur = useRef<number | undefined>(undefined);
  const aEcrire = useRef<string | undefined>(undefined);

  const enregistrer = async () => {
    window.clearTimeout(minuteur.current);
    const v = aEcrire.current;
    if (v === undefined) return;
    aEcrire.current = undefined;
    await ecrireNote(base, famille, cibleId, v);
    setEtat('ok');
  };

  useEffect(() => {
    setTexte(undefined);
    setEtat('');
    void lireNote(base, famille, cibleId).then((n) => setTexte(n?.texte ?? ''));
    // En quittant la fiche, ce qui n'est pas encore écrit l'est.
    return () => void enregistrer();
  }, [famille, cibleId]);

  if (texte === undefined) return null;
  return (
    <details class="fiche-section notes-fiche" open={texte.trim() !== ''}>
      <summary>{t('notes.titre')}</summary>
      <textarea
        class="saisie notes-texte"
        rows={4}
        maxLength={LONGUEUR_NOTE}
        value={texte}
        placeholder={t('notes.indice')}
        aria-label={t('notes.titre')}
        onInput={(e) => {
          const v = (e.target as HTMLTextAreaElement).value;
          setTexte(v);
          aEcrire.current = v;
          setEtat('attente');
          window.clearTimeout(minuteur.current);
          minuteur.current = window.setTimeout(() => void enregistrer(), 700);
        }}
        onBlur={() => void enregistrer()}
      />
      <p class="contexte notes-etat" aria-live="polite">
        {etat === 'ok' ? (texte.trim() ? t('notes.gardee') : t('notes.effacee')) : t('notes.chezToi')}
      </p>
    </details>
  );
}
