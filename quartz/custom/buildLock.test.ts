import test, { describe } from "node:test"
import assert from "node:assert"
import { spawn, spawnSync } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"
import { lockFile, lockOutput } from "./buildLock"

const newOutput = () => fs.mkdtempSync(path.join(os.tmpdir(), "lock-"))

describe("lockOutput", () => {
  test("a second build waits for the first, and one into another folder does not", async (t) => {
    t.mock.method(console, "log", () => {})
    const output = newOutput()
    const release = await lockOutput(output)
    ;(await lockOutput(newOutput(), 0))()
    let entered = false
    const second = lockOutput(output).then((unlock) => {
      entered = true
      unlock()
    })
    await new Promise((resolve) => setTimeout(resolve, 250))
    assert.strictEqual(entered, false)
    release()
    await second
    assert.strictEqual(fs.existsSync(lockFile(output)), false)
  })

  test("names the build it gave up waiting for", async (t) => {
    const other = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"])
    t.after(() => other.kill())
    const output = newOutput()
    fs.writeFileSync(lockFile(output), String(other.pid))
    t.after(() => fs.rmSync(lockFile(output), { force: true }))
    await assert.rejects(
      lockOutput(output, 0),
      new RegExp(`process ${other.pid} is still building`),
    )
  })

  test("takes over from a build that was killed", async () => {
    const output = newOutput()
    fs.writeFileSync(lockFile(output), String(spawnSync(process.execPath, ["-e", ""]).pid))
    ;(await lockOutput(output, 0))()
  })
})
