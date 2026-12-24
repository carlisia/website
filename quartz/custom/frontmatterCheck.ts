import fs from "fs"
import path from "path"
import { pathToFileURL } from "url"
import { readFrontmatterData } from "../plugins/builtins/frontmatter"
import { hasEventDate, isAppearance, isPost } from "./pageDates"
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from "./searchText"

// Every key a page of this site may set. A key outside this list is taken for a typo
// ("decription"), which the site would otherwise ignore without a word.
const KNOWN_KEYS = new Set([
  ...["title", "description", "searchTitle", "socialDescription", "socialImage"],
  ...["tags", "aliases", "id"],
  ...["created", "updated", "draft", "comments", "permalink", "cssclasses", "noindex", "unlisted"],
  // The cards on the speaking page.
  ...["event", "eventDate", "kind", "cover", "dates", "episodes"],
])

/** How many letters to add, drop or change to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      const changed = row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      next.push(Math.min(changed, row[j] + 1, next[j - 1] + 1))
    }
    row = next
  }
  return row[b.length]
}

/** What to do about a key that no page may set. */
function insteadOf(key: string): string {
  const near = [...KNOWN_KEYS]
    .map((known) => ({ known, by: distance(key.toLowerCase(), known.toLowerCase()) }))
    .sort((a, b) => a.by - b.by)[0]
  if (near.by <= 2 && near.by < key.length / 2) return `did you mean \`${near.known}\`?`
  return "remove it, or add it to KNOWN_KEYS in quartz/custom/frontmatterCheck.ts"
}

const isEmpty = (value: unknown) => value === undefined || value === null || value === ""

// Keys that hide a page. The site hides it for `true` alone, so "true" and yes show the page.
const FLAGS = ["draft", "noindex", "unlisted"]

/**
 * Whether the value is a date that starts with a day of the calendar, written YYYY-MM-DD.
 * JavaScript reads 2026-02-31 as March 3 and "12/3" as a day in 2001.
 */
function isDate(value: unknown): boolean {
  if (value instanceof Date) return !isNaN(value.getTime())
  if (typeof value !== "string" || isNaN(new Date(value).getTime())) return false
  const day = /^\d{4}-\d{2}-\d{2}(?!\d)/.exec(value)?.[0]
  const read = new Date(`${day}T00:00:00Z`)
  return !isNaN(read.getTime()) && read.toISOString().startsWith(day!)
}

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()

/** Whether `name` is the event's name, or one opens with the other ("Go Time 156: ..."). */
function namedAfter(event: string, name: string): boolean {
  const [a, b] = [words(event) + " ", words(name) + " "]
  return a.startsWith(b) || b.startsWith(a)
}

/** Whether the value is a date written as YYYY-MM-DD, which YAML may hand over as a date. */
const isDay = (value: unknown) =>
  isDate(value) && (value instanceof Date || /^\d{4}-\d{2}-\d{2}$/.test(String(value)))

/**
 * What is wrong with a page's frontmatter, one sentence each; empty when nothing is.
 * `relativePath` is the file's path inside the content folder ("thoughts/a post.md") and
 * `data` its frontmatter as written, before Quartz renames or fills in any key.
 */
