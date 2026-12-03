import fs from "fs"
import path from "path"
import { QuartzEmitterPlugin, QuartzEmitterPluginInstance } from "../plugins/types"
import { ProcessedContent } from "../plugins/vfile"
import { write } from "../plugins/emitters/helpers"
import { BuildCtx } from "../util/ctx"
import {
  FilePath,
  FullSlug,
  getAllSegmentPrefixes,
  isRelativeURL,
  joinSegments,
  resolveRelative,
  simplifySlug,
  slugTag,
  slugifyFilePath,
} from "../util/path"
import { rawTagPrefixes } from "./tagCase"
import { v4AliasSlug, v4SlugifyFilePath, v4SlugTag } from "./v4Slugs"

/** Quartz 5's page for a tag: "tags/<tag>/index" when the tag has child tags. */
function tagPageSlug(tag: string, allTags: Set<string>): FullSlug {
  const hasChildren = [...allTags].some((t) => t.startsWith(tag + "/"))
  return joinSegments("tags", tag, hasChildren ? "index" : "") as FullSlug
}

async function isCaseSensitive(dir: string): Promise<boolean> {
  await fs.promises.mkdir(dir, { recursive: true })
  const probe = path.join(dir, `.Case-Probe-${process.pid}-${Math.random().toString(36).slice(2)}`)
  await fs.promises.writeFile(probe, "")
  try {
    return !fs.existsSync(path.join(dir, path.basename(probe).toLowerCase()))
  } finally {
    await fs.promises.rm(probe, { force: true })
  }
}

function redirectStub(from: FullSlug, to: FullSlug): string {
  const url = resolveRelative(from, to)
  return `<!DOCTYPE html>
<html lang="en-us">
<head>
<title>${simplifySlug(to)}</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex">
<meta charset="utf-8">
<script>location.replace(${JSON.stringify(url)} + location.hash)</script>
<meta http-equiv="refresh" content="0; url=${url}">
</head>
</html>
`
}

/**
 * Every page address Quartz 4.5 published for this content (pages, the folders above them,
 * aliases, tags) mapped to the Quartz 5 page now at that content. Addresses that Quartz 5
 * also uses map to themselves and are left out.
 */
export function legacyAddresses(content: ProcessedContent[]): Map<string, FullSlug> {
  const legacy = new Map<string, FullSlug>()
  const add = (from: string, to: FullSlug) => {
    if (from !== to && !legacy.has(from)) legacy.set(from, to)
  }

  const v5Tags = new Set<string>()
  for (const [, file] of content) {
    for (const tag of (file.data.frontmatter?.tags as string[] | undefined) ?? []) {
      getAllSegmentPrefixes(tag).forEach((t) => v5Tags.add(t))
    }
  }

  for (const [, file] of content) {
    const rel = file.data.relativePath
    const slug = file.data.slug
    if (!rel || !slug || !rel.endsWith(".md")) continue

    const v4Slug = v4SlugifyFilePath(rel)
    add(v4Slug, slug)

    const folders = rel.split("/").slice(0, -1)
    for (let i = 1; i <= folders.length; i++) {
      const index = `${folders.slice(0, i).join("/")}/index.md`
      add(v4SlugifyFilePath(index), slugifyFilePath(index as FilePath))
    }

    // Quartz 4.5 placed an alias written as ./x or ../x relative to the page's own address
    for (const alias of (file.data.frontmatter?.aliases as string[] | undefined) ?? []) {
      const from = v4AliasSlug(alias)
      add(
        isRelativeURL(from)
          ? path.posix.normalize(path.posix.join(simplifySlug(v4Slug as FullSlug), "..", from))
          : from,
        slug,
      )
    }

    for (const tag of rawTagPrefixes(file.data)) {
      add(joinSegments("tags", v4SlugTag(tag)), tagPageSlug(slugTag(tag), v5Tags))
    }
  }
  return legacy
}

/**
 * Emits a redirect page at every Quartz 4.5 page address that no longer names a page, in the
 * case it was published and in lowercase (Netlify redirects a URL with capitals to its
 * lowercase form before it looks for a file), and copies the content-hashed stylesheet and
 * scripts to the unhashed names Quartz 4.5 used. A redirect never replaces a page Quartz 5
 * emits: on a case-insensitive file system, an address that differs from a page's only in
 * case is skipped.
 */
export const LegacyUrls: QuartzEmitterPlugin = () => ({
  name: "LegacyUrls",
  async *emit(ctx, content) {
    const caseSensitive = await isCaseSensitive(ctx.argv.output)
    const key = (slug: string) => (caseSensitive ? slug : slug.toLowerCase())

    const taken = new Set<string>()
    for (const [, file] of content) {
      if (file.data.slug) taken.add(key(file.data.slug))
      for (const alias of file.data.aliases ?? []) taken.add(key(alias))
    }

    for (const [from, to] of legacyAddresses(content)) {
      for (const variant of new Set([from, from.toLowerCase()])) {
        if (variant === to || taken.has(key(variant))) continue
        taken.add(key(variant))
        yield write({
          ctx,
          slug: variant as FullSlug,
          ext: ".html",
          content: redirectStub(variant as FullSlug, to),
        })
      }
    }

    for (const [name, hashed] of Object.entries(ctx.hashedResourceNames ?? {})) {
      if (name === hashed) continue
      const dest = joinSegments(ctx.argv.output, name) as FilePath
      await fs.promises.copyFile(joinSegments(ctx.argv.output, hashed), dest)
      yield dest
    }
  },
})

/**
 * Wraps the social-image emitter so that, after it has written its images, a page whose
 * Quartz 4.5 address differs from its Quartz 5 one also has its image under the old name
 * ("<address>-og-image.webp"): pages and link previews cached elsewhere point at those
 * names, and image fetchers do not follow HTML redirects.
 */
export function withLegacyOgImages(emitter: QuartzEmitterPluginInstance): void {
  const emit = emitter.emit.bind(emitter)
  emitter.emit = async function* (ctx: BuildCtx, content, resources) {
    const result = emit(ctx, content, resources)
    if (Symbol.asyncIterator in result) {
      yield* result
    } else {
      yield* await result
    }

    const caseSensitive = await isCaseSensitive(ctx.argv.output)
    for (const [, file] of content) {
      const rel = file.data.relativePath
      const slug = file.data.slug
      if (!rel || !slug || !rel.endsWith(".md")) continue
      const from = v4SlugifyFilePath(rel)
      if (caseSensitive ? from === slug : from.toLowerCase() === slug.toLowerCase()) continue
      const source = joinSegments(ctx.argv.output, `${slug}-og-image.webp`)
      if (!fs.existsSync(source)) continue
      const dest = joinSegments(ctx.argv.output, `${from}-og-image.webp`) as FilePath
      await fs.promises.mkdir(path.dirname(dest), { recursive: true })
      await fs.promises.copyFile(source, dest)
      yield dest
    }
  }
}
