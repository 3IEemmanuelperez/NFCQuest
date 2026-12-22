// Revenir en haut à chaque changement de page.
// Une « page », c'est son titre (le h1 visible) : quand il change, ou quand un autre
// onglet devient visible, on remonte. Ainsi aucun écran ne s'ouvre au milieu,
// avec l'impression d'une page vide alors que tout est plus haut.

/** La signature de la page affichée : les titres h1 visibles. */
export function signaturePage(racine: ParentNode = document): string {
  return [...racine.querySelectorAll('h1')]
    .filter((h) => (h as HTMLElement).offsetParent !== null || h.getClientRects().length > 0)
    .map((h) => h.textContent?.trim() ?? '')
    .join('|');
}

/** Surveille la page et remonte en haut quand elle change. Rend une fonction d'arrêt. */
export function surveillerHautDePage(racine: HTMLElement = document.body): () => void {
  let avant = signaturePage();
  let prevu = false;
  // 6.12 : en mode grimoire, chaque colonne a sa page et remonte pour elle-même.
  const parColonne = new Map<string, string>();
  const verifier = () => {
    prevu = false;
    const colonnes = [...document.querySelectorAll<HTMLElement>('main.grimoire-ouvert > [data-colonne]')];
    if (colonnes.length) {
      for (const c of colonnes) {
        const s = signaturePage(c);
        const k = c.dataset.colonne ?? '';
        if (parColonne.has(k) && parColonne.get(k) !== s) c.scrollTop = 0;
        parColonne.set(k, s);
      }
      avant = signaturePage();
      return;
    }
    parColonne.clear();
    const maintenant = signaturePage();
    if (maintenant !== avant) {
      avant = maintenant;
      window.scrollTo(0, 0);
    }
  };
  const obs = new MutationObserver(() => {
    if (prevu) return;
    prevu = true;
    requestAnimationFrame(verifier);
  });
  obs.observe(racine, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  return () => obs.disconnect();
}
