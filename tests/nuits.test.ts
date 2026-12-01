import { expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { proposerNuits, tirerNuit } from '../src/domaine/nuits';

it('3 propositions : calme, incident, visiteur', () => {
  expect(proposerNuits('camp', hasardAGraine(1)).map((n) => n.sorte)).toEqual(['calme', 'incident', 'visiteur']);
  expect(proposerNuits('abri', hasardAGraine(1)).map((n) => n.sorte)).toEqual(['calme', 'incident', 'visiteur']);
});

it('une nuit à l’abri est plus sûre qu’au camp', () => {
  const evenements = (c: 'camp' | 'abri') => {
    const h = hasardAGraine(6);
    let n = 0;
    for (let i = 0; i < 2000; i++) if (tirerNuit(c, h).sorte !== 'calme') n++;
    return n;
  };
  expect(evenements('camp')).toBeGreaterThan(evenements('abri') * 2);
});

it('un événement s’annonce par un signe', () => {
  const h = hasardAGraine(2);
  for (let i = 0; i < 200; i++) {
    const n = tirerNuit('camp', h);
    if (n.sorte !== 'calme') expect(n.signe).toBeTruthy();
  }
});
