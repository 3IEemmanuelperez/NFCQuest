// La bibliothèque des Aventures : écrire, recevoir, partager, jouer, lire en MJ.
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  demarrerAventure,
  effacerAventure,
  elementPar,
  enregistrerAventure,
  listerAventures,
  NOMS_DECLENCHEURS,
  nomElement,
  nomTresor,
  nouvelleAventure,
  quetesDeLAventure,
  type Aventure,
} from '../domaine/aventure';
import { listerHeros } from '../domaine/compagnie';
import type { Heros } from '../domaine/heros';
import type { ResultatOuverture } from '../domaine/jeu';
import { nomTypeLieu } from '../domaine/lieux';
import { nomNature } from '../domaine/fils';
import { AventureInvalide, exporterAventure, importerAventure, lireFichierAventure, nomFichierAventure, type FichierAventure } from '../domaine/partageAventure';
import { base } from '../donnees/base';
import { Atelier } from './atelier';
import { Bouton, Ecran } from './commun';
import { Ico } from './icones';
import { allerA, useNavigation } from './navigation';
import { PortraitDe } from './portrait';

const ID_EXEMPLE = 'exemple-dette-du-passeur';

type Vue =
  | { type: 'liste' }
  | { type: 'atelier'; a: Aventure }
  | { type: 'avertir'; id: string }
  | { type: 'mj'; id: string }
  | { type: 'depart'; id: string }
  | { type: 'effacer'; a: Aventure }
  | { type: 'recevoir'; f: FichierAventure; deja: boolean };

