import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "fs"
import os from "os"
import path from "path"
import { checkFiles, frontmatterProblems } from "./frontmatterCheck"
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from "./searchText"

const long = "x".repeat(MAX_DESCRIPTION_LENGTH + 1)

describe("frontmatterProblems", () => {
  test("a complete post and a complete note pass", () => {
    const post = { title: "A post", created: "2025-05-29 (PT)", tags: "go" }
    assert.deepStrictEqual(frontmatterProblems("thoughts/a post.md", post), [])
    assert.deepStrictEqual(frontmatterProblems("ai/a note.md", { title: "A note" }), [])
  })

  test("a misspelled key is reported", () => {
    const problems = frontmatterProblems("life/life.md", { title: "Life", decription: "..." })
    assert.deepStrictEqual(problems, ["unknown key `decription`; did you mean `description`?"])
    const [problem] = frontmatterProblems("life/life.md", { title: "Life", mood: "good" })
    assert.match(problem, /^unknown key `mood`; remove it, or add it to KNOWN_KEYS/)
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
    assert.match(note({ socialDescription: long })[0], /`socialDescription` is 161 characters/)
    assert.match(note({ description: long })[0], /`description` is 161 characters/)
    // A long description is fine when a short socialDescription is shown instead.
    assert.deepStrictEqual(note({ description: long, socialDescription: "Short." }), [])
  })

  test("a title too long for a search result needs a shorter searchTitle", () => {
    const note = (data: Record<string, unknown>) => frontmatterProblems("ai/a note.md", data)
    const title = "x".repeat(MAX_TITLE_LENGTH + 1)
    assert.match(note({ title })[0], /`title` is 61 characters.*add a shorter `searchTitle`/)
    assert.match(note({ title, searchTitle: title })[0], /`searchTitle` is 61 characters/)
    assert.deepStrictEqual(note({ title, searchTitle: "Short" }), [])
    assert.deepStrictEqual(note({ title: "x".repeat(MAX_TITLE_LENGTH) }), [])
  })

  test("a date that only a post uses is reported anywhere else", () => {
    const data = { title: "A page", created: "2025-05-29 (PT)", updated: "2025-06-01 (PT)" }
    const problems = frontmatterProblems("ai/a note.md", data)
    assert.strictEqual(problems.length, 2)
    assert.match(problems[0], /`created` is not used outside posts/)
    assert.deepStrictEqual(frontmatterProblems("thoughts/a post.md", data), [])
    const empty = { title: "A note", created: "", updated: null }
    assert.deepStrictEqual(frontmatterProblems("ai/a note.md", empty), [])
  })

  test("a talk or an episode is named for itself, not for its event", () => {
    const check = (file: string, title: string, event = "Go Time") =>
      frontmatterProblems(`about/speaking/2020/${file}.md`, {
        title,
        event,
        eventDate: "2020-11-19",
      })
    assert.deepStrictEqual(check("when systems go wrong", "When systems Go wrong"), [])
    assert.match(check("when systems go wrong", "Go Time 156: When systems")[0], /`title` names/)
    assert.match(check("go time 156", "When systems Go wrong")[0], /the file is named after/)
    assert.match(check("a b", "A talk", "A B Conference")[0], /the file is named after/)
    // A show's own page carries the show's name.
    const show = { title: "Go Time", event: "Go Time", eventDate: "2016-05-19" }
    assert.deepStrictEqual(frontmatterProblems("about/speaking/shows/go time.md", show), [])
  })

  test("a talk, an episode or a show needs its date", () => {
    const check = (eventDate: unknown) =>
      frontmatterProblems("about/speaking/2020/a talk.md", { title: "A talk", eventDate })
    assert.deepStrictEqual(check("2020-11-19"), [])
    for (const missing of [undefined, null, "", "soon", "Nov 19, 2020"]) {
      assert.match(check(missing)[0], /needs an `eventDate`/)
    }
    const show = (data: object) =>
      frontmatterProblems("about/speaking/shows/a show.md", { title: "A show", ...data })
    assert.match(show({})[0], /needs an `eventDate`/)
    assert.deepStrictEqual(show({ eventDate: "2016-05-19" }), [])
    assert.deepStrictEqual(frontmatterProblems("about/speaking/a note.md", { title: "A" }), [])
  })

  test("the alias a new Obsidian note starts with is reported", () => {
    const problems = frontmatterProblems("ai/a note.md", { title: "A note", aliases: ["Untitled"] })
    assert.strictEqual(problems.length, 1)
    assert.match(problems[0], /^alias `Untitled`.*remove it/)
  })
})

