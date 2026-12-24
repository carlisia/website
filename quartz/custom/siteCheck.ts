import fs from "fs"
import path from "path"
import { pathToFileURL } from "url"
import type { Element, Root } from "hast"
import { fromHtml } from "hast-util-from-html"
import { EXIT, visit } from "unist-util-visit"
import { transformSync } from "esbuild"
import { fontProblems } from "./googleFonts"

const SITE = "https://grokkingtech.io"

/** What the checks read from one built page. */
interface Page {
  file: string
  title: string
  description: string
  /** Whether search engines may list the page. */
  searchable: boolean
  /** The level of every heading, in page order. */
  headings: number[]
  links: string[]
  socialImages: string[]
}

function textOf(element: Element): string {
  let text = ""
  visit(element, "text", (node) => {
    text += node.value
  })
  return text.trim()
}

/** Whether the page only sends the visitor on to another address. */
function isForward(tree: Root): boolean {
  let found = false
  visit(tree, "element", (node) => {
    if (node.tagName !== "meta") return
    if (String(node.properties.httpEquiv).toLowerCase() !== "refresh") return
    found = true
    return EXIT
  })
  return found
}

function readPage(file: string, tree: Root): Page {
  const page: Page = {
    file,
    title: "",
    description: "",
    searchable: file !== "404.html",
    headings: [],
    links: [],
    socialImages: [],
  }
  visit(tree, "element", (node, _index, parent) => {
    const { tagName, properties } = node
    const inHead = parent?.type === "element" && parent.tagName === "head"
    if (tagName === "title" && inHead) page.title = textOf(node)
    if (/^h[1-6]$/.test(tagName)) page.headings.push(Number(tagName[1]))
    if (tagName === "a" && typeof properties.href === "string") page.links.push(properties.href)
    if (tagName !== "meta") return
    const name = String(properties.name ?? properties.property ?? "")
    const content = String(properties.content ?? "")
    if (name === "description") page.description = content.trim()
    if (name === "robots" && /noindex/i.test(content)) page.searchable = false
    if (name === "og:image" || name === "twitter:image") page.socialImages.push(content)
  })
  return page
}

/** The address a built file is served at: "a/index.html" at "/a/" and "a/b.html" at "/a/b". */
const addressOf = (file: string) =>
  "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")

