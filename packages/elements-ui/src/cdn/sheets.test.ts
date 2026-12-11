import { afterEach, describe, expect, it } from 'vitest'

import { loadSheets } from './sheets'

/**
 * `loadSheets` on a page that already links some of a chunk's stylesheets, as
 * a page `polymorph prerender` wrote links each prerendered member's: it
 * links none of them a second time, and waits for one that has not loaded.
 */

const added: HTMLLinkElement[] = []
const urls: string[] = []

afterEach(() => {
  for (const link of added.splice(0)) link.remove()
  for (const url of urls.splice(0)) URL.revokeObjectURL(url)
  for (const link of document.querySelectorAll('link[data-sheets-test]')) link.remove()
})

/** A stylesheet at an address of its own, which no other test loads. */
function sheet(css: string): string {
  const url = URL.createObjectURL(new Blob([css], { type: 'text/css' }))
  urls.push(url)
  return url
}

/** A stylesheet link the page writes, in `<head>`. */
function link(href: string): HTMLLinkElement {
  const element = document.createElement('link')
  element.rel = 'stylesheet'
  element.href = href
  element.dataset['sheetsTest'] = ''
  document.head.append(element)
  added.push(element)
  return element
}

const linked = (href: string) =>
  [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter(
    (element) => element.href === href,
  )

describe('loadSheets', () => {
  it('waits for a stylesheet the page links and has not loaded, and links it no second time', async () => {
    const href = sheet('.sheets-test-pending { color: rgb(1, 2, 3) }')
    const element = link(href)
    expect(element.sheet).toBeNull()
    let loadedFirst = false
    await loadSheets([href], location.href).then(() => {
      loadedFirst = element.sheet !== null
    })
    expect(loadedFirst).toBe(true)
    expect(linked(href)).toEqual([element])
  })

  it('takes a stylesheet the page links and has loaded as loaded', async () => {
    const href = sheet('.sheets-test-loaded { color: rgb(4, 5, 6) }')
    const element = link(href)
    await new Promise((done) => element.addEventListener('load', done, { once: true }))
    await loadSheets([href], location.href)
    expect(linked(href)).toEqual([element])
  })

  it('links a stylesheet the page does not, once, and waits for it', async () => {
    const href = sheet('.sheets-test-new { color: rgb(7, 8, 9) }')
    await Promise.all([loadSheets([href], location.href), loadSheets([href], location.href)])
    const [element, ...more] = linked(href)
    expect(more).toEqual([])
    expect(element?.sheet).not.toBeNull()
    element?.remove()
  })
})
