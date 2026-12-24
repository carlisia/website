import { ComponentChildren, createElement } from "preact"
import { Backlinks as UpstreamBacklinks } from "@quartz-community/backlinks"
import { Comments as UpstreamComments, CommentsOptions } from "@quartz-community/comments"
import { Graph as UpstreamGraph, GraphOptions } from "@quartz-community/graph"
import {
  RecentNotes as UpstreamRecentNotes,
  RecentNotesOptions,
} from "@quartz-community/recent-notes"
import {
  StackedPages as UpstreamStackedPages,
  StackedPagesComponentOptions,
} from "@quartz-community/stacked-pages"
import { TableOfContents as UpstreamTableOfContents } from "@quartz-community/table-of-contents"
import { TagList as UpstreamTagList } from "@quartz-community/tag-list"
import { QuartzComponent, QuartzComponentProps } from "../components/types"
import { GlobalConfiguration } from "../cfg"
import { PageTypePluginEntry } from "../plugins/types"
import { QuartzPluginData } from "../plugins/vfile"
import { slugifyFilePath, FilePath } from "../util/path"
import { Node, decorate, isElement, isNode, withProps } from "./decorate"
import { folderContents, listingDescription, titlesTagged } from "./searchText"
import { restoreTagName, tagName, tagNames } from "./tagCase"

const namesByFiles = new WeakMap<QuartzPluginData[], Map<string, string>>()
function namesFor(props: QuartzComponentProps): Map<string, string> {
  let names = namesByFiles.get(props.allFiles)
  if (!names) {
    names = tagNames(props.allFiles)
    namesByFiles.set(props.allFiles, names)
  }
  return names
}

const children = (node: Node): ComponentChildren[] => {
  const kids = node.props.children
  return kids === undefined ? [] : Array.isArray(kids) ? kids : [kids]
}

/**
 * True for a folder note: a note named after its folder ("life/Life.md"), which Quartz 5
 * serves at the folder's address.
 */
export function isFolderNote(fileData: QuartzPluginData): boolean {
  const rel = fileData.relativePath
  if (!rel || !rel.endsWith(".md")) return false
  const name = rel.split("/").pop()!.replace(/\.md$/, "")
  return (
    name !== "index" && name !== "_index" && slugifyFilePath(rel as FilePath).endsWith("/index")
  )
}

/**
 * A right-sidebar panel whose heading is an h2. The panel follows the page's content, which may
 * have no heading below its h1, so an h3 there would skip a level. The panel's own heading
 * styles follow the heading, so it looks as the plugin designed it; the build fails if the
 * plugin's stylesheet no longer styles an h3.
 */
function sidebarPanel(panel: QuartzComponent): QuartzComponent {
  const css = String(panel.css ?? "")
  if (!/\bh3\b/.test(css)) {
    throw new Error(
      "quartz/custom/upstream.tsx: a sidebar panel's plugin no longer styles its heading as " +
        "an h3; update sidebarPanel to the plugin's new heading",
    )
  }
  const decorated = decorate(panel, (node) =>
    node.type === "h3" ? createElement("h2", node.props) : node,
  )
  decorated.css = css.replace(/\bh3\b/g, "h2")
  return decorated
}

/** The table of contents, as a sidebar panel. */
export const TableOfContents = () => sidebarPanel(UpstreamTableOfContents() as QuartzComponent)

/**
 * Backlinks titled "Mentioned by". Its links open without a hover preview, and a link to a
 * page in thoughts/ carries the `thoughts-link` class, which colors it like the thoughts
 * section.
 */
export const Backlinks = () =>
  decorate(sidebarPanel(UpstreamBacklinks() as QuartzComponent), (node) => {
    if (node.type === "h2") return withProps(node, { children: "Mentioned by" })
    if (node.type === "li" && node.props.children === "No backlinks found") {
      return withProps(node, { children: "No mentions found" })
    }
    if (isElement(node, "a", "internal")) {
      const target = String(node.props.href ?? "").replace(/^(\.\.?\/)+/, "")
      return withProps(node, {
        class: target.startsWith("thoughts/") ? "internal thoughts-link" : "internal",
        "data-no-popover": "true",
      })
    }
    return node
  })

