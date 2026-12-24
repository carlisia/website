import { createHash } from "crypto"
import fs from "fs"
import os from "os"
import path from "path"

/** The file that marks `output` as being written, kept outside it because a build empties it. */
export function lockFile(output: string): string {
  const key = createHash("sha256").update(path.resolve(output)).digest("hex").slice(0, 16)
  return path.join(os.tmpdir(), `quartz-build-${key}.lock`)
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM"
  }
}

/** Creates `file` holding this process's id; false when it already exists. */
function claim(file: string): boolean {
  // Linked into place, so that the file never exists without its content.
  const own = `${file}.${process.pid}`
  fs.writeFileSync(own, String(process.pid))
  try {
    fs.linkSync(own, file)
    return true
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false
    throw err
  } finally {
    fs.rmSync(own, { force: true })
  }
}

/**
 * Waits until no other process is building into `output`, then holds it until the returned
 * function is called or this process exits. The lock of a process that is gone is taken over.
 * Rejects when another build still holds it after `waitMs`.
 */
export async function lockOutput(output: string, waitMs = 120_000): Promise<() => void> {
  const file = lockFile(output)
  const deadline = Date.now() + waitMs
  let told = false
  while (!claim(file)) {
    let owner: number
    try {
      owner = Number(fs.readFileSync(file, "utf8"))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") continue
      throw err
    }
    if (!isRunning(owner)) {
      fs.rmSync(file, { force: true })
      continue
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `process ${owner} is still building into \`${output}\`; ` +
          `if it is not a build, delete ${file}`,
      )
    }
    if (!told) console.log(`Waiting for process ${owner} to finish building into \`${output}\``)
    told = true
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const release = () => {
    process.off("exit", release)
    fs.rmSync(file, { force: true })
  }
  process.on("exit", release)
  return release
}
