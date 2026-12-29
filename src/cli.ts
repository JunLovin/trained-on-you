import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { readDocuments } from './corpus.ts';

const collections = ['contrib', 'genai-contrib'];
const dir = (name: string) => `data/collections/${name}`;

function collect(): void {
  mkdirSync('data/collections', { recursive: true });
  for (const name of collections) {
    const args = existsSync(dir(name))
      ? ['-C', dir(name), 'pull', '--ff-only', '--quiet']
      : ['clone', '--quiet', `https://github.com/OpenTermsArchive/${name}-versions.git`, dir(name)];
    execFileSync('git', args, { stdio: 'inherit' });
    console.log(`${name}: up to date`);
  }
}

function corpus(): void {
  const documents = collections.flatMap((collection) =>
    readDocuments(dir(collection)).map((document) => ({ collection, ...document })),
  );
  writeFileSync('data/corpus.json', JSON.stringify(documents));
  const changes = documents.flatMap((d) => d.versions.slice(1).filter((v) => !v.technical));
  const dates = documents.flatMap((d) => d.versions.map((v) => v.date)).sort();
  console.log(`services   ${new Set(documents.map((d) => d.service)).size}`);
  console.log(`documents  ${documents.length}`);
  console.log(`changes    ${changes.length}`);
  console.log(`in 2026    ${changes.filter((v) => v.date.startsWith('2026')).length}`);
  console.log(`from       ${dates[0]?.slice(0, 10)} to ${dates.at(-1)?.slice(0, 10)}`);
}

const commands: Record<string, () => void> = { collect, corpus };
const command = commands[process.argv[2] ?? ''];
if (!command) {
  console.error(`usage: node src/cli.ts <${Object.keys(commands).join('|')}>`);
  process.exit(1);
}
command();
