import { answer, type Evidence, type Verdict } from './answer.ts';
import { type Document, textAt } from './corpus.ts';

export type Since = {
  date: string;
  sha: string;
  before: { verdict: Verdict; date: string } | null;
};

export async function firstHolding(
  count: number,
  holds: (index: number) => Promise<boolean>,
): Promise<number> {
  if (count <= 1 || (await holds(0))) return 0;
  let low = 0;
  let high = count - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (await holds(middle)) high = middle;
    else low = middle;
  }
  return high;
}

export async function firstSaying(
  count: number,
  holds: (index: number) => Promise<boolean>,
  echoing: (first: number) => Promise<(index: number) => boolean>,
): Promise<number> {
  let first = await firstHolding(count, holds);
  let echoes = await echoing(first);
  let index = 0;
  while (index < first) {
    if (echoes(index)) {
      first = await firstHolding(index + 1, holds);
      echoes = await echoing(first);
      index = 0;
    } else {
      index += 1;
    }
  }
  return first;
}

export async function since(
  repo: string,
  { path, versions }: Document,
  verdict: Verdict,
  evidence: Evidence[],
): Promise<Since | null> {
  const stated = (found: Evidence[]) =>
    found.filter((clause) => clause.stance === verdict).map(({ text }) => text);
  const read = (index: number) => {
    try {
      return textAt(repo, versions[index]?.sha ?? '', path);
    } catch {
      return '';
    }
  };
  const says = (index: number, clauses: string[]) => {
    const text = read(index);
    return clauses.some((clause) => text.includes(clause));
  };
  const judged = async (index: number) => (await answer(read(index))).verdict;
  const today = stated(evidence);
  const first = await firstSaying(
    versions.length,
    async (index) => says(index, today) || (await judged(index)) === verdict,
    async (found) => {
      const clauses = [...today, ...stated((await answer(read(found))).evidence)];
      return (index) => says(index, clauses);
    },
  );
  const version = versions[first];
  const previous = versions[first - 1];
  if (!version) return null;
  return {
    date: version.date,
    sha: version.sha,
    before:
      previous && !version.technical
        ? { verdict: await judged(first - 1), date: previous.date }
        : null,
  };
}
