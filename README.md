# README

[![Netlify Status](https://api.netlify.com/api/v1/badges/95a90ab6-8c42-44f1-83bc-076d1a9be9a6/deploy-status)](https://app.netlify.com/projects/carlisia/deploys)

## Working on this site

### Where things are

- **Site settings and plugin options:** `quartz.config.yaml`. It holds only what differs from `quartz.config.default.yaml`.
- **Layout, and what YAML cannot express:** `quartz.ts`.
- **This site's own code:** `quartz/custom/`, wired in by `quartz.ts`. Styles are in `quartz/styles/custom.scss`.
- **Plugins:** installed packages under `node_modules/@quartz-community/`. Read a plugin's `README.md` and `dist/index.js` there to see what it does.
- **Images used by pages and social cards:** `quartz/static/`.
- **Deployment:** Netlify builds `main` with `npx quartz build`. `netlify link` connects a clone to the site; the build runs with `TZ=America/Los_Angeles`.

### Content

- **Posts** are the pages in `content/thoughts/`. A post shows its `created` date, which never changes, so every post needs `created: YYYY-MM-DD (PT)` in its frontmatter.
- **Talks, panels, episodes and interviews** are the pages in `content/about/speaking/<year>/`. One shows its `eventDate`, the day it took place, which never changes, so every one needs `eventDate: YYYY-MM-DD` in its frontmatter. The shows in `content/about/speaking/shows/` work the same way: their `eventDate` is the day of the first episode.
- **Notes** are every other page. A note shows the date of the last commit that changed it and needs no date in its frontmatter.
- **`searchTitle`** is a shorter title for search results, for a page whose `title` is over 60 characters. The page itself and its social cards keep `title`.
- **`socialDescription`** is the text search results and social cards show, with `description` standing in when it is not set. Keep it to 200 characters.
- **`noindex: true`** keeps a page out of search results and the sitemap. The page stays on the site; remove the line once it has content to find. A folder without an index note gets a generated list page, which is always kept out; add an index note to bring the folder into search.
- **`content/_drafts/`** is ignored by git and never published. Any other file in `content/` is published once it is committed.

The rules a review applies to writing, images, publishing and code are in [CODING_STANDARDS.md](./CODING_STANDARDS.md).

### Checks

- `npm run check` runs the type check and the format check. Notes and posts are not format-checked.
- `npm test` runs the tests.
- The frontmatter check covers every note and post, or only the files named after the command.
- The pre-commit hook in `.githooks/` runs all three on what is staged. Enable it once per clone with `git config core.hooksPath .githooks`.
- The `Site checks` workflow runs the same checks and a full build on every push to `main` and on pull requests.

To see frontmatter problems any time, without committing:

```fish
npx tsx quartz/custom/frontmatterCheck.ts
```

## License

To note: while the content of this repository is published under a [Creative Commons](./LICENSE) license, the software that powers the site generation uses [their own, distinct license](https://github.com/jackyzha0/quartz/blob/v4/LICENSE.txt).

## Built with

- [Quartz 5 - static site generator](https://quartz.jzhao.xyz/)

- [Netlify - deployment](https://www.netlify.com/)
