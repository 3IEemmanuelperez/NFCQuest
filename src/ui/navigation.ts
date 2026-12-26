// La navigation par onglets : en bas (Grimoire · Quête · Dés) et, dans le Grimoire,
// en haut (Compagnie · Bestiaire · Combat). Un petit magasin partagé, comme pour les dés.
import { useEffect, useState } from 'preact/hooks';

export type Onglet = 'grimoire' | 'quete' | 'des';
export type OngletHaut = 'compagnie' | 'bestiaire' | 'questadex' | 'ciel' | 'atlas' | 'sorts' | 'combat' | 'regles';

export interface EtatNavigation {
  onglet: Onglet;
  haut: OngletHaut;
  /** Le badge Bestiaire ouvre directement le générateur de rencontres. */
  departBestiaire: 'chercher' | 'rencontre';
  /** Ouvrir la fiche d'un héros (et son choix de sorts) dans la Compagnie. */
  herosId?: string | undefined;
  ouvrirSorts?: boolean | undefined;
  /** Ouvrir une section des Règles (depuis la définition d'un terme). */
  regle?: string | undefined;
  /** Ouvrir la création d'un héros, puis revenir à la Quête une fois le héros accueilli. */
  nouveauHeros?: boolean | undefined;
  /** Ouvrir l'Atlas sur la porte d'un univers (depuis la fenêtre d'une carte). */
  atlasUnivers?: string | undefined;
  /** 6.50 : ouvrir un onglet des Dés (le Songe), et le banc de montage dedans. */
  desVue?: 'songe' | 'stats' | undefined;
  banc?: boolean | undefined;
  /** 6.63 : ouvrir l'atelier d'un combat vivant (un combat de quête qu'on vient de « vivanter »). */
  atelierVivant?: string | undefined;
  /** 6.54 : ouvrir la fiche d'une créature (ou d'un antagoniste-héros) du Bestiaire depuis les Stats ; son retour y ramène. */
  ficheCreature?: string | undefined;
  ficheAntagoniste?: string | undefined;
  /** Change à chaque demande, pour que l'écran visé se remette à son point de départ. */
  jeton: number;
}

let etat: EtatNavigation = { onglet: 'quete', haut: 'compagnie', departBestiaire: 'chercher', jeton: 0 };
const abonnes = new Set<(e: EtatNavigation) => void>();

export function allerA(modif: Partial<Omit<EtatNavigation, 'jeton'>>) {
  // Une demande sans héros n'en rouvre pas un ancien.
  etat = { ...etat, herosId: undefined, ouvrirSorts: undefined, regle: undefined, nouveauHeros: undefined, atlasUnivers: undefined, desVue: undefined, banc: undefined, atelierVivant: undefined, ficheCreature: undefined, ficheAntagoniste: undefined, ...modif, jeton: etat.jeton + 1 };
  for (const f of abonnes) f(etat);
  window.scrollTo?.(0, 0);
  // 6.12 : en mode grimoire, c'est la colonne visée qui remonte.
  if (typeof document !== 'undefined') {
    const c = document.querySelector<HTMLElement>(`main.grimoire-ouvert > [data-colonne="${etat.onglet}"]`);
    if (c) c.scrollTop = 0;
  }
}

export function useNavigation(): EtatNavigation {
  const [e, setE] = useState(etat);
  useEffect(() => {
    abonnes.add(setE);
    return () => {
      abonnes.delete(setE);
    };
  }, []);
  return e;
}
