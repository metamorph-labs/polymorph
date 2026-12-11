import { describe, expect, it, vi } from 'vitest'

import { resetToasts } from '../testing'
import { createToastStore } from '../toast/store'

/**
 * `resetToasts` empties every framework's toast store at once, as a test calls it after each
 * test. The viewports' own tests, through the conformance law, show that no card is drawn after.
 */

describe('resetToasts', () => {
  it('empties every store on the page, a leaving toast with them, and tells no owner', () => {
    const react = createToastStore()
    const vue = createToastStore()
    const left = vi.fn()
    react.toast({ title: 'Saved', onDismiss: left })
    react.toast.danger('Could not send', { onDismiss: left })
    vue.toast({ title: 'Archived' })
    vue.toast.dismiss()

    resetToasts()

    expect(react.get()).toEqual([])
    expect(vue.get()).toEqual([])
    expect(left).not.toHaveBeenCalled()
  })

  it('tells a viewport that follows a store once, and one whose store is empty not at all', () => {
    const raised = createToastStore()
    const empty = createToastStore()
    const drawn = vi.fn()
    const idle = vi.fn()
    raised.subscribe(drawn)
    empty.subscribe(idle)
    raised.toast({ title: 'Saved' })
    drawn.mockClear()

    resetToasts()

    expect(drawn).toHaveBeenCalledTimes(1)
    expect(idle).not.toHaveBeenCalled()
  })

  it('leaves a store that raises again working as before', () => {
    const store = createToastStore()
    store.toast({ title: 'Saved', id: 'save' })
    resetToasts()

    store.toast({ title: 'Saved again', id: 'save' })

    expect(store.get().map((record) => [record.id, record.title, record.revision])).toEqual([
      ['save', 'Saved again', 0],
    ])
  })
})
