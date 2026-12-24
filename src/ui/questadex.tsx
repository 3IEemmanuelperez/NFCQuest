// Le Questadex : la collection de Questaria (Grimoire). Les créatures, numérotées univers par
// univers, vues ou en silhouette ; puis un album par famille de photos. Toucher une créature
// ouvre sa fiche (où l'on peut aussi poser son portrait).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CATEGORIES, type Bestiaire, type Categorie, type Creature } from '../domaine/bestiaire';
import { avecImage, FAMILLES, lireImage, type Famille } from '../domaine/images';
import { compter, numero, numeroter, parFamille, chargerPhotos, type Entree, type Photo } from '../domaine/questadex';
import { chargerBestiaireComplet, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { FicheCreature } from './bestiaire';
import { useLien, surImages } from './portrait';
import { t, tp, table } from '../i18n';
import { Gras } from './commun';

const OU_PRENDRE = table<Exclude<Famille, 'creature'>>({
  heros: 'questadex.ou.heros',
  pnj: 'questadex.ou.pnj',
  lieu: 'questadex.ou.lieu',
  objet: 'questadex.ou.objet',
  moment: 'questadex.ou.moment',
  voyage: 'questadex.ou.voyage',
  donjon: 'questadex.ou.donjon',
  aventure: 'questadex.ou.aventure',
  quete: 'questadex.ou.quete',
  vehicule: 'questadex.ou.vehicule',
});

type Filtre = 'toutes' | 'vues' | 'a-voir';
const PAR_PAGE = 60;

export function EcranQuestadex() {
  const [b, setB] = useState<Bestiaire & { univers: Univers[] }>();
  const [vues, setVues] = useState<Set<string>>(new Set());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [vue, setVue] = useState<'creatures' | 'albums'>('creatures');
  const [univers, setUnivers] = useState(SRD.id);
  const [categorie, setCategorie] = useState<Categorie>();
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [page, setPage] = useState(1);
  const [fiche, setFiche] = useState<Creature>();
  const [grande, setGrande] = useState<Photo>();

  useEffect(() => {
    let vivant = true;
    const relire = async () => {
      const bb = b ?? (await chargerBestiaireComplet(base));
      if (!vivant) return;
      setB(bb);
      setVues(await avecImage(base, 'creature'));
      setPhotos(await chargerPhotos(base, bb));
    };
    void relire();
    const fin = surImages(() => void relire());
    return () => {
      vivant = false;
      fin();
    };
  }, []);

  const numerotees = useMemo(() => (b ? numeroter(b, vues) : new Map<string, Entree[]>()), [b, vues]);
  const albums = useMemo(() => parFamille(photos), [photos]);
  if (!b) return <p class="contexte">{t('questadex.ouvre')}</p>;

  if (fiche)
    return (
      <FicheCreature
        c={fiche}
        univers={b.univers.find((u) => u.id === univers)}
        onRetour={() => setFiche(undefined)}
        retour={t('questadex.retour')}
      />
    );

  const liste = numerotees.get(univers) ?? [];
  const c = compter(liste);
  const toutes = [...numerotees.values()].flat();
  const tout = compter(toutes);
  const montrees = liste.filter((e) => (!categorie || e.categorie === categorie) && (filtre === 'toutes' || (filtre === 'vues' ? e.vue : !e.vue)));
  const nomUnivers = (id: string) => (id === SRD.id ? 'SRD' : (b.univers.find((u) => u.id === id)?.nom ?? id));
  const universListe = [...numerotees.keys()].sort((x, y) => (x === SRD.id ? -1 : y === SRD.id ? 1 : nomUnivers(x).localeCompare(nomUnivers(y))));

  return (
    <section class="questadex">
      <div class="questadex-tete">
        <h1>{t('questadex.titre')}</h1>
        <p class="questadex-total">
          <Gras texte={tp('questadex.total', photos.length, { vues: tout.vues, total: tout.total })} />
        </p>
      </div>
      <div class="onglets-haut des-oracle questadex-vues" role="tablist">
        <button role="tab" aria-selected={vue === 'creatures'} class={vue === 'creatures' ? 'choix actif' : 'choix'} onClick={() => setVue('creatures')}>
          {t('questadex.creatures')}
        </button>
        <button role="tab" aria-selected={vue === 'albums'} class={vue === 'albums' ? 'choix actif' : 'choix'} onClick={() => setVue('albums')}>
          {t('questadex.albums')}
        </button>
      </div>

      {vue === 'creatures' && (
        <>
          <div class="univers-filtre">
            {universListe.map((u) => {
              const k = compter(numerotees.get(u) ?? []);
              return (
                <button
                  key={u}
                  class={u === univers ? 'puce actif' : 'puce'}
                  onClick={() => {
                    setUnivers(u);
                    setPage(1);
                  }}
                >
                  {nomUnivers(u)} {k.vues}/{k.total}
                </button>
              );
            })}
          </div>
          <div class="jauge-questadex" aria-label={t('questadex.surTotal', { vues: c.vues, total: c.total })}>
            <span style={{ width: `${c.total ? (100 * c.vues) / c.total : 0}%` }} />
          </div>
          <div class="categories-questadex">
            {(Object.keys(CATEGORIES) as Categorie[]).map((k) => (
              <button
                key={k}
                class={`cat-questadex rang-${k}${categorie === k ? ' actif' : ''}`}
                aria-pressed={categorie === k}
                onClick={() => {
                  setCategorie(categorie === k ? undefined : k);
                  setPage(1);
                }}
              >
                <span class="cat-nom">{CATEGORIES[k]}</span>
                <span class="cat-compte">
                  {c.parCategorie[k].vues}/{c.parCategorie[k].total}
                </span>
              </button>
            ))}
          </div>
          <div class="univers-filtre">
            {(
              [
                ['toutes', t('questadex.toutes')],
                ['vues', t('questadex.vues')],
                ['a-voir', t('questadex.aVoir')],
              ] as const
            ).map(([f, nom]) => (
              <button
                key={f}
                class={filtre === f ? 'puce actif' : 'puce'}
                onClick={() => {
                  setFiltre(f);
                  setPage(1);
                }}
              >
                {nom}
              </button>
            ))}
          </div>
          <div class="grille-questadex">
            {montrees.slice(0, page * PAR_PAGE).map((e) => (
              <button key={e.id} class={`case-questadex${e.vue ? ' vue' : ''}`} onClick={() => setFiche(b.parId.get(e.id))} aria-label={e.vue ? `${numero(e.n)}, ${e.nom}` : t('questadex.pasVue', { numero: numero(e.n) })}>
                <span class="case-image">{e.vue ? <Vignette famille="creature" cibleId={e.id} /> : <span class="silhouette">?</span>}</span>
                <span class="case-numero">{numero(e.n)}</span>
                <span class={`case-nom${e.vue ? ` rang-${e.categorie}` : ''}`}>{e.vue ? e.nom : '???'}</span>
              </button>
            ))}
          </div>
          {montrees.length > page * PAR_PAGE && (
            <button class="choix voir-plus" onClick={() => setPage(page + 1)}>
              {t('questadex.suivantes', { n: montrees.length - page * PAR_PAGE })}
            </button>
          )}
          {!montrees.length && <p class="contexte">{t('questadex.aucune')}</p>}
        </>
      )}

      {vue === 'albums' &&
        FAMILLES.filter((f) => f.f !== 'creature').map((f) => {
          const l = albums[f.f];
          return (
            <div key={f.f} class="album">
              <h2>
                {f.nom} <span class="contexte">({l.length})</span>
              </h2>
              {l.length ? (
                <div class="grille-questadex">
                  {l.map((p) => (
                    <button key={p.cibleId} class="case-questadex vue" onClick={() => setGrande(p)}>
                      <span class="case-image">
                        <Vignette famille={p.famille} cibleId={p.cibleId} />
                      </span>
                      <span class="case-nom">{p.nom}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p class="contexte">{OU_PRENDRE[f.f as Exclude<Famille, 'creature'>]}</p>
              )}
            </div>
          );
        })}

      {grande && (
        <div class="portrait-grand" role="dialog" aria-label={grande.nom} onClick={() => setGrande(undefined)}>
          <div class="portrait-grand-boite" onClick={(e) => e.stopPropagation()}>
            <span class="portrait">
              <span class="portrait-coin hg" aria-hidden="true" />
              <span class="portrait-coin hd" aria-hidden="true" />
              <span class="portrait-coin bg" aria-hidden="true" />
              <span class="portrait-coin bd" aria-hidden="true" />
              <span class="portrait-toile">
                <Vignette famille={grande.famille} cibleId={grande.cibleId} />
              </span>
            </span>
            <p class="portrait-legende">
              {grande.nom}
              <span class="contexte"> · {grande.detail}</span>
            </p>
            <button class="choix" onClick={() => setGrande(undefined)}>
              {t('commun.fermer')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Une photo, chargée à la demande. */
function Vignette({ famille, cibleId }: { famille: Famille; cibleId: string }) {
  const [p, setP] = useState<Awaited<ReturnType<typeof lireImage>>>();
  useEffect(() => {
    void lireImage(base, famille, cibleId).then(setP);
  }, [famille, cibleId]);
  const lien = useLien(p);
  return lien ? <img src={lien} alt="" loading="lazy" /> : <span class="silhouette attente" />;
}
