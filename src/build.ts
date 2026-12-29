import { readFileSync, writeFileSync } from 'node:fs';
import { answer, type Evidence, type Verdict } from './answer.ts';
import { type Document, folder, textAt } from './corpus.ts';
import { type Since, since } from './history.ts';

export type Row = {
  collection: string;
  type: string;
  verdict: Verdict;
  evidence: Evidence[];
  tracked: string;
  seen: string;
  since: Since | null;
};

export type Service = { name: string; verdict: Verdict; since: Since | null; documents: Row[] };

export function english(text: string): boolean {
  return (text.match(/[^\s -~]/g)?.length ?? 0) <= 0.2 * text.length;
}

export function service(name: string, documents: Row[]): Service {
  const verdicts = new Set(documents.map((row) => row.verdict));
  const verdict = verdicts.has('uses') ? 'uses' : verdicts.has('denies') ? 'denies' : 'silent';
  const starts = documents
    .flatMap((row) => (row.verdict === verdict && row.since ? [row.since] : []))
    .sort((x, y) => Date.parse(x.date) - Date.parse(y.date));
  return { name, verdict, since: starts[0] ?? null, documents };
}

export async function build(): Promise<void> {
  const corpus = JSON.parse(readFileSync('data/corpus.json', 'utf8')) as (Document & {
    collection: string;
  })[];
  const byService = new Map<string, Row[]>();
  let skipped = 0;
  for (const [index, document] of corpus.entries()) {
    const repo = folder(document.collection);
    const text = textAt(repo, 'HEAD', document.path);
    if (!english(text)) {
      skipped += 1;
      continue;
    }
    const { verdict, evidence } = await answer(text);
    const rows = byService.get(document.service) ?? [];
    byService.set(document.service, rows);
    rows.push({
      collection: document.collection,
      type: document.type,
      verdict,
      evidence,
      tracked: document.versions[0]?.date ?? '',
      seen: document.versions.at(-1)?.date ?? '',
      since: verdict === 'silent' ? null : await since(repo, document, verdict, evidence),
    });
    if (index % 50 === 49) console.error(`${index + 1} of ${corpus.length} documents`);
  }
  const services = [...byService].map(([name, rows]) => service(name, rows));
  writeFileSync('data/verdicts.json', JSON.stringify(services));

  const count = (verdict: Verdict) => services.filter((s) => s.verdict === verdict).length;
  const year = String(new Date().getFullYear());
  const started = services.filter(
    (s) => s.verdict === 'uses' && s.since?.before && s.since.date.startsWith(year),
  );
  console.log(`documents  ${corpus.length - skipped} read, ${skipped} skipped (not in English)`);
  console.log(`services   ${services.length}`);
  console.log(`uses       ${count('uses')}`);
  console.log(`denies     ${count('denies')}`);
  console.log(`silent     ${count('silent')}`);
  console.log(`in ${year}    ${started.length} started saying they use it`);
}
