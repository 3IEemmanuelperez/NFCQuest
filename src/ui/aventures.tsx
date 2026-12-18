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
import { Bouton, Ecran, Gras } from './commun';
import { Ico } from './icones';
import { allerA, useNavigation } from './navigation';
import { PortraitDe } from './portrait';
import { t, tp } from '../i18n';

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
      setMessage(e instanceof AventureInvalide ? e.message : t('avs.illisible'));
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
      <Ecran titre={t('avs.lireMjQ')}>
        <div class="carte">
          <p>
            <Gras texte={t('avs.toutLire')} />
          </p>
          <p class="contexte">{t('avs.pourMj')}</p>
        </div>
        <Bouton onClick={() => setVue({ type: 'mj', id: vue.id })}>{t('avs.jeVeux')}</Bouton>
        <Bouton discret onClick={() => (mj ? onTermine() : setVue({ type: 'liste' }))}>
          {t('avs.surprise')}
        </Bouton>
      </Ecran>
    );
  }
  if (vue.type === 'mj') return <LectureMj id={vue.id} onTermine={() => (mj ? onTermine() : setVue({ type: 'liste' }))} />;
  if (vue.type === 'depart') return <Depart id={vue.id} onDemarree={onDemarree} onAnnuler={() => setVue({ type: 'liste' })} />;
  if (vue.type === 'recevoir') {
    const a = vue.f.aventure;
    return (
      <Ecran titre={t('avs.recevoirQ', { titre: a.titre })}>
        <div class="carte">
          <p class="contexte">{a.auteur ? t('avs.deAuteur', { auteur: a.auteur }) : t('avs.uneAventure')}</p>
          {a.accroche && <p>{a.accroche}</p>}
          <p class="contexte">
            {tp('avs.chapitres', a.chapitres.length)}
            {a.niveau ? t('avs.niveau', { niveau: a.niveau }) : ''}
            {a.groupe ? ` · ${a.groupe}` : ''}
            {a.pretires.length ? tp('avs.pretires', a.pretires.length) : ''}
            {a.cartes.length ? tp('avs.cartes', a.cartes.length) : ''}
          </p>
        </div>
        {vue.deja && <p>{t('avs.deja')}</p>}
        <Bouton
          icone="importer"
          onClick={async () => {
            await importerAventure(base, vue.f);
            setMessage(t('avs.rejoint', { titre: a.titre }));
            setVue({ type: 'liste' });
          }}
        >
          {t('avs.ajouterMes')}
        </Bouton>
        <Bouton discret onClick={() => setVue({ type: 'liste' })}>
          {t('commun.annuler')}
        </Bouton>
      </Ecran>
    );
  }
  if (vue.type === 'effacer') {
    return (
      <Ecran titre={t('avs.effacerQ', { titre: vue.a.titre || t('aventure.sansTitre') })}>
        <p>{t('avs.quitte')}</p>
        <p class="contexte">{t('avs.partageDabord')}</p>
        <Bouton
          icone="effacer"
          onClick={async () => {
            await effacerAventure(base, vue.a.id);
            setVue({ type: 'liste' });
          }}
        >
          {t('avs.effacer')}
        </Bouton>
        <Bouton discret onClick={() => setVue({ type: 'liste' })}>
          {t('commun.annuler')}
        </Bouton>
      </Ecran>
    );
  }

  return (
    <Ecran titre={t('avs.titre')}>
      <p>{t('avs.intro')}</p>
      {message && <p class="carte info">{message}</p>}
      <div class="rangee">
        <Bouton
          icone="noter"
          onClick={async () => {
            const a = await enregistrerAventure(base, nouvelleAventure());
            setVue({ type: 'atelier', a });
          }}
        >
          {t('avs.ecrire')}
        </Bouton>
        <Bouton discret icone="importer" onClick={() => choix.current?.click()}>
          {t('avs.recevoir')}
        </Bouton>
      </div>
      {/* Sans filtre : sur iPhone, une extension inconnue serait grisée dans Fichiers. Le contenu est vérifié. */}
      <input ref={choix} type="file" hidden onChange={lire} />

      {liste && liste.length === 0 && <p class="contexte">{t('avs.aucune')}</p>}
      {liste && !liste.some((a) => a.id === ID_EXEMPLE) && (
        <Bouton
          discret
          icone="aventure"
          onClick={async () => {
            const brut = (await import('../../data/aventure-exemple.json')).default;
            await importerAventure(base, lireFichierAventure(JSON.stringify(brut)));
            setMessage(t('avs.exemplePrete'));
            relire();
          }}
        >
          {t('avs.ajouterExemple')}
        </Bouton>
      )}
      {liste?.map((a) => (
        <div key={a.id} class="carte aventure-fiche">
          <div class="fiche-tete">
            <p class="aventure-titre fiche-tete-texte">
              <Ico n="aventure" /> {a.titre || t('avs.sansTitre')}
            </p>
            <PortraitDe famille="aventure" cibleId={a.id} nom={a.titre || t('avs.aventure')} petit />
          </div>
          <p class="contexte">
            {a.auteur ? t('avs.de', { auteur: a.auteur }) : t('avs.auteurInconnu')}
            {a.niveau ? t('avs.niveau', { niveau: a.niveau }) : ''}
            {a.groupe ? ` · ${a.groupe}` : ''}
            {a.importeeLe ? t('avs.recue') : ''}
            {enCours.has(a.id) ? t('avs.enCours') : ''}
          </p>
          {a.accroche && <p>{a.accroche}</p>}
          <div class="aventure-actions">
            <button class="choix" onClick={() => setVue({ type: 'depart', id: a.id })}>
              <Ico n="reprendre" /> {t('avs.jouer')}
            </button>
            <button class="choix" onClick={() => setVue({ type: 'avertir', id: a.id })}>
              <Ico n="fiche" /> {t('avs.lireMj')}
            </button>
            <button class="choix" onClick={() => setVue({ type: 'atelier', a })}>
              <Ico n="modifier" /> {t('avs.modifier')}
            </button>
            <button class="choix" onClick={() => partager(a)}>
              <Ico n="partager" /> {t('avs.partager')}
            </button>
            <button class="choix" onClick={() => setVue({ type: 'effacer', a })}>
              <Ico n="effacer" /> {t('avs.effacerCourt')}
            </button>
          </div>
        </div>
      ))}
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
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
    <Ecran titre={a.titre || t('avs.aventure')}>
      {a.accroche && <p>{a.accroche}</p>}
      <p class="contexte">
        {a.niveau ? t('avs.niveauConseille', { niveau: a.niveau }) : ''}
        {a.groupe ? t('avs.groupe', { groupe: a.groupe }) : ''}
      </p>
      {deja > 0 && <p class="contexte">{tp('avs.dejaJoue', deja)}</p>}

      <p class="champ-titre">{t('avs.quiPart')}</p>
      {a.pretires.length > 0 && (
        <div class="grille-choix">
          <button class={!pretires ? 'choix actif' : 'choix'} onClick={() => setPretires(false)}>
            {t('avs.mesHeros')}
          </button>
          <button class={pretires ? 'choix actif' : 'choix'} onClick={() => setPretires(true)}>
            {t('avs.lesPretires')}
          </button>
        </div>
      )}
      {pretires ? (
        <>
          <p>{a.pretires.map((h) => h.nom).join(', ')}</p>
          <p class="contexte">{t('avs.pretiresRejoignent')}</p>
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
          <p>{t('avs.personne')}</p>
          <Bouton icone="ajouter" onClick={() => allerA({ onglet: 'grimoire', haut: 'compagnie', nouveauHeros: true })}>
            {t('avs.creerHeros')}
          </Bouton>
        </div>
      )}
      {!pretires && heros.length > 0 && !choisis.length && <p class="contexte">{t('avs.cocher')}</p>}
      {erreur && <p class="carte info">{erreur}</p>}
      <Bouton
        icone="reprendre"
        desactive={!pret}
        onClick={async () => {
          try {
            onDemarree(await demarrerAventure(base, a.id, pretires ? { pretires: true } : { herosIds: choisis }));
          } catch (e) {
            setErreur(e instanceof Error && e.message === t('jeu.closDabord') ? t('avs.journeeEnCours') : String(e));
          }
        }}
      >
        {t('avs.partir')}
      </Bouton>
      <Bouton discret onClick={onAnnuler}>
        {t('commun.annuler')}
      </Bouton>
    </Ecran>
  );
}