/** Whether `link`, found on the page at `address`, leads to a built file or off the site. */
function leadsSomewhere(link: string, address: string, files: Set<string>): boolean {
  let pathname: string
  try {
    const url = new URL(link, SITE + encodeURI(address))
    if (url.origin !== SITE) return true
    pathname = decodeURIComponent(url.pathname)
  } catch {
    return false
  }
  const target = pathname.replace(/^\//, "").replace(/\/$/, "")
  const candidates =
    target === "" ? ["index.html"] : [target, `${target}.html`, `${target}/index.html`]
  return candidates.some((candidate) => files.has(candidate))
}

/**
 * What is wrong with a built site, as problems by file; empty when nothing is. `files` is
 * the path of every built file, and `html` the content of those that are pages.
 */
export function siteProblems(files: Set<string>, html: Map<string, string>): Map<string, string[]> {
  const problems = new Map<string, string[]>()
  const report = (file: string, problem: string) =>
    problems.set(file, [...(problems.get(file) ?? []), problem])
  const titles = new Map<string, string>()

  for (const [file, source] of html) {
    const tree = fromHtml(source)
    if (isForward(tree)) {
      // An alias named 404 replaces the page that readers get for an address that is not there.
      if (file === "404.html") report(file, "forwards to another page; an alias is named 404")
      continue
    }
    const page = readPage(file, tree)

    if (page.title === "") report(file, "no title")
    if (page.searchable) {
      const first = titles.get(page.title)
      if (first !== undefined) report(file, `same title as ${first}: "${page.title}"`)
      else titles.set(page.title, file)
      if (page.description === "") report(file, "no description")
    }
    page.headings.forEach((level, i) => {
      const before = page.headings[i - 1]
      if (before !== undefined && level > before + 1) {
        report(file, `heading level jumps from h${before} to h${level}`)
      }
    })
    const address = addressOf(file)
    for (const link of new Set(page.links)) {
      if (!leadsSomewhere(link, address, files)) report(file, `dead link: ${link}`)
    }
    for (const image of new Set(page.socialImages)) {
      if (!leadsSomewhere(image, address, files)) report(file, `missing social image: ${image}`)
    }
  }
  return problems
}

/**
 * What stops the browser from running a script; undefined when nothing does. The components'
 * scripts are strings that nothing else reads, and one mistake stops all those in the file.
 */
export function scriptProblem(source: string): string | undefined {
  try {
    transformSync(source, { loader: "js", logLevel: "silent" })
  } catch (err) {
    return `script does not parse: ${String(err).split("\n")[1] ?? err}`
  }
}

/**
 * Files that no page links to, so a missing one shows only in what stops working, each with
 * text that it holds unless it was written empty.
 */
const NEEDED = {
  "index.xml": "<item>",
  "sitemap.xml": "<loc>",
  "static/codapi-editor.js": "attachEditors",
  "static/contentIndex.json": '"title"',
}

/** What is wrong with the files the site needs besides its pages. `read` returns a file's text. */
export function neededFileProblems(
  files: Set<string>,
  read: (file: string) => string,
): Map<string, string[]> {
  // The chat answers from the corpus, so a site with the chat page needs it.
  const needed = files.has("ask.html") ? { ...NEEDED, "ask-corpus.txt": "<page " } : NEEDED
  const problems = new Map<string, string[]>()
  for (const [file, text] of Object.entries(needed)) {
    if (!files.has(file)) problems.set(file, ["not built"])
    else if (!read(file).includes(text)) problems.set(file, ["built without content"])
  }
  return problems
}

/** The Google Fonts stylesheet that a page links; undefined when it links none. */
export function googleFontsLink(source: string): string | undefined {
  let link: string | undefined
  visit(fromHtml(source), "element", ({ tagName, properties }) => {
    const href = String(properties.href ?? "")
    if (tagName !== "link" || !href.startsWith("https://fonts.googleapis.com/css2?")) return
    link = href
    return EXIT
  })
  return link
}

/** Checks the site built in `dir` and prints each problem. Returns how many files have one. */
export async function checkSite(dir: string): Promise<number> {
  const entries = fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join("/"))
    .sort()
  const pages = files.filter((file) => file.endsWith(".html"))
  if (pages.length === 0) throw new Error(`no pages in ${dir}; build the site first`)
  const html = new Map(pages.map((file) => [file, fs.readFileSync(path.join(dir, file), "utf8")]))
  const read = (file: string) => fs.readFileSync(path.join(dir, file), "utf8")
  const problems = siteProblems(new Set(files), html)
  for (const [file, list] of neededFileProblems(new Set(files), read)) problems.set(file, list)
  for (const file of files.filter((file) => file.endsWith(".js"))) {
    const problem = scriptProblem(fs.readFileSync(path.join(dir, file), "utf8"))
    if (problem) problems.set(file, [problem])
  }
  const fonts = googleFontsLink(html.get("index.html") ?? "")
  if (fonts) {
    try {
      const list = await fontProblems(fonts)
      if (list.length > 0) problems.set("quartz.config.yaml", list)
    } catch (err) {
      console.warn(`site: fonts not checked, Google Fonts could not be reached (${err})`)
    }
  }
  for (const [file, list] of problems) {
    console.error(`${file}\n${list.map((problem) => `  - ${problem}`).join("\n")}`)
  }
  return problems.size
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failed = await checkSite(process.argv[2] ?? "public")
  if (failed > 0) {
    console.error(`\nsite: ${failed} file(s) need fixing`)
    process.exit(1)
  }
}
