import test, { describe } from "node:test"
import assert from "node:assert"
import { MAX_SOCIAL_LENGTH, frontmatterProblems } from "./frontmatterCheck"

const long = "x".repeat(MAX_SOCIAL_LENGTH + 1)

describe("frontmatterProblems", () => {
  test("a complete post and a complete note pass", () => {
    const post = { title: "A post", created: "2025-05-29 (PT)", tags: "go" }
    assert.deepStrictEqual(frontmatterProblems("thoughts/a post.md", post), [])
    assert.deepStrictEqual(frontmatterProblems("ai/a note.md", { title: "A note" }), [])
  })

  test("a misspelled key is reported", () => {
    const problems = frontmatterProblems("life/life.md", { title: "Life", decription: "..." })
    assert.deepStrictEqual(problems, ["unknown key `decription`"])
  })

  test("a page needs a title", () => {
    assert.deepStrictEqual(frontmatterProblems("ai/a note.md", { title: null }), ["no `title`"])
  })

  test("a post needs a created date; a note and the posts' index page do not", () => {
    for (const created of [undefined, null, "", "soon"]) {
      const problems = frontmatterProblems("thoughts/a post.md", { title: "A post", created })
      assert.strictEqual(problems.length, 1)
      assert.match(problems[0], /needs a `created` date/)
    }
    assert.deepStrictEqual(frontmatterProblems("thoughts/index.md", { title: "All" }), [])
    assert.deepStrictEqual(frontmatterProblems("ai/a note.md", { title: "A note" }), [])
  })

  test("the text a social card shows has a length limit", () => {
    const note = (data: object) => frontmatterProblems("ai/a note.md", { title: "A note", ...data })
    assert.match(note({ socialDescription: long })[0], /`socialDescription` is 201 characters/)
    assert.match(note({ description: long })[0], /`description` is 201 characters/)
    // A long description is fine when a short socialDescription is shown instead.
    assert.deepStrictEqual(note({ description: long, socialDescription: "Short." }), [])
  })

  test("the alias a new Obsidian note starts with is reported", () => {
    const problems = frontmatterProblems("ai/a note.md", { title: "A note", aliases: ["Untitled"] })
    assert.deepStrictEqual(problems, ["alias `Untitled`"])
  })
})
