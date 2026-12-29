import { readFileSync } from 'node:fs';
import { textAt } from '../src/corpus.ts';
import { embed } from '../src/embed.ts';
import { passages } from '../src/passages.ts';
import { question } from '../src/question.ts';
import { dense, fuse, lexical, onTopic, ranking } from '../src/retrieve.ts';
import { file } from './set.ts';

type Entry = { collection: string; path: string };
type Label = Entry & { text: string };

const { commits, documents } = JSON.parse(readFileSync(file('sample.json'), 'utf8')) as {
  commits: Record<string, string>;
  documents: Entry[];
};
const labels = readFileSync(file('labels.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line) as Label);

const cuts = [1, 3, 5, 10];
const methods = ['words', 'meaning', 'both'] as const;
const totals = Object.fromEntries(
  methods.map((method) => [method, { hit: cuts.map(() => 0), recall: cuts.map(() => 0), mrr: 0 }]),
);

const [query = new Float32Array()] = await embed([question]);
let answerable = 0;
const filter = { read: 0, kept: 0, wanted: 0, ranked: 0 };
for (const { collection, path } of documents) {
  const found = passages(textAt(`data/collections/${collection}`, commits[collection] ?? '', path));
  const wanted = new Set(
    labels.filter((l) => l.collection === collection && l.path === path).map((l) => l.text),
  );
  const gold = new Set(
    found.flatMap((passage, index) => (wanted.has(passage.text) ? [index] : [])),
  );
  const inputs = found.map((passage) => `${passage.heading}\n${passage.text}`);
  const passing = inputs.flatMap((input, index) => (onTopic(input) ? [index] : []));
  filter.read += passing.length;
  filter.kept += passing.filter((index) => gold.has(index)).length;
  filter.wanted += gold.size;
  filter.ranked += Math.min(10, found.length);
  if (gold.size === 0) continue;
  answerable += 1;
  const words = ranking(lexical(question, inputs));
  const meaning = ranking(dense(query, await embed(inputs)));
  const orders = { words, meaning, both: fuse([words, meaning]) };
  for (const method of methods) {
    const order = orders[method];
    const total = totals[method];
    if (!total) continue;
    cuts.forEach((cut, i) => {
      const got = order.slice(0, cut).filter((index) => gold.has(index)).length;
      total.hit[i] = (total.hit[i] ?? 0) + (got > 0 ? 1 : 0);
      total.recall[i] = (total.recall[i] ?? 0) + got / gold.size;
    });
    const first = order.findIndex((index) => gold.has(index));
    total.mrr += first < 0 ? 0 : 1 / (first + 1);
  }
}

const percent = (value: number) => `${((100 * value) / answerable).toFixed(1)}%`.padStart(7);
console.log(
  `${answerable} of ${documents.length} documents have a passage that answers the question`,
);
console.log(
  `\n${'method'.padEnd(9)}${cuts.map((c) => `hit@${c}`.padStart(7)).join('')}${cuts.map((c) => `rec@${c}`.padStart(7)).join('')}    MRR`,
);
for (const method of methods) {
  const total = totals[method];
  if (!total) continue;
  console.log(
    `${method.padEnd(9)}${total.hit.map(percent).join('')}${total.recall.map(percent).join('')}${(total.mrr / answerable).toFixed(3).padStart(7)}`,
  );
}

console.log(
  `\nkeyword filter: keeps ${filter.kept} of ${filter.wanted} answering passages and leaves ${filter.read} passages to read; ten per document would be ${filter.ranked}`,
);
