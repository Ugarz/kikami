import assert from 'node:assert/strict';
import test from 'node:test';
import { clearDrafts, readDraft, removeDraft, writeDraft } from './preparationDrafts';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

test('drafts are isolated by room, participant, and category and can be cleared independently', () => {
  const storage = new MemoryStorage();
  const draft = { query: 'music', results: [], track: null, searched: false };
  writeDraft(storage, 'room', 'player', 'one', draft);
  writeDraft(storage, 'room', 'player', 'two', draft);
  writeDraft(storage, 'room', 'other', 'one', draft);
  writeDraft(storage, 'other', 'player', 'one', draft);
  assert.deepEqual(readDraft(storage, 'room', 'player', 'one'), draft);
  removeDraft(storage, 'room', 'player', 'one');
  assert.equal(readDraft(storage, 'room', 'player', 'one'), null);
  clearDrafts(storage, 'room', 'player');
  assert.equal(readDraft(storage, 'room', 'player', 'two'), null);
  assert.deepEqual(readDraft(storage, 'room', 'other', 'one'), draft);
  assert.deepEqual(readDraft(storage, 'other', 'player', 'one'), draft);
});

test('invalid saved drafts are rejected', () => {
  const storage = new MemoryStorage();
  storage.setItem('kikami:draft:r:p:c', '{"query":"music","results":[],"track":{},"searched":false}');
  assert.throws(() => readDraft(storage, 'r', 'p', 'c'), /Invalid preparation draft/);
});
