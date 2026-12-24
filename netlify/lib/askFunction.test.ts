import assert from "node:assert/strict"
import { afterEach, beforeEach, describe, it, mock } from "node:test"

// The ask function (netlify/functions/ask.mts) against a fake site, Claude and Netlify Blobs,
// each of which a test can break. This file sits in lib/ because Netlify deploys every file in
// functions/ as a function.

type Handler = (
  req: Request,
  context?: { waitUntil?: (work: Promise<unknown>) => void },
) => Promise<Response>
type Reply = (init?: RequestInit) => Response | Promise<Response>

const corpus = '<page url="https://example.com/a" title="A">\nx\n</page>\n'

const events = (...list: object[]) =>
  list.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join("")

const opening = {
  type: "message_start",
  message: { id: "m", type: "message", role: "assistant", content: [], usage: {} },
}

const answering = (text: string, stop_reason = "end_turn") =>
  events(
    opening,
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  )

const sse = (body: BodyInit) =>
  new Response(body, { headers: { "content-type": "text/event-stream" } })

// Never answers, and fails when the caller gives up, as fetch does.
const hang: Reply = (init) =>
  new Promise((_, reject) =>
    init?.signal?.addEventListener("abort", () => reject(new DOMException("", "AbortError"))),
  )

describe("ask function", () => {
  const realFetch = globalThis.fetch
  let site: Reply, claude: Reply, notes: Reply, put: Reply
  let stored: Map<string, { question: string; failed: boolean; pending?: true }>
  let logged: { question: string; answer: string; failed: boolean }[]
  let prompts: { system: { text: string }[] }[]
  let work: Promise<unknown>[]
  let handler: Handler
  let copies = 0

  beforeEach(async () => {
    site = () => new Response(corpus)
    claude = () => sse(answering("Hello."))
    notes = () => new Response("a note")
    put = () => new Response()
    logged = []
    stored = new Map()
    prompts = []
    work = []
    process.env.ANTHROPIC_API_KEY = "fake"
    process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
      JSON.stringify({ edgeURL: "https://blobs.test", siteID: "s", token: "t" }),
    ).toString("base64")
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url.endsWith("/ask-corpus.txt")) return site(init)
      if (url.includes("/v1/messages")) {
        prompts.push(JSON.parse(String(init?.body)))
        return claude(init)
      }
      if (url.includes("rishia-log")) {
        const res = await put(init)
        const entry = JSON.parse(String(init?.body))
        if (res.ok) stored.set(url, entry)
        if (res.ok && !entry.pending) logged.push(entry)
        return res
      }
      if (url.includes("rishia")) return notes(init)
      throw new Error(`unexpected request: ${url}`)
    }
    mock.method(console, "error", () => {})
    mock.method(console, "log", () => {})
    // Each test gets a copy of the function with nothing read yet, like a fresh instance.
    const path = `../functions/ask.mts?copy=${copies++}`
    handler = ((await import(path)) as { default: Handler }).default
  })

  afterEach(async () => {
    // A save still running would otherwise reach the real fetch.
    await Promise.all(work)
    globalThis.fetch = realFetch
    mock.timers.reset()
    mock.restoreAll()
  })

  const ask = (...contents: string[]) =>
    handler(
      new Request("https://example.com/api/ask", {
        method: "POST",
        body: JSON.stringify({
          messages: contents.map((content, i) => ({
            role: i % 2 ? "assistant" : "user",
            content,
          })),
        }),
      }),
      { waitUntil: (p) => work.push(p) },
    )

  // Lets everything that needs no timer run.
  const settle = async () => {
    for (let i = 0; i < 50; i++) await new Promise((done) => setImmediate(done))
  }

  it("answers and saves the question", async () => {
    assert.equal(await (await ask("Hi?")).text(), "Hello.")
    await Promise.all(work)
    assert.deepEqual([logged[0].question, logged[0].failed], ["Hi?", false])
  })

  it("saves the question before the answer, then once with it", async () => {
    let finish = () => {}
    claude = () => new Promise((done) => (finish = () => done(sse(answering("Hello.")))))
    const res = await ask("Hi?")
    await settle()
    assert.deepEqual(
      [...stored.values()].map((e) => [e.question, e.failed, e.pending]),
      [["Hi?", true, true]],
    )
    finish()
    await res.text()
    await Promise.all(work)
    assert.deepEqual(
      [...stored.values()].map((e) => [e.question, e.failed, e.pending]),
      [["Hi?", false, undefined]],
    )
  })

  it("puts a question that cannot be saved in the function's log", async () => {
    put = () => new Response("", { status: 403 })
    assert.equal(await (await ask("Hi?")).text(), "Hello.")
    await Promise.all(work)
    const lines = (console.error as unknown as { mock: { calls: { arguments: unknown[] }[] } }).mock
    assert.ok(lines.calls.some((call) => String(call.arguments[1]).includes('"question":"Hi?"')))
  })

  it("saves the question of a visitor who leaves", async () => {
    claude = hang
    const reader = (await ask("Hi?")).body!.getReader()
    await settle()
    await reader.cancel()
    await settle()
    assert.deepEqual([logged[0]?.question, logged[0]?.failed], ["Hi?", true])
  })

  it("tells the visitor and saves the question before Netlify's 60 seconds are up", async () => {
    claude = hang
    mock.timers.enable({ apis: ["setTimeout"] })
    const res = await ask("Hi?")
    await settle()
    mock.timers.tick(50 * 1000)
    await settle()
    assert.equal(logged[0]?.failed, true)
    assert.match(await res.text(), /Something went wrong/)
  })

  it("refuses a corpus with no pages, and reads it again", async () => {
    site = () => new Response("<!doctype html><title>Oops</title>")
    assert.equal((await ask("Hi?")).status, 503)
    assert.equal(prompts.length, 0)
    site = () => new Response(corpus)
    assert.equal((await ask("Hi?")).status, 200)
  })

  it("answers without the notes when they are slow", async () => {
    notes = hang
    mock.timers.enable({ apis: ["setTimeout"] })
    const res = ask("Hi?")
    await settle()
    mock.timers.tick(5 * 1000)
    await settle()
    assert.equal(prompts.length, 1)
    assert.equal(await (await res).text(), "Hello.")
  })

  it("keeps the last notes when a later read fails", async () => {
    mock.timers.enable({ apis: ["Date"], now: Date.now() })
    await (await ask("Hi?")).text()
    notes = () => new Response("", { status: 403 })
    mock.timers.tick(6 * 60 * 1000)
    await (await ask("Hi?")).text()
    assert.match(prompts[1].system.at(-1)!.text, /a note/)
  })

  it("says so when no answer came out, so a follow-up still works", async () => {
    for (const reason of ["end_turn", "max_tokens"]) {
      claude = () => sse(answering("", reason))
      const answer = await (await ask("Hi?")).text()
      assert.match(answer, /[a-z]/)
      claude = () => sse(answering("Hello."))
      assert.equal((await ask("Hi?", answer, "And?")).status, 200)
    }
    await Promise.all(work)
    assert.equal(logged[0].failed, true)
  })

  it("marks an answer that stopped short", async () => {
    claude = () => sse(answering("Part", "model_context_window_exceeded"))
    assert.equal(await (await ask("Hi?")).text(), "Part...")
  })
})
