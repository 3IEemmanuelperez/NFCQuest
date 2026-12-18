// The handbook in each language: the same chapters, in the same order, and never the trademark.
import { describe, expect, it } from 'vitest';
import srcEn from '../src/ui/notices/en.tsx?raw';
import srcFr from '../src/ui/notices/fr.tsx?raw';

const chapitres = (src: string) => [...src.matchAll(/^ {4}id: "([a-z]+)",\n {4}icone: "([a-z]+)",/gm)].map((m) => `${m[1]}:${m[2]}`);

describe('notice traduite', () => {
  const fr = srcFr;
  const en = srcEn;

  it('a les mêmes chapitres, dans le même ordre, avec les mêmes icônes', () => {
    expect(chapitres(fr).length).toBe(18);
    expect(chapitres(en)).toEqual(chapitres(fr));
  });

  it('dit « compatible 5E », jamais la marque', () => {
    for (const src of [fr, en]) expect(src).not.toMatch(/D&(amp;)?D|Dungeons &|Dungeons and Dragons|Donjons et Dragons/);
  });

  it('garde l’attribution du SRD 5.2.1 (CC-BY 4.0)', () => {
    expect(fr).toContain('SRD 5.2.1');
    expect(en).toContain('This work includes material from the System Reference Document 5.2.1');
    expect(en).toContain('Creative Commons Attribution 4.0 International License');
  });

  it('décrit les onze badges', () => {
    for (const src of [fr, en]) expect((src.match(/^ {4}b: "/gm) ?? []).length).toBe(11);
  });
});