// ---------------------------------------------------------------- lire en MJ

const dispo = (a: Aventure, chapitreId?: string) =>
  chapitreId ? t('avs.desChapitre', { titre: a.chapitres.find((c) => c.id === chapitreId)?.titre ?? '?' }) : t('atelier.desLeDebut');
const ou = (a: Aventure, lieuId?: string) => (lieuId ? t('avs.a', { lieu: a.lieux.find((l) => l.id === lieuId)?.nom ?? '?' }) : '');

function LectureMj({ id, onTermine }: { id: string; onTermine: () => void }) {
  const [a, setA] = useState<Aventure>();
  useEffect(() => {
    base.aventures.get(id).then(setA);
  }, []);
  if (!a) return null;
  const Paragraphes = ({ texte }: { texte: string }) => (
    <>
      {texte
        .split(/\n+/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </>
  );
  return (
    <Ecran titre={t('avs.mjTitre', { titre: a.titre || t('avs.aventure') })} photo={<PortraitDe famille="aventure" cibleId={a.id} nom={a.titre || t('avs.aventure')} />}>
      <div class="carte">
        {a.auteur && <p class="contexte">{t('avs.de', { auteur: a.auteur })}</p>}
        {a.accroche && <p>{a.accroche}</p>}
        {a.introduction && (
          <>
            <p class="champ-titre">{t('avs.introduction')}</p>
            <Paragraphes texte={a.introduction} />
          </>
        )}
        {a.objectif && (
          <p>
            <Gras texte={t('avs.objectif', { objectif: a.objectif })} />
          </p>
        )}
      </div>

      <h2>{t('avs.chapitresTitre')}</h2>
      {a.chapitres.map((c, i) => (
        <div key={c.id} class="carte mj-chapitre">
          <h3>
            {i + 1}. {c.titre || t('atelier.sansTitre')}
          </h3>
          <Paragraphes texte={c.texte} />
          {c.objectif && (
            <p>
              <Gras texte={t('avs.objectif', { objectif: c.objectif })} />
            </p>
          )}
          {c.notesMj && (
            <div class="mj-notes">
              <Paragraphes texte={c.notesMj} />
            </div>
          )}
          {c.recompense && (c.recompense.xp || c.recompense.po) ? (
            <p class="contexte">
              {t('avs.recompense', { quoi: [c.recompense.xp && t('avs.xp', { n: c.recompense.xp }), c.recompense.po && t('avs.po', { n: c.recompense.po })].filter(Boolean).join(', ') })}
            </p>
          ) : null}
          {c.suites.length ? (
            <ul>
              {c.suites.map((s) => (
                <li key={s.id}>
                  {s.libelle || t('avs.suite')} → <strong>{a.chapitres.find((x) => x.id === s.vers)?.titre ?? '?'}</strong>
                  {s.declencheur && (
                    <span class="contexte">
                      {t('avs.toutSeul', { decl: NOMS_DECLENCHEURS[s.declencheur.sorte], nom: nomElement(a, s.declencheur) })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p class="contexte">{t('avs.fin')}</p>
          )}
        </div>
      ))}

      {a.lieux.length > 0 && <h2>{t('avs.lieux')}</h2>}
      {a.lieux.map((l) => (
        <div key={l.id} class="carte">
          <p>
            <strong>{l.nom}</strong> <span class="contexte">· {nomTypeLieu(l.type)} · {dispo(a, l.chapitreId)}</span>
          </p>
          <Paragraphes texte={l.description} />
        </div>
      ))}
      {a.pnjs.length > 0 && <h2>{t('avs.pnj')}</h2>}
      {a.pnjs.map((p) => (
        <div key={p.id} class="carte">
          <p>
            <strong>{p.nom}</strong>
            <span class="contexte">
              {p.role ? ` · ${p.role}` : ''} · {dispo(a, p.chapitreId)}
              {ou(a, p.lieuId)}
            </span>
          </p>
          <Paragraphes texte={p.description} />
        </div>
      ))}
      {a.fils.length > 0 && <h2>{t('avs.fils')}</h2>}
      {a.fils.map((f) => (
        <div key={f.id} class="carte">
          <p>
            <strong>{f.titre}</strong> <span class="contexte">· {nomNature(f.nature)} · {t('avs.sOuvre', { quand: dispo(a, f.chapitreId) })}</span>
          </p>
          {f.description && <Paragraphes texte={f.description} />}
        </div>
      ))}
      {a.indices.length + a.tresors.length > 0 && <h2>{t('avs.indicesTresors')}</h2>}
      {a.indices.map((i) => (
        <div key={i.id} class="carte">
          <p>
            <strong>{i.texte}</strong> <span class="contexte">· {t('avs.indice')} · {dispo(a, i.chapitreId)}{ou(a, i.lieuId)}</span>
          </p>
          {i.description && <Paragraphes texte={i.description} />}
        </div>
      ))}
      {a.tresors.map((tr) => (
        <div key={tr.id} class="carte">
          <p>
            <strong>{nomTresor(tr)}</strong> <span class="contexte">· {t('avs.tresor')} · {dispo(a, tr.chapitreId)}{ou(a, tr.lieuId)}</span>
          </p>
          {tr.description && <Paragraphes texte={tr.description} />}
        </div>
      ))}
      {a.rencontres.length > 0 && <h2>{t('avs.rencontres')}</h2>}
      {a.rencontres.map((r) => (
        <div key={r.id} class="carte">
          <p>
            <strong>{r.nom}</strong> <span class="contexte">· {dispo(a, r.chapitreId)}{ou(a, r.lieuId)}</span>
          </p>
          <p>{r.adversaires.map((x) => `${x.nombre} × ${x.nom}`).join(', ')}</p>
          <Paragraphes texte={r.description} />
        </div>
      ))}
      {a.pretires.length > 0 && (
        <>
          <h2>{t('avs.pretiresTitre')}</h2>
          <p>{a.pretires.map((h) => h.nom).join(', ')}</p>
        </>
      )}
      <Bouton discret onClick={onTermine}>
        {t('commun.retour')}
      </Bouton>
    </Ecran>
  );
}

export { elementPar };
