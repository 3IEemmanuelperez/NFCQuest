import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { BaseQuete, connexionPerdue, reouvrirBase } from '../src/donnees/base';

test('5.5.2 : reconnaître une connexion perdue (Safari)', () => {
  const e = new Error('Attempt to get records from database without an in-progress transaction');
  e.name = 'UnknownError';
  expect(connexionPerdue(e)).toBe(true);
  expect(connexionPerdue({ name: 'DatabaseClosedError', message: 'Database has been closed' })).toBe(true);
  expect(connexionPerdue({ name: 'AbortError', message: 'x', inner: { name: 'UnknownError', message: 'Connection to Indexed Database server lost. Refresh the page to try again' } })).toBe(true);
  expect(connexionPerdue(new Error('Cannot read properties of undefined'))).toBe(false);
  expect(connexionPerdue(undefined)).toBe(false);
});

test('5.5.2 : rouvrir la base garde les données', async () => {
  const db = new BaseQuete('reveil-' + Math.random());
  await db.images.put({ id: 'lieu:x', famille: 'lieu', type: 'image/png', donnees: new ArrayBuffer(4), modifieLe: '2026-12-14' } as never);
  await reouvrirBase(db);
  expect(db.isOpen()).toBe(true);
  expect(await db.images.count()).toBe(1);
});
