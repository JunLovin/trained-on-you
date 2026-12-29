# trained-on-you

Which services let themselves train AI on your data, with the exact clause and the day it changed.

Work in progress. So far it reads one document and says whether that document lets the service train AI on your data, doesn't, or is silent, with the clause it relied on. The site with every service and the history of changes comes next.

```
$ pnpm answer "Hetzner/Privacy Policy"
denies

[denies] Who has access to the data and is it shared with third parties?
Your requests are **not used to train or improve AI models**.
```

## Run it

Needs Node 24, pnpm, git and [Ollama](https://ollama.com) with the `qwen3.5:9b` model.

```sh
pnpm install
pnpm collect
pnpm corpus
pnpm answer "Reddit/Terms of Service"
```

`collect` downloads the document histories (about 140 MB). `corpus` writes `data/corpus.json`: every document with the date of each recorded version. `answer` reads the current version of one document.

## How it answers

1. **Split.** The document is cut into passages that are exact quotes of it, each kept with the heading it sits under.
2. **Filter.** Only passages that name both AI (AI, machine learning, models, algorithms) and an action on it (train, fine-tune, develop, improve) go on. Across the 1,065 documents that leaves 1,062 passages out of 111,181.
3. **Read.** A local model reads each of those passages on its own and answers four narrow questions: is this about training AI, or only about using it; whose models; trained on whose data; and does the passage say it happens or that it does not. It also copies a quote.
4. **Decide.** Code, not the model, turns the answers into a stance. Only training by the service itself on its users' data counts. The quote is kept only if it is an exact substring of the passage; otherwise the whole passage is shown. A document is "uses" if any passage says so, "denies" if passages only deny it, and "silent" otherwise.

Nothing the model writes reaches the reader except a label and text that was checked, character by character, against the document.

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

### Limits

- The judging was done by a language model, not by people, in batches that were not equally strict. Two held-out passages about what third-party providers do were removed before running the system, to match how the tuning set was judged.
- Each set has fewer than 20 documents that say anything. "16 of 16" is a small sample, not a promise.
- 23 of the 52 held-out clauses come from one document.
- Only passages that a ranking or a keyword search surfaced were judged. A clause that all of them missed is not counted anywhere.
- What a service's providers do with your data is not counted, only what the service says about itself.
- English only. Five documents in Chinese are not handled.
- A verdict is what the document says, not what the company does.

To rebuild a judged set from scratch, `pnpm pool` (or `pnpm pool test`) writes the candidates to `eval/<set>/pool.jsonl`. It needs the `bge-m3` model in Ollama, as does `pnpm evaluate`.

## Data

The documents come from Open Terms Archive contributors, who record each published version of these documents as a git commit. This project reads two of their collections, both under ODC-BY 1.0:

- [contrib](https://github.com/OpenTermsArchive/contrib-versions)
- [genai-contrib](https://github.com/OpenTermsArchive/genai-contrib-versions)

## License

MIT
