import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Row, readable, service } from './build.ts';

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

const clause =
  'We may use the information that you give us to provide and improve our services, and we do not sell it to anyone for any purpose. ';

test('reads a document in English, long or short', () => {
  assert.equal(readable(clause.repeat(3)), true);
  assert.equal(readable(`Cookie | Purpose | Expiry | _ga | ${clause.repeat(3)}`), true);
});

test('does not read a title alone, another language or a login form', () => {
  assert.equal(readable('Microsoft Privacy Statement\n==========================='), false);
  assert.equal(
    readable(
      'Nous utilisons vos informations pour fournir nos produits. Vous pouvez gérer vos données dans les paramètres. '.repeat(
        6,
      ),
    ),
    false,
  );
  assert.equal(readable('我们不会使用您的数据来训练模型。'.repeat(40)), false);
  assert.equal(
    readable(
      `Log in or sign up Welcome ${'Albania (+355) Algeria (+213) Andorra (+376) '.repeat(20)}`,
    ),
    false,
  );
});
