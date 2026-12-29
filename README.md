# trained-on-you

Which services let themselves train AI on your data, with the exact clause and the day it changed.

Work in progress. So far it reads the version history of terms of service and privacy policies, and finds the passages in each one that say whether your data trains AI models.

## Run it

Needs Node 24, pnpm and git.

```sh
pnpm install
pnpm collect
pnpm corpus
```

`collect` downloads the document histories (about 140 MB). `corpus` writes `data/corpus.json`: every document with the date of each recorded version.

## Finding the clause

Each document is split into passages that are exact quotes of it. For one fixed question, "Does the service use your data or content to train artificial intelligence or machine learning models?", the passages of a document are ranked three ways: by shared words (BM25), by meaning (bge-m3 embeddings, run locally with [Ollama](https://ollama.com)), and by both, merged with reciprocal rank fusion.

`pnpm evaluate` compares them on 60 documents fixed at one date. 19 of the 60 have at least one passage that answers the question, 37 passages in all.

| Ranked by | Answer in top 1 | top 3 | top 5 | top 10 | Answering passages found in top 5 | top 10 |
| --------- | --------------- | ----- | ----- | ------ | --------------------------------- | ------ |
| Words     | 63.2%           | 89.5% | 94.7% | 100%   | 90.3%                             | 98.9%  |
| Meaning   | 68.4%           | 94.7% | 100%  | 100%   | 81.7%                             | 93.0%  |
| Both      | 68.4%           | 94.7% | 100%  | 100%   | 94.8%                             | 100%   |

What this does and does not show:

- With 19 documents, one document is 5 points. The three methods are not reliably different; what holds is that ten passages are enough to contain the answer.
- 40 of the 60 documents were picked because they mention AI at all. Only 19 of them say anything about training on your data, so most of the work is recognising silence.
- The passages were judged by a language model, not by people, and only passages that one of the methods or a keyword search surfaced were judged. A clause that all of them missed would not be counted.

To rebuild the judged set from scratch, `pnpm pool` writes the candidates to `eval/pool.jsonl`.

## Data

The documents come from Open Terms Archive contributors, who record each published version of these documents as a git commit. This project reads two of their collections, both under ODC-BY 1.0:

- [contrib](https://github.com/OpenTermsArchive/contrib-versions)
- [genai-contrib](https://github.com/OpenTermsArchive/genai-contrib-versions)

## License

MIT