/**
 * Recent notes as a compact list of titles: no dates, no tags, no heading around a title, and
 * no hover preview on a title.
 */
export const RecentNotes = (opts: Partial<RecentNotesOptions>) =>
  decorate(UpstreamRecentNotes({ showTags: false, ...opts }) as QuartzComponent, (node) => {
    if (isElement(node, "p", "meta")) return null
    if (isElement(node, "a", "internal")) return withProps(node, { "data-no-popover": "true" })
    if (isElement(node, "div", "desc")) {
      const [title] = children(node)
      if (isNode(title) && title.type === "h3")
        return withProps(node, { children: title.props.children })
    }
    return node
  })

/**
 * Comments, set off from the page above by a rule. A page whose frontmatter sets `comments` to
 * false, "false" or another false value shows neither.
 */
export const Comments = (opts: CommentsOptions) => {
  const Upstream = UpstreamComments(opts) as QuartzComponent
  const Comments: QuartzComponent = (props: QuartzComponentProps) => {
    const comments = props.fileData.frontmatter?.comments
    if (comments !== undefined && (!comments || comments === "false")) return null
    return (
      <>
        <hr />
        {Upstream(props)}
      </>
    )
  }
  Comments.css = Upstream.css
  Comments.beforeDOMLoaded = Upstream.beforeDOMLoaded
  Comments.afterDOMLoaded = Upstream.afterDOMLoaded
  return Comments
}

/** Tags shown as the page wrote them (see tagCase.ts). */
export const TagList = () =>
  decorate(UpstreamTagList() as QuartzComponent, (node, props) =>
    restoreTagName(node, namesFor(props)),
  )

// The graph's node-color function, as the graph plugin ships it: the current page, then tags,
// then visited pages get a color of their own; every other page gets the node color.
const GRAPH_COLORS =
  'function at(o){var p=o.id===m;return p?cu:o.id.startsWith("tags/")?Du:R.has(o.id)?Fu:su}'
// The site's rule: a page in thoughts/ takes the thoughts color (--sidebar-title) when it is
// the current or a visited page; other current and visited pages take --secondary, visited
// tags --tertiary; pages not yet visited, tags included, keep the node color (--gray). The
// thoughts color is read at each call because the graph recolors when the theme changes.
const SITE_GRAPH_COLORS =
  "function at(o){var p=o.id===m;" +
  "if(!p&&!R.has(o.id))return su;" +
  'if(!p&&o.id.startsWith("tags/"))return Fu;' +
  'if(o.id.startsWith("thoughts/"))return{color:_(getComputedStyle(document.documentElement).getPropertyValue("--sidebar-title").trim(),"#c792ea"),alpha:1};' +
  "return cu}"

/** What the title of a folder page starts with, when Quartz made it for a folder with no note. */
const FOLDER_TITLE = "Folder: "

// The graph's rule for the pages it leaves out, as the graph plugin ships it: tags that an
// option hides. `e` holds the pages by address, `u` is the current page.
const GRAPH_HIDDEN = 'a=h=>h.startsWith("tags/")&&(!l||n.has(h))'
/**
 * The site's rule: also the chat, which is not a note, the list of all tags, whose node reads
 * "#", and the pages Quartz made for folders, apart from the one being read.
 */
export const SITE_GRAPH_HIDDEN =
  'a=h=>h==="ask"||h==="tags/"||' +
  `h!==u&&!!e.get(h)?.title?.startsWith(${JSON.stringify(FOLDER_TITLE)})||` +
  'h.startsWith("tags/")&&(!l||n.has(h))'

