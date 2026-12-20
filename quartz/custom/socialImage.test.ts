import test, { describe } from "node:test"
import assert from "node:assert"
import { insideStatic } from "./socialImage"

describe("insideStatic", () => {
  test("a site address becomes a path inside static/", () => {
    assert.strictEqual(insideStatic("/static/speaking/a-talk.jpg"), "speaking/a-talk.jpg")
  })

  test("a file name and a full URL are unchanged", () => {
    for (const image of ["a-talk.png", "https://example.org/static/a-talk.png"]) {
      assert.strictEqual(insideStatic(image), image)
    }
  })
})
