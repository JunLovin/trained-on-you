import { execFileSync } from 'node:child_process';

export const collections = ['contrib', 'genai-contrib'];
export const folder = (collection: string) => `data/collections/${collection}`;

export type Version = { sha: string; date: string; technical: boolean };

export type Document = {
  service: string;
  type: string;
  path: string;
  versions: Version[];
};

function git(repo: string, args: string[]): string {
  return execFileSync('git', ['-C', repo, '-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    maxBuffer: 2 ** 30,
  });
}

export function isTechnical(subject: string): boolean {
  return /^(apply technical|refilter)/i.test(subject);
}

export function readDocuments(repo: string): Document[] {
  const live = git(repo, ['ls-files', '*/*.md']).split('\n').filter(Boolean).sort();
  const versions = new Map<string, Version[]>(live.map((path) => [path, []]));
  const log = git(repo, ['log', '--reverse', '--format=%x01%H%x09%aI%x09%s', '--name-only']);
  for (const record of log.split('\x01').slice(1)) {
    const [header = '', ...paths] = record.split('\n');
    const [sha = '', date = '', subject = ''] = header.split('\t');
    for (const path of paths) {
      versions.get(path)?.push({ sha, date, technical: isTechnical(subject) });
    }
  }
  return live.map((path) => {
    const slash = path.indexOf('/');
    return {
      service: path.slice(0, slash),
      type: path.slice(slash + 1, -'.md'.length),
      path,
      versions: versions.get(path) ?? [],
    };
  });
}

export function textAt(repo: string, sha: string, path: string): string {
  return git(repo, ['show', `${sha}:${path}`]);
}