export function frontmatterProblems(relativePath: string, data: Record<string, unknown>): string[] {
  const problems: string[] = []
  for (const key of Object.keys(data)) {
    if (!KNOWN_KEYS.has(key)) problems.push(`unknown key \`${key}\`; ${insteadOf(key)}`)
  }
  for (const key of FLAGS) {
    if (!isEmpty(data[key]) && typeof data[key] !== "boolean") {
      problems.push(`\`${key}\` is ${JSON.stringify(data[key])}; write true or false, unquoted`)
    }
  }
  if (isEmpty(data.title)) problems.push("no `title`")
  const tags = typeof data.tags === "string" ? data.tags.split(",") : (data.tags ?? [])
  const bad = Array.isArray(tags)
    ? tags.findIndex((tag) => typeof tag === "object" || !/[^\s\p{P}]/u.test(String(tag)))
    : 0
  if (bad >= 0) {
    const which = Array.isArray(tags) ? `, number ${bad + 1}: ${JSON.stringify(tags[bad])}` : ""
    problems.push(`\`tags\` has an empty or unreadable tag${which}`)
  }
  if (isPost(relativePath) && !isDate(data.created)) {
    problems.push("a post needs a `created` date, such as `2026-01-31 (PT)`")
  }
  if (!isPost(relativePath)) {
    for (const key of ["created", "updated"].filter((key) => !isEmpty(data[key]))) {
      problems.push(`\`${key}\` is not used outside posts; remove it`)
    }
  }
  // searchTitle is what search results show; title stands in for it when it is not set.
  const titleKey = isEmpty(data.searchTitle) ? "title" : "searchTitle"
  const searched = data[titleKey]
  if (typeof searched === "string" && searched.length > MAX_TITLE_LENGTH) {
    const fix = titleKey === "title" ? "; add a shorter `searchTitle`" : ""
    problems.push(
      `\`${titleKey}\` is ${searched.length} characters; the limit is ${MAX_TITLE_LENGTH}${fix}`,
    )
  }
  // socialDescription is what search results and social cards show; description stands in
  // for it when it is not set.
  const key = isEmpty(data.socialDescription) ? "description" : "socialDescription"
  const shown = data[key]
  if (typeof shown === "string" && shown.length > MAX_DESCRIPTION_LENGTH) {
    problems.push(
      `\`${key}\` is ${shown.length} characters; the limit is ${MAX_DESCRIPTION_LENGTH}`,
    )
  }
  if (hasEventDate(relativePath) && !isDay(data.eventDate)) {
    problems.push("a talk, an episode or a show needs an `eventDate`, such as `2026-01-31`")
  }
  // The same show or conference can come again, so its name cannot tell two appearances apart.
  if (isAppearance(relativePath) && typeof data.event === "string") {
    const { event, title } = data
    if (typeof title === "string" && namedAfter(event, title)) {
      problems.push(`\`title\` names the event, "${event}"; use the name of the talk or episode`)
    }
    if (namedAfter(event, path.posix.basename(relativePath, ".md"))) {
      problems.push(`the file is named after the event, "${event}"; use the talk or episode`)
    }
  }
  const aliases = Array.isArray(data.aliases) ? data.aliases : [data.aliases]
  if (aliases.some((alias) => alias === "Untitled")) {
    problems.push("alias `Untitled`, which Obsidian gives a new note; remove it")
  }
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

/** The path that the rules judge a page by: a draft post is judged as the post it becomes. */
const judgedAs = (relativePath: string) => relativePath.replace(/^_drafts\/(?=thoughts\/)/, "")

/**
 * Checks the given Markdown files and folders of them, or every page in `content` when none is
 * given, and prints each problem, a file that cannot be read among them. Returns how many
 * files have one.
 */
export function checkFiles(files: string[], contentDir = "content"): number {
  let failed = 0
  if (!fs.existsSync(contentDir)) {
    throw new Error(`no ${contentDir} folder here; run this from the root of the repository`)
  }
  const isFolder = (file: string) => fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()
  const checked = (files.length > 0 ? files : [contentDir]).flatMap((file) =>
    isFolder(file) ? markdownFiles(file) : [file],
  )
  if (checked.length === 0) throw new Error(`no pages in ${contentDir}`)
  for (const file of checked) {
    const relativePath = judgedAs(path.relative(contentDir, file).split(path.sep).join("/"))
    let problems: string[]
    try {
      if (!fs.existsSync(file)) throw new Error("does not exist; check its spelling")
      problems = frontmatterProblems(relativePath, readFrontmatterData(fs.readFileSync(file)))
    } catch (err) {
      problems = [err instanceof Error ? err.message : String(err)]
    }
    if (problems.length === 0) continue
    failed++
    console.error(`${file}\n${problems.map((problem) => `  - ${problem}`).join("\n")}`)
  }
  if (failed === 0) console.log(`frontmatter: no problems in ${checked.length} page(s)`)
  return failed
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const failed = checkFiles(process.argv.slice(2))
    if (failed > 0) throw new Error(`\nfrontmatter: ${failed} file(s) need fixing`)
  } catch (err) {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  }
}
