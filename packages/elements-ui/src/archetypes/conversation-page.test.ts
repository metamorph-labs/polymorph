import {
  conversationPageLaw,
  type ConversationPageLawProps,
} from '@polymorph/conformance/conversation-page'
import { assign, create } from '@polymorph/elements'

import { mountNodes } from '../mount'
import './ConversationPage'

/**
 * What ConversationPage's thread and composer keep while its aside comes and
 * goes, as an element (`design/archetypes/conversation-page.md`), as
 * `@polymorph/conformance/conversation-page` states it for every web shell.
 *
 * The element is made as a page's script makes one, in a box whose width the
 * law sets. The thread is a log in the `thread` slot and the field a
 * `<textarea>` in the `composer` slot. The aside is a paragraph in the `aside`
 * slot: the page appends it to the element when the aside is given, with its
 * name, and removes it from the element (`removeChild`) when it is taken away.
 */
conversationPageLaw({
  shell: 'Elements',
  async mount({ props }) {
    const held: ConversationPageLawProps = { ...props }
    const thread = create(
      'div',
      {
        slot: 'thread',
        role: 'log',
        'aria-label': 'Turns',
        tabindex: '0',
        style: 'block-size: 100%; overflow-y: auto',
      },
      [create('div', { style: 'block-size: 2000px' })],
    )
    const field = create('textarea', { slot: 'composer', 'aria-label': 'Message' })
    const artifact = create('p', { slot: 'aside' }, ['artifact']) as unknown as HTMLElement
    const page = create('poly-conversation-page', { title: 'Chat' }, [thread, field])
    const host = page as unknown as HTMLElement
    const box = create('div', {}, [page]) as unknown as HTMLElement
    const size = () => {
      box.style.inlineSize = `${held.width}px`
      box.style.blockSize = '480px'
    }
    /**
     * Gives the aside and its name, or takes both away. Once the member renders, the paragraph
     * sits where its slot draws it, so whether it is given is kept here, not read from the DOM.
     */
    let given = false
    const draw = () => {
      if (held.aside && !given) {
        assign(page, 'asideLabel', 'Artifact')
        host.append(artifact)
        given = true
      } else if (!held.aside && given) {
        host.removeChild(artifact)
        assign(page, 'asideLabel', undefined)
        given = false
      }
    }
    size()
    draw()
    await mountNodes(box)
    return {
      set(next) {
        Object.assign(held, next)
        size()
        draw()
      },
    }
  },
})
