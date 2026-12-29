const k1 = 1.2;
const b = 0.75;
const fusion = 60;
const subject =
  /\b(AI|artificial intelligence|machine[- ]learning|ML|LLMs?|models?|algorithms?|neural|generative)\b/i;
const action = /\b(train\w*|fine-?tun\w*|develop\w*|improv\w*|enhanc\w*)\b/i;

export function onTopic(text: string): boolean {
  return subject.test(text) && action.test(text);
}

export function terms(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((word) =>
    word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word,
  );
}

export function lexical(query: string, texts: string[]): number[] {
  const documents = texts.map(terms);
  const mean = documents.reduce((sum, d) => sum + d.length, 0) / (documents.length || 1);
  const wanted = [...new Set(terms(query))];
  const weights = wanted.map((term) => {
    const containing = documents.filter((d) => d.includes(term)).length;
    return Math.log(1 + (documents.length - containing + 0.5) / (containing + 0.5));
  });
  return documents.map((document) =>
    wanted.reduce((score, term, i) => {
      const count = document.filter((word) => word === term).length;
      const norm = count + k1 * (1 - b + (b * document.length) / mean);
      return score + ((weights[i] ?? 0) * count * (k1 + 1)) / norm;
    }, 0),
  );
}

export function dense(query: Float32Array, vectors: Float32Array[]): number[] {
  const dot = (a: Float32Array, c: Float32Array) =>
    a.reduce((sum, x, i) => sum + x * (c[i] ?? 0), 0);
  return vectors.map((vector) => dot(query, vector) / Math.sqrt(dot(vector, vector) || 1));
}

export function ranking(scores: number[]): number[] {
  return scores
    .map((score, index) => ({ score, index }))
    .filter(({ score }) => score > 0)
    .sort((x, y) => y.score - x.score || x.index - y.index)
    .map(({ index }) => index);
}

export function fuse(rankings: number[][]): number[] {
  const scores = new Map<number, number>();
  for (const order of rankings) {
    order.forEach((index, rank) => {
      scores.set(index, (scores.get(index) ?? 0) + 1 / (fusion + rank + 1));
    });
  }
  return [...scores].sort((x, y) => y[1] - x[1] || x[0] - y[0]).map(([index]) => index);
}
