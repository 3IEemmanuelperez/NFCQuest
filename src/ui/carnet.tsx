// Carnet de lieux : tous les lieux visités, toutes quêtes confondues, avec leurs notes.
import { useEffect, useState } from 'preact/hooks';
import { listerLieux, modifierLieu } from '../domaine/jeu';
import { nomTypeLieu, TYPES_LIEU, type Lieu, type TypeLieu } from '../domaine/lieux';
import { CLIMATS, nomClimat, type Climat } from '../domaine/meteo';
import type { Quete } from '../domaine/types';
import { base } from '../donnees/base';
import { delierLieu, donjonsLiables, lierDonjon, nomChoixEntree, type ChoixEntree } from '../domaine/donjon';
import { Bouton, Ecran } from './commun';
import { PortraitDe } from './portrait';

export function EcranCarnet({ onTermine }: { onTermine: () => void }) {
  const [lieux, setLieux] = useState<Lieu[]>();
  const [quetes, setQuetes] = useState(new Map<string, Quete>());
  const [ouvert, setOuvert] = useState<Lieu>();

  const charger = async () => {
    setLieux(await listerLieux(base));
    setQuetes(new Map((await base.quetes.toArray()).map((q) => [q.id, q])));
  };
  useEffect(() => {
    charger();
  }, []);

  if (!lieux) return null;

  if (ouvert) {
    return (
      <FicheLieu
        lieu={ouvert}
        quetes={quetes}
        onFermer={async () => {
          setOuvert(undefined);
          await charger();
        }}
      />
    );
  }

  return (
    <Ecran titre="Carnet de lieux">
      {lieux.length === 0 ? (
        <p class="contexte">Aucun lieu pour l'instant. Chaque badge Lieu en ajoute un.</p>
      ) : (
        <div class="bloc">
          {lieux.map((l) => (
            <button key={l.id} class="ligne" onClick={() => setOuvert(l)}>
              <span class="pastille b-lieu" aria-hidden="true" />
              <span class="ligne-texte">
                <span class="ligne-resume">{l.nom}</span>
                <span class="ligne-joueur">
                  {nomTypeLieu(l.type)} · {l.visites.length} visite{l.visites.length > 1 ? 's' : ''}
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

function FicheLieu({
  lieu,
  quetes,
  onFermer,
}: {
  lieu: Lieu;
  quetes: Map<string, Quete>;
  onFermer: () => void;
}) {
  const [nom, setNom] = useState(lieu.nom);
  const [type, setType] = useState<TypeLieu>(lieu.type);
  const [climat, setClimat] = useState<Climat | ''>(lieu.climat ?? '');
  const [eau, setEau] = useState(lieu.eau);
  const [notes, setNotes] = useState(lieu.notes ?? '');
  const [habitants, setHabitants] = useState<string[]>([]);
  /** 5.6 : son donjon (un de ceux de la liste des donjons). */
  const [donjons, setDonjons] = useState<ChoixEntree[]>([]);
  const [donjonId, setDonjonId] = useState('');
  useEffect(() => {
    base.pnjs.where('lieuId').equals(lieu.id).toArray().then((p) => setHabitants(p.map((x) => x.nom)));
    void (async () => {
      const choix = await donjonsLiables(base, lieu.id);
      setDonjons(choix);
      const sienne = choix.find((c) => c.porte.lieuId === lieu.id);
      setDonjonId(sienne ? `${sienne.d.id}|${sienne.porte.i}` : '');
    })();
  }, [lieu.id]);

  const enregistrer = async () => {
    await modifierLieu(base, lieu.id, {
      nom: nom.trim() || lieu.nom, // 5.6 : un lieu garde toujours un nom
      type,
      eau,
      climat: climat || undefined,
      notes,
    });
    if (donjonId) {
      const [id, i] = donjonId.split('|');
      await lierDonjon(base, id!, lieu.id, Number(i));
    }
    else await delierLieu(base, lieu.id);
    onFermer();
  };

  return (
    <Ecran titre={lieu.nom} photo={<PortraitDe famille="lieu" cibleId={lieu.id} nom={lieu.nom} />}>
      <input class="saisie" value={nom} onInput={(e) => setNom((e.target as HTMLInputElement).value)} />
      <div class="grille-choix">
        {TYPES_LIEU.map((t) => (
          <button key={t} class={t === type ? 'choix actif' : 'choix'} onClick={() => setType(t)}>
            {nomTypeLieu(t)}
          </button>
        ))}
      </div>
      <label class="case">
        <input type="checkbox" checked={eau} onChange={(e) => setEau((e.target as HTMLInputElement).checked)} />
        Près de l'eau
      </label>
      <label class="champ">
        Climat de la région
        <select
          class="saisie"
          value={climat}
          onChange={(e) => setClimat((e.target as HTMLSelectElement).value as Climat | '')}
        >
          <option value="">celui de la quête</option>
          {CLIMATS.map((c) => (
            <option key={c} value={c}>
              {nomClimat(c)}
            </option>
          ))}
        </select>
      </label>
      {donjons.length > 0 && (
        <label class="champ">
          Son donjon
          <select class="saisie" value={donjonId} onChange={(e) => setDonjonId((e.target as HTMLSelectElement).value)}>
            <option value="">aucun</option>
            {donjons.map((c) => (
              <option key={`${c.d.id}|${c.porte.i}`} value={`${c.d.id}|${c.porte.i}`}>
                {nomChoixEntree(c)}
              </option>
            ))}
          </select>
        </label>
      )}
      <textarea
        class="saisie"
        rows={4}
        placeholder="Notes : qui vit ici, ce qu'on y trouve, ce qui s'y est passé…"
        value={notes}
        onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)}
      />
      <Bouton onClick={enregistrer}>Enregistrer</Bouton>
      {habitants.length > 0 && (
        <div class="bloc">
          <h3>Ils vivent ici</h3>
          <p class="ligne-joueur">{habitants.join(', ')}</p>
        </div>
      )}
      <div class="bloc">
        <h3>Visites</h3>
        {lieu.visites.map((v) => (
          <p key={v.le} class="ligne-joueur">
            « {quetes.get(v.queteId)?.titre ?? 'quête'} », jour {v.jour}
          </p>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        Retour
      </Bouton>
    </Ecran>
  );
}
