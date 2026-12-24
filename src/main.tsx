import { render } from 'preact';
import { App } from './App';
import { adresseSansBadge, lireBadge } from './badges';
import { noterBadge } from './accueil';
import { reglages } from './domaine/reglages';
import { appliquerLexique } from './domaine/lexique';
import { langue } from './i18n';
import './style.css';

// 5.10 : la langue choisie (ou celle du téléphone) avant le premier dessin.
reglages();
document.documentElement.lang = langue();
// 6.13 : les corrections du relecteur, dans la langue choisie, avant le premier dessin.
appliquerLexique();

// Le tap est lu une seule fois, puis effacé de l'adresse (pas de doublon au rechargement).
const lecture = lireBadge(window.location.search);
if (lecture.kind !== 'aucun') {
  noterBadge();
  history.replaceState(null, '', adresseSansBadge(window.location.href));
}

render(<App lecture={lecture} />, document.getElementById('app')!);
// 6.65 : l'app est bien partie ; le secours de la page (index.html) ne s'affichera pas.
(window as { questariaPrete?: boolean }).questariaPrete = true;
