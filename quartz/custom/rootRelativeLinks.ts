import { Element, Root } from "hast"
import { visit } from "unist-util-visit"
import { QuartzTransformerPlugin, QuartzTransformerPluginInstance } from "../plugins/types"

/**
 * The address a link written as a relative path ("./x/y", "../x/y/") had on this site under
 * Quartz 4.5, which resolved such a path from the site root after dropping its "." and ".."
 * segments: "[[../ai/glossary/]]" is /ai/glossary/ from any note. A single name after "./"
 * ("./name") is left to the link resolver to find by name, as Quartz 4.5 did. Returns
 * undefined for a link that does not start with "./" or "../".
 */
export function rootRelativeTarget(href: string): string | undefined {
  if (!href.startsWith("./") && !href.startsWith("../")) return undefined
  const hash = href.indexOf("#")
  const path = hash === -1 ? href : href.slice(0, hash)
  const anchor = hash === -1 ? "" : href.slice(hash)
  const segments = path.split("/").filter((s) => s !== "")
  const relative = segments.filter((s) => s === "." || s === "..")
  const rest = segments.filter((s) => s !== "." && s !== "..").join("/")
  if (rest === "") return undefined
  if (relative.length === 1 && relative[0] === "." && !rest.includes("/")) return rest + anchor
  return "/" + rest + (path.endsWith("/") ? "/" : "") + anchor
}

/**
 * Resolves links written as relative paths the way Quartz 4.5 did (see rootRelativeTarget),
 * so links in notes written for it keep their targets. Quartz 5 resolves them from the note's
 * folder, which sent "[[../ai/glossary/]]" in about/projects/ to /about/ai/glossary/. It must
 * run before the Links transformer, which resolves every link's address.
 */
export const RootRelativeLinks: QuartzTransformerPlugin = () => ({
  name: "RootRelativeLinks",
  htmlPlugins() {
    return [
      () => (tree: Root) => {
        visit(tree, "element", (node: Element) => {
          const href = node.tagName === "a" ? node.properties?.href : undefined
          if (typeof href !== "string") return
          const target = rootRelativeTarget(href)
          if (target !== undefined) node.properties.href = target
        })
      },
    ]
  },
})

/** Inserts RootRelativeLinks just before the Links transformer. */
export function addRootRelativeLinks(transformers: QuartzTransformerPluginInstance[]): void {
  const links = transformers.findIndex((t) => t.name === "Links")
  if (links === -1) throw new Error("quartz/custom/rootRelativeLinks.ts: no Links transformer")
  transformers.splice(links, 0, RootRelativeLinks())
}
