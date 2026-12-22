// The handbook in each language: the same chapters, in the same order, and never the trademark.
import { describe, expect, it } from 'vitest';
import srcEn from '../src/ui/notices/en.tsx?raw';
import srcEs from '../src/ui/notices/es.tsx?raw';
import srcFr from '../src/ui/notices/fr.tsx?raw';

const chapitres = (src: string) => [...src.matchAll(/^ {4}id: "([a-z]+)",\n {4}icone: "([a-z]+)",/gm)].map((m) => `${m[1]}:${m[2]}`);

describe('notice traduite', () => {
  const fr = srcFr;
  const en = srcEn;
  const es = srcEs;

  it('a les mêmes chapitres, dans le même ordre, avec les mêmes icônes', () => {
    expect(chapitres(fr).length).toBe(19); // 6.16 : les remerciements après les crédits
    expect(chapitres(en)).toEqual(chapitres(fr));
    expect(chapitres(es)).toEqual(chapitres(fr));
  });

  it('dit « compatible 5E », jamais la marque', () => {
    for (const src of [fr, en, es]) expect(src).not.toMatch(/D&(amp;)?D|Dungeons &|Dungeons and Dragons|Donjons et Dragons/);
  });

  it('garde l’attribution du SRD 5.2.1 (CC-BY 4.0)', () => {
    expect(fr).toContain('SRD 5.2.1');
    expect(en).toContain('This work includes material from the System Reference Document 5.2.1');
    expect(en).toContain('Creative Commons Attribution 4.0 International License');
    expect(es).toContain('Este trabajo incluye material del Documento de referencia del sistema');
    expect(es).toContain('Creative Commons Atribución 4.0 Internacional');
  });

  it('parle espagnol d’Espagne : Crepúsculo, jamais Ocaso, et des points d’ouverture', () => {
    expect(es).toContain('Crepúsculo');
    expect(es).not.toContain('Ocaso');
    expect(es).not.toMatch(/[Dd]esencadenante/);
    const questions = es.replace(/<[^>]+>|\{" "\}/g, '').replace(/\s+/g, ' ').match(/[^.!?¡»«:;]*\?/g) ?? [];
    for (const q of questions) if (!q.includes('¿') && !q.includes('NFCQuest/') && !q.endsWith('(?') && q.trim() !== '?') throw new Error(`question sans ¿ : ${q}`);
  });

  it('décrit les onze badges', () => {
    for (const src of [fr, en, es]) expect((src.match(/^ {4}b: "/gm) ?? []).length).toBe(11);
  });
});
