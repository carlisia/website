/*
 * Quartz 4.5's address rules (quartz/util/path.ts and the frontmatter transformer of that
 * release). Quartz 4 kept a file name's case and most punctuation in its URL
 * ("ai/glossary/AI-agent", "tags/mcpAcademy") and gave a folder note ("life/Life.md") its own
 * page. Quartz 5 lowercases addresses, drops more punctuation and makes a folder note its
 * folder's index page. The site uses these rules to keep every address it published under
 * Quartz 4.5 working and to show tags as they were written.
 */

function sluggify(s: string): string {
  return s
    .split("/")
    .map((segment) =>
      segment
        .replace(/\s/g, "-")
        .replace(/&/g, "-and-")
        .replace(/%/g, "-percent")
        .replace(/\?/g, "")
        .replace(/#/g, ""),
    )
    .join("/")
    .replace(/\/$/, "")
}

/** The address of a content file, e.g. "ai/glossary/AI agent.md" -> "ai/glossary/AI-agent". */
export function v4SlugifyFilePath(fp: string): string {
  fp = fp.replace(/^\//, "").replace(/\/$/, "")
  let ext = fp.match(/\.[A-Za-z0-9]+$/)?.[0]
  const withoutExt = ext ? fp.slice(0, -ext.length) : fp
  if (ext === undefined || ext === ".md" || ext === ".html") ext = ""
  let slug = sluggify(withoutExt)
  if (slug === "_index" || slug.endsWith("/_index")) slug = slug.replace(/_index$/, "index")
  return slug + ext
}

/** The address of an `aliases` entry: the alias read as a Markdown file name. */
export function v4AliasSlug(alias: string): string {
  return v4SlugifyFilePath(alias + ".md")
}

/** A tag as an address segment and as shown: "Machine Learning" -> "Machine-Learning". */
export function v4SlugTag(tag: string): string {
  return tag
    .split("/")
    .map((segment) => sluggify(segment))
    .join("/")
}
