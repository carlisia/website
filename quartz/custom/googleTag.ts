import { QuartzComponent, QuartzComponentConstructor } from "../components/types"
// @ts-ignore: the bundler loads *.inline.ts as text
import tagScript from "./googleTag.inline"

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
  GoogleTag.afterDOMLoaded = tagScript.replace("__CONTAINER_ID__", opts.containerId)
  return GoogleTag
}) satisfies QuartzComponentConstructor<GoogleTagOptions>
