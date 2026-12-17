// Loads the CodeMirror editor for codapi snippets (static/codapi-editor.js) on pages that
// have a <codapi-snippet editor="external">, and attaches editors after every navigation.
// Until it loads, or if it fails to, a snippet shows its static code block, and Run runs it.
//
// Quartz's inline-script loader deletes the first occurrence of the module keyword that
// makes a name importable, searching this file's raw text, comments included. That keyword
// must not appear anywhere in this file.

type EditorModule = { attachEditors: () => void }

// codapi.tsx replaces the placeholder with a hash of the editor bundle, so a changed bundle
// has a new address and no browser keeps an old copy.
const editorFile = "codapi-editor.js?v=__CODAPI_EDITOR_VERSION__"

let editor: Promise<EditorModule> | undefined

document.addEventListener("nav", async () => {
  if (!document.querySelector('codapi-snippet[editor="external"]')) return
  editor ??= import(new URL(editorFile, window.quartzStaticUrl ?? "/static/").href)
  try {
    ;(await editor).attachEditors()
  } catch (err) {
    editor = undefined
    console.error("codapi: could not load the code editor", err)
  }
})
