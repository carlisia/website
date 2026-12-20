import { QuartzTransformerPlugin } from "../plugins/types"

/**
 * A page's social image as the og-image plugin expects it: a path inside `static/`. The plugin
 * puts `/static/` in front of what it is given, so a site address ("/static/speaking/a.jpg"),
 * which is how `cover` names a card's image, loses that prefix. Anything else is unchanged.
 */
export function insideStatic(image: string): string {
  return image.replace(/^\/static\//, "")
}

/**
 * Gives social cards a working image on a page that sets `cover` and no `socialImage`: Quartz
 * uses the cover as the social image, as written. `cover` itself keeps its address.
 */
export const SocialImage: QuartzTransformerPlugin = () => ({
  name: "SocialImage",
  markdownPlugins() {
    return [
      () => (_tree, file) => {
        const frontmatter = file.data.frontmatter
        if (typeof frontmatter?.socialImage === "string") {
          frontmatter.socialImage = insideStatic(frontmatter.socialImage)
        }
      },
    ]
  },
})
