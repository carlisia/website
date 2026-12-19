import { styleText } from "util"
import { QuartzTransformerPlugin } from "../plugins/types"
import { QuartzPluginData } from "../plugins/vfile"
import { dateIsFromFrontmatter } from "../util/dates"

/**
 * Whether the page is a post: a page in thoughts/ other than the section's own index page.
 * `relativePath` is the file's path inside the content folder ("thoughts/a post.md").
 */
export function isPost(relativePath: string | undefined): boolean {
  if (!relativePath?.startsWith("thoughts/")) return false
  return !/^thoughts\/_?index\.md$/.test(relativePath)
}

/**
 * Whether the page is a post whose date can move: its `created` date is not the one its
 * frontmatter sets, so it is the file's birth time, which a fresh checkout resets.
 */
export function postDateCanMove(data: QuartzPluginData): boolean {
  if (!isPost(data.relativePath)) return false
  return !dateIsFromFrontmatter(data, data.dates?.created, "created")
}

/**
 * Chooses the date each page shows (`defaultDateType`), in ContentMeta, page lists, the RSS
 * feed and the sitemap. A post keeps the site's default, `created`, which its frontmatter
 * sets: editing the post never moves it. Every other page shows `modified`, the date of the
 * last commit that changed it. Must run after the date plugin, which sets both fields.
 *
 * Warns about each post without a `created` date in its frontmatter (see postDateCanMove).
 */
export const PageDates: QuartzTransformerPlugin = () => ({
  name: "PageDates",
  markdownPlugins() {
    return [
      () => (_tree, file) => {
        if (!isPost(file.data.relativePath)) {
          file.data.defaultDateType = "modified"
        } else if (postDateCanMove(file.data)) {
          const fp = file.data.relativePath
          console.log(
            styleText(
              "yellow",
              `\nWarning: \`${fp}\` has no valid \`created\` date in its frontmatter; its date will change with every build`,
            ),
          )
        }
      },
    ]
  },
})
