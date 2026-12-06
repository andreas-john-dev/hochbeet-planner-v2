import { describe, expect, it } from 'vitest';
import { de } from '@/locales/de';
import { en } from '@/locales/en';
import { LEGAL_TAGS, splitTags } from './legal';

describe('splitTags', () => {
  it('keeps plain text as one part', () => {
    expect(splitTags('Nur Text.')).toEqual(['Nur Text.']);
  });

  it('splits known tags into parts', () => {
    expect(splitTags('Siehe <github>GitHub</github> oder <mail>a@b.de</mail>.')).toEqual([
      'Siehe ',
      { tag: 'github', text: 'GitHub' },
      ' oder ',
      { tag: 'mail', text: 'a@b.de' },
      '.',
    ]);
  });

  it('leaves unknown or unclosed tags as text', () => {
    expect(splitTags('a <b>x</b> <mail>y')).toEqual(['a <b>x</b> <mail>y']);
  });
});

describe('legal texts', () => {
  const texts = (value: unknown): string[] =>
    typeof value === 'string'
      ? [value]
      : Array.isArray(value)
        ? value.flatMap(texts)
        : typeof value === 'object' && value
          ? Object.values(value).flatMap(texts)
          : [];

  it.each([
    ['de', de.legal],
    ['en', en.legal],
  ])('uses only known tags (%s)', (_, legal) => {
    for (const text of texts(legal)) {
      const tags = [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]);
      expect(tags.filter((tag) => !LEGAL_TAGS.includes(tag as never))).toEqual([]);
    }
  });

  it('has the same paragraphs in both languages', () => {
    const shape = (legal: typeof de.legal) =>
      Object.fromEntries(
        Object.entries({ ...legal.privacy.sections, ...legal.imprint.sections }).map(
          ([key, section]) => [key, section.body.length],
        ),
      );
    expect(shape(en.legal)).toEqual(shape(de.legal));
  });
});