export function EcranAventures({
  mj,
  onDemarree,
  onTermine,
}: {
  /** Ouvrir directement la lecture MJ de cette aventure (depuis la quête en cours). */
  mj?: string;
  onDemarree: (r: ResultatOuverture) => void;
  onTermine: () => void;
}) {
  const [vue, setVue] = useState<Vue>(mj ? { type: 'avertir', id: mj } : { type: 'liste' });
  const [liste, setListe] = useState<Aventure[]>();
  const [enCours, setEnCours] = useState(new Set<string>());
  const [message, setMessage] = useState('');
  const choix = useRef<HTMLInputElement>(null);
  const relire = async () => {
    const l = await listerAventures(base);
    setListe(l);
    const q = (await base.quetes.toArray()).filter((x) => x.aventure && (x.statut === 'active' || x.statut === 'pause'));
    setEnCours(new Set(q.map((x) => x.aventure!.aventureId)));
  };
  useEffect(() => {
    relire();
  }, [vue.type]);

  const partager = async (a: Aventure) => {
    const f = new File([JSON.stringify(await exporterAventure(base, a.id))], nomFichierAventure(a), { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      navigator.share({ files: [f], title: a.titre }).catch(() => undefined);
    } else {
      const url = URL.createObjectURL(f);
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = f.name;
      lien.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
  };

  const lire = async (ev: Event) => {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      const lu = lireFichierAventure(await f.text());
      setMessage('');
      setVue({ type: 'recevoir', f: lu, deja: !!(await base.aventures.get(lu.aventure.id)) });
    } catch (e) {
      setMessage(e instanceof AventureInvalide ? e.message : 'Impossible de lire ce fichier.');
    }
  };

  if (vue.type === 'atelier') {
    return (
      <Atelier
        initiale={vue.a}
        onFini={() => {
          setVue({ type: 'liste' });
        }}
      />
    );
  }
  if (vue.type === 'avertir') {
    return (
      <Ecran titre="Lire en MJ ?">
        <div class="carte">
          <p>
            Tu vas lire <strong>toute l’aventure</strong> : chapitres à venir, secrets, fins possibles.
          </p>
          <p class="contexte">C’est fait pour le MJ, ou pour l’auteur. Si tu comptes la jouer toi-même, tu te gâcherais la surprise.</p>
        </div>
        <Bouton onClick={() => setVue({ type: 'mj', id: vue.id })}>Je veux tout lire</Bouton>
        <Bouton discret onClick={() => (mj ? onTermine() : setVue({ type: 'liste' }))}>
          Non, garder la surprise
        </Bouton>
      </Ecran>
    );
  }
  if (vue.type === 'mj') return <LectureMj id={vue.id} onTermine={() => (mj ? onTermine() : setVue({ type: 'liste' }))} />;
  if (vue.type === 'depart') return <Depart id={vue.id} onDemarree={onDemarree} onAnnuler={() => setVue({ type: 'liste' })} />;
  if (vue.type === 'recevoir') {
    const a = vue.f.aventure;
    return (
      <Ecran titre={`Recevoir « ${a.titre} » ?`}>
        <div class="carte">
          <p class="contexte">{a.auteur ? `Une aventure de ${a.auteur}` : 'Une aventure'}</p>
          {a.accroche && <p>{a.accroche}</p>}
          <p class="contexte">
            {a.chapitres.length} chapitre{a.chapitres.length > 1 ? 's' : ''}
            {a.niveau ? ` · niveau ${a.niveau}` : ''}
            {a.groupe ? ` · ${a.groupe}` : ''}
            {a.pretires.length ? ` · ${a.pretires.length} prétiré${a.pretires.length > 1 ? 's' : ''}` : ''}
            {a.cartes.length ? ` · ${a.cartes.length} carte${a.cartes.length > 1 ? 's' : ''}` : ''}
          </p>
        </div>
        {vue.deja && <p>Tu as déjà cette aventure : la version reçue va la remplacer.</p>}
        <Bouton
          icone="importer"
          onClick={async () => {
            await importerAventure(base, vue.f);
            setMessage(`« ${a.titre} » a rejoint tes aventures.`);
            setVue({ type: 'liste' });
          }}
        >
          Ajouter à mes aventures
        </Bouton>
        <Bouton discret onClick={() => setVue({ type: 'liste' })}>
          Annuler
        </Bouton>
      </Ecran>
    );
  }
  if (vue.type === 'effacer') {
    return (
      <Ecran titre={`Effacer « ${vue.a.titre || 'sans titre'} » ?`}>
        <p>L’aventure quitte ta bibliothèque. Les quêtes déjà jouées gardent leur journal.</p>
        <p class="contexte">Partage-la d’abord si tu veux en garder une copie.</p>
        <Bouton
          icone="effacer"
          onClick={async () => {
            await effacerAventure(base, vue.a.id);
            setVue({ type: 'liste' });
          }}
        >
          Effacer l’aventure
        </Bouton>
        <Bouton discret onClick={() => setVue({ type: 'liste' })}>
          Annuler
        </Bouton>
      </Ecran>
    );
  }

  return (
    <Ecran titre="Aventures">
      <p>Des quêtes écrites à l’avance, à jouer seul ou à mener en MJ. Écris les tiennes, partage-les, joue celles qu’on t’envoie.</p>
      {message && <p class="carte info">{message}</p>}
      <div class="rangee">
        <Bouton
          icone="noter"
          onClick={async () => {
            const a = await enregistrerAventure(base, nouvelleAventure());
            setVue({ type: 'atelier', a });
          }}
        >
          Écrire une aventure
        </Bouton>
        <Bouton discret icone="importer" onClick={() => choix.current?.click()}>
          Recevoir une aventure
        </Bouton>
      </div>
      {/* Sans filtre : sur iPhone, une extension inconnue serait grisée dans Fichiers. Le contenu est vérifié. */}
      <input ref={choix} type="file" hidden onChange={lire} />

      {liste && liste.length === 0 && <p class="contexte">Aucune aventure pour l’instant.</p>}
      {liste && !liste.some((a) => a.id === ID_EXEMPLE) && (
        <Bouton
          discret
          icone="aventure"
          onClick={async () => {
            const brut = (await import('../../data/aventure-exemple.json')).default;
            await importerAventure(base, lireFichierAventure(JSON.stringify(brut)));
            setMessage('«\u00a0La dette du passeur\u00a0» est prête : une petite aventure d’exemple pour découvrir.');
            relire();
          }}
        >
          Ajouter l’aventure d’exemple
        </Bouton>
      )}
      {liste?.map((a) => (
        <div key={a.id} class="carte aventure-fiche">
          <div class="fiche-tete">
            <p class="aventure-titre fiche-tete-texte">
              <Ico n="aventure" /> {a.titre || 'Aventure sans titre'}
            </p>
            <PortraitDe famille="aventure" cibleId={a.id} nom={a.titre || 'Aventure'} petit />
          </div>
          <p class="contexte">
            {a.auteur ? `de ${a.auteur}` : 'auteur inconnu'}
            {a.niveau ? ` · niveau ${a.niveau}` : ''}
            {a.groupe ? ` · ${a.groupe}` : ''}
            {a.importeeLe ? ' · reçue' : ''}
            {enCours.has(a.id) ? ' · en cours' : ''}
          </p>
          {a.accroche && <p>{a.accroche}</p>}
          <div class="aventure-actions">
            <button class="choix" onClick={() => setVue({ type: 'depart', id: a.id })}>
              <Ico n="reprendre" /> Jouer
            </button>
            <button class="choix" onClick={() => setVue({ type: 'avertir', id: a.id })}>
              <Ico n="fiche" /> Lire en MJ
            </button>
            <button class="choix" onClick={() => setVue({ type: 'atelier', a })}>
              <Ico n="modifier" /> Modifier
            </button>
            <button class="choix" onClick={() => partager(a)}>
              <Ico n="partager" /> Partager
            </button>
            <button class="choix" onClick={() => setVue({ type: 'effacer', a })}>
              <Ico n="effacer" /> Effacer
            </button>
          </div>
        </div>
      ))}
      <Bouton discret onClick={onTermine}>
        Retour
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- partir

function Depart({ id, onDemarree, onAnnuler }: { id: string; onDemarree: (r: ResultatOuverture) => void; onAnnuler: () => void }) {
  const [a, setA] = useState<Aventure>();
  const [heros, setHeros] = useState<Heros[]>();
  const [choisis, setChoisis] = useState<string[]>([]);
  const [pretires, setPretires] = useState(false);
  const [deja, setDeja] = useState(0);
  const [erreur, setErreur] = useState('');
  const nav = useNavigation();
  useEffect(() => {
    (async () => {
      const av = await base.aventures.get(id);
      setA(av);
      const actifs = (await listerHeros(base)).filter((h) => h.actif);
      setHeros(actifs);
      setChoisis(actifs.map((h) => h.id));
      setPretires(!actifs.length && !!av?.pretires.length);
      setDeja((await quetesDeLAventure(base, id)).length);
    })();
    // Relu au retour de la Compagnie : un héros a pu y naître.
  }, [nav.jeton]);
  if (!a || !heros) return null;
  const pret = pretires ? a.pretires.length > 0 : choisis.length > 0;
  return (
    <Ecran titre={a.titre || 'Aventure'}>
      {a.accroche && <p>{a.accroche}</p>}
      <p class="contexte">
        {a.niveau ? `Niveau conseillé : ${a.niveau}. ` : ''}
        {a.groupe ? `Groupe : ${a.groupe}.` : ''}
      </p>
      {deja > 0 && <p class="contexte">Tu as déjà joué cette aventure {deja} fois : une nouvelle quête va commencer.</p>}

      <p class="champ-titre">Qui part ?</p>
      {a.pretires.length > 0 && (
        <div class="grille-choix">
          <button class={!pretires ? 'choix actif' : 'choix'} onClick={() => setPretires(false)}>
            Mes héros
          </button>
          <button class={pretires ? 'choix actif' : 'choix'} onClick={() => setPretires(true)}>
            Les prétirés
          </button>
        </div>
      )}
      {pretires ? (
        <>
          <p>{a.pretires.map((h) => h.nom).join(', ')}</p>
          <p class="contexte">Les prétirés rejoignent ta Compagnie, comme neufs.</p>
        </>
      ) : heros.length ? (
        <div class="grille-choix">
          {heros.map((h) => (
            <button
              key={h.id}
              class={choisis.includes(h.id) ? 'choix actif' : 'choix'}
              onClick={() => setChoisis(choisis.includes(h.id) ? choisis.filter((x) => x !== h.id) : [...choisis, h.id])}
            >
              {h.nom}
            </button>
          ))}
        </div>
      ) : (
        <div class="carte">
          <p>Personne pour partir : crée d’abord un héros dans la Compagnie.</p>
          <Bouton icone="ajouter" onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie', nouveauHeros: true })}>
            Créer un héros
          </Bouton>
        </div>
      )}
      {!pretires && heros.length > 0 && !choisis.length && <p class="contexte">Coche au moins un héros pour partir.</p>}
      {erreur && <p class="carte info">{erreur}</p>}
      <Bouton
        icone="reprendre"
        desactive={!pret}
        onClick={async () => {
          try {
            onDemarree(await demarrerAventure(base, a.id, pretires ? { pretires: true } : { herosIds: choisis }));
          } catch (e) {
            setErreur(e instanceof Error && e.message.includes('Clos') ? 'Une journée est en cours : clos-la d’abord au Crépuscule, puis reviens partir.' : String(e));
          }
        }}
      >
        Partir à l’aventure
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        Annuler
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- lire en MJ

const dispo = (a: Aventure, chapitreId?: string) =>
  chapitreId ? `dès « ${a.chapitres.find((c) => c.id === chapitreId)?.titre ?? '?'} »` : 'dès le début';
const ou = (a: Aventure, lieuId?: string) => (lieuId ? ` · à ${a.lieux.find((l) => l.id === lieuId)?.nom ?? '?'}` : '');

function LectureMj({ id, onTermine }: { id: string; onTermine: () => void }) {
  const [a, setA] = useState<Aventure>();
  useEffect(() => {
    base.aventures.get(id).then(setA);
  }, []);
  if (!a) return null;
  const Paragraphes = ({ t }: { t: string }) => (
    <>
      {t
        .split(/\n+/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </>
  );
  return (
    <Ecran titre={`MJ · ${a.titre || 'Aventure'}`} photo={<PortraitDe famille="aventure" cibleId={a.id} nom={a.titre || 'Aventure'} />}>
      <div class="carte">
        {a.auteur && <p class="contexte">de {a.auteur}</p>}
        {a.accroche && <p>{a.accroche}</p>}
        {a.introduction && (
          <>
            <p class="champ-titre">Introduction</p>
            <Paragraphes t={a.introduction} />
          </>
        )}
        {a.objectif && (
          <p>
            <strong>Objectif :</strong> {a.objectif}
          </p>
        )}
      </div>

      <h2>Chapitres</h2>
      {a.chapitres.map((c, i) => (
        <div key={c.id} class="carte mj-chapitre">
          <h3>
            {i + 1}. {c.titre || 'Sans titre'}
          </h3>
          <Paragraphes t={c.texte} />
          {c.objectif && (
            <p>
              <strong>Objectif :</strong> {c.objectif}
            </p>
          )}
          {c.notesMj && (
            <div class="mj-notes">
              <Paragraphes t={c.notesMj} />
            </div>
          )}
          {c.recompense && (c.recompense.xp || c.recompense.po) ? (
            <p class="contexte">
              Récompense : {[c.recompense.xp && `${c.recompense.xp} XP`, c.recompense.po && `${c.recompense.po} po`].filter(Boolean).join(', ')}
            </p>
          ) : null}
          {c.suites.length ? (
            <ul>
              {c.suites.map((s) => (
                <li key={s.id}>
                  {s.libelle || 'Suite'} → <strong>{a.chapitres.find((x) => x.id === s.vers)?.titre ?? '?'}</strong>
                  {s.declencheur && (
                    <span class="contexte">
                      {' '}
                      (tout seul : {NOMS_DECLENCHEURS[s.declencheur.sorte]} « {nomElement(a, s.declencheur)} »)
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p class="contexte">Fin de l’aventure.</p>
          )}
        </div>
      ))}

      {a.lieux.length > 0 && <h2>Lieux</h2>}
      {a.lieux.map((l) => (
        <div key={l.id} class="carte">
          <p>
            <strong>{l.nom}</strong> <span class="contexte">· {nomTypeLieu(l.type)} · {dispo(a, l.chapitreId)}</span>
          </p>
          <Paragraphes t={l.description} />
        </div>
      ))}
      {a.pnjs.length > 0 && <h2>PNJ</h2>}
      {a.pnjs.map((p) => (
        <div key={p.id} class="carte">
          <p>
            <strong>{p.nom}</strong>
            <span class="contexte">
              {p.role ? ` · ${p.role}` : ''} · {dispo(a, p.chapitreId)}
              {ou(a, p.lieuId)}
            </span>
          </p>
          <Paragraphes t={p.description} />
        </div>
      ))}
      {a.fils.length > 0 && <h2>Fils</h2>}
      {a.fils.map((f) => (
        <div key={f.id} class="carte">
          <p>
            <strong>{f.titre}</strong> <span class="contexte">· {nomNature(f.nature)} · s’ouvre {dispo(a, f.chapitreId)}</span>
          </p>
          {f.description && <Paragraphes t={f.description} />}
        </div>
      ))}
      {a.indices.length + a.tresors.length > 0 && <h2>Indices et trésors</h2>}
      {a.indices.map((i) => (
        <div key={i.id} class="carte">
          <p>
            <strong>{i.texte}</strong> <span class="contexte">· indice · {dispo(a, i.chapitreId)}{ou(a, i.lieuId)}</span>
          </p>
          {i.description && <Paragraphes t={i.description} />}
        </div>
      ))}
      {a.tresors.map((t) => (
        <div key={t.id} class="carte">
          <p>
            <strong>{nomTresor(t)}</strong> <span class="contexte">· trésor · {dispo(a, t.chapitreId)}{ou(a, t.lieuId)}</span>
          </p>
          {t.description && <Paragraphes t={t.description} />}
        </div>
      ))}
      {a.rencontres.length > 0 && <h2>Rencontres</h2>}
      {a.rencontres.map((r) => (
        <div key={r.id} class="carte">
          <p>
            <strong>{r.nom}</strong> <span class="contexte">· {dispo(a, r.chapitreId)}{ou(a, r.lieuId)}</span>
          </p>
          <p>{r.adversaires.map((x) => `${x.nombre} × ${x.nom}`).join(', ')}</p>
          <Paragraphes t={r.description} />
        </div>
      ))}
      {a.pretires.length > 0 && (
        <>
          <h2>Prétirés</h2>
          <p>{a.pretires.map((h) => h.nom).join(', ')}</p>
        </>
      )}
      <Bouton discret onClick={onTermine}>
        Retour
      </Bouton>
    </Ecran>
  );
}

export { elementPar };
