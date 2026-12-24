import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "fs"
import os from "os"
import path from "path"
import { linksTo, park, parking, unpark, unparking } from "./drafts"

/** A content folder in a temporary directory, holding the given files. */
function contentWith(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drafts-"))
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), text)
  }
  return dir
}

const isInGit = () => false

describe("park", () => {
  test("a post goes to the draft posts and any other page to the draft notes", () => {
    const contentDir = contentWith({ "thoughts/a post.md": "post", "go/patterns/a.md": "note" })
    park(path.join(contentDir, "thoughts/a post.md"), { contentDir, isInGit })
    park(path.join(contentDir, "go/patterns/"), { contentDir, isInGit })
    const read = (file: string) => fs.readFileSync(path.join(contentDir, file), "utf8")
    assert.strictEqual(read("_drafts/thoughts/a post.md"), "post")
    assert.strictEqual(read("_drafts/notes/patterns/a.md"), "note")
    assert.ok(!fs.existsSync(path.join(contentDir, "thoughts/a post.md")))
  })

  test("a page in git stays put unless told to take it off the site", () => {
    const contentDir = contentWith({ "a.md": "note" })
    const page = path.join(contentDir, "a.md")
    assert.throws(() => park(page, { contentDir, isInGit: () => true }), /may be live/)
    assert.ok(fs.existsSync(page))
    park(page, { contentDir, isInGit: () => true, live: true })
    assert.ok(!fs.existsSync(page))
  })

  test("a draft of the same name is not overwritten", () => {
    const contentDir = contentWith({ "a.md": "new", "_drafts/notes/a.md": "old" })
    const page = path.join(contentDir, "a.md")
    assert.throws(() => park(page, { contentDir, isInGit }), /already exists/)
    assert.strictEqual(fs.readFileSync(page, "utf8"), "new")
  })

  test("only a page in the content folder that is not a draft can be parked", () => {
    const contentDir = contentWith({ "_drafts/notes/a.md": "" })
    const parked = (page: string) => () => park(path.join(contentDir, page), { contentDir })
    assert.throws(parked("_drafts/notes/a.md"), /already a draft/)
    assert.throws(parked("missing.md"), /does not exist/)
    assert.throws(parked("../a.md"), /is not a page/)
  })
})

describe("moving", () => {
  test("a page is found in git however its path is typed", (t) => {
    const contentDir = contentWith({ "thoughts/a post.md": "post" })
    const typed = path.join(contentDir, "Thoughts/A post.md")
    if (!fs.existsSync(typed)) return t.skip("this disk tells case apart")
    let asked = ""
    const isInGit = (file: string) => ((asked = path.relative(contentDir, file)), true)
    assert.throws(() => park(typed, { contentDir, isInGit }), /may be live/)
    assert.strictEqual(asked, path.join("thoughts", "a post.md"))
  })

  test("a draft written after the check is not replaced", (t) => {
    const contentDir = contentWith({ "a.md": "mine" })
    const page = path.join(contentDir, "a.md")
    const draft = path.join(contentDir, "_drafts/notes/a.md")
    const mkdir = fs.mkdirSync
    t.mock.method(fs, "mkdirSync", (dir: string, options: object) => {
      mkdir(dir, options)
      fs.writeFileSync(draft, "another run's")
    })
    assert.throws(() => park(page, { contentDir, isInGit }), /EEXIST/)
    assert.strictEqual(fs.readFileSync(draft, "utf8"), "another run's")
    assert.strictEqual(fs.readFileSync(page, "utf8"), "mine")
  })

  test("a page with damaged frontmatter can be moved", () => {
    const contentDir = contentWith({ "a.md": "---\ntitle: a: b\n---\n", "b.md": "[[a]]" })
    const { linkedFrom } = park(path.join(contentDir, "a.md"), { contentDir, isInGit })
    assert.deepStrictEqual(linkedFrom, ["b.md"])
  })
})

describe("linksTo", () => {
  test("finds links by file name, path, alias and address", () => {
    const contentDir = contentWith({
      "go/my page.md": "---\ntitle: My page\naliases:\n  - Other Name\n---\n",
      "by name.md": "[[My page#a heading|text]]",
      "by path.md": "[[go/my page]]",
      "by alias.md": "| [[other name\\|text]] |",
      "by address.md": "[text](https://grokkingtech.io/go/my-page#a-heading)",
      "by file.md": "[text](./go/my%20page.md)",
      "unrelated.md": "my page, [[my page two]]",
      "_drafts/notes/draft.md": "[[my page]]",
    })
    assert.deepStrictEqual(linksTo(contentDir, path.join(contentDir, "go/my page.md")), [
      "by address.md",
      "by alias.md",
      "by file.md",
      "by name.md",
      "by path.md",
    ])
  })

  test("finds links to a folder, and tells one index page from another", () => {
    const contentDir = contentWith({
      "zoo/index.md": "",
      "zoo/lion.md": "",
      "by address.md": "[zoo](/zoo/)",
      "by name.md": "[[zoo/]]",
      "in brackets.md": "[lion](<../zoo/lion.md>)",
      "other index.md": "[[index]] and [home](/index)",
    })
    assert.deepStrictEqual(linksTo(contentDir, path.join(contentDir, "zoo")), [
      "by address.md",
      "by name.md",
      "in brackets.md",
    ])
  })

  test("links between the pages of a folder do not count", () => {
    const contentDir = contentWith({ "go/a.md": "[[b]]", "go/b.md": "[[a]]", "c.md": "[[a]]" })
    assert.deepStrictEqual(linksTo(contentDir, path.join(contentDir, "go")), ["c.md"])
  })
})

describe("checking before moving", () => {
  test("says whether a page can be moved, and leaves it where it is", () => {
    const contentDir = contentWith({ "a.md": "new", "b.md": "", "_drafts/notes/a.md": "old" })
    const at = (file: string) => path.join(contentDir, file)
    assert.throws(() => parking(at("a.md"), { contentDir, isInGit }), /already exists/)
    assert.strictEqual(parking(at("b.md"), { contentDir, isInGit }).folder, at("_drafts/notes"))
    assert.ok(fs.existsSync(at("b.md")))
    assert.throws(() => unparking(at("_drafts/notes/a.md"), contentDir, contentDir), /exists/)
  })
})

describe("unpark", () => {
  test("a draft goes to the folder named, and a live page is refused", () => {
    const contentDir = contentWith({
      "_drafts/notes/a.md": "note",
      "ai/glossary/b.md": "",
      "b.md": "",
    })
    const at = (file: string) => path.join(contentDir, file)
    assert.strictEqual(
      unpark(at("_drafts/notes/a.md"), at("ai/glossary"), contentDir),
      at("ai/glossary/a.md"),
    )
    assert.throws(() => unpark(at("b.md"), at("ai"), contentDir), /is not a draft/)
    assert.throws(() => unpark(at("_drafts/x.md"), at("ai"), contentDir), /does not exist/)
    assert.throws(() => unpark(at("_drafts/x.md"), at("_drafts/notes"), contentDir), /not a live/)
  })

  test("a folder that does not exist is refused, and the draft stays", () => {
    const contentDir = contentWith({ "_drafts/thoughts/a.md": "post", "b.md": "" })
    const at = (file: string) => path.join(contentDir, file)
    for (const folder of ["thougths", "b.md"]) {
      const move = () => unpark(at("_drafts/thoughts/a.md"), at(folder), contentDir)
      assert.throws(move, /is not a folder; check its spelling/)
    }
    assert.ok(!fs.existsSync(at("thougths")))
    assert.ok(fs.existsSync(at("_drafts/thoughts/a.md")))
  })
})
