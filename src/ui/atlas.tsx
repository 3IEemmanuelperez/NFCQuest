// L'Atlas (Grimoire, 4.6) : toutes les cartes, rangées par univers. Chaque univers est une porte ;
// derrière, ses cartes par famille (Monde, Régions, Cités, Donjons, Plans, Autres).
// À part, la porte des Battlemaps (5.4) : les cartes tactiques, par terrain, où l'on pose des pions.
// Toucher une carte l'ouvre en plein écran.
import { useEffect, useState } from 'preact/hooks';
import {
  BATAILLE,
  carteAOuvrir,
  cartesParUnivers,
  exploration,
  lireImage,
  listerCartes,
  modifierCarte,
  parFamille,
  parTerrain,
  type Carte,
} from '../domaine/cartes';
import { listerLieux } from '../domaine/jeu';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { faireVignette, ouvrirCarte, surCartes } from './carte';
import { Bouton } from './commun';
import { useNavigation } from './navigation';
import { t, tp } from '../i18n';

type Lieux = Awaited<ReturnType<typeof listerLieux>>;

/** « 3 / 5 découverts », pour une carte ou toutes celles d'un univers. */
function compte(cs: Carte[], lieux: Lieux): string {
  const x = cs.map((c) => exploration(c, lieux)).reduce((a, b) => ({ decouverts: a.decouverts + b.decouverts, total: a.total + b.total }), { decouverts: 0, total: 0 });
  return x.total ? tp('atlas.decouverts', x.decouverts, { d: x.decouverts, n: x.total }) : '';
}

