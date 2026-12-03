import { dialogFitLaw } from '@polymorph/conformance/dialog-fit'
import { modalFocusReturnLaw } from '@polymorph/conformance/modal-focus-return'
import { scrollBodyLaw } from '@polymorph/conformance/scroll-body'
import { create } from '@polymorph/elements'

import { elementsAdapter } from '../conformance/elements'
import { mountElement } from '../mount'
import '../controls/Button'
import './Dialog'

/**
 * How a Dialog's panel fits a window shorter than its content, at phone and
 * desktop width, in both presentations, as `@polymorph/conformance/dialog-fit`
 * states it for every web shell. The element is made as a page's script makes
 * one: the body's paragraphs are its children, and the footer's Button is a
 * child in the `footer` slot.
 */
dialogFitLaw({
  shell: 'Elements',
  async mount({ title, description, size, presentation, paragraphs, footer }) {
    const children = paragraphs.map((text) => create('p', {}, [text]))
    if (footer !== undefined)
      children.push(create('poly-button', { slot: 'footer', label: footer }))
    await mountElement(
      'poly-dialog',
      { defaultOpen: true, title, description, size, presentation },
      { children },
    )
  },
})

/**
 * A Dialog's, a Drawer's or a Popover sheet's body that scrolls is a tab stop named as the surface
 * is, and one that fits is not, as `@polymorph/conformance/scroll-body` states it for every web
 * shell.
 */
scrollBodyLaw({ shell: 'Elements', adapter: elementsAdapter })

/**
 * Focus returns to the control a Dialog or a ConfirmDialog was opened from when a field took focus
 * as the panel mounted, and to a Menu's trigger when a command in it opened the dialog, as
 * `@polymorph/conformance/modal-focus-return` states it for every web shell.
 */
modalFocusReturnLaw({ shell: 'Elements', adapter: elementsAdapter })
