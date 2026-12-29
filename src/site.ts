import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Verdict } from './answer.ts';
import type { Service } from './build.ts';
import type { Document } from './corpus.ts';

export type Status = Verdict | 'unclear';
export type Review = Record<string, { status: Status; note: string }>;
export type Tracked = Document & { collection: string };

type Change = {
  date: string;
  url: string;
  first: boolean;
  before: { verdict: Verdict; date: string } | null;
};
type Paper = {
  type: string;
  verdict: Verdict;
  url: string;
  recorded: string;
  change: Change | null;
  clauses: { stance: string; quote: string }[];
};
type Entry = {
  name: string;
  status: Status;
  since: string | null;
  note: string;
  documents: Paper[];
  unread: { type: string; url: string }[];
};
type Featured = {
  name: string;
  type: string;
  passage: string;
  quote: string;
  before: string;
  date: string;
};
export type Published = { recorded: string; featured: Featured | null; services: Entry[] };

const home = 'https://junlovin.github.io/trained-on-you/';
const code = 'https://github.com/JunLovin/trained-on-you';
const order: Status[] = ['uses', 'denies', 'unclear', 'silent'];
const most = 4;
const title = 'Which services let themselves train AI on your data';

const archive = (collection: string) =>
  `https://github.com/OpenTermsArchive/${collection}-versions`;

function feature(services: Service[], name: string): Featured | null {
  for (const row of services.find((service) => service.name === name)?.documents ?? []) {
    const clause = row.evidence.find(({ stance }) => stance === 'uses');
    if (clause && row.since?.before) {
      return {
        name,
        type: row.type,
        passage: clause.text,
        quote: clause.quote,
        before: row.since.before.date,
        date: row.since.date,
      };
    }
  }
  return null;
}

export function publish(services: Service[], corpus: Tracked[], review: Review): Published {
  const copy = (collection: string, name: string, type: string) => {
    const tracked = corpus.find(
      (document) =>
        document.collection === collection && document.service === name && document.type === type,
    );
    const path = (tracked?.path ?? '').split('/').map(encodeURIComponent).join('/');
    return `${archive(collection)}/blob/${tracked?.versions.at(-1)?.sha}/${path}`;
  };
  const entries = services.map(({ name, verdict, since, documents, unread }): Entry => {
    const status = review[name]?.status ?? verdict;
    const entry: Entry = {
      name,
      status,
      since: (!review[name] || status === 'unclear') && since?.before ? since.date : null,
      note: review[name]?.note ?? '',
      documents: documents.map(
        (row): Paper => ({
          type: row.type,
          verdict: row.verdict,
          url: copy(row.collection, name, row.type),
          recorded: row.seen,
          change: row.since && {
            date: row.since.date,
            url: `${archive(row.collection)}/commit/${row.since.sha}`,
            first: row.since.date === row.tracked,
            before: row.since.before,
          },
          clauses: row.evidence.map(({ stance, quote }) => ({ stance, quote })),
        }),
      ),
      unread: unread.map(({ collection, type }) => ({ type, url: copy(collection, name, type) })),
    };
    const against = (document: Paper) =>
      document.clauses.filter(({ stance }) => stance !== verdict).length;
    entry.documents.sort(
      (one, other) =>
        Number(other.verdict === verdict) - Number(one.verdict === verdict) ||
        against(one) - against(other),
    );
    for (const document of entry.documents) {
      document.clauses.sort(
        (one, other) =>
          Number(other.stance === document.verdict) - Number(one.stance === document.verdict),
      );
    }
    return entry;
  });
  entries.sort(
    (one, other) =>
      order.indexOf(one.status) - order.indexOf(other.status) ||
      (other.since ?? '').localeCompare(one.since ?? '') ||
      one.name.localeCompare(other.name),
  );
  const recorded = services.flatMap((service) => service.documents.map((row) => row.seen)).sort();
  return {
    recorded: recorded.at(-1) ?? '',
    featured: feature(services, 'LinkedIn'),
    services: entries,
  };
}

export function safe(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function plain(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\\([^\sA-Za-z0-9])/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/\s+/g, ' ');
}

