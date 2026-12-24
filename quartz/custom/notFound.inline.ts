// Puts the address the reader tried in place of "this-page". Runs on each page view, since a
// broken link followed inside the site swaps the page in without loading it anew.
//
// Quartz's inline-script loader deletes the first occurrence of the module keyword that
// makes a name importable, searching this file's raw text, comments included. That keyword
// must not appear anywhere in this file.

document.addEventListener("nav", () => {
  let path = window.location.pathname.replace(/^\/+|\/+$/g, "")
  try {
    path = decodeURIComponent(path)
  } catch {}
  if (path === "" || /^404(\.html)?$/.test(path)) return
  for (const name of document.querySelectorAll(".missing-page")) name.textContent = path
})
