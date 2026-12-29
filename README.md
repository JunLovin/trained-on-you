# trained-on-you

Which services let themselves train AI on your data, with the exact clause and when it changed.

**[junlovin.github.io/trained-on-you](https://junlovin.github.io/trained-on-you/)**

[![The page opens on a paragraph of LinkedIn's privacy policy with one sentence marked, above the title and the four counts](docs/screenshot.png)](https://junlovin.github.io/trained-on-you/)

It reads the terms and privacy policies of 431 services and says, for each, whether it lets the service train AI on your data, doesn't, or is silent, with the clause it relied on and the two recorded versions between which the document started saying so.

```
$ pnpm answer "Hetzner/Privacy Policy"
denies

[denies] Who has access to the data and is it shared with third parties?
Your requests are **not used to train or improve AI models**.
```

Every service opens to the clause as the document has it, the two dates, and links to the archived version and to what changed in it. A link such as [`#linkedin`](https://junlovin.github.io/trained-on-you/#linkedin) opens one service.

![LinkedIn opened: the clause from its privacy policy, first seen in the version recorded on 19 September 2024 and absent from the one of 1 August 2024](docs/service.png)

## Run it

Needs Node 24, pnpm, git and [Ollama](https://ollama.com) with the `qwen3.5:9b` model.

```sh
pnpm install
pnpm collect
pnpm corpus
pnpm answer "Reddit/Terms of Service"
pnpm verdicts
pnpm site
```

`collect` downloads the document histories (about 140 MB). `corpus` writes `data/corpus.json`: every document with the date of each recorded version. `answer` reads the current version of one document. `verdicts` reads all of them and writes `data/verdicts.json`; the first run takes about an hour and a half on a laptop, and later runs only read what changed. `site` writes the page in `docs/`, which is what GitHub Pages serves, and `docs/data.json`, the same answers as one file. Without `data/verdicts.json` it builds the page again from the `data.json` already in the repository, so the page can be changed without running the model. `docs/og.png`, the image shown when the link is shared, is a 1200 × 630 screenshot of `docs/card.html`.

## What it finds

On the documents as recorded on 28 December 2026:

| Services                  | 431 |
| ------------------------- | --- |
| May train AI on your data | 69  |
| Say they do not           | 25  |
| Somewhere in between      | 26  |
| Say nothing about it      | 311 |

For 35 of the 69, the archive holds an earlier version that does not say it, so the change can be placed between two dates. 13 of those were first recorded in 2026, 9 in 2025, 7 in 2024 and 3 in 2023. Of the other 34, 27 already said it in the first version on record, and for 5 the clause first shows up in a version where the archive only changed how it captures the page.

Some of them:

| Service  | Document         | Last version without it                 | First version with it |
| -------- | ---------------- | --------------------------------------- | --------------------- |
| LinkedIn | Privacy policy   | 1 August 2024                           | 19 September 2024     |
| Reddit   | Terms of service | 15 February 2024                        | 16 August 2024        |
| PayPal   | Privacy policy   | 2 December 2025                         | 22 January 2026       |
| GitHub   | Privacy policy   | 23 September 2025                       | 28 April 2026         |
| Discord  | Privacy policy   | 8 April 2026                            | 24 November 2026      |
| Zoom     | Terms of service | 3 December 2026, which said it does not | 8 December 2026       |

The dates are the days the archive recorded each version, and the change happened somewhere between the two. Across the 65 services with a dated change, the two versions are a median of 78 days apart and more than a year apart for 6. Of the 13 first recorded in 2026, 6 have both dates in 2026.

Read all of this as "the document says", not "the company does". These are not the reader's numbers either: on its own it gave 82, 32 and 317, and [34 of its answers were corrected](#correcting-the-reader).

## How it answers

1. **Split.** The document is cut into passages that are exact quotes of it, each kept with the heading it sits under.
2. **Filter.** Only passages that name both AI (AI, machine learning, models, algorithms) and an action on it (train, fine-tune, develop, improve) go on. Across the 1,004 documents that can be read, that leaves 1,062 passages out of 106,296.
3. **Read.** A local model reads each of those passages on its own and answers four narrow questions: is this about training AI, or only about using it; whose models; trained on whose data; and does the passage say it happens or that it does not. It also copies a quote.
4. **Decide.** Code, not the model, turns the answers into a stance. Only training by the service itself on its users' data counts. The quote is kept only if it is an exact substring of the passage; otherwise the whole passage is shown. A document is "uses" if any passage says so, "denies" if passages only deny it, and "silent" otherwise.

Nothing the model writes reaches the reader except a label and text that was checked, character by character, against the document.

### Since when

For a document that says something, the question is which recorded version said it first. Reading every version would mean thousands of model calls, so the versions are searched by halves: at most eleven are looked at for a document with a thousand. A version counts as already saying it if it contains one of today's clauses word for word, and only otherwise is it read by the model.

Searching by halves assumes the document changed its position once. Three kinds of history break that:

- **Pages captured in two alternating forms**, a long one and a short one. After the search, every earlier version is checked for the clauses of the version it found, and if one has them the search starts over from there. That moved the date of 3 documents.
- **Versions where the archive only changed how it captures the page.** When the clause first shows up in one of those, nothing is known about when the document changed, and no date is given. Instagram's privacy policy looked as if it had started on 3 April 2025; the version before that one is from July 2023. 8 of the 161 documents that say something are like this.
- **Documents that really went back and forth.** One of their changes is found, not necessarily the last.

## How well it works

Two sets of 60 documents each, fixed at one date. 40 of each were picked because they mention AI and 20 because they do not. A language model read 1,782 candidate passages and marked the ones that answer the question: 37 in 19 documents of the first set, 52 in 18 documents of the second.

The first set was used to choose the filter, the model and the prompt. The second was judged before any of that was run on it, and the finished system was run on it once.

### Finding the clause

Before the filter, three rankings were tried: by shared words (BM25), by meaning (bge-m3 embeddings) and by both, merged with reciprocal rank fusion. `pnpm evaluate` compares them.

| Passages handed to the reader | Tuning set: clauses kept | passages to read | Held-out set: clauses kept | passages to read |
| ----------------------------- | ------------------------ | ---------------- | -------------------------- | ---------------- |
| Top 10 by words               | 98.9%                    | 591              | 89.4%                      | 578              |
| Top 10 by meaning             | 93.0%                    | 591              | 90.4%                      | 578              |
| Top 10 by both                | 100%                     | 591              | 93.9%                      | 578              |
| Keyword filter                | 36 of 37                 | 116              | 51 of 52                   | 100              |

The ranking figures are averaged per document. For one fixed question, a two-part keyword test keeps about as many clauses as the best ranking and hands the reader a fifth of the passages. The embeddings were measured and then left out of the pipeline; they would earn their place with open questions, which this project does not take yet.

### Reading the clause

`pnpm evaluate:answers` (add `test` for the held-out set).

|                                      | Tuning set | Held-out set |
| ------------------------------------ | ---------- | ------------ |
| Documents with the right verdict     | 55 of 60   | 58 of 60     |
| Answers given that are right         | 14 of 16   | 16 of 16     |
| Silent documents left silent         | 41 of 41   | 42 of 42     |
| Flagged passages that really answer  | 26 of 28   | 36 of 37     |
| Answering passages that were flagged | 26 of 37   | 36 of 52     |
| Quotes copied exactly                | 19 of 28   | 29 of 37     |

The system is cautious by design: it misses about three clauses in ten, and in exchange it almost never points at a passage that says something else. Every miss at document level was a document read as silent, or a document that both denies and allows something read as a denial.

### What did not work

All of this was on the tuning set.

- **A 7B model with one label per passage** (qwen2.5:7b: uses, denies, about AI, other). It found nearly every clause and flagged as many passages again that were not one: "we improve our services", "the service has AI features", "you may not train models on our content".
- **The same model with the four questions.** More careful, 23 right of 29 flagged, but it found only 23 of 37. It kept answering "not about training" to passages that said training does not happen.
- **A 9B model with the four questions** (qwen3.5:9b). 28 right of 35 flagged. What it still got wrong was AI being applied to your data, such as estimating your age from a selfie, read as AI being trained on it.
- **Splitting the first question in three** (about training AI, about using AI, neither) fixed that: 26 right of 28. That is the version measured above.

### Correcting the reader

After the full run, a second, larger language model read the clauses behind all 114 answers that are not "silent", the documents where the judged sets already disagreed with the reader, and the ones that share a privacy policy it had corrected. No person did. What it changed is in `eval/review.json`, and the page shows those 34 services with the corrected answer and a note saying why.

| The reader said | Kept        | In between | Wrong |
| --------------- | ----------- | ---------- | ----- |
| 82 "uses"       | 68          | 9          | 5     |
| 32 "denies"     | 24          | 7          | 1     |
| 317 "silent"    | not checked | 10         | 1     |

- **Wrong "uses":** Financial Times and Allstate say they use AI, not that they train it. Daily Mail and Sendinblue describe what another company does. Cursor says it will not train on your content unless you agree.
- **In between, from "uses":** Infolinks, LINE, Lydia, Lyft, Match, Tinder, Snapchat, Spark and Incredible improve "algorithms", "models" or "AI features" with your data without saying they train anything.
- **In between, from "denies":** Equifax, Scribe, Speechify, Substack, Thryv YellowPages and thomsonreuters.com deny it for one kind of data or for other companies' models only. ArtStation denies it for generative AI and says it for its moderation and search tools.
- **Wrong "denies":** the Wix clause is about automated decisions.
- **Missed:** Amazon Device says it and the reader came back with nothing. Miro, Wordtune and YouTube say something in between. YouTube's privacy policy is Google's, and the sentence in it (public information may be collected to help train Google's AI models) is also in the policies recorded for AdSense, Blogger, Gmail, Google Ads, Google Analytics, Google Voice and Reserve with Google, so those seven are in between as well.
- **Right for the wrong reason:** the clause the reader picked for Verizon is about training employees. The sentence about training models on customer data sits in a passage it read as a denial.

That is 83% of "uses" and 75% of "denies" kept, where the held-out set had all 16 of its answers right. The held-out documents that say something mostly say it clearly; the whole archive has more that hedge.

"Silent" was checked only where a judged set covers it. Of the 37 judged documents that say something, the reader came back with nothing for 5, so the 311 on the page hold more like those.

### Limits

- "Uses" covers everything from on by default to only with your consent. Zoom is listed because its terms allow it for two products when a customer agrees.
- The judging was done by a language model, not by people, in batches that were not equally strict. Two held-out passages about what third-party providers do were removed before running the system, to match how the tuning set was judged.
- Each set has fewer than 20 documents that say anything. "16 of 16" is a small sample, not a promise.
- 23 of the 52 held-out clauses come from one document.
- Only passages that a ranking or a keyword search surfaced were judged. A clause that all of them missed is not counted anywhere.
- What a service's providers do with your data is not counted, only what the service says about itself.
- English only, and only what the archive holds. 61 of its 1,065 documents are not read because the current copy has no English prose: 28 have fewer than 50 words (a title with nothing under it, a notice that the page moved), and in 33 fewer than one word in twenty is a common English one (documents recorded in French or Chinese, a login form, a table of cookies). Microsoft's privacy statement and Facebook's privacy policy and terms are among them. The page names them under each service, and the 17 services left with nothing to read are not listed. A copy that mixes a menu or a banner with the document still counts as read.
- A verdict is what the document says, not what the company does.

To rebuild a judged set from scratch, `pnpm pool` (or `pnpm pool test`) writes the candidates to `eval/<set>/pool.jsonl`. It needs the `bge-m3` model in Ollama, as does `pnpm evaluate`.

## Data

The answers on the page are in [`docs/data.json`](docs/data.json): every service with its answer, the clauses, the dates and links to the archived versions.

The documents come from Open Terms Archive contributors, who record each published version of these documents as a git commit. This project reads two of their collections, both under ODC-BY 1.0:

- [contrib](https://github.com/OpenTermsArchive/contrib-versions)
- [genai-contrib](https://github.com/OpenTermsArchive/genai-contrib-versions)

## License

MIT
