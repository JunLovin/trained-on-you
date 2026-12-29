import { answer, type Evidence, type Verdict } from './answer.ts';
import { type Document, textAt } from './corpus.ts';

export type Since = { date: string; sha: string; before: Verdict | null };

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

export async function since(
  repo: string,
  { path, versions }: Document,
  verdict: Verdict,
  evidence: Evidence[],
): Promise<Since | null> {
  const clauses = evidence.filter((clause) => clause.stance === verdict).map(({ text }) => text);
  const read = (index: number) => {
    try {
      return textAt(repo, versions[index]?.sha ?? '', path);
    } catch {
      return '';
    }
  };
  const judged = async (index: number) => (await answer(read(index))).verdict;
  const first = await firstHolding(versions.length, async (index) => {
    const text = read(index);
    return clauses.some((clause) => text.includes(clause)) || (await judged(index)) === verdict;
  });
  const version = versions[first];
  if (!version) return null;
  return {
    date: version.date,
    sha: version.sha,
    before: first === 0 ? null : await judged(first - 1),
  };
}
