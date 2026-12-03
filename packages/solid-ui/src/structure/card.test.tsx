import type { JSX } from 'solid-js'

import { cardMediaLaw } from '@polymorph/conformance/card-media'
import { cardRecordLaw } from '@polymorph/conformance/card-record'
import { cardWarningsLaw, type CardWarningCase } from '@polymorph/conformance/card-warnings'

import { solidAdapter } from '../conformance/solid'
import { mount } from '../mount'
import Card from './Card'

/**
 * Card in the Solid shell: its media (`design/components/card.md`, The media), as
 * `@polymorph/conformance/card-media` states it for every web shell.
 */
cardMediaLaw({ shell: 'Solid', adapter: solidAdapter })

/** Its record (`card.md`, The record), as `@polymorph/conformance/card-record` states it. */
cardRecordLaw({ shell: 'Solid', adapter: solidAdapter })

/** Each case of `@polymorph/conformance/card-warnings`, as an application writes it. */
function warningCase(kind: CardWarningCase): JSX.Element {
  switch (kind) {
    case 'covered':
      return (
        <Card href="#card" label="Open card">
          <button type="button">Edit</button>
        </Card>
      )
    case 'linked':
      return (
        <Card href="#card" label="Open card">
          <p>Body</p>
        </Card>
      )
    case 'nested':
      return (
        <Card>
          <Card>
            <p>Body</p>
          </Card>
        </Card>
      )
    default:
      return (
        <div data-body={kind === 'bare' ? 'bare' : 'panel'}>
          <div data-list-page-part="body">
            <Card>
              <p>Body</p>
            </Card>
          </div>
        </div>
      )
  }
}

cardWarningsLaw({
  shell: 'Solid',
  async mount(kind) {
    await mount(() => warningCase(kind))
  },
})
