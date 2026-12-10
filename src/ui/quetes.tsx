// Plusieurs quêtes (0.19) : la liste des quêtes ouvertes, les liens entre elles,
// qui accompagne la quête suivie, et la reprise d'une quête en pause.
import { useEffect, useState } from 'preact/hooks';
import { listerHeros } from '../domaine/compagnie';
import type { Heros } from '../domaine/heros';
import { assignerHeros, lireEtat, ouvrirJournee, queteAReprendre, quetesOuvertes, reprendreQuete, toutesLesQuetes, type EtatJeu } from '../domaine/jeu';
import { estOuverte, NOMS_ISSUES, NOMS_LIENS, type IssueQuete, type NatureLien, type Quete } from '../domaine/types';
import { base } from '../donnees/base';
import { Bouton } from './commun';
import { allerA, useNavigation } from './navigation';
import { signalerHeros } from './compagnie';
import { Ico } from './icones';
import { PortraitDe } from './portrait';

export const libelleLien = (q: Quete, toutes: Quete[]) => {
  if (!q.lien) return undefined;
  const source = toutes.find((x) => x.id === q.lien!.queteId);
  if (!source) return undefined;
  return q.lien.nature === 'suite' ? `suite de « ${source.titre} »` : `${NOMS_LIENS[q.lien.nature]} : « ${source.titre} »`;
};

export const statutLisible = (q: Quete) =>
  q.statut === 'active' ? 'suivie' : q.statut === 'pause' ? 'en pause' : NOMS_ISSUES[q.statut as IssueQuete];

/** À l'accueil : les quêtes ouvertes, la reprise d'une quête en pause, une nouvelle quête en parallèle. */
export function MesQuetes({ etat, onNouvelle, onChange }: { etat: EtatJeu; onNouvelle: () => void; onChange: () => void }) {
  const [ouvertes, setOuvertes] = useState<Quete[]>([]);
  const [toutes, setToutes] = useState<Quete[]>([]);
  useEffect(() => {
    quetesOuvertes(base).then(setOuvertes);
    toutesLesQuetes(base).then(setToutes);
  }, [etat]);
  const enPause = ouvertes.filter((q) => q.statut === 'pause');
  if (!etat.quete && !enPause.length) return null;
  const journeeOuverte = etat.etat === 'E2';
  return (
    <div class="carte mes-quetes">
      <h2>Mes quêtes</h2>
      {ouvertes.map((q) => (
        <div key={q.id} class="quete-ligne">
          <PortraitDe famille="quete" cibleId={q.id} nom={q.titre} petit />
          <div class="quete-ligne-texte">
            <p>
              <span class={q.statut === 'active' ? 'pastille-quete suivie' : 'pastille-quete'} aria-hidden="true" />
              <strong>{q.titre}</strong> <span class="contexte">· jour {q.jourCourant} · {statutLisible(q)}</span>
            </p>
            {libelleLien(q, toutes) && <p class="contexte lien-quete">{libelleLien(q, toutes)}</p>}
          </div>
          {q.statut === 'pause' && (
            <button
              class="choix"
              disabled={journeeOuverte}
              onClick={async () => {
                await reprendreQuete(base, q.id);
                signalerHeros();
                onChange();
              }}
            >
              <Ico n="reprendre" />
              Reprendre
            </button>
          )}
        </div>
      ))}
      {journeeOuverte ? (
        <p class="contexte">Pour changer de quête ou en ouvrir une autre, clos d'abord la journée au Crépuscule.</p>
      ) : (
        etat.quete && (
          <Bouton discret icone="quete" onClick={onNouvelle}>
            Nouvelle quête · celle-ci en pause
          </Bouton>
        )
      )}
    </div>
  );
}

