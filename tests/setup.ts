// Les tests parlent français, quelle que soit la langue de la machine qui les lance (6.0 : l'anglais et l'espagnol sont ouverts,
// et Node annonce souvent « en-US »). Les tests de langue choisissent la leur explicitement.
Object.defineProperty(globalThis, 'navigator', {
  value: { ...globalThis.navigator, language: 'fr-FR', languages: ['fr-FR'] },
  configurable: true,
});
