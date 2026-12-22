import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import * as Component from "./quartz/components"
import { QuartzComponent, QuartzComponentProps } from "./quartz/components"
import { ArticleTitle } from "@quartz-community/article-title"
import { Breadcrumbs } from "@quartz-community/breadcrumbs"
import { ContentMeta } from "@quartz-community/content-meta"
import { Darkmode } from "@quartz-community/darkmode"
import { Explorer } from "@quartz-community/explorer"
import { ReaderMode } from "@quartz-community/reader-mode"
import { Search } from "@quartz-community/search"
import { Arrows } from "./quartz/custom/arrows"
import { withBaseBlockLinks } from "./quartz/custom/baseBlockLinks"
import { Codapi, CodapiEditor } from "./quartz/custom/codapi"
import { GoogleTag } from "./quartz/custom/googleTag"
import { LegacyUrls, withLegacyOgImages } from "./quartz/custom/legacyUrls"
import { customizeNotFound, withNotFoundBase } from "./quartz/custom/notFound"
import { PageDates } from "./quartz/custom/pageDates"
import { PostFeed } from "./quartz/custom/postFeed"
import { withSearchTitle } from "./quartz/custom/searchText"
import { addRootRelativeLinks } from "./quartz/custom/rootRelativeLinks"
import { SocialImage } from "./quartz/custom/socialImage"
import { addStaticImages } from "./quartz/custom/staticImages"
import { Footer, PageTitle, TagsLink } from "./quartz/custom/SiteComponents"
import { TagCase } from "./quartz/custom/tagCase"
import {
  Backlinks,
  Comments,
  Graph,
  RecentNotes,
  StackedPages,
  TableOfContents,
  TagList,
  customizeFolderPages,
  customizeTagPages,
  isFolderNote,
} from "./quartz/custom/upstream"

// Plugin settings live in quartz.config.yaml. This file adds what YAML cannot express: the
// site's own transformers and emitters, its changes to the folder, tag and 404 pages, and the
// page layout, which places the site's own components (quartz/custom/) beside upstream ones.

const config = await loadQuartzConfig()

config.plugins.transformers.push(Arrows(), TagCase(), PageDates(), SocialImage())
addRootRelativeLinks(config.plugins.transformers)
addStaticImages(config.plugins.transformers)
config.plugins.emitters.push(LegacyUrls(), CodapiEditor(), PostFeed())
const ogImages = config.plugins.emitters.find((e) => e.name === "CustomOgImages")
if (!ogImages) throw new Error("quartz.ts: the og-image plugin must stay enabled")
withLegacyOgImages(ogImages)
const pages = config.plugins.emitters.find((e) => e.name === "PageTypeDispatcher")
if (!pages) throw new Error("quartz.ts: the page emitter (PageTypeDispatcher) is missing")
withBaseBlockLinks(pages)
customizeTagPages(config.plugins.pageTypes)
customizeFolderPages(config.plugins.pageTypes)
customizeNotFound(config.plugins.pageTypes)

export default config

type Page = QuartzComponentProps
const slugOf = (page: Page) => page.fileData.slug ?? ""
const inThoughts = (page: Page) => slugOf(page).startsWith("thoughts/")
const when = (condition: (page: Page) => boolean, component: QuartzComponent) =>
  Component.ConditionalRender({ component, condition })

// Recent posts in thoughts/, excluding the section's own index page.
const thoughts = (title: string, limit: number) =>
  RecentNotes({
    title,
    limit,
    linkToMore: "thoughts",
    filter: (f) => f.slug!.startsWith("thoughts/") && f.slug !== "thoughts/index",
  })

const explorer = Explorer({
  title: "Explore My Notes",
  folderClickBehavior: "collapse",
  // filterFn and mapFn run in the browser, so each must be self-contained.
  // Hides thoughts/ and tags/.
  filterFn: (node) => {
    const slug = (node as { slug?: string }).slug?.toLowerCase() ?? ""
    return !slug.startsWith("thoughts/") && !slug.startsWith("tags/")
  },
  // Shows folders as Quartz 4.5 did. A folder is named as it is on disk ("computer science"),
  // except one with an index.md, which keeps that note's title. A folder note ("go/Go.md"),
  // which Quartz 5 serves as its folder's page, is also listed inside its folder by its title.
  mapFn: (node) => {
    type TrieNode = {
      isFolder: boolean
      data: { title?: unknown; filePath?: unknown } | null
      slugSegments: string[]
      slugSegment: string
      displayName?: string
      children: TrieNode[]
      constructor: new (segments: string[], data: object) => TrieNode
    }
    const folder = node as unknown as TrieNode
    if (!folder.isFolder || folder.slugSegments.length === 0) return node
    const depth = folder.slugSegments.length
    const title = folder.data?.title
    const filePath = folder.data?.filePath
    const generated = typeof title === "string" && title.startsWith("Folder: ")
    const folderNote =
      !generated && typeof filePath === "string" && !/(^|\/)_?index\.md$/.test(filePath)
    if (folder.data && !generated && !folderNote) return node

    let name = folderNote ? (filePath as string).split("/")[depth - 1] : undefined
    const queue = folder.children.slice()
    while (!name && queue.length > 0) {
      const child = queue.shift()!
      const path = child.data?.filePath
      if (!child.isFolder && typeof path === "string") name = path.split("/")[depth - 1]
      else queue.push(...child.children)
    }
    folder.displayName = name || folder.slugSegment

    if (folderNote) {
      const slug = folder.slugSegments.join("/") + "/"
      const page = new folder.constructor(
        folder.slugSegments.concat("index"),
        Object.assign({}, folder.data, { slug }),
      )
      folder.children.push(page)
    }
    return node
  },
}) as QuartzComponent