const quoted = (text: string) => plain(text).replace(/^[\s|>*#-]+|[\s|]+$/g, '');

const calendar = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const day = (date: string) => calendar.format(new Date(date));

const said: Record<Verdict, string> = {
  uses: 'said it may',
  denies: 'said it does not',
  silent: 'did not have it',
};

function dates({ change }: Paper): string {
  if (!change) return '';
  if (change.before) {
    return `First seen in the version recorded on ${day(change.date)}. The one before, from ${day(change.before.date)}, ${said[change.before.verdict]}.`;
  }
  if (change.first) return `Already in the first version on record, from ${day(change.date)}.`;
  return `In the archive since ${day(change.date)}, when the archive changed how it captures this page. It cannot tell when the document started saying this.`;
}

function paper(document: Paper): string {
  const more = document.clauses.length - most;
  const clauses = document.clauses
    .slice(0, most)
    .map(
      ({ stance, quote }) =>
        `<blockquote class="${stance}"><span class="sr">${stance === 'uses' ? 'Says it may' : 'Says it does not'}: </span>${safe(quoted(quote))}</blockquote>`,
    )
    .join('');
  const diff = document.change?.before
    ? `<a href="${document.change.url}">See what changed in that version</a>`
    : '';
  const rest = more > 0 ? `, which has ${more} more like ${more === 1 ? 'this' : 'these'}` : '';
  return `<section><h3>${safe(document.type)}</h3><p>${dates(document)}</p>${clauses}<p class="links">${diff}<span><a href="${document.url}">Read the archived document</a>${rest}</span><span>Last recorded on ${day(document.recorded)}.</span></p></section>`;
}

const phrase: Record<Status, string> = {
  uses: 'may train AI on your data',
  denies: 'says it does not train AI on your data',
  unclear: 'is somewhere in between',
  silent: 'says nothing about it',
};

const heading: Record<Status, [title: string, tally: string, about: string]> = {
  uses: [
    'May train AI on your data',
    'may train AI on your data',
    'Their documents say the service may train, develop or improve AI models with what you give it. Some ask for your consent first. The most recent changes come first.',
  ],
  denies: [
    'Say they do not',
    'say they do not',
    'Their documents say the service does not train AI on what you give it.',
  ],
  unclear: [
    'Somewhere in between',
    'are somewhere in between',
    'Their documents talk about improving models or AI features with your data without saying training, or say it for one kind of data and not for another.',
  ],
  silent: [
    'Say nothing about it',
    'say nothing about it',
    'Nothing about training AI was found in the documents that could be read for them. That is not a no, and open a service to see which of its documents were not read.',
  ],
};

function entry({ name, status, since, note, documents, unread }: Entry, id: string): string {
  const stated = documents.filter((document) => document.clauses.length > 0);
  const quiet = documents
    .filter((document) => document.clauses.length === 0)
    .map(
      (document) =>
        `<a href="${document.url}">${safe(document.type)}</a> (${day(document.recorded)})`,
    );
  const read = quiet.length
    ? `<p class="read">${stated.length ? 'Also read, with nothing about it' : 'Read, with nothing found about training AI'}: ${quiet.join(', ')}.</p>`
    : '';
  const missing = unread.length
    ? `<p class="read">Not read: ${unread.map(({ type, url }) => `<a href="${url}">${safe(type)}</a>`).join(', ')}. The archived copy has no English prose to read: it is empty, in another language, a list, or a different page such as a login form.</p>`
    : '';
  const when = since ? ` <span class="when">since ${day(since)}</span>` : '';
  return `<details class="service" id="${id}" data-name="${safe(name.toLowerCase())}"><summary><b>${safe(name)}</b>${when}</summary><div class="inside"><p class="says">${safe(name)} <mark class="${status}">${phrase[status]}</mark>${status === 'silent' && unread.length ? ' in what could be read' : ''}</p>${note ? `<p class="note">${safe(note)}</p>` : ''}${stated.map(paper).join('')}${read}${missing}</div></details>`;
}

function hero(featured: Featured | null): string {
  if (!featured) return '';
  const [lead = '', ...tail] = featured.passage.split(featured.quote);
  return `<figure class="fine"><p>${safe(plain(lead))}<mark>${safe(plain(featured.quote))}</mark>${safe(plain(tail.join(featured.quote)))}</p><figcaption>${safe(featured.name)}, ${safe(featured.type.toLowerCase())}. The marked sentence is not in the version recorded on ${day(featured.before)}. It is in the one recorded on ${day(featured.date)}.</figcaption></figure>`;
}

export function page({ recorded, featured, services }: Published): string {
  const ids = new Set<string>(order);
  const rows = services.map((service, index) => {
    const slug = service.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = slug && !ids.has(slug) ? slug : `${slug}-${index}`;
    ids.add(id);
    return { status: service.status, html: entry(service, id) };
  });
  const groups = order.map((status) => ({
    status,
    rows: rows.filter((row) => row.status === status).map((row) => row.html),
  }));
  const tally = groups.map(
    ({ status, rows }) =>
      `<a class="${status}" href="#${status}">${rows.length} ${heading[status][1]}</a>`,
  );
  const summary = `The terms and privacy policies of ${services.length} services, read for the one sentence that says it, with the two archived versions between which it appeared.`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${summary}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:url" content="${home}">
<meta property="og:image" content="${home}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The title above a paragraph of fine print with one sentence marked.">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${home}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect y='4' width='16' height='8' fill='%23ffe24d'/%3E%3Crect x='2' y='7' width='12' height='2' fill='%231b2440'/%3E%3C/svg%3E">
<link rel="stylesheet" href="style.css">
<script type="module" src="filter.js"></script>
</head>
<body>
<header>
${hero(featured)}
<h1>${title}</h1>
<p class="lede">${summary}</p>
<p class="tally">${tally.slice(0, -1).join(', ')} and ${tally.at(-1)}.</p>
<p class="caveat">Read from the documents as archived on ${day(recorded)}. What a document says is not what a company does.</p>
</header>
<main>
<form class="find" role="search" hidden>
<label for="search">Service</label>
<input id="search" type="search" autocomplete="off" spellcheck="false" placeholder="Reddit, PayPal, Zoom">
</form>
<p id="empty" hidden>No service by that name in the archive. It tracks ${services.length}, and Slack, Notion, Dropbox, Adobe, Figma and Canva are not among them.</p>
${groups
  .map(
    ({ status, rows }) =>
      `<section class="group" id="${status}">
<h2><mark class="${status}">${heading[status][0]}</mark></h2>
<p class="about">${heading[status][2]}</p>
<div class="rows">
${rows.join('\n')}
</div>
</section>`,
  )
  .join('\n')}
</main>
<footer class="made">
<h2>How this was made</h2>
<p>A small language model running on a laptop read every passage that mentions both AI and training, answered four narrow questions about it, and copied the sentence. Code then checked that the sentence is in the document, character for character, and looked through the archived versions for the first one that has it.</p>
<p>The reader makes mistakes. A larger model went over every answer other than “says nothing”, and some of those, and corrected ${services.filter((service) => service.note).length} of them; each one says so when you open it. No person has checked them one by one.</p>
<p>The services listed as saying nothing were checked only by sample. On 120 documents labelled beforehand, the reader came back with nothing for 5 of the 37 that do say something. Expect more like those in that list, and more in documents the archive does not track. ${services.flatMap((service) => service.unread).length} documents were not read at all, because the archived copy has no English prose: it is empty, in another language, a list, or a different page such as a login form. Each service names its own.</p>
<p>The documents and their history come from <a href="https://opentermsarchive.org">Open Terms Archive</a> contributors, under ODC-BY 1.0. The dates are the days the archive recorded each version, not the days the companies published them.</p>
<p><a href="${code}">The code and the method</a>, and <a href="data.json">all of this as one JSON file</a>.</p>
</footer>
</body>
</html>
`;
}

export function card({ featured, services }: Published): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>${title}</title>
<link rel="stylesheet" href="style.css">
</head>
<body class="card">
<h1>${title}</h1>
<p class="lede">The exact clause, and when it appeared, for ${services.length} services</p>
${hero(featured)}
</body>
</html>
`;
}

export function site(): void {
  const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
  if (existsSync('data/verdicts.json')) {
    const published = publish(
      read('data/verdicts.json'),
      read('data/corpus.json'),
      read('eval/review.json'),
    );
    writeFileSync('docs/data.json', `${JSON.stringify(published, null, 1)}\n`);
  }
  const published: Published = read('docs/data.json');
  writeFileSync('docs/index.html', page(published));
  writeFileSync('docs/card.html', card(published));
}
