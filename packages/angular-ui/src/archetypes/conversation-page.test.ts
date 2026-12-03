import { Component, signal } from '@angular/core'
import { describe, expect, it, vi } from 'vitest'

import {
  conversationPageLaw,
  type ConversationPageLawProps,
} from '@polymorph/conformance/conversation-page'

import { mountComponent } from '../mount'
import { ConversationPage } from './ConversationPage'

/**
 * What ConversationPage's thread and composer keep while its aside comes and
 * goes, in the Angular shell (`design/archetypes/conversation-page.md`), as
 * `@polymorph/conformance/conversation-page` states it for every web shell.
 * The page's split measures its floors again when its end pane arrives, from
 * a watch over its slots, and the page settles after it measures.
 */

/** The application around the page: it holds the props the law sets. */
@Component({
  selector: 'test-held-conversation-page',
  imports: [ConversationPage],
  template: `@if (ready()) {
    <div [style.inline-size.px]="held().width" style="block-size: 480px">
      <pm-conversation-page title="Chat" [asideLabel]="held().aside ? 'Artifact' : undefined">
        <ng-container ngProjectAs="[slot=thread]"
          ><div
            role="log"
            aria-label="Turns"
            tabindex="0"
            style="block-size: 100%; overflow-y: auto"
          >
            <div style="block-size: 2000px"></div></div
        ></ng-container>
        <ng-container ngProjectAs="[slot=composer]">
          <textarea aria-label="Message"></textarea>
        </ng-container>
        <ng-container ngProjectAs="[slot=aside]">
          @if (held().aside) {
            <p>artifact</p>
          }
        </ng-container>
      </pm-conversation-page>
    </div>
  }`,
})
class Held {
  /** The page is drawn once the law has set its props. */
  readonly ready = signal(false)
  readonly held = signal<ConversationPageLawProps>({ width: 0, aside: false })
}

conversationPageLaw({
  shell: 'Angular',
  async mount(options) {
    const { ref } = await mountComponent(Held)
    const host = ref.instance as Held
    host.held.set(options.props)
    host.ready.set(true)
    return {
      set(next) {
        host.held.update((was) => ({ ...was, ...next }))
      },
    }
  },
})

describe('the split under the page', () => {
  it('settles after it measures, with no change detection that runs again forever', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { ref } = await mountComponent(Held)
    const host = ref.instance as Held
    host.held.set({ width: 1000, aside: true })
    host.ready.set(true)
    await vi.waitFor(() => expect(document.querySelector('[role="separator"]')).not.toBeNull())
    for (let frame = 0; frame < 4; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const endless = error.mock.calls
      .flat()
      .map(String)
      .filter((said) => said.includes('NG0103'))
    error.mockRestore()
    expect(endless).toEqual([])
  })
})