describe("values that show a page or move its date", () => {
  test("a flag that is not true or false", () => {
    for (const key of ["draft", "noindex", "unlisted"]) {
      for (const value of ["yes", "true", 1]) {
        const [problem] = frontmatterProblems("a.md", { title: "A", [key]: value })
        assert.match(problem, new RegExp(`${key}.*write true or false`))
      }
      assert.deepStrictEqual(frontmatterProblems("a.md", { title: "A", [key]: true }), [])
    }
  })

  test("a date that is not a day of the calendar", () => {
    const post = (created: string) => frontmatterProblems("thoughts/a.md", { title: "A", created })
    for (const date of ["2026-02-31", "2026-02-31 (PT)", "draft 2", "12/3 (PT)", "2026-1-5"])
      assert.strictEqual(post(date).length, 1, date)
    for (const date of ["2026-02-28", "2028-02-29 (PT)", "2026-01-31T10:00:00-08:00"])
      assert.deepStrictEqual(post(date), [], date)
    const talk = { title: "A", eventDate: "2026-02-31" }
    assert.strictEqual(frontmatterProblems("about/speaking/2026/a.md", talk).length, 1)
  })
})

describe("tags", () => {
  const withTags = (tags: unknown) => frontmatterProblems("notes/a.md", { title: "A", tags })

  test("an empty or unreadable tag is a problem", () => {
    for (const tags of ["", "go,", ["go", " "], { a: "b" }, ["/"], ["go", null], [{ a: 1 }]])
      assert.strictEqual(withTags(tags).length, 1, JSON.stringify(tags))
  })

  test("the bad tag is named", () => {
    assert.match(withTags(["go", ""])[0], /number 2: ""$/)
  })

  test("words, numbers and symbols are tags, and a page can have none", () => {
    for (const tags of [undefined, null, [], "go", "go, ai", ["go", 2025], ["c++", "🚀"]])
      assert.deepStrictEqual(withTags(tags), [], JSON.stringify(tags))
  })
})

describe("checkFiles", () => {
  test("names a file it cannot read, and goes on to the next", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-"))
    fs.writeFileSync(path.join(dir, "a.md"), "---\ntitle: a: b\n---\n")
    fs.writeFileSync(path.join(dir, "b.md"), "---\ndescription: no title\n---\n")
    const errors = t.mock.method(console, "error", () => {})
    assert.strictEqual(checkFiles([], dir), 2)
    const printed = errors.mock.calls.map((call) => String(call.arguments[0]))
    assert.match(printed[0], /a\.md\n.*Invalid frontmatter/)
    assert.match(printed[1], /b\.md\n.*no `title`/)
  })

  test("a draft post is judged as a post, and a folder by its pages", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-"))
    const drafts = path.join(dir, "_drafts/thoughts")
    fs.mkdirSync(drafts, { recursive: true })
    const errors = t.mock.method(console, "error", () => {})
    fs.writeFileSync(path.join(drafts, "a.md"), "---\ntitle: A\ncreated: 2026-01-31\n---\n")
    assert.strictEqual(checkFiles([path.join(drafts, "a.md")], dir), 0)
    fs.writeFileSync(path.join(drafts, "b.md"), "---\ntitle: B\n---\n")
    assert.strictEqual(checkFiles([drafts], dir), 1)
    assert.match(String(errors.mock.calls[0].arguments[0]), /b\.md\n.*needs a `created` date/)
  })

  test("a missing file is named, and a missing content folder says where to run it", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-"))
    const errors = t.mock.method(console, "error", () => {})
    assert.strictEqual(checkFiles([path.join(dir, "no.md")], dir), 1)
    assert.match(String(errors.mock.calls[0].arguments[0]), /no\.md\n.*does not exist/)
    assert.throws(() => checkFiles(["a.md"], path.join(dir, "content")), /from the root/)
  })

  test("finding no page at all is a failure", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-"))
    assert.throws(() => checkFiles([], dir), /no pages/)
  })
})