/**
 * The graph with the site's node colors and without the pages that only list others. It patches
 * the graph plugin's script; the build fails if the script no longer contains what it replaces,
 * so a graph upgrade that changes it is noticed rather than silently reverting the site's rules.
 */
export const Graph = (opts?: Partial<GraphOptions>) => {
  const graph = UpstreamGraph(opts) as QuartzComponent
  let script = String(graph.afterDOMLoaded ?? "")
  for (const [name, theirs, ours] of [
    ["GRAPH_COLORS", GRAPH_COLORS, SITE_GRAPH_COLORS],
    ["GRAPH_HIDDEN", GRAPH_HIDDEN, SITE_GRAPH_HIDDEN],
  ]) {
    if (script.split(theirs).length !== 2) {
      throw new Error(
        `quartz/custom/upstream.tsx: the graph plugin's script has changed; ` +
          `update ${name} and SITE_${name} to the new graph script`,
      )
    }
    script = script.replace(theirs, () => ours)
  }
  graph.afterDOMLoaded = script
  return sidebarPanel(graph)
}

// The binder's rules, as the stacked-pages plugin ships them. Opening a page: a page that
// already has a tab makes that tab current wherever it is, and a new page's tab goes right after
// the current one. Clicking a tab: that tab becomes current before the page opens. Tabs after
// the current one are drawn on the right edge.
const BINDER_OPEN =
  "if(e>=0)t.tabs[e].title=n,t.activeIndex=e;else{let F={slug:D,title:n},i=t.activeIndex+1;" +
  "for(t.tabs.splice(i,0,F),t.activeIndex=i;t.tabs.length>r.maxTabs;)" +
  "t.activeIndex>0?(t.tabs.shift(),t.activeIndex--):t.tabs.pop()}"
const BINDER_CLICK = "D.activeIndex=u,E(D);let t=new URL("
// The site's rules: the page opened always ends the trail, so every tab is on the left and the
// order is the order of last visits. A page that already has a tab moves to the end, and past
// maxTabs the earliest tabs are dropped. Clicking a tab only opens its page, which then moves
// to the end.
const SITE_BINDER_OPEN =
  "e>=0&&t.tabs.splice(e,1),t.tabs.push({slug:D,title:n})," +
  "t.tabs.length>r.maxTabs&&t.tabs.splice(0,t.tabs.length-r.maxTabs)," +
  "t.activeIndex=t.tabs.length-1;"
const SITE_BINDER_CLICK = "let t=new URL("

/**
 * The binder with every tab on the left. It patches the stacked-pages plugin's script; the
 * build fails if the script no longer contains the rules it replaces, so an upgrade that
 * changes them is noticed rather than silently bringing back tabs on the right.
 */
export const StackedPages = (opts?: Partial<StackedPagesComponentOptions>) => {
  const binder = UpstreamStackedPages(opts) as QuartzComponent
  let script = String(binder.afterDOMLoaded ?? "")
  for (const [rule, site] of [
    [BINDER_OPEN, SITE_BINDER_OPEN],
    [BINDER_CLICK, SITE_BINDER_CLICK],
  ]) {
    if (script.split(rule).length !== 2) {
      throw new Error(
        "quartz/custom/upstream.tsx: the stacked-pages plugin's tab rules have changed; " +
          "update BINDER_OPEN and BINDER_CLICK to the new stacked-pages script",
      )
    }
    script = script.replace(rule, site)
  }
  binder.afterDOMLoaded = script
  return binder
}

function findPageType(pageTypes: PageTypePluginEntry[] | undefined, name: string) {
  const pageType = pageTypes?.find((p) => p.name === name)
  if (!pageType) throw new Error(`quartz/custom/upstream.tsx: no "${name}" page type is enabled`)
  return pageType
}

type Generate = (args: {
  content: [unknown, { data: QuartzPluginData }][]
  cfg: GlobalConfiguration
}) => unknown
type ListingPage = { slug: string; title: string; data: Record<string, unknown> }

