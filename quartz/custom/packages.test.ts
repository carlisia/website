import test, { describe } from "node:test"
import assert from "node:assert"
import fs from "fs"
import path from "path"
import { build } from "esbuild"
import { isBuiltin } from "node:module"

/** The site's own source files: all but `quartz/`, which upstream Quartz owns, custom/ aside. */
const sources = ["quartz/custom", "netlify"]
  .flatMap((dir) =>
    fs
      .readdirSync(dir, { recursive: true, encoding: "utf8" })
      .map((file) => path.join(dir, file).split(path.sep).join("/")),
  )
  .filter((file) => /\.m?tsx?$/.test(file))
  .sort()

const packageOf = (specifier: string) =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/")

/** The packages that `files` import, with a file that imports each; types do not count. */
async function packagesIn(files: string[]): Promise<Map<string, string>> {
  const found = new Map<string, string>()
  await build({
    entryPoints: files,
    bundle: true,
    write: false,
    outdir: "unused",
    format: "esm",
    jsx: "automatic",
    jsxImportSource: "preact",
    logLevel: "silent",
    plugins: [
      {
        name: "imports",
        setup(build) {
          build.onResolve({ filter: /.*/ }, ({ path: specifier, importer, kind }) => {
            if (kind === "entry-point") return
            if (!specifier.startsWith(".") && !isBuiltin(specifier)) {
              found.set(packageOf(specifier), path.relative(process.cwd(), importer))
            }
            return { path: specifier, external: true }
          })
        },
      },
    ],
  })
  return found
}

describe("package.json", () => {
  // The hooks run with the packages installed here, so nothing else notices a package that
  // package.json leaves out until a clean install fails.
  test("every package it imports is in package.json", async () => {
    const { dependencies, devDependencies } = JSON.parse(fs.readFileSync("package.json", "utf8"))
    const listed = { ...dependencies, ...devDependencies }
    const imported = await packagesIn(sources)
    assert.ok(imported.has("preact"), "found no imports to check")
    const missing = [...imported].filter(([name]) => !(name in listed))
    assert.deepStrictEqual(missing, [], "[package, a file that imports it]")
  })
})
