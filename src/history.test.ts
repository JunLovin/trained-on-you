import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstHolding } from './history.ts';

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
