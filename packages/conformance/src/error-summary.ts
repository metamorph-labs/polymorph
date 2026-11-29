import { afterEach, describe, expect, it } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for where an ErrorSummary link puts focus (`design/components/error-summary.md`,
 * Behavior): in the field the link names. A field whose id is on a control takes focus itself. A
 * field made of several controls, such as a date range's segments, puts FormField's id on the
 * group around them, and a group takes no focus, so its first control takes it.
 *
 * A contract statement cannot state it, because the target is a field elsewhere on the page, not
 * a part of the member. So the law mounts the member's fixture entry through the shell's own
 * adapter, puts the fields its links name beside it, and presses each link. `conformanceLaw`
 * calls it for every generated shell, and the React shell's law calls it beside its contract
 * statements.
 */

/** The fixture entry whose links name `#subject` and `#priority`, in every shell's fixture. */
const STATE = 'two errors — every line a door'

const describeActive = () => {
  const active = document.activeElement
  if (active === null) return 'nothing'
  if (active === document.body) return 'the body'
  return `<${active.tagName.toLowerCase()}${active.id === '' ? '' : `#${active.id}`}>`
}

export function errorSummaryLaw(shell: string, adapter: MountAdapter): void {
  describe(`ErrorSummary puts focus in the field a link names, in the ${shell} shell`, () => {
    const made: HTMLElement[] = []
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
      for (const element of made.splice(0)) element.remove()
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    })

    /** The summary, with a field whose id is on a control and one whose id is on a group. */
    async function page() {
      const summary = await adapter.mount('ErrorSummary', { state: STATE })
      mounted = summary
      const subject = document.createElement('input')
      subject.id = 'subject'
      subject.setAttribute('aria-label', 'Subject')
      const group = document.createElement('div')
      group.id = 'priority'
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', 'Priority')
      const [low] = ['Low', 'High'].map((label) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        group.append(button)
        return button
      })
      summary.root.after(subject, group)
      made.push(subject, group)
      const link = (name: string) => {
        const found = [...summary.root.querySelectorAll<HTMLAnchorElement>('a')].find(
          (each) => each.textContent?.trim() === name,
        )
        expect(found, `the summary links "${name}"`).toBeDefined()
        return found as HTMLAnchorElement
      }
      return { subject, low: low as HTMLButtonElement, link }
    }

    it('focuses the control whose id the link names', async () => {
      const { subject, link } = await page()
      await harness.click(link('Subject is required'))
      expect(document.activeElement, describeActive()).toBe(subject)
    })

    it('focuses the first control of a field whose id is on a group', async () => {
      const { low, link } = await page()
      await harness.click(link('Pick a priority'))
      expect(document.activeElement, describeActive()).toBe(low)
    })
  })
}
