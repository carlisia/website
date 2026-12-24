// Covers this site's changes to Quartz's own files, which a sync with upstream can undo.
import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "fs"
import os from "os"
import path from "path"
import { VFile } from "vfile"
import { buildContentIndex, generateRSSFeed } from "../plugins/builtins/contentIndex"
import { Fonts, fontOriginOf, resolveFonts } from "../plugins/builtins/fonts"
import type { BuildCtx } from "../util/ctx"
import { keepRunningOnError, trace } from "../util/trace"

test("an error during a rebuild is thrown, which leaves the preview running", (t) => {
  t.mock.method(console, "error", () => {})
  const exit = t.mock.method(process, "exit", () => {
    throw new Error("exited")
  })
  keepRunningOnError()
  assert.throws(() => trace("Failed", new Error("bad page")), /last good build/)
  assert.strictEqual(exit.mock.callCount(), 0)
})

// Read as text: running build.ts means building a site, which needs the network for its fonts.
describe("build.ts", () => {
  const source = fs.readFileSync(new URL("../build.ts", import.meta.url), "utf8")
  const body = (name: string) =>
    source.split(new RegExp(`^async function ${name}\\(`, "m"))[1]?.split(/^}/m)[0] ?? ""

  for (const name of ["buildQuartz", "rebuild"]) {
    test(`${name} holds the output folder while it writes`, () => {
      assert.match(body(name), /await lockOutput\([^]*unlock(\?\.)?\(\)/)
    })
  }

  test("the preview keeps running on an error once it watches for changes", () => {
    assert.match(body("buildQuartz"), /keepRunningOnError\(\)[^]*startWatching\(/)
  })
})

describe("fonts", () => {
  test("a name with a number is quoted in CSS", () => {
    const fonts = resolveFonts({ h2: "Exo 2" }, { body: "Source Serif 4", header: "Inter" })
    assert.deepStrictEqual(
      [fonts.body, fonts.header, fonts.h2],
      ['"Source Serif 4"', "Inter", '"Exo 2"'],
    )
  })

  test("an unknown fontOrigin stops the build", () => {
    const options = { fontOrigin: "selfhosted" as never }
    assert.throws(() => fontOriginOf(options, undefined), /selfhosted/)
  })
})

describe("self-hosted fonts", () => {
  const css = (quote: string, name = "Inter") =>
    `@font-face { font-family: '${name}'; src: url(https://fonts.gstatic.com/s/f/v1/f0.ttf) ` +
    `format(${quote}truetype${quote}); }`
  const typography = { header: "Inter", body: "Inter", code: "Inter" }

  const emit = async () => {
    const output = fs.mkdtempSync(path.join(os.tmpdir(), "fonts-"))
    const ctx = { argv: { output }, cfg: { configuration: { theme: { typography } } } }
    await Fonts({ fontOrigin: "selfHosted" }).emit(ctx as unknown as BuildCtx, [], {} as never)
  }

  const failures: Record<string, [css: string, font: string, type?: string]> = {
    "a sign-in page in place of the CSS": ["<html>Sign in</html>", "x"],
    "empty CSS": ["", "x"],
    "CSS in a form that is not understood": [css('"'), "x"],
    "a font that Google does not have": [css("'", "Lora"), "x"],
    "an empty font file": [css("'"), ""],
    "a web page in place of a font file": [css("'"), "<html>", "text/html"],
  }
  for (const [name, [sheet, font, type = "font/ttf"]] of Object.entries(failures)) {
    test(`${name} stops the build`, async (t) => {
      t.mock.method(globalThis, "fetch", async (url: string) =>
        url.includes("css2")
          ? new Response(sheet)
          : new Response(font, { headers: { "content-type": type } }),
      )
      await assert.rejects(emit, /\[fonts\]/)
    })
  }

  test("each download has a time limit", async (t) => {
    const signals: unknown[] = []
    t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
      signals.push(init?.signal)
      return new Response(url.includes("css2") ? css("'") : "x")
    })
    await emit()
    assert.strictEqual(signals.length, 2)
    assert.ok(signals.every((signal) => signal instanceof AbortSignal))
  })
})

describe("content index", () => {
  const index = (title: string, extendContentIndex: unknown) => {
    const file = new VFile("")
    Object.assign(file.data, { slug: "a", frontmatter: { title, noindex: true } })
    const transformers = [{ name: "Ext", extendContentIndex }]
    const ctx = { cfg: { configuration: {}, plugins: { transformers, filters: [], emitters: [] } } }
    const page = [{ type: "root", children: [] }, file]
    return buildContentIndex(ctx as unknown as BuildCtx, [page] as never)
  }

  test("a plugin cannot put a noindex page in the sitemap", () => {
    const entry = index("A", () => ({ noindex: false })).get("a" as never)
    assert.strictEqual(entry?.noindex, true)
  })

  test("a plugin that returns its fields late is named", (t) => {
    const warn = t.mock.method(console, "warn", () => {})
    index("A", async () => ({ readingTime: 3 }))
    assert.match(String(warn.mock.calls[0]?.arguments[0]), /"Ext".*async/)
  })

  test("the RSS feed leaves out characters that XML cannot hold", () => {
    const feed = generateRSSFeed({ locale: "en-US" } as never, index("bell \u0007here", undefined))
    assert.match(feed, /<title>bell here<\/title>/)
  })
})
