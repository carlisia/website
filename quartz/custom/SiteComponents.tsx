import {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "../components/types"
import { joinSegments, pathToRoot } from "../util/path"

/** The site title in the left sidebar: the logo, then the site name, both linking home. */
export const PageTitle = (() => {
  const PageTitle: QuartzComponent = ({ fileData, cfg }: QuartzComponentProps) => {
    const title = cfg.pageTitle
    const baseDir = pathToRoot(fileData.slug!)
    return (
      <h2 class="page-title">
        <a href={baseDir}>
          <img
            class="Logo"
            src={joinSegments(baseDir, "static/carlisia-campos.jpeg")}
            alt={title}
          />
        </a>
        <a href={baseDir}>
          <a class="name-title" href={baseDir}>
            {title}
          </a>
        </a>
      </h2>
    )
  }
  PageTitle.css = `
.page-title {
  font-size: 1.75rem;
  margin: 0;
  font-family: var(--titleFont);
}
`
  return PageTitle
}) satisfies QuartzComponentConstructor

/** Links to the tag index and to the thoughts section, shown under the search box. */
export const TagsLink = (() => {
  const TagsLink: QuartzComponent = () => (
    <nav class="tagslink-container">
      <div class="tags-link">
        <a href="/tags/">{"\u{1F3F7}\uFE0F tags"}</a>
      </div>
      <div class="thoughts-link">
        <a href="/thoughts/">{"\u{1F9E0} thoughts"}</a>
      </div>
    </nav>
  )
  return TagsLink
}) satisfies QuartzComponentConstructor

export interface FooterOptions {
  /** Link text to URL, shown in a three-column grid. */
  links: Record<string, string>
}

/** The page footer: a rule, the site's profile links, and a link back to the top. */
export const Footer = ((opts: FooterOptions) => {
  const Footer: QuartzComponent = ({ displayClass }: QuartzComponentProps) => (
    <footer class={displayClass ?? ""}>
      <hr />
      <ul class="footer-links">
        {Object.entries(opts.links).map(([text, link]) => (
          <li>
            <a href={link}>{text}</a>
          </li>
        ))}
      </ul>
      <p></p>
      <ul>
        <li>
          <p></p>
          <a href="#" class="scroll-to-top">
            {"Scroll to top \u2191"}
          </a>
        </li>
      </ul>
    </footer>
  )
  // The link scrolls the window itself. Left to the SPA router, "#" re-renders the page,
  // which reloads the comments widget while the smooth scroll to the top is still running.
  // The listener sits on document, so it runs before the router's on window.
  Footer.afterDOMLoaded = `
document.addEventListener("click", (event) => {
  const link = event.target.closest && event.target.closest("a.scroll-to-top")
  if (!link || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  event.stopPropagation()
  window.scrollTo({ top: 0 })
})
// The link shows only on a page taller than the window. It is hidden rather than removed, so
// the footer keeps its height and showing the link never makes the page scroll by itself.
document.addEventListener("nav", () => {
  const link = document.querySelector("a.scroll-to-top")
  if (!link) return
  const update = () => {
    const scrolls = document.documentElement.scrollHeight > window.innerHeight + 1
    link.style.visibility = scrolls ? "" : "hidden"
  }
  const observer = new ResizeObserver(update)
  observer.observe(document.body)
  window.addEventListener("resize", update)
  update()
  window.addCleanup(() => {
    observer.disconnect()
    window.removeEventListener("resize", update)
  })
})
`
  return Footer
}) satisfies QuartzComponentConstructor<FooterOptions>
