import test, { describe } from "node:test"
import assert from "node:assert"
import type { QuartzPluginData } from "../plugins/vfile"
import { postFeed } from "./postFeed"

const cfg = { pageTitle: "An Author", baseUrl: "example.org", locale: "en-US" as const }

const page = (path: string, day: string, frontmatter: object = {}, more: object = {}) =>
  ({
    relativePath: `${path}.md`,
    slug: path.replaceAll(" ", "-"),
    dates: { created: new Date(day) },
    frontmatter: { title: path, ...frontmatter },
    ...more,
  }) as unknown as QuartzPluginData

const all = (feed: string, tag: string) =>
  [...feed.matchAll(new RegExp(`<${tag}>(.*?)</${tag}>`, "g"))].map((match) => match[1])

describe("postFeed", () => {
  test("lists the posts and nothing else, newest first", () => {
    const feed = postFeed(
      [
        page("thoughts/old", "2024-01-01"),
        page("thoughts/new post", "2026-01-01"),
        page("thoughts/index", "2026-02-01"),
        page("ai/a note", "2026-02-01"),
        page("tags/go", "2026-02-01"),
        page("thoughts/hidden", "2026-02-01", { noindex: true }),
        page("thoughts/unlisted", "2026-02-01", {}, { unlisted: true }),
      ],
      cfg,
    )
    assert.deepStrictEqual(all(feed, "guid"), [
      "https://example.org/thoughts/new-post",
      "https://example.org/thoughts/old",
    ])
    assert.deepStrictEqual(all(feed, "pubDate")[0], "Thu, 01 Jan 2026 00:00:00 GMT")
  })

  test("the summary is the text search results show", () => {
    const both = { description: "Long.", socialDescription: "Short." }
    const feed = postFeed(
      [
        page("thoughts/a", "2026-01-02", both),
        page("thoughts/b", "2026-01-01", { description: "Only." }),
      ],
      cfg,
    )
    assert.deepStrictEqual(all(feed, "description").slice(1), ["Short.", "Only."])
  })

  test("text is escaped", () => {
    const feed = postFeed([page("thoughts/a", "2026-01-01", { title: "Q&A <b>" })], cfg)
    assert.deepStrictEqual(all(feed, "title")[1], "Q&amp;A &lt;b&gt;")
  })
})

describe("a post that could break the feed", () => {
  test("control characters are dropped, which no feed reader accepts", () => {
    const text = { title: "A\u0008B", description: "C\u000bD \u{1F600}" }
    const feed = postFeed([page("thoughts/a", "2026-01-01", text)], cfg)
    assert.deepStrictEqual(all(feed, "title")[1], "AB")
    assert.deepStrictEqual(all(feed, "description")[1], "CD \u{1F600}")
  })

  test("a post without a description gets the start of its text", () => {
    const start = { description: "It&#039;s here." }
    const feed = postFeed([page("thoughts/a", "2026-01-01", {}, start)], cfg)
    assert.deepStrictEqual(all(feed, "description")[1], "It&#039;s here.")
  })
})
