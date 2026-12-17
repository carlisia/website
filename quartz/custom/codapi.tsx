import { buildSync } from "esbuild"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { QuartzComponent, QuartzComponentConstructor } from "../components/types"
import { write } from "../plugins/emitters/helpers"
import { QuartzEmitterPlugin } from "../plugins/types"
import { FullSlug } from "../util/path"
// @ts-ignore: the bundler loads *.inline.ts as text
import loaderScript from "./codapi.inline"

// The codapi widget (https://codapi.org): a <codapi-snippet> element placed after a code
// block turns that block into an editable, runnable one. The code runs in the codapi.org
// cloud sandbox. In markdown, under a fenced Go block:
//
//   <codapi-snippet sandbox="go" editor="external" output></codapi-snippet>
//   <pre>expected output, shown if the sandbox cannot be reached</pre>
//
// editor="external" edits the code in CodeMirror (codapi-editor.ts); editor="basic" uses
// codapi's own editor, which shows the code as plain text once editing starts. codapi's
// script only defines the custom elements, so it runs once and also covers snippets on
// pages reached later through SPA navigation.
const require = createRequire(import.meta.url)
const read = (file: string) => readFileSync(require.resolve(`@antonz/codapi/dist/${file}`), "utf8")

// The CodeMirror editor, bundled on its own: CodapiEditor writes it to static/, and the
// loader every page carries (codapi.inline.ts) fetches it only where a snippet needs it.
const editorBundle = buildSync({
  entryPoints: [path.resolve("quartz/custom/codapi-editor.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  write: false,
}).outputFiles[0].text
const editorVersion = createHash("sha256").update(editorBundle).digest("hex").slice(0, 12)

/** Writes the CodeMirror editor that codapi.inline.ts loads to static/codapi-editor.js. */
export const CodapiEditor: QuartzEmitterPlugin = () => ({
  name: "CodapiEditor",
  async *emit(ctx) {
    yield write({
      ctx,
      slug: "static/codapi-editor" as FullSlug,
      ext: ".js",
      content: editorBundle,
    })
  },
})

export const Codapi = (() => {
  const Codapi: QuartzComponent = () => null
  Codapi.afterDOMLoaded = [
    read("snippet.js"),
    loaderScript.replace("__CODAPI_EDITOR_VERSION__", editorVersion),
  ]
  Codapi.css =
    read("snippet.css") +
    `
codapi-snippet {
  --toolbar-margin-bottom: 0.5em;
  margin-top: -0.5em;
  font-family: var(--bodyFont);
}
/* Edit swaps the highlighted lines, which carry the padding, for plain text. */
pre > code[contenteditable] {
  padding: 0.5rem 0.75rem;
  outline: none;
  tab-size: 4;
}
codapi-toolbar button {
  font-family: var(--bodyFont);
  color: var(--light);
  background-color: var(--secondary);
  border: none;
  border-radius: 5px;
  padding: 0.2em 0.9em;
  cursor: pointer;
}
codapi-toolbar a {
  color: var(--secondary);
}
codapi-status {
  color: var(--darkgray);
  font-size: 0.9em;
}
/* The credit lives on the about page (content/about/this site.md). */
codapi-ref {
  display: none;
}
codapi-output pre {
  border: 1px solid var(--lightgray);
  border-radius: 5px;
  padding: 0.5em 2em 0.5em 0.75em;
  white-space: pre-wrap;
}
codapi-output a[href="#close"] {
  color: var(--darkgray);
}
/* Text and token colours of the site's highlighter (github-light, github-dark). */
.codapi-editor {
  position: relative;
  --codapi-fg: #24292e;
  --codapi-k: #d73a49;
  --codapi-s: #032f62;
  --codapi-n: #005cc5;
  --codapi-f: #6f42c1;
  --codapi-c: #6a737d;
}
:root[saved-theme="dark"] .codapi-editor {
  --codapi-fg: #e1e4e8;
  --codapi-k: #f97583;
  --codapi-s: #9ecbff;
  --codapi-n: #79b8ff;
  --codapi-f: #b392f0;
  --codapi-c: #6a737d;
}
/* Quartz places the button by being first in its <pre>; this one comes after the editor. */
.codapi-editor > .clipboard-button {
  top: 0;
  z-index: 1;
}
.codapi-editor:hover > .clipboard-button,
.codapi-editor > .clipboard-button:focus-visible {
  opacity: 1;
}
.codapi-editor .cm-k { color: var(--codapi-k); }
.codapi-editor .cm-s { color: var(--codapi-s); }
.codapi-editor .cm-n { color: var(--codapi-n); }
.codapi-editor .cm-f { color: var(--codapi-f); }
.codapi-editor .cm-c { color: var(--codapi-c); }
`
  return Codapi
}) satisfies QuartzComponentConstructor
