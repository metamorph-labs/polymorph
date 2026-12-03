import { cardMediaLaw } from '@polymorph/conformance/card-media'
import { cardRecordLaw } from '@polymorph/conformance/card-record'
import { cardWarningsLaw, type CardWarningCase } from '@polymorph/conformance/card-warnings'
import { create } from '@polymorph/elements'

import { elementsAdapter } from '../conformance/elements'
import { mountNodes } from '../mount'
import './Card'

/**
 * Card as an element: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell. Each entry is mounted as
 * the page's markup, through the elements' adapter.
 */
cardMediaLaw({ shell: 'Elements', adapter: elementsAdapter })

/** Its record (`card.md`, The record), as `@polymorph/conformance/card-record` states it. */
cardRecordLaw({ shell: 'Elements', adapter: elementsAdapter })

/** Each case of `@polymorph/conformance/card-warnings`, as a page's script makes it. */
function warningCase(kind: CardWarningCase): unknown {
  const body = () => create('p', {}, ['Body'])
  switch (kind) {
    case 'covered':
      return create('poly-card', { href: '#card', label: 'Open card' }, [
        create('button', { type: 'button' }, ['Edit']),
      ])
    case 'linked':
      return create('poly-card', { href: '#card', label: 'Open card' }, [body()])
    case 'nested':
      return create('poly-card', {}, [create('poly-card', {}, [body()])])
    default:
      return create('div', { 'data-body': kind === 'bare' ? 'bare' : 'panel' }, [
        create('div', { 'data-list-page-part': 'body' }, [create('poly-card', {}, [body()])]),
      ])
  }
}

cardWarningsLaw({
  shell: 'Elements',
  async mount(kind) {
    await mountNodes(warningCase(kind))
  },
})
