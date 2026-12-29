import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { answer } from './answer.ts';
import { build } from './build.ts';
import { collections, type Document, folder, readDocuments, textAt } from './corpus.ts';
import { site } from './site.ts';

function collect(): void {
  mkdirSync('data/collections', { recursive: true });
  for (const name of collections) {
    const args = existsSync(folder(name))
      ? ['-C', folder(name), 'pull', '--ff-only', '--quiet']
      : [
          'clone',
          '--quiet',
          `https://github.com/OpenTermsArchive/${name}-versions.git`,
          folder(name),
        ];
    execFileSync('git', args, { stdio: 'inherit' });
    console.log(`${name}: up to date`);
  }
}

function corpus(): void {
  const documents = collections.flatMap((collection) =>
    readDocuments(folder(collection)).map((document) => ({ collection, ...document })),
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

async function answerOne(): Promise<void> {
  const name = process.argv[3] ?? '';
  const documents = JSON.parse(readFileSync('data/corpus.json', 'utf8')) as (Document & {
    collection: string;
  })[];
  const document = documents.find((candidate) => candidate.path === `${name}.md`);
  if (!document) {
    console.error(`no document "${name}"; try "Reddit/Terms of Service"`);
    process.exit(1);
  }
  const { verdict, evidence } = await answer(
    textAt(folder(document.collection), 'HEAD', document.path),
  );
  console.log(verdict);
  for (const { stance, heading, quote } of evidence) {
    console.log(`\n[${stance}] ${heading}\n${quote}`);
  }
}

const commands: Record<string, () => void | Promise<void>> = {
  collect,
  corpus,
  answer: answerOne,
  verdicts: build,
  site,
};
const command = commands[process.argv[2] ?? ''];
if (!command) {
  console.error(`usage: node src/cli.ts <${Object.keys(commands).join('|')}>`);
  process.exit(1);
}
await command();
