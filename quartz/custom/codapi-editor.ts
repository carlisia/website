import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete"
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands"
import { go } from "@codemirror/lang-go"
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  indentUnit,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language"
import { shell } from "@codemirror/legacy-modes/mode/shell"
import { EditorState, Extension, Prec } from "@codemirror/state"
import { EditorView, drawSelection, keymap, lineNumbers } from "@codemirror/view"
import { tags as t } from "@lezer/highlight"

// Puts a CodeMirror editor in front of the code block of every
// <codapi-snippet editor="external">. The code block stays in the page, hidden, as the element
// codapi reads the code from: codapi takes an element's textContent, which CodeMirror's DOM
// does not give whole (one div per line, and only the lines in view). Every edit is copied
// back into the hidden block.
//
// Built on its own into static/codapi-editor.js (codapi.tsx) and loaded by codapi.inline.ts
// only on pages that have such a snippet.

// Token classes, coloured in codapi.tsx with the light and dark colours of the site's
// highlighter, so an editor looks like the static code blocks around it.
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operator, t.modifier, t.controlKeyword], class: "cm-k" },
  { tag: [t.string, t.special(t.string)], class: "cm-s" },
  { tag: [t.number, t.bool, t.null, t.atom], class: "cm-n" },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.typeName, t.namespace],
    class: "cm-f",
  },
  { tag: [t.comment, t.lineComment, t.blockComment], class: "cm-c" },
])

// Shell builtins (echo, shift, return) take the number colour, as they do in the site's
// static shell blocks. A style of its own, so that Go's standard names keep theirs.
const shellHighlight = HighlightStyle.define([{ tag: t.standard(t.variableName), class: "cm-n" }])

// What an editor needs to know about the language it holds: the grammar and any highlighting
// of its own, what one level of indentation is, and the name a screen reader gives the code.
type Language = { extensions: Extension[]; indent: string; name: string }

// The languages by codapi sandbox name. A snippet of any other sandbox gets an editor with
// no highlighting.
const languages: Record<string, Language> = {
  go: { extensions: [go()], indent: "\t", name: "Go code" },
  shell: {
    extensions: [StreamLanguage.define(shell), syntaxHighlighting(shellHighlight)],
    indent: "  ",
    name: "Shell script",
  },
}
const plainText: Language = { extensions: [], indent: "  ", name: "Code" }

// The frame of a static code block, in the site's colour variables.
const theme = EditorView.theme({
  "&": {
    color: "var(--codapi-fg)",
    backgroundColor: "transparent",
    border: "1px solid var(--lightgray)",
    borderRadius: "5px",
    fontSize: "0.85rem",
  },
  "&.cm-focused": { outline: "1px solid var(--secondary)" },
  ".cm-scroller": { fontFamily: "var(--codeFont)", lineHeight: "1.6rem", padding: "0.5rem 0" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--gray)" },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--dark)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "var(--textHighlight)" },
  "&.cm-focused .cm-matchingBracket": { backgroundColor: "var(--highlight)", outline: "none" },
})

// Quartz's copy icon and the check mark it shows once the code is copied.
const copyIcon =
  '<svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16"><path fill-rule="evenodd" d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 010 1.5h-1.5a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-1.5a.75.75 0 011.5 0v1.5A1.75 1.75 0 019.25 16h-7.5A1.75 1.75 0 010 14.25v-7.5z"></path><path fill-rule="evenodd" d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0114.25 11h-7.5A1.75 1.75 0 015 9.25v-7.5zm1.75-.25a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-7.5a.25.25 0 00-.25-.25h-7.5z"></path></svg>'
const checkIcon =
  '<svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16"><path fill-rule="evenodd" fill="rgb(63, 185, 80)" d="M13.78 4.22a.75.75 0 010 1.06l-7.25 7.25a.75.75 0 01-1.06 0L2.22 9.28a.75.75 0 011.06-1.06L6 10.94l6.72-6.72a.75.75 0 011.06 0z"></path></svg>'

// A button in the editor's corner, styled by Quartz's .clipboard-button rules, that copies
// the code as it stands in the editor.
function copyButton(view: EditorView) {
  const button = document.createElement("button")
  button.className = "clipboard-button"
  button.type = "button"
  button.ariaLabel = "Copy code"
  button.innerHTML = copyIcon
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(view.state.doc.toString())
    } catch {
      // The browser refused; the code is selected instead, ready to be copied by hand.
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } })
      view.focus()
      return
    }
    button.innerHTML = checkIcon
    button.blur()
    setTimeout(() => (button.innerHTML = copyIcon), 2000)
  })
  return button
}

// The code block before the snippet, or before the paragraph that markdown wraps the snippet
// in, and the element in it that codapi reads the code from: its first <code>, else itself.
// The same lookup as codapi's, which keeps a reference to that element, so it must be written
// to and never replaced.
function sourceOf(snippet: Element) {
  const block = (snippet.previousElementSibling ??
    snippet.parentElement?.previousElementSibling) as HTMLElement | null | undefined
  if (!block) return null
  return { block, code: block.querySelector("code") ?? block }
}

function attach(snippet: HTMLElement) {
  if (snippet.dataset.editorAttached) return
  const source = sourceOf(snippet)
  if (!source) return
  snippet.dataset.editorAttached = "true"
  const { block, code } = source
  const language = languages[snippet.getAttribute("sandbox") ?? ""] ?? plainText

  // The highlighter leaves a space on blank lines; drop trailing whitespace on every line.
  const doc = (code.textContent ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n+$/, "")
  code.textContent = doc
  block.style.display = "none"

  const run = () => {
    snippet.querySelector<HTMLButtonElement>("codapi-toolbar button")?.click()
    return true
  }

  // Reset, beside Run: shown once the code differs from the page's, it puts the page's code
  // back (undoable) and closes the output of the edited code.
  const reset = document.createElement("a")
  reset.href = "#reset"
  reset.textContent = "Reset"
  reset.hidden = true
  snippet.querySelector("codapi-toolbar button")?.after(reset)

  const parent = document.createElement("div")
  parent.className = "codapi-editor"
  block.before(parent)
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        indentUnit.of(language.indent),
        EditorState.tabSize.of(4),
        ...language.extensions,
        syntaxHighlighting(highlight),
        Prec.highest(keymap.of([{ key: "Mod-Enter", run }])),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        theme,
        EditorView.contentAttributes.of({ "aria-label": `${language.name}, editable` }),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return
          const text = update.state.doc.toString()
          code.textContent = text
          reset.hidden = text === doc
        }),
      ],
    }),
  })
  parent.append(copyButton(view))
  reset.addEventListener("click", (event) => {
    event.preventDefault()
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } })
    snippet.querySelector<HTMLAnchorElement>('codapi-output a[href="#close"]')?.click()
    view.focus()
  })
  window.addCleanup(() => view.destroy())
}

/** Attaches an editor to every external-editor snippet on the page that has none yet. */
export function attachEditors() {
  document
    .querySelectorAll<HTMLElement>('codapi-snippet[editor="external"]')
    .forEach((snippet) => attach(snippet))
}