/**
 * Gives a generated listing page its description, for search results and social cards only:
 * one set in `data.description` would also be printed on the page. With `noindex`, the page
 * stays on the site but is left out of search results and the sitemap.
 */
function describeListing(page: ListingPage, description: string, noindex = false): void {
  page.data = {
    ...page.data,
    frontmatter: { title: page.title, tags: [], description, noindex },
  }
}

/**
 * Tag pages as Quartz 4.5 showed them: titled "Tag: <tag>" with the tag as written; the tag
 * index lists each tag under a heading with its pages, without the index note's text and
 * without page counts. Each tag page's description names the pages it lists.
 */
export function customizeTagPages(pageTypes: PageTypePluginEntry[] | undefined): void {
  const tagPage = findPageType(pageTypes, "TagPage")

  // content/tags/index.md is a folder's index note too; the tag page type must render it, so
  // it ranks above the folder page type.
  const folderPage = findPageType(pageTypes, "FolderPage")
  tagPage.priority = Math.max(tagPage.priority ?? 0, (folderPage.priority ?? 0) + 1)

  const generate = tagPage.generate as unknown as Generate
  tagPage.generate = (async (args: Parameters<Generate>[0]) => {
    const pages = (await generate(args)) as ListingPage[]
    const files = args.content.map(([, file]) => file.data)
    const names = tagNames(files)
    for (const page of pages) {
      const tag = page.slug.replace(/^tags\//, "").replace(/\/index$/, "")
      if (tag === "index") continue
      const name = tagName(names, tag)
      page.title = `Tag: ${name}`
      describeListing(
        page,
        listingDescription(`tagged "${name}"`, titlesTagged(files, tag), args.cfg),
      )
    }
    return pages
  }) as unknown as typeof tagPage.generate

  const body = tagPage.body
  tagPage.body = ((opts: unknown) =>
    decorate(body(opts as never) as QuartzComponent, (node, props) => {
      if (isElement(node, "div", "popover-hint")) {
        return withProps(node, {
          children: children(node).filter(
            (child) => !(isNode(child) && (child.type === "article" || child.type === "p")),
          ),
        })
      }
      if (isElement(node, "div", "page-listing")) {
        return withProps(node, {
          children: children(node).filter((child) => !(isNode(child) && child.type === "p")),
        })
      }
      if (node.type === "h2") {
        const [link] = children(node)
        if (isNode(link) && isElement(link, "a", "tag-link")) {
          return withProps(node, { class: "tag-header bottom" })
        }
      }
      return restoreTagName(node, namesFor(props))
    })) as typeof tagPage.body
}

/**
 * Folder pages titled "Folder: <folder path>", listing tags as the pages wrote them. Each one's
 * description names the notes and subfolders it lists. They are kept out of search results; a
 * folder with its own index note is not generated here, so that note decides for itself.
 */
export function customizeFolderPages(pageTypes: PageTypePluginEntry[] | undefined): void {
  const folderPage = findPageType(pageTypes, "FolderPage")

  const generate = folderPage.generate as unknown as Generate
  folderPage.generate = (async (args: Parameters<Generate>[0]) => {
    const pages = (await generate(args)) as ListingPage[]
    const files = args.content.map(([, file]) => file.data)
    for (const page of pages) {
      const folder = page.slug.replace(/\/index$/, "")
      page.title = `${FOLDER_TITLE}${folder}`
      const { path, titles } = folderContents(files, folder)
      describeListing(page, listingDescription(`in ${path}`, titles, args.cfg), true)
    }
    return pages
  }) as unknown as typeof folderPage.generate

  const body = folderPage.body
  folderPage.body = ((opts: unknown) =>
    decorate(body(opts as never) as QuartzComponent, (node, props) =>
      restoreTagName(node, namesFor(props)),
    )) as typeof folderPage.body
}
