import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settle } from './read.ts';

const passage = 'We may use your content to train our machine learning models. You can opt out.';
const sentence = 'We may use your content to train our machine learning models.';
const reply = (answers: object) =>
  JSON.stringify({
    about: 'ai training',
    by: 'the service',
    on: "users' data",
    stated: 'does',
    quote: sentence,
    ...answers,
  });

test('keeps a quote only when it is copied exactly from the passage', () => {
  assert.deepEqual(settle(passage, reply({})), { stance: 'uses', quote: sentence });
});

test('falls back to the whole passage when the quote was reworded or is too short', () => {
  const reworded = reply({ quote: 'We use your content for training ML models.' });
  assert.equal(settle(passage, reworded).quote, passage);
  assert.equal(settle(passage, reply({ quote: 'opt out' })).quote, passage);
});

test('counts only training by the service itself on its users data', () => {
  const nothing = { stance: 'none', quote: '' };
  assert.deepEqual(settle(passage, reply({ about: 'ai use' })), nothing);
  assert.deepEqual(settle(passage, reply({ about: 'neither' })), nothing);
  assert.deepEqual(settle(passage, reply({ by: 'the user' })), nothing);
  assert.deepEqual(settle(passage, reply({ by: 'another company' })), nothing);
  assert.deepEqual(settle(passage, reply({ on: 'not stated' })), nothing);
});

test('a statement that it does not happen is a denial', () => {
  assert.equal(settle(passage, reply({ stated: 'does not' })).stance, 'denies');
});

test('a reply that was cut short or is not JSON counts as saying nothing', () => {
  const cut = reply({}).slice(0, 60);
  assert.deepEqual(settle(passage, cut), { stance: 'none', quote: '' });
});
