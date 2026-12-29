import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { isTechnical, readDocuments, textAt } from './corpus.ts';

const repo = mkdtempSync(join(tmpdir(), 'corpus-'));
after(() => rmSync(repo, { recursive: true }));

function commit(path: string, text: string, subject: string, date: string): void {
  mkdirSync(join(repo, path, '..'), { recursive: true });
  writeFileSync(join(repo, path), text);
  const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  execFileSync('git', ['-C', repo, 'add', '.'], { env });
  execFileSync(
    'git',
    ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', subject],
    { env },
  );
}

execFileSync('git', ['init', '-q', repo]);
commit('README.md', 'readme', 'Add readme', '2024-01-01T00:00:00Z');
commit('DALL·E/Privacy Policy.md', 'one', 'Start tracking', '2024-02-01T00:00:00Z');
commit('Acme/Terms of Service.md', 'terms', 'Start tracking', '2024-02-02T00:00:00Z');
commit(
  'DALL·E/Privacy Policy.md',
  'one.',
  'Refilter DALL·E Privacy Policy',
  '2024-03-01T00:00:00Z',
);
commit('DALL·E/Privacy Policy.md', 'two', 'Record new changes', '2024-04-01T00:00:00Z');

test('reads every tracked document with its versions, oldest first', () => {
  const documents = readDocuments(repo);
  assert.deepEqual(
    documents.map((d) => [d.service, d.type, d.versions.length]),
    [
      ['Acme', 'Terms of Service', 1],
      ['DALL·E', 'Privacy Policy', 3],
    ],
  );
  const versions = documents[1]?.versions ?? [];
  assert.deepEqual(
    versions.map((v) => [v.date.slice(0, 10), v.technical]),
    [
      ['2024-02-01', false],
      ['2024-03-01', true],
      ['2024-04-01', false],
    ],
  );
  assert.equal(textAt(repo, versions[0]?.sha ?? '', 'DALL·E/Privacy Policy.md'), 'one');
});

test('tells technical commits from real changes', () => {
  assert.equal(isTechnical('Apply technical or declaration upgrade on X'), true);
  assert.equal(isTechnical('Record new changes of X'), false);
});
