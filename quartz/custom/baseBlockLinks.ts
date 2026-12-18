import { evaluateFilter } from "@quartz-community/bases-page"
import type { BasesData, FilterNode } from "@quartz-community/bases-page"
import { QuartzEmitterPluginInstance } from "../plugins/types"
import { ProcessedContent, QuartzPluginData } from "../plugins/vfile"
import { SimpleSlug, simplifySlug } from "../util/path"

type EvalContext = Parameters<typeof evaluateFilter>[1]

function contextOf(data: QuartzPluginData): EvalContext {
  const path = data.relativePath ?? ""
  const fullname = path.split("/").pop() ?? ""
  const dot = fullname.lastIndexOf(".")
  const basename = dot > 0 ? fullname.slice(0, dot) : fullname
  const properties = (data.frontmatter ?? {}) as Record<string, unknown>
  return {
    note: properties,
    file: {
      name: basename,
      basename,
      fullname,
      path,
      folder: path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "/",
      ext: dot > 0 ? fullname.slice(dot + 1) : "",
      tags: (data.frontmatter?.tags ?? []).map((tag) => `#${tag}`),
      links: data.links ?? [],
      properties,
    },
    formula: {},
  }
}

function matches(filter: FilterNode | undefined, context: EvalContext): boolean {
  return filter === undefined || evaluateFilter(filter, context)
}

/**
 * Adds, to each note with a `base` block, a link to every note the block's views list, so
 * that a note shown on a card names the card's page under "Mentioned by" and is joined to it
 * in the graph. Quartz draws a `base` block when it renders the page, after it has collected
 * each note's links, so the block's entries are not among them. Formulas are not evaluated:
 * a filter that reads one matches as if the formula were empty.
 */
export function linkBaseBlocks(content: ProcessedContent[]): void {
  const notes = content.map(([, file]) => file.data).filter((data) => data.slug)
  for (const owner of notes) {
    const blocks = (owner.basesBlocks ?? []) as BasesData[]
    if (blocks.length === 0) continue
    const links = new Set<SimpleSlug>(owner.links ?? [])
    for (const block of blocks) {
      const views = block.views && block.views.length > 0 ? block.views : [undefined]
      for (const note of notes) {
        if (note === owner || !note.relativePath?.endsWith(".md")) continue
        const context = contextOf(note)
        if (!matches(block.filters, context)) continue
        if (views.some((view) => matches(view?.filters, context))) {
          links.add(simplifySlug(note.slug!))
        }
      }
    }
    owner.links = [...links]
  }
}

/**
 * Wraps the emitter that renders the pages (it runs before every other emitter that reads
 * links) so that the links of `base` blocks are in place first, on a full build and on each
 * rebuild while serving.
 */
export function withBaseBlockLinks(emitter: QuartzEmitterPluginInstance): void {
  const emit = emitter.emit.bind(emitter)
  emitter.emit = (ctx, content, resources) => {
    linkBaseBlocks(content)
    return emit(ctx, content, resources)
  }
  const partialEmit = emitter.partialEmit?.bind(emitter)
  if (partialEmit) {
    emitter.partialEmit = (ctx, content, resources, changeEvents) => {
      linkBaseBlocks(content)
      return partialEmit(ctx, content, resources, changeEvents)
    }
  }
}
