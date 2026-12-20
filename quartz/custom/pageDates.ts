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

/** Whether the page is one talk, episode or interview: those sit in a folder for their year. */
export function isAppearance(relativePath: string | undefined): boolean {
  return /^about\/speaking\/\d{4}\//.test(relativePath ?? "")
}

/** Whether the page's date is its `eventDate`: an appearance, or a show the author hosted. */
export function hasEventDate(relativePath: string | undefined): boolean {
  return isAppearance(relativePath) || !!relativePath?.startsWith("about/speaking/shows/")
}

/**
 * The day a talk or an episode took place, or a show's first episode came out: midnight, in
 * the build's time zone, of the date its `eventDate` names. Undefined on any other page, and
 * when `eventDate` is not YYYY-MM-DD.
 */
export function eventDate(data: QuartzPluginData): Date | undefined {
  if (!hasEventDate(data.relativePath)) return undefined
  const value = (data.frontmatter as Record<string, unknown> | undefined)?.eventDate
  // YAML may hand over a date, which is midnight UTC of the day written.
  const day = value instanceof Date && !isNaN(value.getTime()) ? value.toISOString() : value
  const written = typeof day === "string" ? /^\d{4}-\d{2}-\d{2}/.exec(day)?.[0] : undefined
  const date = new Date(`${written}T00:00:00`)
  return isNaN(date.getTime()) ? undefined : date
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
 * sets: editing the post never moves it. The page of a talk, an episode or a show has its
 * `eventDate` as its `created` date, and shows that. Every other page shows `modified`, the
 * date of the last commit that changed it. Must run after the date plugin, which sets both
 * fields.
 *
 * Warns about each post without a `created` date in its frontmatter (see postDateCanMove).
 */
export const PageDates: QuartzTransformerPlugin = () => ({
  name: "PageDates",
  markdownPlugins() {
    return [
      () => (_tree, file) => {
        const tookPlace = eventDate(file.data)
        if (tookPlace && file.data.dates) {
          file.data.dates.created = tookPlace
          file.data.fallbackDates = file.data.fallbackDates?.filter((type) => type !== "created")
          file.data.defaultDateType = "created"
        } else if (!isPost(file.data.relativePath)) {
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
