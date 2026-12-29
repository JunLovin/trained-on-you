import assert from 'node:assert/strict';
import { test } from 'node:test';
import { english, type Row, service } from './build.ts';

const row = (verdict: Row['verdict'], date: string | null, before: Row['verdict'] | null = null) =>
  ({
    collection: 'contrib',
    type: 'Privacy Policy',
    verdict,
    evidence: [],
    tracked: '2020-01-01T00:00:00Z',
    seen: '2026-12-01T00:00:00Z',
    since: date
      ? { date, sha: date, before: before && { verdict: before, date: '2020-01-01T00:00:00Z' } }
      : null,
  }) satisfies Row;

test('a service uses the data if any of its documents says so', () => {
  const found = service('Acme', [
    row('denies', '2021-05-01T00:00:00Z'),
    row('silent', null),
    row('uses', '2026-03-01T00:00:00Z', 'silent'),
    row('uses', '2024-09-01T00:00:00Z', 'denies'),
  ]);
  assert.equal(found.verdict, 'uses');
  assert.deepEqual(found.since, {
    date: '2024-09-01T00:00:00Z',
    sha: '2024-09-01T00:00:00Z',
    before: { verdict: 'denies', date: '2020-01-01T00:00:00Z' },
  });
});

test('a service with only silent documents is silent and has no start', () => {
  const found = service('Acme', [row('silent', null), row('silent', null)]);
  assert.equal(found.verdict, 'silent');
  assert.equal(found.since, null);
});

test('tells English documents from ones it cannot read', () => {
  assert.equal(english('We don’t sell your data — ever. “Quoted” text is fine.'), true);
  assert.equal(english('我们不会使用您的数据来训练模型。AI'), false);
});
