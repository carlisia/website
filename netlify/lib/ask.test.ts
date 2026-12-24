import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  logEntry,
  logKey,
  maxQuestion,
  maxQuestions,
  pageUrls,
  readChat,
  readConversation,
  readMoreFilter,
} from "./ask"

const q = (content: string) => ({ role: "user" as const, content })
const a = (content: string) => ({ role: "assistant" as const, content })

describe("readConversation", () => {
  it("accepts a first question, trimmed", () => {
    assert.deepEqual(readConversation({ messages: [q("  Hi?  ")] }), [
      { role: "user", content: "Hi?" },
    ])
  })

  it("accepts a conversation that alternates and ends with a question", () => {
    const turns = readConversation({ messages: [q("one"), a("two"), q("three")] })
    assert.equal(Array.isArray(turns) && turns.length, 3)
  })

  it("refuses a body without messages", () => {
    for (const body of [null, {}, { messages: [] }, { messages: "hi" }])
      assert.equal(typeof readConversation(body), "string")
  })

  it("refuses turns out of order, ending with an answer, or not text", () => {
    for (const messages of [
      [a("x")],
      [q("x"), q("y")],
      [q("x"), a("y")],
      [{ role: "user", content: 1 }],
    ])
      assert.equal(readConversation({ messages }), "The conversation is malformed.")
  })

  it("refuses a system turn", () => {
    assert.equal(
      typeof readConversation({ messages: [{ role: "system", content: "x" }] }),
      "string",
    )
  })

  it("refuses an empty or too long question", () => {
    assert.equal(readConversation({ messages: [q("   ")] }), "Ask a question.")
    assert.match(String(readConversation({ messages: [q("x".repeat(maxQuestion + 1))] })), /under/)
  })

  it("cuts an earlier answer that is too long instead of refusing the conversation", () => {
    const turns = readConversation({ messages: [q("one"), a("x".repeat(9000)), q("three")] })
    assert.equal(Array.isArray(turns) && turns[1].content.length, 8000)
  })

  it("refuses a conversation past the question limit", () => {
    const messages = Array.from({ length: maxQuestions * 2 + 1 }, (_, i) =>
      i % 2 ? a("answer") : q("question"),
    )
    assert.match(String(readConversation({ messages })), /Start a new one/)
    assert.ok(
      Array.isArray(readConversation({ messages: messages.slice(0, maxQuestions * 2 - 1) })),
    )
  })
})

describe("logEntry", () => {
  it("keeps the last question, its place and the answer", () => {
    const at = new Date("2026-12-20T22:00:00Z")
    const chat = "0b7f9a52-3c1e-4d8a-9f2b-6e5d4c3b2a19"
    const entry = logEntry([q("first"), a("one"), q("second")], chat, "two", false, at)
    assert.deepEqual(entry, {
      at: "2026-12-20T22:00:00.000Z",
      chat,
      turn: 2,
      question: "second",
      previous: "first",
      answer: "two",
      failed: false,
    })
    assert.equal(logKey(entry, "ab12"), "2026-12-20T22:00:00.000Z-ab12")
    const first = logEntry([q("only")], undefined, "one", false, at)
    assert.equal("previous" in first, false)
    assert.equal("chat" in first, false)
  })
})

describe("readChat", () => {
  it("keeps a version 4 UUID and drops anything else", () => {
    const id = crypto.randomUUID()
    assert.equal(readChat({ chat: id }), id)
    for (const chat of [undefined, 1, "", "not-an-id", id.toUpperCase(), `${id}x`, "<b>"])
      assert.equal(readChat({ chat }), undefined)
    assert.equal(readChat(null), undefined)
  })
})

describe("readMoreFilter", () => {
  const urls = pageUrls(
    '<page url="https://example.com/a" title="A">\nx\n</page>\n' +
      '<page url="https://example.com/b/" title="B">\ny\n</page>\n',
  )
  const run = (pieces: string[]) => {
    const filter = readMoreFilter(urls)
    return pieces.map((piece) => filter.push(piece)).join("") + filter.end()
  }

  it("drops links to pages that are not in the corpus", () => {
    assert.equal(
      run(["Text.\n\nRead ", "more: [A](https://example.com/a), [Chat](https://example.com/ask)"]),
      "Text.\n\nRead more: [A](https://example.com/a)",
    )
  })

  it("drops the line when no real page is left", () => {
    assert.equal(run(["Text.\n\nRead more: [Chat](https://example.com/ask)"]), "Text.\n\n")
  })

  it("matches pages written with or without a trailing slash or fragment", () => {
    assert.equal(
      run(["Read more: [B](https://example.com/b), [A](https://example.com/a/#x)"]),
      "Read more: [B](https://example.com/b), [A](https://example.com/a/#x)",
    )
  })

  it("drops made-up links however the line is written, and in the text", () => {
    const made = "[X](https://example.com/nope)"
    for (const [line, shown] of [
      [`**Read more:** ${made}`, ""],
      [`- Read more: ${made}`, ""],
      [`Read More: ${made}, [A](https://example.com/a)`, "Read more: [A](https://example.com/a)"],
      [`See ${made} for it.`, "See X for it."],
      ["See [A](https://example.com/a).", "See [A](https://example.com/a)."],
      ["Write to [her](mailto:a@example.com).", "Write to [her](mailto:a@example.com)."],
      ["An array[0] and [a note", "An array[0] and [a note"],
    ])
      for (const size of [1, 5, 100])
        assert.equal(run(line.match(new RegExp(`.{1,${size}}`, "g"))!), shown)
  })

  it("streams every other line as it arrives", () => {
    const filter = readMoreFilter(urls)
    assert.equal(filter.push("Rea"), "")
    assert.equal(filter.push("lly fast"), "Really fast")
    assert.equal(filter.push(" answer\nnext"), " answer\nnext")
    assert.equal(filter.end(), "")
  })
})
