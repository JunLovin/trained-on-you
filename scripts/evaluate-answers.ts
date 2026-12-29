import { readFileSync } from 'node:fs';
import { answer, type Verdict, weigh } from '../src/answer.ts';
import { textAt } from '../src/corpus.ts';
import type { Passage } from '../src/passages.ts';
import type { Stance } from '../src/read.ts';
import { file } from './set.ts';

type Entry = { collection: string; path: string };
type Label = Entry & { text: string; stance: 'uses' | 'denies' | 'control' };

const lines = <T>(file: string) =>
  readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line) as T);

const pool = lines<Entry & Passage>(file('pool.jsonl'));
const labels = lines<Label>(file('labels.jsonl'));
const { commits, documents } = JSON.parse(readFileSync(file('sample.json'), 'utf8')) as {
  commits: Record<string, string>;
  documents: Entry[];
};

const id = (entry: Entry, text = '') => JSON.stringify([entry.collection, entry.path, text]);
const judged = new Map(
  labels.map((label) => [id(label, label.text), label.stance === 'denies' ? 'denies' : 'uses']),
);

function table<T extends string>(names: readonly T[], counts: Map<string, number>): void {
  console.log(`${'judged \\ read'.padEnd(15)}${names.map((n) => n.padStart(8)).join('')}`);
  for (const gold of names) {
    const row = names.map((got) => String(counts.get(`${gold}>${got}`) ?? 0).padStart(8));
    console.log(`${gold.padEnd(15)}${row.join('')}`);
  }
}

const stances: readonly Stance[] = ['uses', 'denies', 'none'];
const byPassage = new Map<string, number>();
let exact = 0;
let cited = 0;
for (const [index, passage] of pool.entries()) {
  const gold = judged.get(id(passage, passage.text)) ?? 'none';
  const reading = await weigh(passage);
  byPassage.set(`${gold}>${reading.stance}`, (byPassage.get(`${gold}>${reading.stance}`) ?? 0) + 1);
  if (reading.stance !== 'none') {
    cited += 1;
    exact += reading.quote === passage.text ? 0 : 1;
  }
  if (index % 50 === 49) console.error(`${index + 1} of ${pool.length} passages read`);
}

const count = (counts: Map<string, number>, test: (gold: string, got: string) => boolean) =>
  [...counts].reduce((sum, [key, n]) => {
    const [gold = '', got = ''] = key.split('>');
    return sum + (test(gold, got) ? n : 0);
  }, 0);
const share = (part: number, whole: number) =>
  `${part} of ${whole} (${((100 * part) / (whole || 1)).toFixed(1)}%)`;

console.log(`Passages: ${pool.length} judged\n`);
table(stances, byPassage);
const flagged = count(byPassage, (_, got) => got !== 'none');
const relevant = count(byPassage, (gold) => gold !== 'none');
const both = count(byPassage, (gold, got) => gold !== 'none' && got !== 'none');
console.log(`\nflagged passages that really answer   ${share(both, flagged)}`);
console.log(`answering passages that were flagged  ${share(both, relevant)}`);
console.log(`quotes that are exact, not the whole passage  ${share(exact, cited)}`);

const verdicts: readonly Verdict[] = ['uses', 'denies', 'silent'];
const byDocument = new Map<string, number>();
const misses: string[] = [];
for (const entry of documents) {
  const own = labels.filter((l) => l.collection === entry.collection && l.path === entry.path);
  const gold: Verdict =
    own.length === 0 ? 'silent' : own.some((l) => l.stance !== 'denies') ? 'uses' : 'denies';
  const text = textAt(
    `data/collections/${entry.collection}`,
    commits[entry.collection] ?? '',
    entry.path,
  );
  const got = await answer(text);
  byDocument.set(`${gold}>${got.verdict}`, (byDocument.get(`${gold}>${got.verdict}`) ?? 0) + 1);
  if (gold !== got.verdict) misses.push(`${entry.path}: judged ${gold}, read ${got.verdict}`);
}

console.log(`\nDocuments: ${documents.length}\n`);
table(verdicts, byDocument);
const right = count(byDocument, (gold, got) => gold === got);
const answered = count(byDocument, (_, got) => got !== 'silent');
const answeredRight = count(byDocument, (gold, got) => gold === got && got !== 'silent');
const answerable = count(byDocument, (gold) => gold !== 'silent');
console.log(`\nright verdict                    ${share(right, documents.length)}`);
console.log(`answers given that are right     ${share(answeredRight, answered)}`);
console.log(`answerable documents answered right  ${share(answeredRight, answerable)}`);
console.log(`\n${misses.join('\n')}`);