export function EcranAtlas() {
  const nav = useNavigation();
  const [cartes, setCartes] = useState<Carte[]>();
  const [univers, setUnivers] = useState<Univers[]>([]);
  const [lieux, setLieux] = useState<Lieux>([]);
  const [courante, setCourante] = useState<Carte>();
  const [porte, setPorte] = useState<string>();

  useEffect(() => {
    let vivant = true;
    const relire = async () => {
      const cs = await listerCartes(base);
      const us = await listerUnivers(base);
      const ls = await listerLieux(base);
      const id = await carteAOuvrir(base);
      if (!vivant) return;
      setCartes(cs);
      setUnivers(us);
      setLieux(ls);
      setCourante(cs.find((c) => c.id === id));
      // Les cartes d'avant l'Atlas n'ont pas de vignette : on la fabrique une fois, carte après carte.
      for (const c of cs.filter((x) => !x.vignette)) {
        const img = await lireImage(base, c.id);
        const v = img && (await faireVignette(img));
        if (!v || !vivant) continue;
        await modifierCarte(base, c.id, { vignette: v });
        setCartes((avant) => avant?.map((x) => (x.id === c.id ? { ...x, vignette: v } : x)));
      }
    };
    void relire();
    const fin = surCartes(() => void relire());
    return () => {
      vivant = false;
      fin();
    };
  }, []);

  // « Retour à l'Atlas » depuis une carte : la porte de son univers.
  useEffect(() => {
    if (nav.haut === 'atlas' && nav.atlasUnivers) setPorte(nav.atlasUnivers);
  }, [nav.jeton]);

  if (!cartes) return <p class="contexte">{t('atlas.ouvre')}</p>;
  const groupes = cartesParUnivers(cartes);
  const nomDe = (id: string) =>
    id === BATAILLE.id ? BATAILLE.nom : (univers.find((u) => u.id === id)?.nom ?? (id === SRD.id ? SRD.nom : t('atlas.inconnu')));
  const couleurDe = (id: string) => (id === BATAILLE.id ? BATAILLE.couleur : (univers.find((u) => u.id === id)?.couleur ?? SRD.couleur));
  const pions = (cs: Carte[]) => {
    const n = cs.reduce((somme, c) => somme + (c.pions?.length ?? 0), 0);
    return n ? tp('atlas.pions', n) : t('atlas.aucunPion');
  };

  if (porte) {
    const siennes = groupes.get(porte) ?? [];
    return (
      <section class="atlas">
        <Bouton discret icone="retour" onClick={() => setPorte(undefined)}>
          {t('atlas.toutesPortes')}
        </Bouton>
        <h1 class="atlas-titre">
          <span class="pastille" style={{ background: couleurDe(porte) }} aria-hidden="true" /> {nomDe(porte)}
        </h1>
        <p class="contexte">
          {siennes.length
            ? tp('atlas.cartes', siennes.length)
            : porte === BATAILLE.id
              ? t('atlas.pasBataille')
              : t('atlas.pasCarte')}
          {compte(siennes, lieux) && ` · ${compte(siennes, lieux)}`}
        </p>
        {porte === BATAILLE.id &&
          parTerrain(siennes).map((g) => (
            <div key={g.terrain.id} class="atlas-famille">
              <h2>
                <span aria-hidden="true">{g.terrain.signe}</span> {g.terrain.nom} <span class="atlas-compte">{g.cartes.length}</span>
              </h2>
              <div class="atlas-grille">
                {g.cartes.map((c) => (
                  <button key={c.id} class="atlas-carte" onClick={() => ouvrirCarte({ carteId: c.id })}>
                    {c.vignette ? <img src={c.vignette} alt="" /> : <span class="atlas-vide" aria-hidden="true">⚔</span>}
                    <span class="atlas-nom">{c.nom}</span>
                    <span class="atlas-detail">{pions([c])}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        {porte !== BATAILLE.id && parFamille(siennes).map((g) => (
          <div key={g.famille.id} class="atlas-famille">
            <h2>
              <span aria-hidden="true">{g.famille.signe}</span> {g.famille.nom} <span class="atlas-compte">{g.cartes.length}</span>
            </h2>
            <div class="atlas-grille">
              {g.cartes.map((c) => (
                <button key={c.id} class="atlas-carte" onClick={() => ouvrirCarte({ carteId: c.id })}>
                  {c.vignette ? <img src={c.vignette} alt="" /> : <span class="atlas-vide" aria-hidden="true">✥</span>}
                  <span class="atlas-nom">{c.nom}</span>
                  <span class="atlas-detail">{compte([c], lieux) || t('atlas.rienEpingle')}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <button class="bouton atlas-ajout" onClick={() => ouvrirCarte({ nouvelle: porte })}>
          {t('atlas.ajouter', { nom: nomDe(porte) })}
        </button>
      </section>
    );
  }

  // Les portes : les univers qui ont des cartes d'abord, puis les autres, prêts à en recevoir.
  const avec = univers.filter((u) => groupes.has(u.id));
  const inconnus = [...groupes.keys()].filter((id) => id !== BATAILLE.id && !univers.some((u) => u.id === id));
  const sans = univers.filter((u) => !groupes.has(u.id));
  const Porte = ({ id }: { id: string }) => {
    const cs = groupes.get(id) ?? [];
    return (
      <button
        class={`atlas-porte ${cs.length ? '' : 'vide'} ${id === BATAILLE.id ? 'bataille' : ''}`}
        style={{ '--porte': couleurDe(id) }}
        onClick={() => setPorte(id)}
      >
        <span class="atlas-porte-nom">
          {id === BATAILLE.id ? '⚔ ' : ''}
          {nomDe(id)}
        </span>
        <span class="atlas-detail">{cs.length ? tp('atlas.cartes', cs.length) : t('atlas.aucuneCarte')}</span>
        {id === BATAILLE.id && cs.length > 0 && <span class="atlas-detail">{pions(cs)}</span>}
        {compte(cs, lieux) && <span class="atlas-detail atlas-explore">{compte(cs, lieux)}</span>}
        {cs.length > 0 && (
          <span class="atlas-mosaique" aria-hidden="true">
            {cs
              .filter((c) => c.vignette)
              .slice(0, 3)
              .map((c) => (
                <img key={c.id} src={c.vignette} alt="" />
              ))}
          </span>
        )}
      </button>
    );
  };

  return (
    <section class="atlas">
      <h1 class="atlas-titre">{t('atlas.titre')}</h1>
      <p class="contexte">{t('atlas.intro')}</p>
      {courante && (
        <button class="bouton atlas-reprendre" onClick={() => ouvrirCarte({ carteId: courante.id })}>
          {t('atlas.reprendre', { nom: courante.nom })}
        </button>
      )}
      <div class="atlas-portes">
        {[...avec.map((u) => u.id), ...inconnus].map((id) => (
          <Porte key={id} id={id} />
        ))}
      </div>
      {sans.length > 0 && (
        <>
          <h2 class="atlas-sous-titre">{t('atlas.autres')}</h2>
          <div class="atlas-portes">
            {sans.map((u) => (
              <Porte key={u.id} id={u.id} />
            ))}
          </div>
        </>
      )}
      <h2 class="atlas-sous-titre">{t('atlas.batailles')}</h2>
      <p class="contexte">{t('atlas.bataillesIntro')}</p>
      <div class="atlas-portes">
        <Porte id={BATAILLE.id} />
      </div>
    </section>
  );
}
