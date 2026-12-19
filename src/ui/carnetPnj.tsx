// Carnet de PNJ : toutes les personnes rencontrées, toutes quêtes confondues.
import { useEffect, useState } from 'preact/hooks';
import { listerPnjs, modifierPnj } from '../domaine/jeu';
import type { Lieu } from '../domaine/lieux';
import { descriptionPnj, type Attitude, type Genre, type Pnj } from '../domaine/pnj';
import type { Quete } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { ChoixAttitude } from './rencontre';
import { ChoixGenre } from './ChoixGenre';
import { PortraitDe } from './portrait';
import { t } from '../i18n';

export function EcranCarnetPnj({ onTermine }: { onTermine: () => void }) {
  const [pnjs, setPnjs] = useState<Pnj[]>();
  const [lieux, setLieux] = useState(new Map<string, Lieu>());
  const [quetes, setQuetes] = useState(new Map<string, Quete>());
  const [ouvert, setOuvert] = useState<Pnj>();

  const charger = async () => {
    setPnjs(await listerPnjs(base));
    setLieux(new Map((await base.lieux.toArray()).map((l) => [l.id, l])));
    setQuetes(new Map((await base.quetes.toArray()).map((q) => [q.id, q])));
  };
  useEffect(() => {
    charger();
  }, []);
  if (!pnjs) return null;

  if (ouvert) {
    return (
      <FichePnjCarnet
        pnj={ouvert}
        lieux={lieux}
        quetes={quetes}
        onFermer={async () => {
          setOuvert(undefined);
          await charger();
        }}
      />
    );
  }

  return (
    <Ecran titre={t('carnetP.titre')}>
      {pnjs.length === 0 ? (
        <p class="contexte">{t('carnetP.vide')}</p>
      ) : (
        <div class="bloc">
          {pnjs.map((p) => (
            <button key={p.id} class="ligne" onClick={() => setOuvert(p)}>
              <span class="pastille b-rencontre" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">{p.nom}</span>
                <span class="ligne-joueur">
                  {[descriptionPnj(p), p.lieuId ? lieux.get(p.lieuId)?.nom : undefined].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

function FichePnjCarnet({
  pnj,
  lieux,
  quetes,
  onFermer,
}: {
  pnj: Pnj;
  lieux: Map<string, Lieu>;
  quetes: Map<string, Quete>;
  onFermer: () => void;
}) {
  const [nom, setNom] = useState(pnj.nom);
  const [role, setRole] = useState(pnj.role ?? '');
  const [trait, setTrait] = useState(pnj.trait ?? '');
  const [envie, setEnvie] = useState(pnj.envie ?? '');
  const [attitude, setAttitude] = useState<Attitude | undefined>(pnj.attitude);
  const [genre, setGenre] = useState<Genre | undefined>(pnj.genre);
  const [notes, setNotes] = useState(pnj.notes ?? '');

  const enregistrer = async () => {
    await modifierPnj(base, pnj.id, {
      nom: nom.trim() || pnj.nom,
      genre,
      role: role.trim(),
      trait: trait.trim(),
      envie: envie.trim(),
      ...(attitude ? { attitude } : {}),
      notes: notes.trim(),
    });
    onFermer();
  };
  const champ = (placeholder: string, valeur: string, set: (v: string) => void) => (
    <input
      class="saisie"
      placeholder={placeholder}
      value={valeur}
      onInput={(e) => set((e.target as HTMLInputElement).value)}
    />
  );

  return (
    <Ecran titre={pnj.nom} photo={<PortraitDe famille="pnj" cibleId={pnj.id} nom={pnj.nom} />}>
      {champ(t('carnetP.nom'), nom, setNom)}
      <ChoixGenre valeur={genre} onChoix={setGenre} />
      {champ(t('carnetP.role'), role, setRole)}
      {champ(t('carnetP.trait'), trait, setTrait)}
      {champ(t('carnetP.envie'), envie, setEnvie)}
      <ChoixAttitude {...(attitude ? { valeur: attitude } : {})} onChoix={setAttitude} />
      <textarea
        class="saisie"
        rows={4}
        placeholder={t('carnetP.notes')}
        value={notes}
        onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)}
      />
      <Bouton onClick={enregistrer}>{t('carnetL.enregistrer')}</Bouton>
      <div class="bloc">
        <h3>{t('carnetP.rencontres')}</h3>
        {pnj.rencontres.map((r) => (
          <p key={r.le} class="ligne-joueur">
            {t('carnetL.visite', { quete: quetes.get(r.queteId)?.titre ?? t('carnetL.quete'), jour: r.jour })}
            {r.lieuId && lieux.get(r.lieuId) ? t('carnetP.a', { lieu: lieux.get(r.lieuId)!.nom }) : ''}
          </p>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}
