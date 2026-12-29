import { type Passage, passages } from './passages.ts';
import { type Reading, read } from './read.ts';
import { onTopic } from './retrieve.ts';

export type Verdict = 'uses' | 'denies' | 'silent';
export type Evidence = Passage & Reading;
export type Answer = { verdict: Verdict; evidence: Evidence[] };

export async function weigh(passage: Passage): Promise<Reading> {
  return onTopic(`${passage.heading}\n${passage.text}`)
    ? read(passage)
    : { stance: 'none', quote: '' };
}

export function verdict(readings: Evidence[]): Answer {
  const evidence = readings.filter(
    (reading, index) =>
      reading.stance !== 'none' &&
      readings.findIndex((other) => other.text === reading.text) === index,
  );
  const stances = new Set(evidence.map((reading) => reading.stance));
  return {
    verdict: stances.has('uses') ? 'uses' : stances.has('denies') ? 'denies' : 'silent',
    evidence,
  };
}

export async function answer(markdown: string): Promise<Answer> {
  const readings: Evidence[] = [];
  for (const passage of passages(markdown)) {
    readings.push({ ...passage, ...(await weigh(passage)) });
  }
  return verdict(readings);
}
