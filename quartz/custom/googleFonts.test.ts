import test, { describe } from "node:test"
import assert from "node:assert"
import { fontProblems, missingFonts } from "./googleFonts"
import { googleFontHref } from "../plugins/builtins/fonts"
import { googleFontsLink } from "./siteCheck"

const href = googleFontHref({
  title: undefined,
  header: "Interr",
  body: "IBM Plex Mono",
  code: "Fira Code",
  interface: undefined,
  headings: [],
})
const css = "@font-face { font-family: 'IBM Plex Mono'; }\n@font-face { font-family: 'Fira Code'; }"

describe("the site's Google fonts", () => {
  test("a name that Google left out is a problem", async (t) => {
    assert.deepStrictEqual(missingFonts(href, css), ["Interr"])
    t.mock.method(globalThis, "fetch", async () => new Response(css))
    assert.deepStrictEqual(await fontProblems(href), ['no Google font is named "Interr"'])
  })

  test("a refusal is a problem, and Google being down is not an answer", async (t) => {
    let status = 400
    t.mock.method(globalThis, "fetch", async () => new Response("", { status }))
    assert.strictEqual((await fontProblems(href)).length, 1)
    status = 503
    await assert.rejects(fontProblems(href))
  })

  test("the link is read from a page's head", () => {
    const link = `<link rel="stylesheet" href="${href.replaceAll("&", "&amp;")}"/>`
    assert.strictEqual(googleFontsLink(`<html><head>${link}</head></html>`), href)
    assert.strictEqual(googleFontsLink("<html><head></head></html>"), undefined)
  })
})
