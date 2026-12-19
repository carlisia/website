import { QuartzComponent, QuartzComponentConstructor } from "../components/types"

export interface GoogleTagOptions {
  /** The Google Tag Manager container to load, such as "GTM-XXXXXXXX". */
  containerId: string
}

/**
 * Loads a Google Tag Manager container on every page. It renders nothing: it only carries
 * the script. The tags that run, Google Analytics among them, are set in the container.
 *
 * The script runs once per full page load. A page reached through SPA navigation is a
 * `history.pushState` call, which Google Analytics counts as a page view only while the
 * stream's enhanced measurement has "Page changes based on browser history events" on.
 */
export const GoogleTag = ((opts: GoogleTagOptions) => {
  if (!/^GTM-[A-Z0-9]+$/.test(opts.containerId)) {
    throw new Error(`GoogleTag: "${opts.containerId}" is not a container ID (GTM-XXXXXXXX)`)
  }
  const GoogleTag: QuartzComponent = () => null
  GoogleTag.afterDOMLoaded = `
window.dataLayer = window.dataLayer || []
window.gtag = function gtag() {
  window.dataLayer.push(arguments)
}
window.gtag("js", new Date())
const googleTag = document.createElement("script")
googleTag.async = true
googleTag.src = "https://www.googletagmanager.com/gtm.js?id=${opts.containerId}"
document.head.appendChild(googleTag)
`
  return GoogleTag
}) satisfies QuartzComponentConstructor<GoogleTagOptions>
