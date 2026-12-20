import test, { describe } from "node:test"
import assert from "node:assert"
import { PageDates, eventDate, isPost, postDateCanMove } from "./pageDates"
import type { QuartzPluginData } from "../plugins/vfile"

const data = (d: Record<string, unknown>) => d as unknown as QuartzPluginData

describe("isPost", () => {
  test("a page in thoughts/ is a post", () => {
    assert.strictEqual(isPost("thoughts/a post.md"), true)
    assert.strictEqual(isPost("thoughts/series/part 1.md"), true)
  })

  test("the section's index page and pages elsewhere are not", () => {
    assert.strictEqual(isPost("thoughts/index.md"), false)
    assert.strictEqual(isPost("thoughts/_index.md"), false)
    assert.strictEqual(isPost("ai/thoughts/a note.md"), false)
    assert.strictEqual(isPost("about/speaking/shows/the podlets.md"), false)
    assert.strictEqual(isPost(undefined), false)
  })
})

describe("postDateCanMove", () => {
  const created = new Date("2025-05-29 (PT)")

  test("a post whose created date is its frontmatter's stays put", () => {
    const post = data({
      relativePath: "thoughts/a post.md",
      frontmatter: { created: "2025-05-29 (PT)" },
      dates: { created },
    })
    assert.strictEqual(postDateCanMove(post), false)
  })

  test("a post with an empty or missing created date can move", () => {
    const birth = new Date()
    const empty = { relativePath: "thoughts/a post.md", dates: { created: birth } }
    assert.strictEqual(postDateCanMove(data({ ...empty, frontmatter: { created: "" } })), true)
    assert.strictEqual(postDateCanMove(data({ ...empty, frontmatter: {} })), true)
  })

  test("a note is never reported", () => {
    const note = data({ relativePath: "ai/a note.md", frontmatter: {}, dates: {} })
    assert.strictEqual(postDateCanMove(note), false)
  })
})

describe("eventDate", () => {
  const relativePath = "about/speaking/2019/a talk.md"
  const day = new Date(2019, 11, 16).getTime()
  const on = (value: unknown, path = relativePath) =>
    eventDate(data({ relativePath: path, frontmatter: { eventDate: value } }))?.getTime()

  test("a talk took place on the day written, in any time zone", () => {
    assert.strictEqual(on("2019-12-16"), day)
    assert.strictEqual(on(new Date("2019-12-16")), day)
  })

  test("a show has the day of its first episode", () => {
    assert.strictEqual(on("2019-12-16", "about/speaking/shows/a show.md"), day)
  })

  test("a page without a valid day, or outside the talks and shows, has none", () => {
    assert.strictEqual(on(undefined), undefined)
    assert.strictEqual(on("soon"), undefined)
    assert.strictEqual(on("2019-12-16", "about/speaking/a note.md"), undefined)
    assert.strictEqual(on("2019-12-16", "ai/a note.md"), undefined)
  })

  test("a talk shows that day, and keeps the date of its last change as `modified`", () => {
    const modified = new Date(2026, 11, 19)
    const file = {
      data: data({
        relativePath,
        frontmatter: { eventDate: "2019-12-16" },
        dates: { created: modified, modified, published: modified },
        fallbackDates: ["created", "published"],
      }),
    }
    const [plugin] = PageDates().markdownPlugins!({} as never) as (() => Function)[]
    plugin()(undefined, file)
    assert.strictEqual(file.data.defaultDateType, "created")
    assert.strictEqual(file.data.dates?.created?.getTime(), day)
    assert.strictEqual(file.data.dates?.modified, modified)
    assert.deepStrictEqual(file.data.fallbackDates, ["published"])
  })
})
