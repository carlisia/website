import fs from "fs"
import path from "path"
import { pathToFileURL } from "url"
import { readFrontmatterData } from "../plugins/builtins/frontmatter"
import { isPost } from "./pageDates"

/** The longest text a search result or a social card shows before cutting it off. */
export const MAX_SOCIAL_LENGTH = 200

// Every key a page of this site may set. A key outside this list is taken for a typo
// ("decription"), which the site would otherwise ignore without a word.
const KNOWN_KEYS = new Set([
  ...["title", "description", "searchTitle", "socialDescription", "socialImage"],
  ...["tags", "aliases", "id"],
  ...["created", "updated", "draft", "comments", "permalink", "cssclasses", "noindex"],
  // The cards on the speaking page.
  ...["event", "eventDate", "kind", "cover", "dates", "episodes"],
])

const isEmpty = (value: unknown) => value === undefined || value === null || value === ""

function isDate(value: unknown): boolean {
  if (value instanceof Date) return !isNaN(value.getTime())
  return typeof value === "string" && !isNaN(new Date(value).getTime())
}

/**
 * What is wrong with a page's frontmatter, one sentence each; empty when nothing is.
 * `relativePath` is the file's path inside the content folder ("thoughts/a post.md") and
 * `data` its frontmatter as written, before Quartz renames or fills in any key.
 */
export function frontmatterProblems(relativePath: string, data: Record<string, unknown>): string[] {
  const problems: string[] = []
  for (const key of Object.keys(data)) {
    if (!KNOWN_KEYS.has(key)) problems.push(`unknown key \`${key}\``)
  }
  if (isEmpty(data.title)) problems.push("no `title`")
  if (isPost(relativePath) && !isDate(data.created)) {
    problems.push("a post needs a `created` date, such as `2026-01-31 (PT)`")
  }
  // socialDescription is what search results and social cards show; description stands in
  // for it when it is not set.
  const key = isEmpty(data.socialDescription) ? "description" : "socialDescription"
  const shown = data[key]
  if (typeof shown === "string" && shown.length > MAX_SOCIAL_LENGTH) {
    problems.push(`\`${key}\` is ${shown.length} characters; the limit is ${MAX_SOCIAL_LENGTH}`)
  }
  const aliases = Array.isArray(data.aliases) ? data.aliases : [data.aliases]
  if (aliases.some((alias) => alias === "Untitled")) problems.push("alias `Untitled`")
  return problems
}

const SKIPPED_FOLDERS = new Set(["_drafts", "private", "templates", ".obsidian"])

function markdownFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return SKIPPED_FOLDERS.has(entry.name) ? [] : markdownFiles(full)
    return entry.name.endsWith(".md") ? [full] : []
  })
}

/**
 * Checks the given Markdown files, or every page in `content` when none is given, and
 * prints each problem. Returns how many files have one.
 */
export function checkFiles(files: string[], contentDir = "content"): number {
  let failed = 0
  for (const file of files.length > 0 ? files : markdownFiles(contentDir)) {
    const relativePath = path.relative(contentDir, file).split(path.sep).join("/")
    const problems = frontmatterProblems(relativePath, readFrontmatterData(fs.readFileSync(file)))
    if (problems.length === 0) continue
    failed++
    console.error(`${file}\n${problems.map((problem) => `  - ${problem}`).join("\n")}`)
  }
  return failed
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failed = checkFiles(process.argv.slice(2))
  if (failed > 0) {
    console.error(`\nfrontmatter: ${failed} file(s) need fixing`)
    process.exit(1)
  }
}
