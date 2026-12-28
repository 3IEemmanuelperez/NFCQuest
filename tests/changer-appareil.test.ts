import { describe, expect, it } from 'vitest';
import { echelleAvion } from '../src/ui/zeppelin';

describe('changer d’appareil (6.108)', () => {
  it('sans avion à soi, la caméra garde l’échelle de l’avion d’origine', () => {
    expect(echelleAvion(undefined)).toBe(1);
    expect(echelleAvion('inconnu')).toBe(1);
  });
});
