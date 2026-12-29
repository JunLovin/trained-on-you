import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Evidence, verdict } from './answer.ts';

const reading = (stance: Evidence['stance'], text: string): Evidence => ({
  heading: '',
  text,
  stance,
  quote: stance === 'none' ? '' : text,
});

test('one passage that says the data is used outweighs any that say it is not', () => {
  const answer = verdict([
    reading('denies', 'We never sell your data to train third-party models.'),
    reading('none', 'Cookies help us remember your settings.'),
    reading('uses', 'We train our own models on your posts.'),
  ]);
  assert.equal(answer.verdict, 'uses');
  assert.deepEqual(
    answer.evidence.map((e) => e.stance),
    ['denies', 'uses'],
  );
});

test('a document with no stated position is silent, with no evidence', () => {
  assert.deepEqual(verdict([reading('none', 'Cookies help us remember your settings.')]), {
    verdict: 'silent',
    evidence: [],
  });
  assert.equal(verdict([reading('denies', 'We do not train models on it.')]).verdict, 'denies');
});

test('a clause the document repeats is shown once', () => {
  const clause = reading('uses', 'We train our own models on your posts.');
  assert.equal(verdict([clause, { ...clause }]).evidence.length, 1);
});
