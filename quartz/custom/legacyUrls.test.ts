import test, { describe } from "node:test"
import assert from "node:assert"
import { ProcessedContent } from "../plugins/vfile"
import { legacyAddresses } from "./legacyUrls"

const addresses = (relativePath: string, slug: string, aliases: string[]) => {
  const data = { relativePath, slug, frontmatter: { title: "A", aliases } }
  return [...legacyAddresses([[{}, { data }]] as unknown as ProcessedContent[]).keys()]
}

describe("legacyAddresses", () => {
  test("a relative alias is placed from the page's own address", () => {
    assert.deepStrictEqual(addresses("ai/a.md", "ai/a", ["../old", "./older"]), ["old", "ai/older"])
  })

  test("an alias that climbs out of the site is left out", () => {
    assert.deepStrictEqual(addresses("ai/a.md", "ai/a", ["../../old", "x/../../old"]), [])
  })
})
