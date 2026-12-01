import { expect, it } from 'vitest';
import { depuis } from '../src/ui/EcranSauvegarde';

it('dit depuis quand date la dernière sauvegarde, en jours de calendrier', () => {
  const maintenant = new Date(2026, 11, 5, 9, 0);
  expect(depuis(undefined, maintenant)).toBe('jamais');
  expect(depuis(new Date(2026, 11, 5, 7, 0), maintenant)).toBe('aujourd’hui');
  expect(depuis(new Date(2026, 11, 4, 23, 0), maintenant)).toBe('hier');
  expect(depuis(new Date(2026, 11, 1, 12, 0), maintenant)).toBe('il y a 4 jours');
});
