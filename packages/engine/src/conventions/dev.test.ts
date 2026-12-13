import { afterEach, describe, expect, it, vi } from 'vitest'

import { watchContentInset } from './dev'

/**
 * The development warning for a screen with no inset in AppShell's `full` content region, against
 * pages built as the shell draws one: a frame holding a rail and a `main` content region.
 */

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

/** The warning reads the layout a frame after the content changes. */
const nextFrame = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))

/** A shell's frame: a rail, and a content region that holds `content`. */
function shell(content: string): HTMLElement {
  const frame = document.createElement('div')
  frame.innerHTML =
    '<div style="display: flex; min-height: 300px">' +
    '<nav style="width: 56px; padding: 8px"><a href="#">Home</a></nav>' +
    `<main style="flex: 1; overflow-y: auto; background: rgb(250, 250, 250)">${content}</main></div>`
  document.body.append(frame)
  return frame
}

const card =
  '<div data-member="card" style="padding: 16px; border: 1px solid rgb(200, 200, 200); ' +
  'border-radius: 8px">Data processing terms</div>'

describe('watchContentInset', () => {
  it('warns once when a member lies against the content region’s edge, one drawn later too', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const frame = shell('')
    const stop = watchContentInset(frame)
    await nextFrame()
    expect(warn).not.toHaveBeenCalled()

    frame.querySelector('main')?.insertAdjacentHTML('beforeend', card)
    await nextFrame()
    frame.querySelector('main')?.insertAdjacentHTML('beforeend', card)
    await nextFrame()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toBe(
      'polymorph: AppShell: contentLayout="full" holds a screen with no inset: card lies against ' +
        'the edge of the content region. Set contentLayout="page" for a screen composed straight ' +
        'from controls; a page built on a page archetype is inset by the archetype.',
    )
    stop()
  })

  it('warns for a heading whose words start at the region’s edge', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const stop = watchContentInset(shell('<h1 style="margin: 0">Review tenant documents</h1>'))
    await nextFrame()

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]?.[0]).toContain('h1 lies against the edge of the content region')
    stop()
  })

  it('does not warn for a screen set inside an inset, or one built on a page archetype', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const inset = watchContentInset(shell(`<div style="padding: 32px">${card}</div>`))
    const archetype = watchContentInset(shell(`<div data-member="form-page">${card}</div>`))
    await nextFrame()

    expect(warn).not.toHaveBeenCalled()
    inset()
    archetype()
  })

  it('does not warn for a bar across the region, an overlay or a region that pans', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const stop = watchContentInset(
      shell(
        '<div data-member="banner" style="padding: 8px 16px; background: rgb(253, 230, 138)">' +
          '<p style="margin: 0">Maintenance tonight.</p></div>' +
          '<div style="position: fixed; inset: auto 0 0 0">' +
          '<div data-member="sheet" style="height: 80px; background: rgb(255, 255, 255)">' +
          'Choose a language</div></div>' +
          `<div style="display: flex; gap: 8px; overflow-x: auto">${card}${card}</div>`,
      ),
    )
    await nextFrame()

    expect(warn).not.toHaveBeenCalled()
    stop()
  })

  it('watches nothing for a shell with the page reading surface, which passes no frame', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    shell(card)
    const stop = watchContentInset(null)
    await nextFrame()

    expect(warn).not.toHaveBeenCalled()
    stop()
  })
})
