import test, { describe } from "node:test"
import assert from "node:assert"
import { PageTypePluginEntry } from "../plugins/types"
import { customizeFolderPages, customizeTagPages } from "./upstream"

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
