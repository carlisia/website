import fs from "fs"
import path from "path"
import type { Element, Root as HtmlRoot } from "hast"
import type { Image, Root } from "mdast"
import type { Node } from "unist"
import { visit } from "unist-util-visit"
import { QuartzTransformerPlugin, QuartzTransformerPluginInstance } from "../plugins/types"
import { QUARTZ, joinSegments } from "../util/path"

/** An Obsidian link as the ObsidianFlavoredMarkdown transformer parses it. */
interface Wikilink extends Node {
  type: "wikilink"
  embedded: boolean
  path: string
  alias: string
}

const imageRegex = /\.(png|jpe?g|gif|webp|avif|svg)$/i

/**
 * The path inside `static/` of the image an Obsidian embed names. Obsidian writes the image's
 * path in the repo ("quartz/static/a.png"), or its name alone ("a.png") when no other file
 * has it. Returns undefined for a file that is not an image or is in another folder.
 */
export function staticImage(target: string): string | undefined {
  const name = target.trim().replace(/^\/?(quartz\/)?static\//, "")
  const inStatic = name !== target.trim()
  if (!imageRegex.test(name) || name.split("/").includes("..")) return undefined
  return inStatic || !name.includes("/") ? name : undefined
}

/** Reads the text after an embed's "|": a description, a size ("300", "300x200"), or both. */
export function describeImage(alias: string): { alt: string; width?: string; height?: string } {
  const match = /^(?:(.*)\|)?\s*(\d+)(?:x(\d+))?\s*$/.exec(alias)
  if (!match) return { alt: alias.trim() }
  const [, alt = "", width, height] = match
  return { alt: alt.trim(), width, ...(height ? { height } : {}) }
}

/**
 * Shows an image from `quartz/static/` that a note embeds the way Obsidian writes it on paste,
 * "![[quartz/static/a.png|description]]", as "![description](/static/a.png)" is shown. An
 * image that does not exist is left alone, and the page says that it could not be found. A
 * name alone means the image in `content/` when there is one. It must run before the
 * ObsidianFlavoredMarkdown transformer, which looks for embedded files in `content/` only.
 */
export const StaticImages: QuartzTransformerPlugin = () => ({
  name: "StaticImages",
  markdownPlugins(ctx) {
    const inContent = new Set(ctx.allFiles.map((file) => path.posix.basename(file)))
    return [
      () => (tree: Root) => {
        visit(tree as Node, "wikilink", (node, index, parent) => {
          const link = node as Wikilink
          if (!link.embedded || !parent || index === undefined) return
          const image = staticImage(link.path)
          if (image === undefined || inContent.has(link.path.trim())) return
          if (!fs.existsSync(joinSegments(QUARTZ, "static", image))) return
          const { alt, ...size } = describeImage(link.alias)
          const url = "/static/" + image.split("/").map(encodeURIComponent).join("/")
          const replacement: Image = {
            type: "image",
            url,
            alt,
            data: { hProperties: { ...size, dataStaticImage: url } },
          }
          ;(parent as { children: Node[] }).children[index] = replacement
        })
      },
    ]
  },
})

/**
 * Gives the images StaticImages placed the address their file is served at. The Links
 * transformer writes every address in lowercase with dashes ("pasted-image-1.png"), while a
 * file in `static/` is served under its own name ("Pasted image 1.png"). It must run after
 * the Links transformer.
 */
export const StaticImageAddresses: QuartzTransformerPlugin = () => ({
  name: "StaticImageAddresses",
  htmlPlugins() {
    return [
      () => (tree: HtmlRoot) => {
        visit(tree, "element", (node: Element) => {
          const { dataStaticImage, ...properties } = node.properties
          if (node.tagName !== "img" || typeof dataStaticImage !== "string") return
          node.properties = { ...properties, src: dataStaticImage }
        })
      },
    ]
  },
})

/** Inserts StaticImages and StaticImageAddresses where each has to run. */
export function addStaticImages(transformers: QuartzTransformerPluginInstance[]): void {
  const insert = (name: string, offset: number, transformer: QuartzTransformerPluginInstance) => {
    const index = transformers.findIndex((t) => t.name === name)
    if (index === -1) throw new Error(`quartz/custom/staticImages.ts: no ${name} transformer`)
    transformers.splice(index + offset, 0, transformer)
  }
  insert("ObsidianFlavoredMarkdown", 0, StaticImages())
  insert("Links", 1, StaticImageAddresses())
}
