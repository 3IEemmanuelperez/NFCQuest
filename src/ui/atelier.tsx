// L'Atelier : écrire une Aventure. Tout s'enregistre au fil de la frappe.
import { ChoixVoyageChapitre } from './voyagesEtoiles';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  enregistrerAventure,
  NOMS_DECLENCHEURS,
  nomElement,
  nomTresor,
  nouvelIdCourt,
  verifierAventure,
  type Aventure,
  type CartePreparee,
  type Chapitre,
  type Declencheur,
  type SorteDeclencheur,
  type SorteElement,
} from '../domaine/aventure';
import { listerCartes, lireImage, type Carte } from '../domaine/cartes';
import { listerHeros } from '../domaine/compagnie';
import type { Creature } from '../domaine/bestiaire';
import { NATURES, nomNature, type NatureFil } from '../domaine/fils';
import { genreValide, GENRES, nomGenre } from '../domaine/genre';
import type { Heros } from '../domaine/heros';
import { nomTypeLieu, TYPES_LIEU, type TypeLieu } from '../domaine/lieux';
import { completerAventure } from '../domaine/partageAventure';
import { ATTITUDES, nomAttitude, nomPeuple, PEUPLES, type Attitude, type Peuple } from '../domaine/pnj';
import { nomSorte, SORTES, type SorteObjet } from '../domaine/trouvailles';
import { chargerBestiaireComplet } from '../domaine/univers';
import { base } from '../donnees/base';
import { Bouton, Ecran } from './commun';
import { Ico } from './icones';
import { t, tp } from '../i18n';

type Onglet = 'presentation' | 'chapitres' | 'carnets' | 'extras' | 'verifier';
const ONGLETS: Onglet[] = ['presentation', 'chapitres', 'carnets', 'extras', 'verifier'];

const CARNETS: SorteElement[] = ['lieux', 'pnjs', 'fils', 'indices', 'tresors', 'rencontres'];

/** Pose une valeur ; vide ou absente, la clé disparaît (rien d'inutile dans le fichier). */
function poser<T extends object>(o: T, k: keyof T, v: unknown): T {
  const n = { ...o } as Record<string, unknown>;
  if (v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v))) delete n[k as string];
  else n[k as string] = v;
  return n as T;
}

// ---------------------------------------------------------------- champs

function Champ({ titre, valeur, onChange, multi, aide, placeholder }: { titre: string; valeur: string; onChange: (v: string) => void; multi?: boolean; aide?: string; placeholder?: string }) {
  return (
    <label class="atelier-champ">
      <span class="champ-titre">{titre}</span>
      {aide && <span class="contexte">{aide}</span>}
      {multi ? (
        <textarea class="saisie" rows={4} value={valeur} placeholder={placeholder} onInput={(e) => onChange((e.target as HTMLTextAreaElement).value)} />
      ) : (
        <input class="saisie" value={valeur} placeholder={placeholder} onInput={(e) => onChange((e.target as HTMLInputElement).value)} />
      )}
    </label>
  );
}

function Nombre({ titre, valeur, onChange }: { titre: string; valeur: number | undefined; onChange: (v: number | undefined) => void }) {
  return (
    <label class="atelier-champ court">
      <span class="champ-titre">{titre}</span>
      <input
        class="saisie nombre"
        type="number"
        inputMode="numeric"
        min="0"
        value={valeur ?? ''}
        onInput={(e) => {
          const t = (e.target as HTMLInputElement).value;
          onChange(t === '' ? undefined : Math.max(0, Math.round(Number(t))));
        }}
      />
    </label>
  );
}

