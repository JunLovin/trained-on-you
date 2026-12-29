import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Service } from './build.ts';
import { card, page, plain, publish, type Tracked } from './site.ts';

const before = { verdict: 'silent' as const, date: '2024-01-01T00:00:00Z' };

function service(name: string, date: string, quote = 'we train models on your data'): Service {
  const verdict = date ? 'uses' : 'silent';
  const since = date ? { date, sha: 'abc', before } : null;
  return {
    name,
    verdict,
    since,
    documents: [
      {
        collection: 'contrib',
        type: 'Privacy Policy',
        verdict,
        evidence: date ? [{ heading: '', text: quote, stance: 'uses', quote }] : [],
        tracked: '2020-01-01T00:00:00Z',
        seen: '2026-12-01T00:00:00Z',
        since,
      },
    ],
    unread: [],
  };
}

const corpus: Tracked[] = ['Old', 'New', 'Quiet', 'Wrong'].map((name) => ({
  collection: 'contrib',
  service: name,
  type: 'Privacy Policy',
  path: `${name}/Privacy Policy.md`,
  versions: [{ sha: 'head', date: '2026-12-01T00:00:00Z', technical: false }],
}));

test('lists the newest changes first and takes the review over the reader', () => {
  const { services } = publish(
    [
      service('Quiet', ''),
      service('Old', '2024-05-01T00:00:00Z'),
      service('Wrong', '2026-06-01T00:00:00Z'),
      service('New', '2026-03-01T00:00:00Z'),
    ],
    corpus,
    { Wrong: { status: 'silent', note: 'It is about something else.' } },
  );
  assert.deepEqual(
    services.map(({ name, status, since }) => [name, status, since?.slice(0, 10) ?? null]),
    [
      ['New', 'uses', '2026-03-01'],
      ['Old', 'uses', '2024-05-01'],
      ['Quiet', 'silent', null],
      ['Wrong', 'silent', null],
    ],
  );
  const paper = services[0]?.documents[0];
  assert.equal(
    paper?.url,
    'https://github.com/OpenTermsArchive/contrib-versions/blob/head/New/Privacy%20Policy.md',
  );
  assert.equal(
    paper?.change?.url,
    'https://github.com/OpenTermsArchive/contrib-versions/commit/abc',
  );
});

test('shows what a document says as text, never as markup', () => {
  const quote = '**We** train [models](https://x.test) on <script>alert(1)</script> data';
  const html = page(publish([service('A<b>', '2026-03-01T00:00:00Z', quote)], [], {}));
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('We train models on &lt;script&gt;alert(1)&lt;/script&gt; data'));
  assert.ok(html.includes('A&lt;b&gt;'));
});

test('reads markdown left in a clause as plain text', () => {
  assert.equal(plain('a<br><br>b \\- c [d](https://e.test)'), 'a b - c d');
});

test('draws the card for shared links from the same clause and count as the page', () => {
  const html = card(
    publish([service('LinkedIn', '2024-09-19T00:00:00Z'), service('Quiet', '')], [], {}),
  );
  assert.ok(html.includes('<mark>we train models on your data</mark>'));
  assert.ok(html.includes('not in the version recorded on 1 January 2024'));
  assert.ok(html.includes('for 2 services'));
});

test('names the documents that could not be read and links to what the archive holds', () => {
  const html = page(
    publish(
      [{ ...service('Quiet', ''), unread: [{ collection: 'contrib', type: 'Terms of Service' }] }],
      [
        {
          collection: 'contrib',
          service: 'Quiet',
          type: 'Terms of Service',
          path: 'Quiet/Terms of Service.md',
          versions: [{ sha: 'stub', date: '2026-12-01T00:00:00Z', technical: false }],
        },
      ],
      {},
    ),
  );
  assert.ok(
    html.includes(
      'Not read: <a href="https://github.com/OpenTermsArchive/contrib-versions/blob/stub/Quiet/Terms%20of%20Service.md">Terms of Service</a>.',
    ),
  );
});