const toolbar = Component.Flex({
  wrap: "wrap",
  components: [
    { Component: Component.MobileOnly(Search() as QuartzComponent) },
    { Component: Darkmode() as QuartzComponent },
    { Component: Component.DesktopOnly(ReaderMode() as QuartzComponent) },
    { Component: TagsLink() },
  ],
})

const graph = Graph()

// A single note: the layout for content pages, and for folder notes (see below).
const note = {
  beforeBody: [
    when((page) => !inThoughts(page), Breadcrumbs({ showCurrentPage: false }) as QuartzComponent),
    ArticleTitle() as QuartzComponent,
    ContentMeta() as QuartzComponent,
    TagList(),
  ],
  afterBody: [
    StackedPages() as QuartzComponent,
    Codapi(),
    when(
      (page) => slugOf(page) !== "index",
      Comments({
        provider: "giscus",
        options: {
          repo: "carlisia/website",
          repoId: "MDEwOlJlcG9zaXRvcnkyMDQzNDYzOTU=",
          category: "\u{1F4AD} Comments",
          categoryId: "DIC_kwDODC4UG84CqHE9",
          reactionsEnabled: true,
          inputPosition: "bottom",
          themeUrl: "https://giscus.app/themes",
          lightTheme: "light_high_contrast",
          darkTheme: "dark_protanopia",
        },
      }),
    ),
  ],
  left: [
    PageTitle(),
    Component.DesktopOnly(Search() as QuartzComponent),
    toolbar,
    Component.DesktopOnly(when(inThoughts, thoughts("Recent Thinking", 8))),
    Component.DesktopOnly(when((page) => slugOf(page) === "index", thoughts("Latest Thoughts", 3))),
    when((page) => !inThoughts(page), explorer),
  ],
  right: [graph, Component.DesktopOnly(TableOfContents()), Backlinks()],
}

// A list of pages: the layout for folder and tag pages.
const list = {
  beforeBody: [
    Breadcrumbs() as QuartzComponent,
    ArticleTitle() as QuartzComponent,
    ContentMeta() as QuartzComponent,
  ],
  afterBody: [StackedPages() as QuartzComponent],
  left: [
    PageTitle(),
    Component.DesktopOnly(Search() as QuartzComponent),
    toolbar,
    Component.DesktopOnly(when(inThoughts, thoughts("Recent Thinking", 8))),
    when((page) => !inThoughts(page), explorer),
  ],
  right: [
    when((page) => {
      const slug = slugOf(page)
      return slug.startsWith("tags/") && slug !== "tags/index"
    }, graph),
  ],
}

// A folder note ("life/Life.md") is its folder's page in Quartz 5. It keeps the note layout
// it had as a page of its own, above the list of the folder's other pages.
type Slot = keyof typeof list
const folderSlot = (slot: Slot) => [
  ...note[slot].map((c) => when((page) => isFolderNote(page.fileData), c)),
  ...list[slot].map((c) => when((page) => !isFolderNote(page.fileData), c)),
]

export const layout = await loadQuartzLayout({
  defaults: {
    header: [],
    footer: [
      Footer({
        links: {
          GitHub: "https://github.com/carlisia",
          linkedIn: "https://www.linkedin.com/in/carlisia",
          YouTube: "https://www.youtube.com/@carlisia.campos",
          Bluesky: "https://bsky.app/profile/grokkingtech.io",
          X: "https://x.com/carlisia",
          stackoverflow: "https://stackoverflow.com/users/3389881/carlisia",
        },
      }),
      GoogleTag({ containerId: "GTM-WG4N2PQ4" }),
    ],
    ...note,
  },
  byPageType: {
    folder: {
      beforeBody: folderSlot("beforeBody"),
      afterBody: folderSlot("afterBody"),
      left: folderSlot("left"),
      right: folderSlot("right"),
    },
    tag: list,
    // The missing page keeps the left pane, so a reader can search for what they came for;
    // the right pane describes the current page, which a missing page has none of.
    "404": { beforeBody: [], afterBody: [], left: note.left, right: [] },
  },
})

layout.defaults.head = withNotFoundBase(withSearchTitle(layout.defaults.head!))
