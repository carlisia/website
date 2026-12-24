/**
 * The font families asked for in a Google Fonts `href` that the CSS it returned lacks. Google
 * leaves out a name it does not know and answers as if all were well.
 */
export function missingFonts(href: string, css: string): string[] {
  const found = new Set(
    [...css.matchAll(/font-family:\s*["']?([^"';]+)/g)].map((match) => match[1].trim()),
  )
  const asked = new URL(href).searchParams.getAll("family").map((family) => family.split(":")[0])
  return asked.filter((name) => !found.has(name))
}

/**
 * What is wrong with the fonts linked at `href`. Rejects when Google cannot be reached, which
 * says nothing about the fonts.
 */
export async function fontProblems(href: string): Promise<string[]> {
  const res = await fetch(href, { signal: AbortSignal.timeout(10_000) })
  if (res.status >= 500 || res.status === 429) throw new Error(`Google answered ${res.status}`)
  if (!res.ok) return [`Google Fonts refuses the site's fonts (${res.status}): ${href}`]
  return missingFonts(href, await res.text()).map((name) => `no Google font is named "${name}"`)
}
