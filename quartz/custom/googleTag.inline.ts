// Loads the Google Tag Manager container; googleTag.ts puts its ID in place of the placeholder.
//
// Quartz's inline-script loader deletes the first occurrence of the module keyword that
// makes a name importable, searching this file's raw text, comments included. That keyword
// must not appear anywhere in this file.

type TaggedWindow = { dataLayer: unknown[]; gtag: (...args: unknown[]) => void }

const tagged = window as unknown as TaggedWindow
tagged.dataLayer = tagged.dataLayer || []
tagged.gtag = function () {
  // Google reads the arguments object itself; an array of the same values is ignored.
  tagged.dataLayer.push(arguments)
}
tagged.gtag("js", new Date())
const googleTag = document.createElement("script")
googleTag.async = true
googleTag.src = "https://www.googletagmanager.com/gtm.js?id=__CONTAINER_ID__"
document.head.appendChild(googleTag)
