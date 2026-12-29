import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { textAt } from '../src/corpus.ts';
import { embed } from '../src/embed.ts';
import { passages } from '../src/passages.ts';
import { question } from '../src/question.ts';
import { dense, lexical, ranking } from '../src/retrieve.ts';
import { file, turn } from './set.ts';

const mentions = /\b(AI|artificial intelligence|machine learning|language models?)\b/i;
const depth = 8;
const sizes = { mentioning: 40, silent: 20 };

type Entry = { collection: string; path: string };

const corpus = JSON.parse(readFileSync('data/corpus.json', 'utf8')) as Entry[];
const commits: Record<string, string> = {};
for (const { collection } of corpus) {
  commits[collection] ??= execFileSync(
    'git',
    ['-C', `data/collections/${collection}`, 'rev-parse', 'HEAD'],
    { encoding: 'utf8' },
  ).trim();
}

const read = ({ collection, path }: Entry) =>
  textAt(`data/collections/${collection}`, commits[collection] ?? '', path);
const order = (entry: Entry) => createHash('sha256').update(entry.path).digest('hex');
const shuffled = corpus.toSorted((x, y) => order(x).localeCompare(order(y)));
const mentioning = shuffled.filter((entry) => mentions.test(read(entry)));
const silent = shuffled.filter((entry) => !mentioning.includes(entry));
const slice = (entries: Entry[], size: number) => entries.slice(turn * size, (turn + 1) * size);
const sample = [...slice(mentioning, sizes.mentioning), ...slice(silent, sizes.silent)];

const [query] = await embed([question]);
const pool: object[] = [];
for (const entry of sample) {
  const found = passages(read(entry));
  const inputs = found.map((passage) => `${passage.heading}\n${passage.text}`);
  const picked = new Set([
    ...ranking(lexical(question, inputs)).slice(0, depth),
    ...ranking(dense(query ?? new Float32Array(), await embed(inputs))).slice(0, depth),
    ...inputs.flatMap((input, index) => (mentions.test(input) ? [index] : [])),
  ]);
  for (const index of [...picked].sort((x, y) => x - y)) {
    pool.push({ collection: entry.collection, path: entry.path, ...found[index] });
  }
  console.log(`${entry.path}: ${picked.size} of ${found.length}`);
}

mkdirSync(file(''), { recursive: true });
writeFileSync(file('sample.json'), `${JSON.stringify({ commits, documents: sample }, null, 2)}\n`);
writeFileSync(file('pool.jsonl'), `${pool.map((line) => JSON.stringify(line)).join('\n')}\n`);
console.log(`${pool.length} passages to judge from ${sample.length} documents`);
