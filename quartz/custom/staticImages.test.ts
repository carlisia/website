import test, { describe } from "node:test"
import assert from "node:assert"
import { describeImage, staticImage } from "./staticImages"

describe("staticImage", () => {
  test("finds the image from its path in the repo, its site path, or its name", () => {
    assert.strictEqual(staticImage("quartz/static/a.png"), "a.png")
    assert.strictEqual(staticImage("static/a.png"), "a.png")
    assert.strictEqual(staticImage("/static/a.png"), "a.png")
    assert.strictEqual(staticImage("Pasted image 1.png"), "Pasted image 1.png")
    assert.strictEqual(staticImage("quartz/static/speaking/a.JPG"), "speaking/a.JPG")
  })

  test("leaves other folders and other files alone", () => {
    assert.strictEqual(staticImage("assets/a.png"), undefined)
    assert.strictEqual(staticImage("quartz/static/../a.png"), undefined)
    assert.strictEqual(staticImage("quartz/static/resume.pdf"), undefined)
    assert.strictEqual(staticImage("a note"), undefined)
  })
})

describe("describeImage", () => {
  test("reads a description, a size, or both", () => {
    assert.deepStrictEqual(describeImage(""), { alt: "" })
    assert.deepStrictEqual(describeImage("a gopher"), { alt: "a gopher" })
    assert.deepStrictEqual(describeImage("300"), { alt: "", width: "300" })
    assert.deepStrictEqual(describeImage("a gopher|300x200"), {
      alt: "a gopher",
      width: "300",
      height: "200",
    })
  })
})
