import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passages } from './passages.ts';

const policy = `Privacy Policy
==============

We collect the data you give us when you sign up.

2.  1\\. How We Use Data
    -------------------

    We may use your personal data to develop and train artificial intelligence models.

### Your choices
You can turn this off in your settings at any time.

ok
`;

test('keeps each paragraph under the heading it belongs to', () => {
  assert.deepEqual(passages(policy), [
    { heading: 'Privacy Policy', text: 'We collect the data you give us when you sign up.' },
    {
      heading: 'How We Use Data',
      text: 'We may use your personal data to develop and train artificial intelligence models.',
    },
    { heading: 'Your choices', text: 'You can turn this off in your settings at any time.' },
  ]);
});

test('splits long blocks into pieces that are still exact quotes of the document', () => {
  const sentence = 'We share data with partners who help us run the service. ';
  const row = `| Purpose | ${'Improve the product<br>'.repeat(90)} |`;
  const long = `${sentence.repeat(60)}\n\n${row}\n\n${'x'.repeat(3000)}`;
  const pieces = passages(long);
  assert.ok(pieces.length > 6);
  for (const { text } of pieces) {
    assert.ok(text.length <= 1200);
    assert.ok(long.includes(text));
  }
  assert.equal(pieces.map((p) => p.text.length).reduce((a, b) => a + b) > long.length * 0.95, true);
});
