import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "fs"
import os from "os"
import path from "path"
import {
  changedSince,
  checkSite,
  reportOf,
  scriptProblem,
  neededFileProblems,
  siteProblems,
  sourcesOf,
} from "./siteCheck"

const page = (title: string, { head = "", body = "", description = "About it." } = {}) =>
  `<!DOCTYPE html><html><head><title>${title}</title>` +
  `<meta name="description" content="${description}"/>${head}</head><body>${body}</body></html>`

/** The problems of a site made of `pages`, by file, with `others` as its files that are not pages. */
const check = (pages: Record<string, string>, others: string[] = []) =>
  Object.fromEntries(
    siteProblems(new Set([...Object.keys(pages), ...others]), new Map(Object.entries(pages))),
  )

const noindex = '<meta name="robots" content="noindex"/>'

describe("the build that is checked", () => {
  test("a folder that is not there is not a site", async () => {
    await assert.rejects(checkSite("no-such-folder"), /no no-such-folder folder; build/)
  })

  test("a source newer than the build is named, and a draft is not", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-"))
    const at = (file: string) => path.join(dir, file)
    fs.mkdirSync(at("content/_drafts"), { recursive: true })
    fs.mkdirSync(at("public"))
    const files = [
      "public/index.html",
      "content/old.md",
      "content/new.md",
      "content/_drafts/new.md",
    ]
    for (const file of files) {
      fs.writeFileSync(at(file), "")
      const time = file.includes("new") ? 200 : file.includes("old") ? 50 : 100
      fs.utimesSync(at(file), time, time)
    }
    assert.deepStrictEqual(changedSince(at("public"), [at("content"), at("gone.ts")]), [
      at("content/new.md"),
    ])
  })
})

describe("reportOf", () => {
  test("a page is named with the note it comes from", () => {
    const sources = sourcesOf('{"life/index":{"filePath":"life/life.md"},"tags/go":{}}')
    const report = reportOf(new Map([["life/index.html", ["no title"]]]), sources)
    assert.deepStrictEqual(report, ["life/index.html (content/life/life.md)\n  - no title"])
  })

  test("a problem that many pages share is reported once, and theirs alone stay", () => {
    const pages = Array.from({ length: 10 }, (_, i) => `${i}.html`)
    const problems = new Map(pages.map((file) => [file, ["dead link: /x"]]))
    problems.set("9.html", ["dead link: /x", "no title"])
    assert.deepStrictEqual(reportOf(problems, new Map()), [
      "10 files, such as 0.html\n  - dead link: /x",
      "9.html\n  - no title",
    ])
  })
})

