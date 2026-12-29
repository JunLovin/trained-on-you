# trained-on-you

Which services let themselves train AI on your data, with the exact clause and the day it changed.

Work in progress. So far it reads the version history of terms of service and privacy policies.

## Run it

Needs Node 24, pnpm and git.

```sh
pnpm install
pnpm collect
pnpm corpus
```

`collect` downloads the document histories (about 140 MB). `corpus` writes `data/corpus.json`: every document with the date of each recorded version.

## Data

The documents come from Open Terms Archive contributors, who record each published version of these documents as a git commit. This project reads two of their collections, both under ODC-BY 1.0:

- [contrib](https://github.com/OpenTermsArchive/contrib-versions)
- [genai-contrib](https://github.com/OpenTermsArchive/genai-contrib-versions)

## License

MIT
