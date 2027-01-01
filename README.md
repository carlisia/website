# README

<div align="center">

[![Netlify Status](https://api.netlify.com/api/v1/badges/95a90ab6-8c42-44f1-83bc-076d1a9be9a6/deploy-status)](https://app.netlify.com/projects/carlisia/deploys)
[![Site checks](https://github.com/carlisia/website/actions/workflows/site-checks.yaml/badge.svg?branch=main)](https://github.com/carlisia/website/actions/workflows/site-checks.yaml)
[![CodeQL](https://github.com/carlisia/website/actions/workflows/github-code-scanning/codeql/badge.svg?branch=main)](https://github.com/carlisia/website/actions/workflows/github-code-scanning/codeql)

</div>

## Working on this site

### Where things are

- **Site settings and plugin options:** `quartz.config.yaml`. It holds only what differs from `quartz.config.default.yaml`.
- **Layout, and what YAML cannot express:** `quartz.ts`.
- **This site's own code:** `quartz/custom/`, wired in by `quartz.ts`. Styles are in `quartz/styles/custom.scss`.
- **Plugins:** installed packages under `node_modules/@quartz-community/`. Read a plugin's `README.md` and `dist/index.js` there to see what it does.
- **Images used by pages and social cards:** `quartz/static/`.
- **Deployment:** Netlify builds `main` with `npx quartz build`. `netlify link` connects a clone to the site; the build runs with `TZ=America/Los_Angeles`.

### Content

- **Posts** are the pages in `content/thoughts/`. A post shows its `created` date, so every post needs `created: YYYY-MM-DD (PT)` in its frontmatter. Posts are what the RSS feed, `/index.xml`, lists.
- **Talks, panels, episodes and interviews** are the pages in `content/about/speaking/<year>/`, and the shows are in `content/about/speaking/shows/`. Each one shows its `eventDate`, so it needs `eventDate: YYYY-MM-DD` in its frontmatter.
- **Notes** are every other page. A note automatically shows the date of the last commit that changed it. Leave dates out of its frontmatter: once the note is committed, a date there would not change the one shown.
- **`searchTitle`** is a shorter title for search results, for a page whose `title` is over 60 characters. The page itself and its social cards keep `title`.
- **`socialDescription`** is the text search results and social cards show, with `description` standing in when it is not set. Keep it to 160 characters.
- **`noindex: true`** keeps a page out of search results, the sitemap and the RSS feed. The page stays on the site; remove the line once it has content to find. A folder without an index note gets a generated list page, which is always kept out; add an index note to bring the folder into search.
- **`unlisted: true`** keeps a page out of the site's own lists: the search box, the graph, the notes menu and "Mentioned by". Anyone with the link can still open it. Add `noindex: true` to keep it out of search results too.

Read [CODING_STANDARDS.md](./CODING_STANDARDS.md) before writing, editing or reviewing a page or code. It holds the rules for writing, images, publishing and code.

### Drafts

Drafts live in `content/_drafts/`, which git ignores: posts in `thoughts/`, every other page in `notes/`. Move pages, or whole folders of them, with:

```fish
npx tsx quartz/custom/drafts.ts park "content/thoughts/a post.md"
npx tsx quartz/custom/drafts.ts unpark \
  "content/_drafts/thoughts/a post.md" content/thoughts
```

`park` lists the live pages whose links it breaks. It refuses a page that is in git, which may be live; `--live` moves it anyway, and the page leaves the site with the next deploy. `unpark` moves only into a folder that exists.

### Preview

```fish
npx quartz build --serve
```

The site is then at <http://localhost:8080>, and rebuilds when a file changes.

An agent runs its own preview beside that one, with its own ports and output folder, and stops it when done:

```fish
npx quartz build --serve \
  --port 8090 --wsPort 3090 \
  -o .quartz-cache/preview
```

### Checks

- `npm run check` runs the type check, the format check and the frontmatter check. Notes and posts are not format-checked.
- `npm test` runs the tests.
- `npx tsx quartz/custom/frontmatterCheck.ts` runs the frontmatter check alone, on every page or only on the files named after the command.
- `npx tsx quartz/custom/siteCheck.ts` checks the site last built in `public/`: duplicate titles, missing descriptions, skipped heading levels, dead links inside the site, and missing social images.
- The pre-commit hook in `.githooks/` runs all but the built-site check, on the last commit plus what is staged. Edits that are not staged are left out.
- The pre-push hook builds the commit going to `main` and runs the built-site check on it, since Netlify deploys without waiting for the workflow.
- Enable both hooks once per clone with `git config core.hooksPath .githooks`.
- The `Site checks` workflow runs all of them, with a full build, on every push to `main` and on pull requests.

## License

The content of this repository is published under [CC0 1.0](./LICENSE). Quartz, the software that generates the site, is under the [MIT license](https://github.com/jackyzha0/quartz/blob/v5/LICENSE.txt).

## Built with

- [Quartz 5 - static site generator](https://quartz.jzhao.xyz/)

- [Netlify - deployment](https://www.netlify.com/)
