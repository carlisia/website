import { execFileSync } from "child_process"
import fs from "fs"
import path from "path"
import { pathToFileURL } from "url"
import { readFrontmatterData } from "../plugins/builtins/frontmatter"

const DRAFTS = "_drafts"

const slash = (file: string) => file.split(path.sep).join("/")
const withoutExtension = (file: string) => file.replace(/\.md$/, "")

function markdownFiles(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.join(entry.parentPath, entry.name))
}

/** Whether git knows the file, or any file in the folder: it may already be on the site. */
function inGit(file: string): boolean {
  return execFileSync("git", ["ls-files", "--", file], { encoding: "utf8" }).trim() !== ""
}

/**
 * Every name a link can use for the page: its path, its file name and its aliases. An index
 * page, and a note named after its folder, are also reached by the folder.
 */
function namesOf(contentDir: string, file: string): string[] {
  const relative = withoutExtension(slash(path.relative(contentDir, file)))
  const name = path.posix.basename(relative)
  const folder = path.posix.dirname(relative)
  const names = name === "index" ? [relative] : [relative, name]
  if (name === "index" || name === path.posix.basename(folder)) names.push(folder)
  // A page whose frontmatter is damaged can still be moved; only its aliases are not known.
  try {
    const { aliases } = readFrontmatterData(fs.readFileSync(file))
    names.push(...[aliases ?? []].flat().map(String))
  } catch {}
  return names
}

const comparable = (name: string) => name.trim().toLowerCase().replace(/\s+/g, "-")

/** The pages that `text` links to, as wikilinks or as Markdown links, ready to compare. */
function targetsOf(text: string): string[] {
  const wikilinks = [...text.matchAll(/\[\[([^\]|#\\]+)/g)].map((match) => match[1])
  const links = [...text.matchAll(/\]\((?:<([^>#?]+)|([^)\s#?<]+))/g)].map((match) => {
    const link = match[1] ?? match[2]
    try {
      return decodeURIComponent(link)
    } catch {
      return link
    }
  })
  return [...wikilinks, ...links].flatMap((target) => {
    const name = comparable(withoutExtension(target).replace(/\/$/, ""))
    // An address, or a path from any folder, is also compared by its end.
    const ends = name.split("/").map((_, i, parts) => parts.slice(i).join("/"))
    return [name, ...ends]
  })
}

/** The live pages that link to `page`, a file or a folder; pages inside it do not count. */
export function linksTo(contentDir: string, page: string): string[] {
  const inside = fs.statSync(page).isDirectory() ? markdownFiles(page) : [page]
  const names = new Set(inside.flatMap((file) => namesOf(contentDir, file)).map(comparable))
  if (fs.statSync(page).isDirectory()) names.add(comparable(slash(path.relative(contentDir, page))))
  return markdownFiles(contentDir)
    .filter((file) => !slash(path.relative(contentDir, file)).startsWith(`${DRAFTS}/`))
    .filter((file) => !inside.includes(file))
    .filter((file) => targetsOf(fs.readFileSync(file, "utf8")).some((name) => names.has(name)))
    .map((file) => slash(path.relative(contentDir, file)))
    .sort()
}

/** The path as the disk spells it, whose case git, unlike macOS, tells apart. */
function asOnDisk(contentDir: string, file: string): string {
  const real = fs.realpathSync.native
  return path.join(contentDir, path.relative(real(contentDir), real(file)))
}

// Never replaces a file, even one that appears after the check: drafts have no copy in git, and
// a rename would. A link to an existing name fails, and keeps the file's dates, as a copy
// would not.
function move(from: string, folder: string): string {
  const to = path.join(folder, path.basename(from))
  if (fs.existsSync(to)) throw new Error(`${to} already exists`)
  fs.mkdirSync(folder, { recursive: true })
  if (fs.statSync(from).isDirectory()) {
    fs.renameSync(from, to)
  } else {
    fs.linkSync(from, to)
    fs.unlinkSync(from)
  }
  return to
}

/**
 * Moves a page, or a folder of pages, into the drafts: a post to `_drafts/thoughts`, any
 * other page to `_drafts/notes`. A page that git knows may be on the live site, so moving
 * it takes `live`. Returns the new path and the live pages whose links to it now break.
 */
export function park(
  page: string,
  { contentDir = "content", live = false, isInGit = inGit } = {},
): { to: string; linkedFrom: string[] } {
  let from = path.normalize(page).replace(/[\\/]$/, "")
  let relative = slash(path.relative(contentDir, from))
  if (relative === "" || relative.startsWith("..")) throw new Error(`${page} is not a page`)
  if (relative.startsWith(DRAFTS)) throw new Error(`${page} is already a draft`)
  if (!fs.existsSync(from)) throw new Error(`${page} does not exist`)
  from = asOnDisk(contentDir, from)
  relative = slash(path.relative(contentDir, from))
  if (!live && isInGit(from)) {
    throw new Error(`${page} is in git and may be live; add --live to take it off the site`)
  }
  const linkedFrom = linksTo(contentDir, from)
  const kind = relative.startsWith("thoughts/") ? "thoughts" : "notes"
  return { to: move(from, path.join(contentDir, DRAFTS, kind)), linkedFrom }
}

/**
 * Moves a draft, or a folder of drafts, into a live folder that exists: a misspelled one would
 * publish the page at the wrong address. Returns the new path.
 */
export function unpark(draft: string, folder: string, contentDir = "content"): string {
  const from = path.normalize(draft).replace(/[\\/]$/, "")
  if (!slash(path.relative(contentDir, from)).startsWith(`${DRAFTS}/`)) {
    throw new Error(`${draft} is not a draft`)
  }
  const target = slash(path.relative(contentDir, folder))
  if (target.startsWith("..") || target.startsWith(DRAFTS)) {
    throw new Error(`${folder} is not a live folder`)
  }
  if (!fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`${folder} is not a folder; check its spelling, or create it first`)
  }
  return move(from, folder)
}

const USAGE = `usage:
  npx tsx quartz/custom/drafts.ts park [--live] <page or folder>...
  npx tsx quartz/custom/drafts.ts unpark <draft or folder> <live folder>`

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...rest] = process.argv.slice(2)
  const live = rest.includes("--live")
  const paths = rest.filter((arg) => arg !== "--live")
  try {
    if (command === "park" && paths.length > 0) {
      for (const page of paths) {
        const { to, linkedFrom } = park(page, { live })
        console.log(`${page} -> ${to}`)
        for (const file of linkedFrom) console.log(`  now a dead link in content/${file}`)
      }
    } else if (command === "unpark" && paths.length === 2) {
      console.log(`${paths[0]} -> ${unpark(paths[0], paths[1])}`)
    } else {
      throw new Error(USAGE)
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  }
}
