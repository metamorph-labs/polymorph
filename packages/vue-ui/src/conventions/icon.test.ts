import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'

import { brandIconLaw } from '@polymorph/conformance/icon-brand'
import { mirrorIconLaw } from '@polymorph/conformance/icon-mirror'
import { unknownIconLaw } from '@polymorph/conformance/icon-unknown'
import { defineIcons, leftOutIcons, type IconDrawing, type IconRole } from '@polymorph/engine'
import { resetIcons } from '@polymorph/engine/testing'
import { Icon } from '@polymorph/vue'

import { mount } from '../mount'

/**
 * The Vue foundation's Icon given a name that is not an icon role
 * (`design/components/icon.md`), as `@polymorph/conformance/icon-unknown`
 * states it for every web shell, and drawn from a product's brand set, as
 * `@polymorph/conformance/icon-brand` states it. The gateway reads the set as
 * it draws, so a product registers the set before the app mounts.
 */
unknownIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})

brandIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})

// A right-to-left layout, in which a role that points along the line is drawn mirrored.
mirrorIconLaw({
  shell: 'Vue',
  async mount(name) {
    await mount(() => h(Icon, { name: name as IconRole }))
  },
})

/**
 * A build may leave a role's drawing out of the browser's table and never out of the server's
 * (`@polymorph/engine/vite`). The brand set stands in for the server's whole table here: the
 * server holds the drawing, and the browser fetches it.
 */
describe('Vue Icon — a role the browser’s build left out, rendered on a server', () => {
  const ORCHARD: IconDrawing = [
    ['path', { d: 'M12 21V9' }],
    ['circle', { cx: '12', cy: '6', r: '3' }],
  ]
  const app = () => createSSRApp({ render: () => h(Icon, { name: 'orchard' as IconRole }) })

  afterEach(resetIcons)

  /** The server's markup in a host, and what Vue says while the returned app hydrates it. */
  async function served() {
    defineIcons({ orchard: ORCHARD })
    const html = await renderToString(app())
    expect(html).toContain('<path d="M12 21V9"')
    resetIcons()
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const reported: string[] = []
    const said = (...args: unknown[]) => void reported.push(args.map(String).join(' '))
    const spies = [
      vi.spyOn(console, 'warn').mockImplementation(said),
      vi.spyOn(console, 'error').mockImplementation(said),
    ]
    return {
      host,
      html,
      /** What was said, the development build's word on a name that is no role left out. */
      reported: () => reported.filter((message) => !message.includes('"orchard"')),
      done() {
        host.remove()
        for (const spy of spies) spy.mockRestore()
      },
    }
  }

  it('keeps the server’s drawing while its own is fetched, draws it after, and reports no mismatch', async () => {
    const page = await served()
    let arrive: (icons: Record<string, IconDrawing>) => void = () => {}
    leftOutIcons(() => new Promise((resolve) => (arrive = resolve)))
    const before = page.host.querySelector('svg')?.innerHTML

    const mounted = app()
    mounted.mount(page.host)
    await nextTick()
    // Before the fetch: the server's elements, untouched.
    expect(page.host.querySelector('svg')?.innerHTML).toBe(before)
    expect(page.reported()).toEqual([])

    arrive({ orchard: ORCHARD })
    await vi.waitFor(() =>
      expect(page.host.querySelector('svg')?.querySelectorAll('path, circle')).toHaveLength(2),
    )
    await nextTick()
    // After it: the gateway's own drawing, once.
    expect(page.host.querySelectorAll('svg')).toHaveLength(1)
    expect(page.host.querySelector('svg')?.children).toHaveLength(2)
    expect(page.reported()).toEqual([])

    mounted.unmount()
    page.done()
  })

  it('keeps the server’s drawing where the fetch fails', async () => {
    const page = await served()
    leftOutIcons(() => Promise.reject(new Error('offline')))
    const mounted = app()
    mounted.mount(page.host)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(page.host.querySelector('svg')?.children).toHaveLength(2)
    expect(page.reported()).toEqual([])
    mounted.unmount()
    page.done()
  })
})
