import { GlobalConfiguration } from "../cfg"
import { write } from "../plugins/emitters/helpers"
import { QuartzEmitterPlugin } from "../plugins/types"
import { QuartzPluginData } from "../plugins/vfile"
import { escapeHTML, unescapeHTML } from "../util/escape"
import { FullSlug, joinSegments, simplifySlug } from "../util/path"
import { isPost } from "./pageDates"

type FeedConfig = Pick<GlobalConfiguration, "pageTitle" | "baseUrl" | "locale">

/** `text` escaped for XML, less the control characters that XML cannot hold in any form. */
const xml = (text: string) =>
  escapeHTML(text.replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, ""))

const feedUrl = (cfg: FeedConfig) => `https://${cfg.baseUrl}/index.xml`

/**
 * The site's RSS feed: every post, newest first by its `created` date, with the text that
 * search results show as its summary. A post that is `noindex` or unlisted is left out.
 */
export function postFeed(files: QuartzPluginData[], cfg: FeedConfig): string {
  const posts = files
    .filter((file) => isPost(file.relativePath) && file.unlisted !== true)
    .filter((file) => file.frontmatter?.noindex !== true)
    .flatMap((file) => (file.dates?.created ? [{ file, created: file.dates.created }] : []))
    .sort((a, b) => b.created.getTime() - a.created.getTime())

  const items = posts.map(({ file, created }) => {
    const { title, socialDescription, description } = file.frontmatter!
    const summary = socialDescription || description || unescapeHTML(file.description ?? "")
    const url = `https://${joinSegments(cfg.baseUrl ?? "", encodeURI(simplifySlug(file.slug!)))}`
    return `    <item>
      <title>${xml(title)}</title>
      <link>${escapeHTML(url)}</link>
      <guid>${escapeHTML(url)}</guid>
      <description>${xml(String(summary))}</description>
      <pubDate>${created.toUTCString()}</pubDate>
    </item>
`
  })

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHTML(cfg.pageTitle)}</title>
    <link>https://${cfg.baseUrl}/</link>
    <description>Posts by ${escapeHTML(cfg.pageTitle)}</description>
    <language>${cfg.locale}</language>
    <atom:link href="${feedUrl(cfg)}" rel="self" type="application/rss+xml"/>
${items.join("")}  </channel>
</rss>
`
}

/**
 * Writes the posts feed to `index.xml` and names it in the head of every page, where feed
 * readers look for it. Quartz's own feed, which lists every kind of page, has the same
 * address, so `contentIndex.enableRSS` must be off in quartz.config.yaml.
 */
export const PostFeed: QuartzEmitterPlugin = () => ({
  name: "PostFeed",
  async *emit(ctx, content) {
    const files = content.map(([, file]) => file.data)
    const feed = postFeed(files, ctx.cfg.configuration)
    yield write({ ctx, slug: "index" as FullSlug, ext: ".xml", content: feed })
  },
  externalResources: ({ cfg }) => ({
    additionalHead: [
      <link
        rel="alternate"
        type="application/rss+xml"
        title={cfg.configuration.pageTitle}
        href={feedUrl(cfg.configuration)}
      />,
    ],
  }),
})