function Liste<V extends string>({ titre, valeur, options, onChange, vide }: { titre: string; valeur: V | undefined; options: [V, string][]; onChange: (v: V | undefined) => void; vide?: string }) {
  return (
    <label class="atelier-champ">
      <span class="champ-titre">{titre}</span>
      <select class="saisie" value={valeur ?? ''} onChange={(e) => onChange(((e.target as HTMLSelectElement).value || undefined) as V | undefined)}>
        {vide !== undefined && <option value="">{vide}</option>}
        {options.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------- l'atelier

export function Atelier({ initiale, onFini }: { initiale: Aventure; onFini: () => void }) {
  const [a, setA] = useState(initiale);
  const [onglet, setOnglet] = useState<Onglet>('presentation');
  const [etat, setEtat] = useState<'enregistre' | 'en-cours'>('enregistre');
  const minuteur = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dernier = useRef(initiale);

  const enregistrer = async (x: Aventure) => {
    await enregistrerAventure(base, await completerAventure(base, x));
    setEtat('enregistre');
  };
  const maj = (f: (x: Aventure) => Aventure) =>
    setA((prev) => {
      const n = f(prev);
      dernier.current = n;
      setEtat('en-cours');
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => void enregistrer(n), 500);
      return n;
    });
  // En quittant l'écran, rien ne se perd.
  useEffect(
    () => () => {
      clearTimeout(minuteur.current);
      void enregistrer(dernier.current);
    },
    [],
  );

  return (
    <Ecran titre={a.titre.trim() || t('atelier.nouvelle')}>
      <div class="onglets-haut atelier-onglets" role="tablist">
        {ONGLETS.map((o) => (
          <button key={o} role="tab" aria-selected={onglet === o} class={onglet === o ? 'choix actif' : 'choix'} onClick={() => setOnglet(o)}>
            {t(`atelier.onglet.${o}`)}
          </button>
        ))}
      </div>
      <p class="contexte atelier-etat">{etat === 'enregistre' ? t('atelier.enregistre') : t('atelier.enCours')}</p>

      {onglet === 'presentation' && <Presentation a={a} maj={maj} />}
      {onglet === 'chapitres' && <Chapitres a={a} maj={maj} />}
      {onglet === 'carnets' && <Carnets a={a} maj={maj} />}
      {onglet === 'extras' && <Extras a={a} maj={maj} />}
      {onglet === 'verifier' && <Verifier a={a} />}

      <Bouton
        icone="valider"
        onClick={async () => {
          clearTimeout(minuteur.current);
          await enregistrer(dernier.current);
          onFini();
        }}
      >
        {t('atelier.termine')}
      </Bouton>
    </Ecran>
  );
}

type Maj = (f: (x: Aventure) => Aventure) => void;

function Presentation({ a, maj }: { a: Aventure; maj: Maj }) {
  const champ = (k: 'titre' | 'auteur' | 'accroche' | 'introduction' | 'objectif') => (v: string) => maj((x) => ({ ...x, [k]: v }));
  return (
    <>
      <Champ titre={t('atelier.titre')} valeur={a.titre} onChange={champ('titre')} placeholder={t('atelier.exempleTitre')} />
      <Champ titre={t('atelier.auteur')} valeur={a.auteur} onChange={champ('auteur')} />
      <Champ titre={t('atelier.accroche')} aide={t('atelier.accrocheAide')} multi valeur={a.accroche} onChange={champ('accroche')} />
      <div class="rangee">
        <Champ titre={t('atelier.niveau')} valeur={a.niveau ?? ''} onChange={(v) => maj((x) => poser(x, 'niveau', v))} placeholder={t('atelier.exempleNiveau')} />
        <Champ titre={t('atelier.groupe')} valeur={a.groupe ?? ''} onChange={(v) => maj((x) => poser(x, 'groupe', v))} placeholder={t('atelier.exempleGroupe')} />
      </div>
      <Champ titre={t('atelier.introduction')} aide={t('atelier.introductionAide')} multi valeur={a.introduction} onChange={champ('introduction')} />
      <Champ titre={t('atelier.objectifQuete')} valeur={a.objectif} onChange={champ('objectif')} />
    </>
  );
}

// ---------------------------------------------------------------- chapitres

/** Tous les éléments qui peuvent déclencher une suite, pour la liste. */
function optionsDeclencheurs(a: Aventure): [string, string][] {
  const groupes: [SorteDeclencheur, { id: string }[]][] = [
    ['lieu', a.lieux],
    ['pnj', a.pnjs],
    ['indice', a.indices],
    ['tresor', a.tresors],
    ['rencontre', a.rencontres],
  ];
  return groupes.flatMap(([sorte, els]) => els.map((e) => [`${sorte}:${e.id}`, t('atelier.declencheur', { nature: NOMS_DECLENCHEURS[sorte], nom: nomElement(a, { sorte, id: e.id }) })] as [string, string]));
}

function Chapitres({ a, maj }: { a: Aventure; maj: Maj }) {
  const [ouvert, setOuvert] = useState<string>();
  const c = a.chapitres.find((x) => x.id === ouvert);
  if (c) return <EditeurChapitre a={a} c={c} maj={maj} onFermer={() => setOuvert(undefined)} />;
  return (
    <>
      <p class="contexte">{t('atelier.chapitresAide')}</p>
      {a.chapitres.map((x, i) => (
        <button key={x.id} class="proposition" onClick={() => setOuvert(x.id)}>
          <span class="proposition-titre">
            {i + 1}. {x.titre || t('atelier.sansTitre')}
          </span>
          <span class="proposition-texte">
            {x.suites.length
              ? `→ ${x.suites.map((s) => a.chapitres.find((y) => y.id === s.vers)?.titre || '?').join(' / ')}`
              : t('atelier.fin')}
          </span>
        </button>
      ))}
      <Bouton
        icone="ajouter"
        onClick={() => {
          const id = nouvelIdCourt();
          maj((x) => ({ ...x, chapitres: [...x.chapitres, { id, titre: t('atelier.chapitreN', { n: x.chapitres.length + 1 }), texte: '', objectif: '', suites: [] }] }));
          setOuvert(id);
        }}
      >
        {t('atelier.ajouterChapitre')}
      </Bouton>
    </>
  );
}

function EditeurChapitre({ a, c, maj, onFermer }: { a: Aventure; c: Chapitre; maj: Maj; onFermer: () => void }) {
  const majC = (f: (c: Chapitre) => Chapitre) => maj((x) => ({ ...x, chapitres: x.chapitres.map((y) => (y.id === c.id ? f(y) : y)) }));
  const premier = a.chapitres[0]?.id === c.id;
  const decl = optionsDeclencheurs(a);
  return (
    <div class="atelier-editeur">
      <button class="lien-discret" onClick={onFermer}>
        <Ico n="retour" /> {t('atelier.tousChapitres')}
      </button>
      <Champ titre={t('atelier.titreChapitre')} valeur={c.titre} onChange={(v) => majC((y) => ({ ...y, titre: v }))} />
      <Champ titre={t('atelier.ceQuiSePasse')} aide={t('atelier.ceQuiSePasseAide')} multi valeur={c.texte} onChange={(v) => majC((y) => ({ ...y, texte: v }))} />
      <Champ titre={t('atelier.objectif')} valeur={c.objectif} onChange={(v) => majC((y) => ({ ...y, objectif: v }))} />
      <Champ titre={t('atelier.notesMj')} aide={t('atelier.notesMjAide')} multi valeur={c.notesMj ?? ''} onChange={(v) => majC((y) => poser(y, 'notesMj', v))} />
      <div class="rangee">
        <Nombre titre={t('atelier.recompenseXp')} valeur={c.recompense?.xp} onChange={(v) => majC((y) => ({ ...y, recompense: poser(y.recompense ?? {}, 'xp', v) }))} />
        <Nombre titre={t('atelier.recompensePo')} valeur={c.recompense?.po} onChange={(v) => majC((y) => ({ ...y, recompense: poser(y.recompense ?? {}, 'po', v) }))} />
      </div>

      {/* 6.42 : le voyage du chapitre, tiré d'un voyage étoilé. */}
      <ChoixVoyageChapitre
        {...(c.voyage ? { valeur: c.voyage } : {})}
        onChange={(v) =>
          majC((y) => {
            const { voyage: _, ...reste } = y;
            return v ? { ...reste, voyage: v } : reste;
          })
        }
      />

      <h3>{t('atelier.suites')}</h3>
      {c.suites.length === 0 && <p class="contexte">{t('atelier.aucuneSuite')}</p>}
      {c.suites.map((s) => {
        const majS = (f: (s: Chapitre['suites'][number]) => Chapitre['suites'][number]) =>
          majC((y) => ({ ...y, suites: y.suites.map((z) => (z.id === s.id ? f(z) : z)) }));
        return (
          <div key={s.id} class="carte atelier-suite">
            <Champ titre={t('atelier.quand')} valeur={s.libelle} placeholder={t('atelier.exempleQuand')} onChange={(v) => majS((z) => ({ ...z, libelle: v }))} />
            <Liste
              titre={t('atelier.onPasse')}
              valeur={s.vers}
              options={a.chapitres.filter((y) => y.id !== c.id).map((y) => [y.id, y.titre || t('atelier.sansTitre')] as [string, string])}
              onChange={(v) => v && majS((z) => ({ ...z, vers: v }))}
            />
            <Liste
              titre={t('atelier.toutSeul')}
              valeur={s.declencheur ? `${s.declencheur.sorte}:${s.declencheur.id}` : undefined}
              options={decl}
              vide={t('atelier.nonJoueur')}
              onChange={(v) => {
                const [sorte, id] = (v ?? '').split(':');
                majS((z) => poser(z, 'declencheur', v ? ({ sorte: sorte as SorteDeclencheur, id: id! } satisfies Declencheur) : undefined));
              }}
            />
            <Bouton discret icone="effacer" onClick={() => majC((y) => ({ ...y, suites: y.suites.filter((z) => z.id !== s.id) }))}>
              {t('atelier.retirerSuite')}
            </Bouton>
          </div>
        );
      })}
      <Bouton
        icone="ajouter"
        desactive={a.chapitres.length < 2}
        onClick={() => {
          const vers = a.chapitres.find((y) => y.id !== c.id)!.id;
          majC((y) => ({ ...y, suites: [...y.suites, { id: nouvelIdCourt(), vers, libelle: '' }] }));
        }}
      >
        {t('atelier.ajouterSuite')}
      </Bouton>
      {a.chapitres.length < 2 && <p class="contexte">{t('atelier.autreChapitre')}</p>}

      {!premier && (
        <>
          <Bouton discret onClick={() => maj((x) => ({ ...x, chapitres: [c, ...x.chapitres.filter((y) => y.id !== c.id)] }))}>
            {t('atelier.depart')}
          </Bouton>
          <Bouton
            discret
            icone="effacer"
            onClick={() => {
              maj((x) => ({
                ...x,
                chapitres: x.chapitres.filter((y) => y.id !== c.id).map((y) => ({ ...y, suites: y.suites.filter((s) => s.vers !== c.id) })),
                ...Object.fromEntries(
                  CARNETS.map((k) => [k, (x[k] as { chapitreId?: string }[]).map((e) => (e.chapitreId === c.id ? poser(e, 'chapitreId', undefined) : e))]),
                ),
              }));
              onFermer();
            }}
          >
            {t('atelier.effacerChapitre')}
          </Bouton>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- carnets

function nomDansListe(sorte: SorteElement, e: Record<string, unknown>): string {
  if (sorte === 'tresors') return nomTresor(e as never);
  if (sorte === 'indices') return (e.texte as string) || t('atelier.indiceSansTexte');
  if (sorte === 'fils') return (e.titre as string) || t('atelier.filSansTitre');
  return (e.nom as string) || t('compagnie.sansNom');
}

function nouvelElement(sorte: SorteElement): { id: string } & Record<string, unknown> {
  const id = nouvelIdCourt();
  switch (sorte) {
    case 'lieux':
      return { id, nom: '', type: 'village', eau: true, description: '' };
    case 'pnjs':
      return { id, nom: '', description: '' };
    case 'fils':
      return { id, titre: '', nature: 'mystere' };
    case 'indices':
      return { id, texte: '' };
    case 'tresors':
      return { id, nom: '', sorte: 'equipement', quantite: 1 };
    case 'rencontres':
      return { id, nom: '', description: '', adversaires: [] };
  }
}

function Carnets({ a, maj }: { a: Aventure; maj: Maj }) {
  const [sorte, setSorte] = useState<SorteElement>('lieux');
  const [ouvert, setOuvert] = useState<string>();
  const liste = a[sorte] as unknown as ({ id: string; chapitreId?: string } & Record<string, unknown>)[];
  const el = liste.find((e) => e.id === ouvert);
  const majEl = (f: (e: Record<string, unknown>) => Record<string, unknown>) =>
    maj((x) => ({ ...x, [sorte]: (x[sorte] as { id: string }[]).map((e) => (e.id === ouvert ? f(e as Record<string, unknown>) : e)) }));

  if (el) {
    return (
      <div class="atelier-editeur">
        <button class="lien-discret" onClick={() => setOuvert(undefined)}>
          <Ico n="retour" /> {t('atelier.retourListe')}
        </button>
        <EditeurElement a={a} sorte={sorte} e={el} maj={majEl} />
        <Liste
          titre={t('atelier.disponible')}
          valeur={el.chapitreId}
          options={a.chapitres.map((c, i) => [c.id, t('atelier.aPartirChapitre', { n: i + 1, titre: c.titre || t('aventure.sansTitre') })] as [string, string])}
          vide={t('atelier.desLeDebut')}
          onChange={(v) => majEl((e) => poser(e, 'chapitreId', v))}
        />
        <p class="contexte">{sorte === 'fils' ? t('atelier.filSOuvre') : t('atelier.avant')}</p>
        <Bouton
          discret
          icone="effacer"
          onClick={() => {
            maj((x) => ({ ...x, [sorte]: (x[sorte] as { id: string }[]).filter((e) => e.id !== el.id) }));
            setOuvert(undefined);
          }}
        >
          {t('atelier.effacer')}
        </Bouton>
      </div>
    );
  }
  return (
    <>
      <div class="grille-choix trois">
        {CARNETS.map((k) => (
          <button key={k} class={sorte === k ? 'choix actif' : 'choix'} onClick={() => setSorte(k)}>
            {t(`atelier.carnet.${k}`)} ({(a[k] as unknown[]).length})
          </button>
        ))}
      </div>
      {liste.map((e) => (
        <button key={e.id} class="proposition" onClick={() => setOuvert(e.id)}>
          <span class="proposition-titre">{nomDansListe(sorte, e)}</span>
          <span class="proposition-texte">
            {e.chapitreId ? t('atelier.aPartirDe', { titre: a.chapitres.find((c) => c.id === e.chapitreId)?.titre ?? '?' }) : t('atelier.desLeDebut')}
          </span>
        </button>
      ))}
      <Bouton
        icone="ajouter"
        onClick={() => {
          const n = nouvelElement(sorte);
          maj((x) => ({ ...x, [sorte]: [...(x[sorte] as unknown[]), n] }));
          setOuvert(n.id);
        }}
      >
        {t('atelier.ajouter')}
      </Bouton>
    </>
  );
}

function EditeurElement({ a, sorte, e, maj }: { a: Aventure; sorte: SorteElement; e: Record<string, unknown>; maj: (f: (e: Record<string, unknown>) => Record<string, unknown>) => void }) {
  const val = (k: string) => (e[k] as string | undefined) ?? '';
  const mettre = (k: string) => (v: unknown) => maj((x) => poser(x, k, v));
  const lieux = a.lieux.map((l) => [l.id, l.nom || t('atelier.lieuSansNom')] as [string, string]);
  const ouChamp = (
    <Liste titre={t('atelier.ou')} valeur={e.lieuId as string | undefined} options={lieux} vide={t('atelier.nimporteOu')} onChange={mettre('lieuId')} />
  );
  switch (sorte) {
    case 'lieux':
      return (
        <>
          <Champ titre={t('atelier.nom')} valeur={val('nom')} onChange={mettre('nom')} />
          <Liste titre={t('atelier.type')} valeur={e.type as TypeLieu} options={TYPES_LIEU.map((x) => [x, nomTypeLieu(x)])} onChange={(v) => v && mettre('type')(v)} />
          <label class="case">
            <input type="checkbox" checked={!!e.eau} onChange={(ev) => maj((x) => ({ ...x, eau: (ev.target as HTMLInputElement).checked }))} /> {t('atelier.eau')}
          </label>
          <Champ titre={t('atelier.description')} aide={t('atelier.descLieu')} multi valeur={val('description')} onChange={(v) => maj((x) => ({ ...x, description: v }))} />
        </>
      );
    case 'pnjs':
      return (
        <>
          <Champ titre={t('atelier.nom')} valeur={val('nom')} onChange={mettre('nom')} />
          <Champ titre={t('atelier.role')} valeur={val('role')} placeholder={t('atelier.exempleRole')} onChange={mettre('role')} />
          <Liste titre={t('genre.titre')} valeur={genreValide(e.genre)} options={GENRES.map((g) => [g, nomGenre(g)])} vide={nomGenre(undefined)} onChange={mettre('genre')} />
          <Liste titre={t('atelier.peuple')} valeur={e.peuple as Peuple | undefined} options={PEUPLES.map((p) => [p, nomPeuple(p, genreValide(e.genre))])} vide="—" onChange={mettre('peuple')} />
          <Liste titre={t('atelier.attitude')} valeur={e.attitude as Attitude | undefined} options={ATTITUDES.map((x) => [x, nomAttitude(x)])} vide="—" onChange={mettre('attitude')} />
          <Champ titre={t('atelier.trait')} valeur={val('trait')} onChange={mettre('trait')} />
          <Champ titre={t('atelier.envie')} valeur={val('envie')} onChange={mettre('envie')} />
          {ouChamp}
          <Champ titre={t('atelier.description')} aide={t('atelier.descPnj')} multi valeur={val('description')} onChange={(v) => maj((x) => ({ ...x, description: v }))} />
        </>
      );
    case 'fils':
      return (
        <>
          <Champ titre={t('atelier.titre')} valeur={val('titre')} onChange={(v) => maj((x) => ({ ...x, titre: v }))} />
          <Liste titre={t('atelier.nature')} valeur={e.nature as NatureFil} options={NATURES.map((n) => [n, nomNature(n)])} onChange={(v) => v && mettre('nature')(v)} />
          <Nombre titre={t('atelier.horloge')} valeur={e.horloge as number | undefined} onChange={(v) => mettre('horloge')(v || undefined)} />
          <Champ titre={t('atelier.description')} aide={t('atelier.descFil')} multi valeur={val('description')} onChange={mettre('description')} />
        </>
      );
    case 'indices':
      return (
        <>
          <Champ titre={t('atelier.lIndice')} valeur={val('texte')} placeholder={t('atelier.exempleIndice')} onChange={(v) => maj((x) => ({ ...x, texte: v }))} />
          {ouChamp}
          <Champ titre={t('atelier.revele')} aide={t('atelier.descTrouve')} multi valeur={val('description')} onChange={mettre('description')} />
        </>
      );
    case 'tresors': {
      const pieces = (e.pieces as { po: number; pa: number; pc: number } | undefined) ?? { po: 0, pa: 0, pc: 0 };
      const majPieces = (k: 'po' | 'pa' | 'pc') => (v: number | undefined) => {
        const p = { ...pieces, [k]: v ?? 0 };
        maj((x) => poser(x, 'pieces', p.po || p.pa || p.pc ? p : undefined));
      };
      return (
        <>
          <Champ titre={t('atelier.objet')} aide={t('atelier.objetAide')} valeur={val('nom')} onChange={(v) => maj((x) => ({ ...x, nom: v }))} />
          <Liste titre={t('atelier.sorte')} valeur={e.sorte as SorteObjet} options={SORTES.map((s) => [s, nomSorte(s)])} onChange={(v) => v && mettre('sorte')(v)} />
          <div class="rangee">
            <Nombre titre={t('atelier.quantite')} valeur={e.quantite as number} onChange={(v) => maj((x) => ({ ...x, quantite: Math.max(1, v ?? 1) }))} />
            <Nombre titre={t('atelier.valeur')} valeur={e.valeurPo as number | undefined} onChange={mettre('valeurPo')} />
          </div>
          <div class="rangee">
            <Nombre titre={t('atelier.po')} valeur={pieces.po || undefined} onChange={majPieces('po')} />
            <Nombre titre={t('atelier.pa')} valeur={pieces.pa || undefined} onChange={majPieces('pa')} />
            <Nombre titre={t('atelier.pc')} valeur={pieces.pc || undefined} onChange={majPieces('pc')} />
          </div>
          {ouChamp}
          <Champ titre={t('atelier.description')} aide={t('atelier.descTrouve')} multi valeur={val('description')} onChange={mettre('description')} />
        </>
      );
    }
    case 'rencontres':
      return (
        <>
          <Champ titre={t('atelier.nom')} valeur={val('nom')} placeholder={t('atelier.exempleRencontre')} onChange={(v) => maj((x) => ({ ...x, nom: v }))} />
          <Adversaires e={e} maj={maj} />
          {ouChamp}
          <Champ titre={t('atelier.description')} aide={t('atelier.descRencontre')} multi valeur={val('description')} onChange={(v) => maj((x) => ({ ...x, description: v }))} />
        </>
      );
  }
}

function Adversaires({ e, maj }: { e: Record<string, unknown>; maj: (f: (e: Record<string, unknown>) => Record<string, unknown>) => void }) {
  const liste = (e.adversaires as { creatureId: string; nom: string; nombre: number }[]) ?? [];
  const [creatures, setCreatures] = useState<Creature[]>([]);
  const [cherche, setCherche] = useState('');
  useEffect(() => {
    chargerBestiaireComplet(base).then((b) => setCreatures(b.creatures));
  }, []);
  const poserListe = (l: typeof liste) => maj((x) => ({ ...x, adversaires: l }));
  const cle = cherche.trim().toLowerCase();
  const trouvees = cle ? creatures.filter((c) => c.nom.toLowerCase().includes(cle)).slice(0, 8) : [];
  return (
    <div class="atelier-champ">
      <span class="champ-titre">{t('atelier.adversaires')}</span>
      {liste.map((x, i) => (
        <div key={x.creatureId} class="aventure-ligne">
          <span>{x.nom}</span>
          <span class="compteur">
            <button class="choix" aria-label={t('combat.unDeMoins')} onClick={() => poserListe(x.nombre > 1 ? liste.map((y, j) => (j === i ? { ...y, nombre: y.nombre - 1 } : y)) : liste.filter((_, j) => j !== i))}>
              −
            </button>
            <strong>{x.nombre}</strong>
            <button class="choix" aria-label={t('combat.unDePlus')} onClick={() => poserListe(liste.map((y, j) => (j === i ? { ...y, nombre: y.nombre + 1 } : y)))}>
              +
            </button>
          </span>
        </div>
      ))}
      <input class="saisie" placeholder={t('atelier.chercherCreature')} value={cherche} onInput={(ev) => setCherche((ev.target as HTMLInputElement).value)} />
      {trouvees.map((c) => (
        <button
          key={c.id}
          class="choix"
          onClick={() => {
            if (!liste.some((x) => x.creatureId === c.id)) poserListe([...liste, { creatureId: c.id, nom: c.nom, nombre: 1 }]);
            setCherche('');
          }}
        >
          {c.nom} <span class="contexte">{t('crea.fp', { fp: c.fp })}</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- extras : cartes et prétirés

const versBase64 = (b: ArrayBuffer) => {
  const o = new Uint8Array(b);
  let s = '';
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(s);
};

function Extras({ a, maj }: { a: Aventure; maj: Maj }) {
  const [heros, setHeros] = useState<Heros[]>([]);
  const [cartes, setCartes] = useState<Carte[]>([]);
  const [placer, setPlacer] = useState<string>();
  useEffect(() => {
    listerHeros(base).then(setHeros);
    listerCartes(base).then(setCartes);
  }, []);
  const carte = a.cartes.find((c) => c.id === placer);
  if (carte) return <Epingles a={a} c={carte} maj={maj} onFermer={() => setPlacer(undefined)} />;
  const nbCreatures = a.creatures.length;
  return (
    <>
      <h3>{t('atelier.pretires')}</h3>
      <p class="contexte">{t('atelier.pretiresAide')}</p>
      {heros.length === 0 && <p class="contexte">{t('atelier.compagnieVide')}</p>}
      <div class="grille-choix">
        {heros.map((h) => {
          const pris = a.pretires.some((p) => p.id === h.id);
          return (
            <button
              key={h.id}
              class={pris ? 'choix actif' : 'choix'}
              onClick={() => maj((x) => ({ ...x, pretires: pris ? x.pretires.filter((p) => p.id !== h.id) : [...x.pretires, h] }))}
            >
              {h.nom}
            </button>
          );
        })}
      </div>

      <h3>{t('atelier.cartes')}</h3>
      <p class="contexte">{t('atelier.cartesAide')}</p>
      {a.cartes.map((c) => (
        <div key={c.id} class="aventure-ligne">
          <span>
            <strong>{c.nom}</strong>
            <span class="contexte">{tp('atelier.epingles', Object.keys(c.epingles).length)}</span>
          </span>
          <span>
            <button class="choix" onClick={() => setPlacer(c.id)}>
              {t('atelier.epingler')}
            </button>
            <button class="choix" aria-label={t('atelier.retirer', { nom: c.nom })} onClick={() => maj((x) => ({ ...x, cartes: x.cartes.filter((y) => y.id !== c.id) }))}>
              <Ico n="effacer" />
            </button>
          </span>
        </div>
      ))}
      {cartes.filter((c) => !a.cartes.some((x) => x.nom === c.nom)).length > 0 && <p class="champ-titre">{t('atelier.ajouterCarte')}</p>}
      <div class="grille-choix">
        {cartes
          .filter((c) => !a.cartes.some((x) => x.nom === c.nom))
          .map((c) => (
            <button
              key={c.id}
              class="choix"
              onClick={async () => {
                const img = await lireImage(base, c.id);
                if (!img) return;
                const prete: CartePreparee = { id: nouvelIdCourt(), nom: c.nom, type: img.type, base64: versBase64(img.donnees), largeur: c.largeur, hauteur: c.hauteur, epingles: {} };
                maj((x) => ({ ...x, cartes: [...x.cartes, prete] }));
              }}
            >
              {c.nom}
            </button>
          ))}
      </div>
      {cartes.length === 0 && a.cartes.length === 0 && <p class="contexte">{t('atelier.aucuneCarte')}</p>}

      <h3>{t('atelier.creatures')}</h3>
      <p class="contexte">{nbCreatures ? tp('atelier.creaturesMaison', nbCreatures) : t('atelier.creaturesAide')}
      </p>
    </>
  );
}

function Epingles({ a, c, maj, onFermer }: { a: Aventure; c: CartePreparee; maj: Maj; onFermer: () => void }) {
  const [lieu, setLieu] = useState<string | undefined>(a.lieux[0]?.id);
  const poserEpingle = (ev: MouseEvent) => {
    if (!lieu) return;
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const p = { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) };
    maj((x) => ({ ...x, cartes: x.cartes.map((y) => (y.id === c.id ? { ...y, epingles: { ...y.epingles, [lieu]: p } } : y)) }));
  };
  return (
    <div class="atelier-editeur">
      <button class="lien-discret" onClick={onFermer}>
        <Ico n="retour" /> {t('atelier.extras')}
      </button>
      <h3>{c.nom}</h3>
      {a.lieux.length === 0 ? (
        <p class="contexte">{t('atelier.lieuxDabord')}</p>
      ) : (
        <>
          <p class="contexte">{t('atelier.choisisLieu')}</p>
          <div class="grille-choix">
            {a.lieux.map((l) => (
              <button key={l.id} class={lieu === l.id ? 'choix actif' : 'choix'} onClick={() => setLieu(l.id)}>
                {c.epingles[l.id] ? '⌖ ' : ''}
                {l.nom || t('atelier.lieuSansNom')}
              </button>
            ))}
          </div>
        </>
      )}
      <div class="atelier-carte" onClick={poserEpingle}>
        <img src={`data:${c.type};base64,${c.base64}`} alt={c.nom} />
        {a.lieux.map((l) => {
          const p = c.epingles[l.id];
          return p ? (
            <span key={l.id} class={l.id === lieu ? 'atelier-epingle actif' : 'atelier-epingle'} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} title={l.nom}>
              ⌖
            </span>
          ) : null;
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- vérifier

function Verifier({ a }: { a: Aventure }) {
  const avis = verifierAventure(a);
  return (
    <>
      {avis.length === 0 ? (
        <p class="carte info">{t('atelier.tientDebout')}</p>
      ) : (
        <>
          <p>{t('atelier.aRegarder')}</p>
          <ul>
            {avis.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      <p class="contexte">
        {t('atelier.bilan', {
          c: tp('atelier.chapitres', a.chapitres.length),
          l: a.lieux.length,
          p: a.pnjs.length,
          f: a.fils.length,
          i: a.indices.length,
          t: a.tresors.length,
          r: a.rencontres.length,
        })}
      </p>
      <p class="contexte">{t('atelier.lireMj')}</p>
    </>
  );
}
