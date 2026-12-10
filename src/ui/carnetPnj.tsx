// Carnet de PNJ : toutes les personnes rencontrées, toutes quêtes confondues.
import { useEffect, useState } from 'preact/hooks';
import { listerPnjs, modifierPnj } from '../domaine/jeu';
import type { Lieu } from '../domaine/lieux';
import { descriptionPnj, type Attitude, type Pnj } from '../domaine/pnj';
import type { Quete } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { ChoixAttitude } from './rencontre';
import { PortraitDe } from './portrait';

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
    <Ecran titre="Carnet de PNJ">
      {pnjs.length === 0 ? (
        <p class="contexte">Personne pour l'instant. Chaque badge Rencontre ajoute quelqu'un.</p>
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
        Retour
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
  const [notes, setNotes] = useState(pnj.notes ?? '');

  const enregistrer = async () => {
    await modifierPnj(base, pnj.id, {
      nom: nom.trim() || pnj.nom,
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
      {champ('Nom', nom, setNom)}
      {champ('Rôle (aubergiste, garde…)', role, setRole)}
      {champ('Trait', trait, setTrait)}
      {champ('Ce qu’il ou elle veut', envie, setEnvie)}
      <ChoixAttitude {...(attitude ? { valeur: attitude } : {})} onChoix={setAttitude} />
      <textarea
        class="saisie"
        rows={4}
        placeholder="Notes : secrets, promesses, dettes…"
        value={notes}
        onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)}
      />
      <Bouton onClick={enregistrer}>Enregistrer</Bouton>
      <div class="bloc">
        <h3>Rencontres</h3>
        {pnj.rencontres.map((r) => (
          <p key={r.le} class="ligne-joueur">
            « {quetes.get(r.queteId)?.titre ?? 'quête'} », jour {r.jour}
            {r.lieuId && lieux.get(r.lieuId) ? `, à ${lieux.get(r.lieuId)!.nom}` : ''}
          </p>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        Retour
      </Bouton>
    </Ecran>
  );
}
