import { h, type VNode } from 'vue'

import { cardMediaLaw } from '@polymorph/conformance/card-media'
import { cardRecordLaw } from '@polymorph/conformance/card-record'
import { cardWarningsLaw, type CardWarningCase } from '@polymorph/conformance/card-warnings'

import { vueAdapter } from '../conformance/vue'
import { mount } from '../mount'
import Card from './Card.vue'

/**
 * Card in the Vue shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Vue', adapter: vueAdapter })

/** Its record (`card.md`, The record), as `@polymorph/conformance/card-record` states it. */
cardRecordLaw({ shell: 'Vue', adapter: vueAdapter })

/** Each case of `@polymorph/conformance/card-warnings`, as an application writes it. */
function warningCase(kind: CardWarningCase): VNode {
  const body = () => [h('p', 'Body')]
  switch (kind) {
    case 'covered':
      return h(
        Card,
        { href: '#card', label: 'Open card' },
        { default: () => [h('button', { type: 'button' }, 'Edit')] },
      )
    case 'linked':
      return h(Card, { href: '#card', label: 'Open card' }, { default: body })
    case 'nested':
      return h(Card, null, { default: () => [h(Card, null, { default: body })] })
    default:
      return h('div', { 'data-body': kind === 'bare' ? 'bare' : 'panel' }, [
        h('div', { 'data-list-page-part': 'body' }, [h(Card, null, { default: body })]),
      ])
  }
}

cardWarningsLaw({
  shell: 'Vue',
  async mount(kind) {
    await mount(() => warningCase(kind))
  },
})
