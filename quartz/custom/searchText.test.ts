import test, { describe } from "node:test"
import assert from "node:assert"
import { h } from "preact"
import { render } from "preact-render-to-string"
import { QuartzComponent, QuartzComponentProps } from "../components/types"
import { QuartzPluginData } from "../plugins/vfile"
import {
  MAX_DESCRIPTION_LENGTH,
  folderContents,
  listingDescription,
  searchTitle,
  titlesTagged,
  withSearchTitle,
} from "./searchText"

const SUFFIX = " - Site"
const cfg = { pageTitle: "An Author", baseUrl: "example.org" }
const note = (relativePath: string, title: string, tags: string[] = []) =>
  ({
    relativePath,
    slug: relativePath.replace(/\.md$/, "").replace(/ /g, "-"),
    frontmatter: { title, tags },
  }) as unknown as QuartzPluginData

describe("searchTitle", () => {
  test("the suffix is kept up to 60 characters and dropped past them", () => {
    const fits = "x".repeat(60 - SUFFIX.length)
    assert.strictEqual(searchTitle({ title: fits }, SUFFIX), fits + SUFFIX)
    assert.strictEqual(searchTitle({ title: fits + "x" }, SUFFIX), fits + "x")
  })

  test("a page's own searchTitle wins; an empty one does not", () => {
    assert.strictEqual(searchTitle({ title: "Long", searchTitle: "Short" }, SUFFIX), "Short - Site")
    assert.strictEqual(searchTitle({ title: "Long", searchTitle: " " }, SUFFIX), "Long - Site")
  })

  test("only the title element changes", () => {
    const title = "y".repeat(60)
    const Head: QuartzComponent = () =>
      h("head", null, h("title", null, "old"), h("meta", { property: "og:title", content: "old" }))
    const props = {
      cfg: { pageTitleSuffix: SUFFIX },
      fileData: { frontmatter: { title } },
    } as unknown as QuartzComponentProps
    const html = render(h(withSearchTitle(Head), props))
    assert.strictEqual(
      html,
      `<head><title>${title}</title><meta property="og:title" content="old"/></head>`,
    )
  })
})

describe("listing descriptions", () => {
  const intro = "Notes, posts and talks in career on example.org, by An Author"

  test("titles are sorted, listed once, and end in one mark", () => {
    assert.strictEqual(listingDescription("in career", ["B", "A", "B"], cfg), `${intro}: A; B.`)
    assert.strictEqual(listingDescription("in career", ["Why?"], cfg), `${intro}: Why?`)
    assert.strictEqual(listingDescription("in career", [], cfg), `${intro}.`)
  })

  test("titles that do not fit are left out whole", () => {
    const titles = ["a".repeat(45), "b".repeat(45), "c".repeat(45)]
    const text = listingDescription("in career", titles, cfg)
    assert.strictEqual(text, `${intro}: ${titles[0]}; and more.`)
    assert.strictEqual(listingDescription("in career", ["d".repeat(200)], cfg), `${intro}.`)
    assert.ok(text.length <= MAX_DESCRIPTION_LENGTH)
  })

  test("a tag takes in its nested tags, not tags that only start the same", () => {
    const files = [
      note("a.md", "A", ["go"]),
      note("b.md", "B", ["go/x"]),
      note("c.md", "C", ["gob"]),
    ]
    assert.deepStrictEqual(titlesTagged(files, "go"), ["A", "B"])
  })

  test("a folder lists its notes and subfolders, named as on disk", () => {
    const files = [
      note("my notes/a.md", "A"),
      note("my notes/sub folder/b.md", "B"),
      note("my notes two/c.md", "C"),
    ]
    assert.deepStrictEqual(folderContents(files, "my-notes"), {
      path: "my notes",
      titles: ["A", "sub folder"],
    })
  })
})
