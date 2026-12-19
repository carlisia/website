import { GlobalConfiguration } from "../cfg"
import { QuartzComponent, QuartzComponentProps } from "../components/types"
import { QuartzPluginData } from "../plugins/vfile"
import { decorate, withProps } from "./decorate"

/** The longest title a search result shows before cutting it off. */
export const MAX_TITLE_LENGTH = 60

/** The longest description a search result shows before cutting it off. */
export const MAX_DESCRIPTION_LENGTH = 160

/**
 * The text of a page's `<title>`: its `searchTitle` when the frontmatter sets one, otherwise
 * its title. The site's suffix follows when the two fit in a search result together.
 */
export function searchTitle(frontmatter: QuartzPluginData["frontmatter"], suffix: string): string {
  const own = frontmatter?.searchTitle
  const title = typeof own === "string" && own.trim() ? own.trim() : (frontmatter?.title ?? "")
  return title.length + suffix.length <= MAX_TITLE_LENGTH ? title + suffix : title
}

/** The page head with `searchTitle` as its `<title>`; social cards keep the full title. */
export const withSearchTitle = (head: QuartzComponent): QuartzComponent =>
  decorate(head, (node, { cfg, fileData }: QuartzComponentProps) =>
    node.type === "title" && fileData.frontmatter?.title
      ? withProps(node, {
          children: searchTitle(fileData.frontmatter, cfg.pageTitleSuffix ?? ""),
        })
      : node,
  )

/**
 * The description of a page that only lists other pages: what it lists (`tagged "go"`, `in
 * career`), then as many of the listed titles as fit in a search result.
 */
export function listingDescription(
  what: string,
  titles: string[],
  cfg: Pick<GlobalConfiguration, "pageTitle" | "baseUrl">,
): string {
  const intro = `Notes, posts and talks ${what} on ${cfg.baseUrl}, by ${cfg.pageTitle}`
  const end = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)
  const sorted = [...new Set(titles)].sort((a, b) => a.localeCompare(b, "en"))
  for (let count = sorted.length; count > 0; count--) {
    const more = count < sorted.length ? "; and more" : ""
    const text = end(`${intro}: ${sorted.slice(0, count).join("; ")}${more}`)
    if (text.length <= MAX_DESCRIPTION_LENGTH) return text
  }
  return end(intro)
}

/** The titles of the pages with the tag, or with a tag nested under it ("go/testing"). */
export function titlesTagged(files: QuartzPluginData[], tag: string): string[] {
  return files
    .filter((file) => file.frontmatter?.tags?.some((t) => t === tag || t.startsWith(`${tag}/`)))
    .map((file) => file.frontmatter!.title)
}

/**
 * What a folder page lists: the folder's path as it is on disk ("computer science/go"), the
 * titles of the notes directly in it, and the names of its subfolders. `folder` is the
 * folder's slug ("computer-science/go").
 */
export function folderContents(files: QuartzPluginData[], folder: string) {
  const depth = folder.split("/").length
  let path = folder
  const titles: string[] = []
  for (const file of files) {
    if (!file.slug?.startsWith(`${folder}/`) || !file.relativePath) continue
    const parts = file.relativePath.split("/")
    path = parts.slice(0, depth).join("/")
    titles.push(parts.length > depth + 1 ? parts[depth] : (file.frontmatter?.title ?? ""))
  }
  return { path, titles: titles.filter(Boolean) }
}
