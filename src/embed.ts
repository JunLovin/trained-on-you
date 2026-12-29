import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const model = 'bge-m3';
const size = 1024;
const batch = 32;
const host = process.env.OLLAMA_HOST ?? 'http://localhost:11434';
const cache = 'data/embeddings';

async function request(input: string[]): Promise<Float32Array[]> {
  const response = await fetch(`${host}/api/embed`, {
    method: 'POST',
    body: JSON.stringify({ model, input }),
  });
  if (!response.ok)
    throw new Error(`embedding failed: ${response.status} ${await response.text()}`);
  const { embeddings } = (await response.json()) as { embeddings: number[][] };
  return embeddings.map((vector) => new Float32Array(vector));
}

export async function embed(texts: string[]): Promise<Float32Array[]> {
  const key = createHash('sha256')
    .update(JSON.stringify([model, texts]))
    .digest('hex');
  const file = `${cache}/${key}.bin`;
  if (existsSync(file)) {
    const all = new Float32Array(new Uint8Array(readFileSync(file)).buffer);
    return texts.map((_, i) => all.subarray(i * size, (i + 1) * size));
  }
  const vectors: Float32Array[] = [];
  for (let start = 0; start < texts.length; start += batch) {
    vectors.push(...(await request(texts.slice(start, start + batch))));
  }
  const all = new Float32Array(texts.length * size);
  vectors.forEach((vector, i) => {
    all.set(vector, i * size);
  });
  mkdirSync(cache, { recursive: true });
  writeFileSync(file, new Uint8Array(all.buffer));
  return vectors;
}
