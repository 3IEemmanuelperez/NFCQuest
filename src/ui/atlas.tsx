// L'Atlas (Grimoire, 4.6) : toutes les cartes, rangées par univers. Chaque univers est une porte ;
// derrière, ses cartes par famille (Monde, Régions, Cités, Donjons, Plans, Autres).
// Toucher une carte l'ouvre en plein écran.
import { useEffect, useState } from 'preact/hooks';
import { carteAOuvrir, cartesParUnivers, lireImage, listerCartes, modifierCarte, parFamille, type Carte } from '../domaine/cartes';
import { listerLieux } from '../domaine/jeu';
import { listerUnivers, SRD, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { faireVignette, ouvrirCarte, surCartes } from './carte';
import { Bouton } from './commun';
import { useNavigation } from './navigation';

/** Le nombre d'épingles par carte. */
async function compterEpingles(): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const l of await listerLieux(base)) for (const id of Object.keys(l.positions ?? {})) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

export function EcranAtlas() {
  const nav = useNavigation();
  const [cartes, setCartes] = useState<Carte[]>();
  const [univers, setUnivers] = useState<Univers[]>([]);
  const [epingles, setEpingles] = useState(new Map<string, number>());
  const [courante, setCourante] = useState<Carte>();
  const [porte, setPorte] = useState<string>();

  useEffect(() => {
    let vivant = true;
    const relire = async () => {
      const cs = await listerCartes(base);
      const us = await listerUnivers(base);
      const ep = await compterEpingles();
      const id = await carteAOuvrir(base);
      if (!vivant) return;
      setCartes(cs);
      setUnivers(us);
      setEpingles(ep);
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

  if (!cartes) return <p class="contexte">L’Atlas s’ouvre…</p>;
  const groupes = cartesParUnivers(cartes);
  const nomDe = (id: string) => univers.find((u) => u.id === id)?.nom ?? (id === SRD.id ? SRD.nom : 'Univers inconnu');
  const couleurDe = (id: string) => univers.find((u) => u.id === id)?.couleur ?? SRD.couleur;

  if (porte) {
    const siennes = groupes.get(porte) ?? [];
    return (
      <section class="atlas">
        <Bouton discret icone="retour" onClick={() => setPorte(undefined)}>
          Toutes les portes
        </Bouton>
        <h1 class="atlas-titre">
          <span class="pastille" style={{ background: couleurDe(porte) }} aria-hidden="true" /> {nomDe(porte)}
        </h1>
        <p class="contexte">
          {siennes.length ? `${siennes.length} carte${siennes.length > 1 ? 's' : ''}` : 'Pas encore de carte dans cet univers.'}
        </p>
        {parFamille(siennes).map((g) => (
          <div key={g.famille.id} class="atlas-famille">
            <h2>
              <span aria-hidden="true">{g.famille.signe}</span> {g.famille.nom} <span class="atlas-compte">{g.cartes.length}</span>
            </h2>
            <div class="atlas-grille">
              {g.cartes.map((c) => (
                <button key={c.id} class="atlas-carte" onClick={() => ouvrirCarte({ carteId: c.id })}>
                  {c.vignette ? <img src={c.vignette} alt="" /> : <span class="atlas-vide" aria-hidden="true">✥</span>}
                  <span class="atlas-nom">{c.nom}</span>
                  <span class="atlas-detail">
                    {epingles.get(c.id) ? `${epingles.get(c.id)} épingle${epingles.get(c.id)! > 1 ? 's' : ''}` : 'aucune épingle'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <button class="bouton atlas-ajout" onClick={() => ouvrirCarte({ nouvelle: porte })}>
          ＋ Ajouter une carte à {nomDe(porte)}
        </button>
      </section>
    );
  }

  // Les portes : les univers qui ont des cartes d'abord, puis les autres, prêts à en recevoir.
  const avec = univers.filter((u) => groupes.has(u.id));
  const inconnus = [...groupes.keys()].filter((id) => !univers.some((u) => u.id === id));
  const sans = univers.filter((u) => !groupes.has(u.id));
  const Porte = ({ id }: { id: string }) => {
    const cs = groupes.get(id) ?? [];
    return (
      <button class={cs.length ? 'atlas-porte' : 'atlas-porte vide'} style={{ '--porte': couleurDe(id) }} onClick={() => setPorte(id)}>
        <span class="atlas-porte-nom">{nomDe(id)}</span>
        <span class="atlas-detail">{cs.length ? `${cs.length} carte${cs.length > 1 ? 's' : ''}` : 'aucune carte'}</span>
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
      <h1 class="atlas-titre">Atlas</h1>
      <p class="contexte">Chaque univers est une porte : derrière, ses cartes, rangées par famille.</p>
      {courante && (
        <button class="bouton atlas-reprendre" onClick={() => ouvrirCarte({ carteId: courante.id })}>
          ✥ Reprendre : {courante.nom}
        </button>
      )}
      <div class="atlas-portes">
        {[...avec.map((u) => u.id), ...inconnus].map((id) => (
          <Porte key={id} id={id} />
        ))}
      </div>
      {sans.length > 0 && (
        <>
          <h2 class="atlas-sous-titre">Les autres univers</h2>
          <div class="atlas-portes">
            {sans.map((u) => (
              <Porte key={u.id} id={u.id} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
