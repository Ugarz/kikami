import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DEFAULT_CATEGORY_DEFS, isAllowedInMode, normalizeCategories, slugify } from './categories';

test('slugifies labels in French or English', () => {
  assert.equal(slugify("Une musique d'été !"), 'une-musique-d-ete');
  assert.equal(slugify('  Songs for a HIKE '), 'songs-for-a-hike');
  assert.equal(slugify('???'), '');
});

test('default categories have unique slugs and only one is adult-only', () => {
  const slugs = DEFAULT_CATEGORY_DEFS.map((category) => category.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const adult = DEFAULT_CATEGORY_DEFS.filter((category) => !isAllowedInMode(category.audience, 'kids'));
  assert.deepEqual(adult.map((category) => category.slug), ['une-bonne-musique-pour-le-sexe']);
});

test('normalizes and deduplicates selected categories by slug', () => {
  assert.deepEqual(
    normalizeCategories([{ label: '  Sport ' }, { label: 'SPORT' }, { label: 'Été' }]),
    [{ slug: 'sport', label: 'Sport' }, { slug: 'ete', label: 'Été' }],
  );
});

test('rejects empty or invalid category selections', () => {
  for (const value of [[], [{ label: ' ' }], [{ label: 'x'.repeat(81) }], [{ label: '!!!' }], [{ label: 'ok' }, 1], ['text'], null]) {
    assert.equal(normalizeCategories(value), null);
  }
});