/** Dans la déclaration d'une quête : le lien avec une autre, et qui part. */
export function LienEtCompagnie({
  lien,
  setLien,
  herosIds,
  setHerosIds,
}: {
  lien: { queteId: string; nature: NatureLien } | undefined;
  setLien: (l: { queteId: string; nature: NatureLien } | undefined) => void;
  herosIds: string[] | undefined;
  setHerosIds: (ids: string[]) => void;
}) {
  const [quetes, setQuetes] = useState<Quete[]>([]);
  const [heros, setHeros] = useState<Heros[]>();
  const [auRepos, setAuRepos] = useState(0);
  const [suivie, setSuivie] = useState<Quete>();
  const nav = useNavigation();
  useEffect(() => {
    (async () => {
      const q = await toutesLesQuetes(base);
      setQuetes(q.reverse());
      const tous = await listerHeros(base);
      const actifs = tous.filter((h) => h.actif);
      setHeros(actifs);
      setAuRepos(tous.length - actifs.length);
      const { quete } = await lireEtat(base);
      setSuivie(quete);
      // Par défaut, le groupe de la quête suivie part avec toi ; sans quête, toute la Compagnie.
      if (!herosIds) setHerosIds(quete?.herosIds ?? actifs.map((h) => h.id));
      // De retour de la Compagnie avec un héros tout neuf : il part (sauf groupe qui se sépare).
      else if (heros?.length === 0 && !herosIds.length && !lien) setHerosIds(actifs.map((h) => h.id));
    })();
    // On relit la Compagnie à chaque retour sur la Quête : un héros a pu y naître.
  }, [nav.jeton]);
  const basculer = (id: string) => setHerosIds((herosIds ?? []).includes(id) ? herosIds!.filter((x) => x !== id) : [...(herosIds ?? []), id]);
  return (
    <>
      {quetes.length > 0 && (
        <>
          <p class="champ-titre">Liée à une autre quête ?</p>
          <select
            class="saisie"
            value={lien?.queteId ?? ''}
            onChange={(e) => {
              const id = (e.target as HTMLSelectElement).value;
              const nature: NatureLien = lien?.nature ?? (estOuverte(quetes.find((q) => q.id === id)!) ? 'separation' : 'suite');
              setLien(id ? { queteId: id, nature } : undefined);
              // Le groupe se sépare : on choisit qui part, personne n'est coché d'office.
              if (id && nature === 'separation' && lien?.nature !== 'separation') setHerosIds([]);
            }}
          >
            <option value="">non, une quête indépendante</option>
            {quetes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.titre} ({statutLisible(q)})
              </option>
            ))}
          </select>
          {lien && (
            <div class="grille-choix trois">
              {(['separation', 'rencontre', 'suite'] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  class={lien.nature === n ? 'choix actif' : 'choix'}
                  onClick={() => {
                    setLien({ ...lien, nature: n });
                    // Le groupe se sépare : on choisit qui part, personne n'est coché d'office.
                    if (n === 'separation' && lien.nature !== 'separation') setHerosIds([]);
                  }}
                >
                  {{ separation: 'Le groupe se sépare', rencontre: 'Née d’une rencontre', suite: 'La suite' }[n]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {heros && heros.length === 0 && (
        <div class="carte personne-pour-partir">
          <p class="meteo-titre">
            <Ico n="pnj" />
            Personne pour partir
          </p>
          <p class="contexte">
            {auRepos
              ? 'Tes héros sont tous au repos. Réveille-en un dans la Compagnie, ou crée un nouveau héros : tu reviendras ici ensuite.'
              : 'Une quête part toujours avec au moins un héros. Crée le tien : une fois accueilli dans la Compagnie, tu reviendras ici pour partir.'}
          </p>
          <Bouton icone="ajouter" onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie', nouveauHeros: true })}>
            Créer un héros
          </Bouton>
          {auRepos > 0 && (
            <Bouton discret onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie' })}>
              Ouvrir la Compagnie
            </Bouton>
          )}
        </div>
      )}
      {heros && heros.length > 0 && (
        <>
          <p class="champ-titre">Qui part ?</p>
          <div class="grille-choix">
            {heros.map((h) => (
              <button key={h.id} type="button" class={(herosIds ?? []).includes(h.id) ? 'choix actif' : 'choix'} onClick={() => basculer(h.id)}>
                {h.nom}
              </button>
            ))}
          </div>
          {!(herosIds ?? []).length && <p class="contexte">Coche au moins un héros pour partir.</p>}
          {suivie && <p class="contexte">Ceux qui partent quittent « {suivie.titre} », qui passe en pause.</p>}
        </>
      )}
    </>
  );
}

/** À l'Aube : qui accompagne la quête aujourd'hui ? Décocher, c'est se séparer. */
export function QuiTAccompagne() {
  const [quete, setQuete] = useState<Quete>();
  const [heros, setHeros] = useState<Heros[]>([]);
  const [ailleurs, setAilleurs] = useState(new Map<string, string>());
  const lire = async () => {
    const { quete: q } = await lireEtat(base);
    setQuete(q);
    setHeros((await listerHeros(base)).filter((h) => h.actif));
    const m = new Map<string, string>();
    for (const o of await quetesOuvertes(base)) if (o.id !== q?.id) for (const id of o.herosIds ?? []) m.set(id, o.titre);
    setAilleurs(m);
  };
  useEffect(() => {
    lire();
  }, []);
  if (!quete || !heros.length) return null;
  const avec = quete.herosIds ?? heros.map((h) => h.id);
  return (
    <div class="carte qui">
      <p>
        <strong>Qui t'accompagne aujourd'hui ?</strong>
      </p>
      <div class="grille-choix">
        {heros.map((h) => (
          <button
            key={h.id}
            class={avec.includes(h.id) ? 'choix actif' : 'choix'}
            onClick={async () => {
              await assignerHeros(base, quete.id, avec.includes(h.id) ? avec.filter((x) => x !== h.id) : [...avec, h.id]);
              signalerHeros();
              await lire();
            }}
          >
            {h.nom}
            {ailleurs.has(h.id) && !avec.includes(h.id) && <span class="contexte"> · {ailleurs.get(h.id)}</span>}
          </button>
        ))}
      </div>
      <p class="contexte">Décocher un héros le sépare du groupe ; il pourra vivre une autre quête.</p>
    </div>
  );
}

/** Après une clôture : reprendre la quête en pause (celle d'où venait la quête close d'abord). */
export function ProposerReprise({ close, onFini }: { close: Quete; onFini: () => void }) {
  const [cible, setCible] = useState<Quete | null>();
  useEffect(() => {
    queteAReprendre(base, close).then((q) => {
      setCible(q ?? null);
      if (!q) onFini(); // aucune quête en pause : on passe directement à la suite
    });
  }, [close.id]);
  if (!cible) return null;
  return (
    <div class="carte reprise">
      <p>
        « {close.titre} » est close. Reprendre <strong>« {cible.titre} »</strong>, en pause au jour {cible.jourCourant} ?
      </p>
      <Bouton
        onClick={async () => {
          await reprendreQuete(base, cible.id);
          signalerHeros();
          onFini();
        }}
      >
        <Ico n="reprendre" />
        Reprendre « {cible.titre} »
      </Bouton>
      <Bouton discret onClick={onFini}>
        Plus tard
      </Bouton>
    </div>
  );
}

/** Dans Mémoire : le fil des quêtes, comme une chronique. */
export function Chronique() {
  const [toutes, setToutes] = useState<Quete[]>([]);
  useEffect(() => {
    toutesLesQuetes(base).then(setToutes);
  }, []);
  if (toutes.length < 2) return null;
  const racines = toutes.filter((q) => !q.lien || !toutes.some((x) => x.id === q.lien!.queteId));
  const enfants = (id: string) => toutes.filter((q) => q.lien?.queteId === id);
  const branche = (q: Quete, profondeur: number): preact.ComponentChildren => (
    <div key={q.id} style={{ marginLeft: `${profondeur}rem` }} class="chronique-ligne">
      <p class="chronique-titre">
        <PortraitDe famille="quete" cibleId={q.id} nom={q.titre} petit />
        {profondeur > 0 && <span class="contexte">↳ </span>}
        <strong>{q.titre}</strong> <span class="contexte">· {statutLisible(q)}</span>
      </p>
      {q.lien && profondeur > 0 && <p class="contexte">{NOMS_LIENS[q.lien.nature]}</p>}
      {enfants(q.id).map((e) => branche(e, profondeur + 1))}
    </div>
  );
  return (
    <div class="bloc">
      <h2>Chronique</h2>
      {racines.map((q) => branche(q, 0))}
    </div>
  );
}

/** L'Aube quand d'autres quêtes attendent : laquelle vivre aujourd'hui ? Rien n'est noté avant le choix. */
export function EcranMatin({
  onOuverte,
  onNouvelle,
  onAnnuler,
}: {
  onOuverte: (r: { entreeId: string }) => void;
  onNouvelle: () => void;
  onAnnuler: () => void;
}) {
  const [ouvertes, setOuvertes] = useState<Quete[]>();
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    quetesOuvertes(base).then(setOuvertes);
  }, []);
  if (!ouvertes) return null;
  const suivie = ouvertes.find((q) => q.statut === 'active');
  const pauses = ouvertes.filter((q) => q.statut === 'pause');
  const partir = async (q: Quete) => {
    setEnvoi(true);
    if (q.statut === 'pause') await reprendreQuete(base, q.id);
    onOuverte(await ouvrirJournee(base, new Date()));
  };
  return (
    <section class="ecran">
      <h1>Aube : que fais-tu ce matin ?</h1>
      {suivie && (
        <Bouton desactive={envoi} icone="suivant" onClick={() => partir(suivie)}>
          « {suivie.titre} » · jour {suivie.jourCourant + 1}
        </Bouton>
      )}
      {pauses.map((q) => (
        <Bouton key={q.id} discret desactive={envoi} icone="reprendre" onClick={() => partir(q)}>
          « {q.titre} » · jour {q.jourCourant + 1}
        </Bouton>
      ))}
      <Bouton discret desactive={envoi} onClick={onNouvelle}>
        Nouvelle quête
      </Bouton>
      <p class="contexte">
        {suivie ? `Changer de quête met « ${suivie.titre} » en pause.` : 'Tes quêtes en pause t’attendent là où tu les as laissées.'}
      </p>
      <Bouton discret onClick={onAnnuler}>
        Plus tard
      </Bouton>
    </section>
  );
}
