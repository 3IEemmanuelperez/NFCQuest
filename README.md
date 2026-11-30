# NFCQuest — Gestionnaire de quête NFC

Compagnon de route pour jouer à D&D 2024 en solo : des badges NFC rythment la quête,
une web app mobile (PWA, hors ligne) tient la mémoire à la place du joueur.

- **Site** : https://3ieemmanuelperez.github.io/NFCQuest/
- **Source de vérité** : le document de game design et sa Spécification technique
  (https://claude.ai/artifact/MtVAKkCRL7otLL2LpbLBYH)

## Adresses des badges

Chaque badge NTAG215 contient une seule URL :

```
https://3ieemmanuelperez.github.io/NFCQuest/?b=<badge>&v=1
```

`<badge>` : `aube`, `crepuscule`, `memoire`, `route`, `lieu`, `rencontre`, `combat`,
`trouvaille`, `fil`. Ne verrouiller les badges qu'une fois l'adresse définitive.

## Développement

```
npm install
npm run dev      # serveur local
npm test         # tests (Vitest)
npm run build    # vérification des types + site dans dist/
```

Chaque envoi sur `main` lance les tests puis publie le site sur GitHub Pages
(`.github/workflows/deploy.yml`).

## État

- [x] V0 · étape 1 — squelette, mise en ligne automatique, page « Bonjour »
- [x] V0 · étape 2 — base locale, machine à états, badges Aube, Crépuscule, Mémoire, journal brut
- [ ] V0 · étape 3 — encodage de trois badges, essais réels
- [ ] V0 · étape 4 — export et import de sauvegarde
- [ ] V0 · étape 5 — une semaine de jeu réel
