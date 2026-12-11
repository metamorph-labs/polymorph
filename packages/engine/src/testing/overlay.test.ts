import { afterEach, describe, expect, it } from 'vitest'

import { overlayClosedBy, overlayOpenedBy } from '../testing'

/**
 * `overlayOpenedBy` and `overlayClosedBy` over an overlay drawn by hand that opens and closes as
 * the members' do: drawn a frame after the press, focus moved in a few frames later, and focus
 * given back to the trigger a task after it leaves. A test that read the overlay straight after
 * the press would read it half open.
 */

afterEach(() => {
  document.body.replaceChildren()
})

const frames = (count: number): Promise<void> =>
  new Promise((done) => {
    const next = (left: number) => {
      if (left === 0) done()
      else requestAnimationFrame(() => next(left - 1))
    }
    next(count)
  })

/** A trigger and the dialog it opens, with the timings the members have. */
function dialog(
  options: { takesFocus?: boolean; returnsFocus?: boolean; fadesFirst?: boolean } = {},
) {
  const trigger = document.createElement('button')
  trigger.textContent = 'Invite'
  document.body.append(trigger)
  let panel: HTMLElement | null = null

  const open = async () => {
    await frames(1)
    panel = document.createElement('div')
    panel.setAttribute('role', 'dialog')
    panel.setAttribute('aria-label', 'Invite a teammate')
    const field = document.createElement('input')
    field.setAttribute('aria-label', 'Email')
    panel.append(field)
    document.body.append(panel)
    panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 })
    await frames(3)
    if (options.takesFocus !== false) field.focus()
  }

  const close = async () => {
    await frames(1)
    if (options.fadesFirst === true && panel !== null) {
      // Faded out with focus still inside, as an overlay is until its exit ends.
      panel.style.opacity = '0'
      await frames(4)
    }
    panel?.remove()
    if (options.returnsFocus !== false) setTimeout(() => trigger.focus(), 30)
  }

  return { trigger, open, close, panel: () => panel }
}

describe('overlayOpenedBy', () => {
  it('returns the overlay once it is drawn, its entrance has ended and focus is in it', async () => {
    const { open, panel } = dialog()

    const opened = await overlayOpenedBy(() => {
      void open()
    })

    expect(opened).toBe(panel())
    expect(opened.getAnimations()).toEqual([])
    expect(opened.contains(document.activeElement)).toBe(true)
  })

  it('takes a listbox whose combobox keeps focus as settled', async () => {
    const field = document.createElement('input')
    field.setAttribute('role', 'combobox')
    field.setAttribute('aria-controls', 'cities')
    document.body.append(field)
    field.focus()

    const opened = await overlayOpenedBy(() => {
      const list = document.createElement('ul')
      list.id = 'cities'
      list.setAttribute('role', 'listbox')
      list.innerHTML = '<li role="option">Lisbon</li>'
      document.body.append(list)
    })

    expect(opened.id).toBe('cities')
  })

  it('does not take an overlay that was on the page before the action', async () => {
    const inline = document.createElement('ul')
    inline.setAttribute('role', 'listbox')
    inline.innerHTML = '<li role="option">Lisbon</li>'
    document.body.append(inline)

    await expect(overlayOpenedBy(() => undefined, { timeout: 100 })).rejects.toThrow(
      'No overlay opened: 100ms after the action, no dialog, menu, listbox or tooltip was drawn ' +
        'that was not on the page before it.',
    )
  })

  it('fails when the overlay opens and focus stays outside it', async () => {
    const { open } = dialog({ takesFocus: false })

    await expect(
      overlayOpenedBy(
        () => {
          void open()
        },
        { timeout: 300 },
      ),
    ).rejects.toThrow(
      'The overlay opened and did not settle: 300ms after the action, dialog "Invite a ' +
        'teammate" is drawn, and focus is on the document\'s <body>, outside it.',
    )
  })
})

describe('overlayClosedBy', () => {
  it('returns the element focus is given back to once the overlay has left', async () => {
    const { trigger, open, close } = dialog()
    await overlayOpenedBy(() => {
      void open()
    })

    const focused = await overlayClosedBy(() => {
      void close()
    })

    expect(focused).toBe(trigger)
  })

  it('waits past an overlay that has faded out while focus is still inside it', async () => {
    const { trigger, open, close } = dialog({ fadesFirst: true })
    await overlayOpenedBy(() => {
      void open()
    })

    const focused = await overlayClosedBy(() => {
      void close()
    })

    expect(focused).toBe(trigger)
  })

  it('fails when the overlay closes and focus is lost', async () => {
    const { open, close } = dialog({ returnsFocus: false })
    await overlayOpenedBy(() => {
      void open()
    })

    await expect(
      overlayClosedBy(
        () => {
          void close()
        },
        { timeout: 200 },
      ),
    ).rejects.toThrow(
      "Focus was lost: 200ms after the overlay closed, focus is on the document's <body>.",
    )
  })

  it('fails when the action leaves the overlay drawn', async () => {
    const { open } = dialog()
    await overlayOpenedBy(() => {
      void open()
    })

    await expect(overlayClosedBy(() => undefined, { timeout: 100 })).rejects.toThrow(
      'The overlay did not close: 100ms after the action, dialog "Invite a teammate" is still drawn.',
    )
  })

  it('fails when no overlay is open', async () => {
    await expect(overlayClosedBy(() => undefined)).rejects.toThrow(
      'No overlay is open, so there is none for the action to close.',
    )
  })
})
