import test, { describe } from "node:test"
import assert from "node:assert"
import { PageTypePluginEntry } from "../plugins/types"
import { customizeFolderPages, customizeTagPages, Graph, SITE_GRAPH_HIDDEN } from "./upstream"

type Page = { slug: string; title: string; data: { frontmatter: Record<string, unknown> } }

const pageTypes = (name: string, slug: string) =>
  [
    { name: "FolderPage", generate: async () => [], body: () => () => null },
    { name: "TagPage", generate: async () => [], body: () => () => null },
  ].map((type) =>
    type.name === name
      ? { ...type, generate: async () => [{ slug, title: "Upstream", data: {} }] }
      : type,
  ) as unknown as PageTypePluginEntry[]

const generate = async (types: PageTypePluginEntry[], name: string) => {
  const type = types.find((t) => t.name === name)!
  const run = type.generate as unknown as (args: unknown) => Promise<Page[]>
  return run({ content: [], cfg: { pageTitle: "An Author", baseUrl: "example.org" } })
}

describe("generated listing pages", () => {
  test("a folder page is described and kept out of search results", async () => {
    const types = pageTypes("FolderPage", "talks/2017/index")
    customizeFolderPages(types)
    const [page] = await generate(types, "FolderPage")
    assert.strictEqual(page.title, "Folder: talks/2017")
    assert.ok(page.data.frontmatter.description)
    assert.strictEqual(page.data.frontmatter.noindex, true)
  })

  test("a tag page leaves noindex unset, since the page head hides every tag page", async () => {
    const types = pageTypes("TagPage", "tags/go")
    customizeTagPages(types)
    const [page] = await generate(types, "TagPage")
    assert.strictEqual(page.title, "Tag: go")
    assert.strictEqual(page.data.frontmatter.noindex, false)
  })
})

describe("the graph", () => {
  /** The addresses the graph leaves out of `pages`, read on the page at `current`. */
  const hidden = (pages: Record<string, string>, current: string, showTags = true) => {
    const found = new Map(Object.entries(pages).map(([slug, title]) => [slug, { title }]))
    const rule = new Function("e", "u", "l", "n", `let ${SITE_GRAPH_HIDDEN};return a`)
    return [...found.keys()].filter(rule(found, current, showTags, new Set(["tags/2016"])))
  }
  const pages = {
    "life/": "Life",
    ask: "Ask Rishia",
    "talks/": "Folder: talks",
    "talks/a": "Folder names",
    "tags/": "All tags",
    "tags/go": "Tag: go",
    "tags/2016": "Tag: 2016",
  }

  test("the chat, the list of all tags and the pages made for folders are left out", () => {
    assert.deepStrictEqual(hidden(pages, "life/"), ["ask", "talks/", "tags/", "tags/2016"])
    assert.deepStrictEqual(hidden(pages, "talks/"), ["ask", "tags/", "tags/2016"])
  })

  test("the plugin's own setting for tags still works", () => {
    const tags = ["tags/", "tags/go", "tags/2016"]
    assert.deepStrictEqual(hidden(pages, "life/", false), ["ask", "talks/", ...tags])
  })

  test("the installed plugin's script takes the site's rule", () => {
    assert.ok(String(Graph().afterDOMLoaded).includes(SITE_GRAPH_HIDDEN))
  })
})
