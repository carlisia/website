import Anthropic from "@anthropic-ai/sdk"
import { getStore } from "@netlify/blobs"
import {
  instructions,
  type LogEntry,
  logEntry,
  logKey,
  pageUrls,
  readChat,
  readConversation,
  readMoreFilter,
} from "../lib/ask"

// The chat on /ask: takes the conversation as JSON, asks Claude about it with every public
// page of the site in the system prompt (ask-corpus.txt, written by the build), and streams
// the answer back as plain text. The API key is the ANTHROPIC_API_KEY environment variable,
// set in Netlify's settings for the site. Notes that are on no page come from the "notes" key
// of the "rishia" Netlify Blobs store (see README.md); they follow the pages in the system
// prompt, outside the cached part, so editing them leaves the pages cached. Each question and
// its answer go to the "rishia-log" store (logEntry), with nothing about the visitor.

// Netlify runs each deploy's functions apart, so a corpus read once stays current.
let corpus: Promise<string> | undefined
// The addresses of the pages in the corpus, the only pages an answer may link.
let urls: Set<string> | undefined

// The notes, read again once they are five minutes old, so an edit shows up without a deploy.
let notes: { text: Promise<string>; at: number } | undefined
const notesMaxAge = 5 * 60 * 1000

const readNotes = async () =>
  (await getStore("rishia").get("notes", { type: "text" }))?.trim() ?? ""

// The notes as last read, which stand in when a later read fails.
let lastNotes = ""

// Netlify kills the function 60 seconds after a request starts, saving included, and a killed
// one neither tells the visitor nor saves the question. Every wait below ends before that.
const answerBy = 45 * 1000
const corpusWait = 10 * 1000
const notesWait = 3 * 1000

// Rejects when `work` has not finished in `ms`; the work itself goes on.
const within = <T,>(work: Promise<T>, ms: number, what: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms} ms`)), ms)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

// Made on the first request, when Netlify has set the environment variables.
let client: Anthropic | undefined

const plain = (status: number, text: string) =>
  new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8" } })

// How long the finished entry waits for the early one, so that they are written in order.
const earlyWait = 2 * 1000

// Saves the question before its answer starts, so that it outlives a function that is killed,
// and returns what saves it again with the answer, under the same key. An entry that Netlify
// Blobs does not take goes to the function's log instead; nothing here throws.
const logQuestion = (turns: Parameters<typeof logEntry>[0], chat: string | undefined) => {
  const stop = new AbortController()
  const write = async (entry: LogEntry, key: string, signal?: AbortSignal) => {
    const store = getStore({
      name: "rishia-log",
      fetch: (input, init) => fetch(input, { ...init, signal }),
    })
    await store.setJSON(key, entry)
  }
  const newKey = (entry: LogEntry) => logKey(entry, crypto.randomUUID().slice(0, 8))

  const asked = logEntry(turns, chat, "", true, new Date())
  const key = newKey(asked)
  const early = write({ ...asked, pending: true }, key, stop.signal)
  // Reported below, by the entry that has the answer.
  early.catch(() => {})
  return async (answer: string, failed: boolean) => {
    const entry = logEntry(turns, chat, answer, failed, new Date())
    const landed = await within(early, earlyWait, "early save").then(
      () => true,
      () => false,
    )
    // An early write still on its way could land last, so the answer then gets its own key.
    if (!landed) stop.abort()
    try {
      await write(entry, landed ? key : newKey(entry))
    } catch (error) {
      console.error("ask: this question was not saved", JSON.stringify(entry), error)
    }
  }
}

export default async (req: Request, context?: { waitUntil?: (work: Promise<unknown>) => void }) => {
  const started = Date.now()
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return plain(400, "The conversation is malformed.")
  }
  const turns = readConversation(body)
  if (typeof turns === "string") return plain(400, turns)
  const chat = readChat(body)

  corpus ??= fetch(new URL("/ask-corpus.txt", req.url), {
    signal: AbortSignal.timeout(corpusWait),
  }).then(async (res) => {
    if (!res.ok) throw new Error(`ask-corpus.txt: HTTP ${res.status}`)
    const text = await res.text()
    // An empty file or an HTML page served in its place would leave Claude with no pages.
    if (pageUrls(text).size === 0) throw new Error("ask-corpus.txt: it holds no pages")
    return text
  })
  let pages: string
  try {
    pages = await corpus
    urls ??= pageUrls(pages)
  } catch (error) {
    corpus = undefined
    console.error(error)
    return plain(503, "The chat can't read the site right now. Try again in a minute.")
  }

  if (!notes || Date.now() - notes.at > notesMaxAge) notes = { text: readNotes(), at: Date.now() }
  let shared = lastNotes
  try {
    shared = lastNotes = await within(notes.text, notesWait, "notes")
  } catch (error) {
    // The chat answers from the last notes it read, or the pages alone, until a read works.
    notes = undefined
    console.error(error)
  }

  // Stops the answer when the visitor leaves or when it takes too long.
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), answerBy - (Date.now() - started))

  const encoder = new TextEncoder()
  let left = false
  const body$ = new ReadableStream<Uint8Array>({
    start(controller) {
      let answer = ""
      let failed = false
      const send = (text: string) => {
        if (text === "") return
        answer += text
        if (!left) controller.enqueue(encoder.encode(text))
      }
      // The model's text goes through the filter, which drops links to pages that don't exist.
      const links = readMoreFilter(urls!)
      const save = logQuestion(turns, chat)
      const run = async () => {
        try {
          client ??= new Anthropic({ maxRetries: 1 })
          const stream = client.messages.stream(
            {
              model: "claude-haiku-5-5",
              max_tokens: 4000,
              thinking: { type: "adaptive" },
              output_config: { effort: "high" },
              system: [
                { type: "text", text: instructions },
                { type: "text", text: pages, cache_control: { type: "ephemeral" } },
                ...(shared
                  ? [{ type: "text" as const, text: `<notes>\n${shared}\n</notes>` }]
                  : []),
              ],
              messages: turns,
            },
            { signal: stop.signal },
          )
          stream.on("text", (text) => send(links.push(text)))
          const message = await stream.finalMessage()
          send(links.end())
          if (message.stop_reason === "refusal") send("\n\nI can't answer that one here.")
          else if (answer.trim() === "") {
            failed = true
            send("I couldn't put an answer together. Try asking it another way.")
          } else if (message.stop_reason !== "end_turn") send("...")
          const u = message.usage
          console.log(
            `ask: in ${u.input_tokens}, cache read ${u.cache_read_input_tokens}, ` +
              `cache write ${u.cache_creation_input_tokens}, out ${u.output_tokens}`,
          )
        } catch (error) {
          failed = true
          send(links.end())
          if (!left) {
            console.error(error)
            send("\n\nSomething went wrong. Try again in a minute.")
          }
        }
        clearTimeout(timer)
        if (!left) controller.close()
        await save(answer, failed)
      }
      // Registered before the answer starts, so a question is saved even if its visitor leaves.
      const saved = run()
      context?.waitUntil?.(saved)
      return saved
    },
    cancel() {
      left = true
      stop.abort()
    },
  })
  return new Response(body$, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  })
}

// Ten questions a minute from one visitor; Netlify answers the rest with HTTP 429.
export const config = {
  path: "/api/ask",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
}
