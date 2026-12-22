import { NotFound } from "../components"
import { QuartzComponent, QuartzComponentProps } from "../components/types"
import { PageTypePluginEntry } from "../plugins/types"
import { decorate, isElement } from "./decorate"

// Puts the address the reader tried in place of "this-page". Runs on each page view, since a
// broken link followed inside the site swaps the page in without loading it anew.
const nameMissingPage = `
document.addEventListener("nav", () => {
  let path = window.location.pathname.replace(/^\\/+|\\/+$/g, "")
  try {
    path = decodeURIComponent(path)
  } catch {}
  if (path === "" || /^404(\\.html)?$/.test(path)) return
  for (const name of document.querySelectorAll(".missing-page")) name.textContent = path
})
`

/**
 * Adds `<base href="/">` to the 404 page's head. Netlify shows that page at whatever address
 * was missing, such as /thoughts/no-such-post, but its relative links (the logo, the menu,
 * search results) are written for an address at the site root, where they then resolve.
 */
export const withNotFoundBase = (head: QuartzComponent): QuartzComponent =>
  decorate(head, (node, { cfg, fileData }: QuartzComponentProps) =>
    fileData.slug === "404" && isElement(node, "title")
      ? [<base href={new URL(`https://${cfg.baseUrl ?? "localhost"}/`).pathname} />, node]
      : node,
  )

/**
 * Gives the 404 page its terminal, in which git cannot find the page, and the default frame,
 * so it has the side panes its layout in quartz.ts gives it. The rest is Quartz's: the link
 * home, and the script that corrects an address typed in the wrong case.
 */
export function customizeNotFound(pageTypes: PageTypePluginEntry[] | undefined): void {
  const notFound = pageTypes?.find((type) => type.name === "404")
  if (!notFound) throw new Error("quartz/custom/notFound.tsx: the 404 page type is missing")
  const Page = decorate(NotFound() as QuartzComponent, (node) => {
    if (!isElement(node, "p")) return node
    return [
      <div class="terminal">
        <div class="terminal-command">
          git checkout <span class="missing-page">this-page</span>
        </div>
        <div>
          error: pathspec '<span class="missing-page">this-page</span>' did not match any file(s)
          known to git
        </div>
      </div>,
      <p>This page doesn't exist. Somebody didn't commit it. And by somebody, I mean me.</p>,
    ]
  })
  Page.afterDOMLoaded = nameMissingPage
  notFound.body = () => Page
  notFound.frame = "default"
}
