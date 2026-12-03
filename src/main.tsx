import { render } from 'preact';
import { App } from './App';
import { adresseSansBadge, lireBadge } from './badges';
import { noterBadge } from './accueil';
import './style.css';

// Le tap est lu une seule fois, puis effacé de l'adresse (pas de doublon au rechargement).
const lecture = lireBadge(window.location.search);
if (lecture.kind !== 'aucun') {
  noterBadge();
  history.replaceState(null, '', adresseSansBadge(window.location.href));
}

render(<App lecture={lecture} />, document.getElementById('app')!);
