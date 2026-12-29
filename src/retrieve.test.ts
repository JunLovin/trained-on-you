import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dense, fuse, lexical, onTopic, ranking } from './retrieve.ts';

const texts = [
  'We collect your email address when you sign up.',
  'We may use your content for training our machine learning models.',
  'Cookies help us remember your settings.',
  'Our staff receive privacy training every year, and we train our models on public data.',
];

test('ranks the passage that shares the most query words first', () => {
  const order = ranking(lexical('train machine learning models on your content', texts));
  assert.deepEqual(order.slice(0, 2), [1, 3]);
});

test('leaves out passages that share no word with the query', () => {
  assert.deepEqual(ranking(lexical('arbitration', texts)), []);
});

test('ranks vectors by how closely they point the same way as the query', () => {
  const query = new Float32Array([1, 0]);
  const vectors = [new Float32Array([0, 1]), new Float32Array([5, 1]), new Float32Array([1, 1])];
  assert.deepEqual(ranking(dense(query, vectors)), [1, 2]);
});

test('fusion prefers what both rankings agree on', () => {
  assert.deepEqual(
    fuse([
      [7, 2, 5],
      [2, 9, 7],
    ]).slice(0, 2),
    [2, 7],
  );
});

test('a passage is on topic only when it names both AI and training or improving', () => {
  assert.equal(onTopic('We train our models on your posts.'), true);
  assert.equal(onTopic('Data is used for the development of machine-learning systems.'), true);
  assert.equal(onTopic('We use your data to improve our services.'), false);
  assert.equal(onTopic('Our AI assistant answers your questions.'), false);
});