describe("siteProblems", () => {
  test("two searchable pages cannot share a title", () => {
    const found = check({ "a.html": page("Same"), "b.html": page("Same") })
    assert.deepStrictEqual(found, { "b.html": ['same title as a.html: "Same"'] })
    const hidden = { "a.html": page("Same"), "b.html": page("Same", { head: noindex }) }
    assert.deepStrictEqual(check(hidden), {})
  })

  test("a searchable page needs a description, and every page a title", () => {
    const bare = { description: "" }
    assert.deepStrictEqual(check({ "a.html": page("A", bare) }), { "a.html": ["no description"] })
    assert.deepStrictEqual(check({ "a.html": page("A", { ...bare, head: noindex }) }), {})
    assert.deepStrictEqual(check({ "404.html": page("Not Found", bare) }), {})
    const icon = { head: noindex, body: "<svg><title>An icon</title></svg>" }
    assert.deepStrictEqual(check({ "a.html": page("", icon) }), { "a.html": ["no title"] })
  })

  test("a heading cannot skip a level on the way down", () => {
    const body = (levels: number[]) => ({ body: levels.map((n) => `<h${n}>x</h${n}>`).join("") })
    assert.deepStrictEqual(check({ "a.html": page("A", body([2, 3, 1, 2, 3, 4, 2])) }), {})
    assert.deepStrictEqual(check({ "a.html": page("A", body([1, 3])) }), {
      "a.html": ["heading level jumps from h1 to h3"],
    })
  })

  test("a link inside the site leads to a built file", () => {
    const links = (...hrefs: string[]) => ({
      body: hrefs.map((href) => `<a href="${href}">x</a>`).join(""),
    })
    const good = links("./b", "../", "../c", "/d%26e/", "#x", "", "../f.pdf", "https://x.com/y")
    const pages = {
      "index.html": page("Home", links("a/", "mailto:a@example.com")),
      "a/index.html": page("A", good),
      "a/b.html": page("B", links("../c?x=1#y", ".")),
      "c.html": page("C"),
      "d&e/index.html": page("D"),
    }
    assert.deepStrictEqual(check(pages, ["f.pdf"]), {})
    assert.deepStrictEqual(check({ "a/b.html": page("B", links("c", "/%E0")) }), {
      "a/b.html": ["dead link: c", "dead link: /%E0"],
    })
  })

  test("a social image is a built file", () => {
    const image = (url: string) => ({ head: `<meta property="og:image" content="${url}"/>` })
    const files = ["static/a.jpg"]
    const good = image("https://grokkingtech.io/static/a.jpg")
    assert.deepStrictEqual(check({ "a.html": page("A", good) }, files), {})
    const doubled = "https://grokkingtech.io/static//static/a.jpg"
    assert.deepStrictEqual(check({ "a.html": page("A", image(doubled)) }, files), {
      "a.html": [`missing social image: ${doubled}`],
    })
  })

  test("a view of a base block shows entries", () => {
    const view = (inner: string) => `<h2>Talks</h2><div class="bases-view is-active">${inner}</div>`
    const problem = { "a.html": ['the `base` block under "Talks" shows no entries'] }
    const card = '<div class="bases-card">A talk</div>'
    assert.deepStrictEqual(check({ "a.html": page("A", { body: view(card) }) }), {})
    assert.deepStrictEqual(check({ "a.html": page("A", { body: view("") }) }), problem)
    const none = '<div class="bases-empty">No data</div>'
    assert.deepStrictEqual(check({ "a.html": page("A", { body: view(none) }) }), problem)
  })

  test("the 404 page is not a forward", () => {
    const forward = '<html><head><meta http-equiv="refresh" content="0; url=./a"></head></html>'
    assert.deepStrictEqual(check({ "404.html": forward, "a.html": page("A") }), {
      "404.html": ["forwards to another page; an alias is named 404"],
    })
  })

  test("a forward is not checked", () => {
    const forward = '<title>a</title><meta http-equiv="refresh" content="0; url=./a"/>'
    assert.deepStrictEqual(check({ "old.html": forward, "a.html": page("a") }), {})
  })
})

describe("scriptProblem", () => {
  test("a script that does not parse is reported, and one that does is not", () => {
    assert.match(scriptProblem("const a = 1\nif (a) b()\nc()\nelse d()") ?? "", /Unexpected "else"/)
    assert.strictEqual(scriptProblem("export const a = await import('./b.js')"), undefined)
  })
})

describe("neededFileProblems", () => {
  const built = {
    "index.xml": "<item>",
    "sitemap.xml": "<loc>",
    "static/codapi-editor.js": "attachEditors",
    "static/contentIndex.json": '{"a":{"title":"A"}}',
  }
  const problems = (files: Record<string, string>) =>
    Object.fromEntries(neededFileProblems(new Set(Object.keys(files)), (file) => files[file]))

  test("a file that is missing or empty is reported", () => {
    assert.deepStrictEqual(problems(built), {})
    const { "sitemap.xml": _, ...rest } = built
    assert.deepStrictEqual(problems({ ...rest, "static/contentIndex.json": "{}" }), {
      "sitemap.xml": ["not built"],
      "static/contentIndex.json": ["built without content"],
    })
  })

  test("only a site with the chat page needs the chat's text", () => {
    const chat = { ...built, "ask.html": "" }
    assert.deepStrictEqual(problems(chat), { "ask-corpus.txt": ["not built"] })
    assert.deepStrictEqual(problems({ ...chat, "ask-corpus.txt": "" }), {
      "ask-corpus.txt": ["built without content"],
    })
    assert.deepStrictEqual(problems({ ...chat, "ask-corpus.txt": '<page url="a">' }), {})
  })
})
