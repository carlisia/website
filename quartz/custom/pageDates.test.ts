import test, { describe } from "node:test"
import assert from "node:assert"
import { isPost, postDateCanMove } from "./pageDates"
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
