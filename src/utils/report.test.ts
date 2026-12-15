import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { groupByCategory, type ReportTrack } from './report';

const track = (id: string, categoryId: string, category: string): ReportTrack =>
  ({ id, categoryId, category, title: id, artist: 'x', owner: 'ann', answers: [] });

test('groups tracks by category, keeping first-seen order', () => {
  const groups = groupByCategory([track('1', 'c1', 'Sport'), track('2', 'c2', 'Hike'), track('3', 'c1', 'Sport')]);
  assert.deepEqual(groups.map((g) => [g.category, g.tracks.map((t) => t.id)]), [['Sport', ['1', '3']], ['Hike', ['2']]]);
});
