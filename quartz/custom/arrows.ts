import { Html, Root, Text } from "mdast"
import { SKIP, visit } from "unist-util-visit"
import { QuartzTransformerPlugin } from "../plugins/types"

const arrows: Record<string, string> = {
  "->": "&rarr;",
  "-->": "&rArr;",
  "=>": "&rArr;",
  "==>": "&rArr;",
  "<-": "&larr;",
  "<--": "&lArr;",
  "<=": "&lArr;",
  "<==": "&lArr;",
}

const arrowRegex = /(-{1,2}>|={1,2}>|<-{1,2}|<={1,2})/g

/**
 * Renders the text arrows ->, -->, =>, ==>, <-, <--, <=, <== as arrow characters, as Quartz 4's
 * Obsidian-flavored Markdown did (its `parseArrows` option). Code is left alone: only prose
 * text is changed.
 */
export const Arrows: QuartzTransformerPlugin = () => ({
  name: "Arrows",
  markdownPlugins() {
    return [
      () => (tree: Root) => {
        visit(tree, "text", (node: Text, index, parent) => {
          if (!parent || index === undefined || !arrowRegex.test(node.value)) return
          arrowRegex.lastIndex = 0
          const parts: (Text | Html)[] = []
          let last = 0
          for (const match of node.value.matchAll(arrowRegex)) {
            const start = match.index ?? 0
            if (start > last) parts.push({ type: "text", value: node.value.slice(last, start) })
            parts.push({ type: "html", value: `<span>${arrows[match[0]]}</span>` })
            last = start + match[0].length
          }
          if (last < node.value.length) parts.push({ type: "text", value: node.value.slice(last) })
          parent.children.splice(index, 1, ...parts)
          return [SKIP, index + parts.length]
        })
      },
    ]
  },
})
