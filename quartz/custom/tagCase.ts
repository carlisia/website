import { ComponentChildren } from "preact"
import { QuartzTransformerPlugin } from "../plugins/types"
import { QuartzPluginData } from "../plugins/vfile"
import { readFrontmatterData } from "../plugins/builtins/frontmatter"
import { slugTag } from "../util/path"
import { Node, hasClass, withProps } from "./decorate"
import { v4SlugTag } from "./v4Slugs"

declare module "vfile" {
  interface DataMap {
    /** The page's tags as its frontmatter writes them, before Quartz lowercases them. */
    rawTags: string[]
  }
}

function asList(value: unknown): string[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value))
    return String(value)
      .split(",")
      .map((s) => s.trim())
  return value
    .filter((v: unknown) => typeof v === "string" || typeof v === "number")
    .map((v: string | number) => v.toString())
}

/**
 * Records each page's tags as written (`file.data.rawTags`). Quartz 5 stores tags lowercased,
 * so "mcpAcademy" would otherwise be shown as "mcpacademy"; the site's tag components use
 * the recorded spelling to show tags as Quartz 4.5 did.
 */
export const TagCase: QuartzTransformerPlugin = () => ({
  name: "TagCase",
  markdownPlugins() {
    return [
      () => (_tree, file) => {
        const data = readFrontmatterData(Buffer.from(file.value as Uint8Array))
        file.data.rawTags = asList(data.tags ?? data.tag)
      },
    ]
  },
})

/** Each written tag and each of its parent tags, e.g. "a/B" -> ["a", "a/B"]. */
export function rawTagPrefixes(file: QuartzPluginData): string[] {
  return (file.rawTags ?? []).flatMap((tag) =>
    tag.split("/").map((_, i, segments) => segments.slice(0, i + 1).join("/")),
  )
}

/** Maps each tag as Quartz 5 stores it to the name Quartz 4.5 showed for it. */
export function tagNames(files: QuartzPluginData[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const file of files) {
    for (const tag of rawTagPrefixes(file)) {
      const stored = slugTag(tag)
      if (!names.has(stored)) names.set(stored, v4SlugTag(tag))
    }
  }
  return names
}

/** The name to show for a stored tag. */
export function tagName(names: Map<string, string>, tag: string): string {
  return names.get(tag) ?? tag
}

/** Shows a tag link's text (`.tag-link`) under the tag's Quartz 4.5 name. */
export function restoreTagName(node: Node, names: Map<string, string>): ComponentChildren {
  if (!hasClass(node, "tag-link")) return node
  const text = node.props.children
  if (typeof text !== "string" || !names.has(text)) return node
  return withProps(node, { children: names.get(text) })
}
