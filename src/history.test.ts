import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstHolding, firstSaying } from './history.ts';

const from = (start: number, asked: number[] = []) => ({
  asked,
  holds: async (index: number) => {
    asked.push(index);
    return index >= start;
  },
});

test('finds the first version that already says the same', async () => {
  for (const start of [1, 6, 499, 999]) {
    const probe = from(start);
    assert.equal(await firstHolding(1000, probe.holds), start);
    assert.ok(probe.asked.length <= 11);
  }
});

test('a document that said it from the first recorded version starts there', async () => {
  const probe = from(0);
  assert.equal(await firstHolding(1000, probe.holds), 0);
  assert.deepEqual(probe.asked, [0]);
  assert.equal(await firstHolding(1, from(5).holds), 0);
});

test('a document that flips between two captures is dated from the first one that says it', async () => {
  const says = [false, false, true, false, false, false, true, false, true, true];
  const holds = async (index: number) => says[index] === true;
  assert.equal(await firstHolding(says.length, holds), 6);
  const first = await firstSaying(
    says.length,
    holds,
    async (found) => (index) => says[index] === says[found],
  );
  assert.equal(first, 2);
});
