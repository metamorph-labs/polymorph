import { userEvent } from 'vitest/browser'
import { beforeAll, describe, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import { expectInReach } from './list-reach'
import {
  listNameLaw,
  type ListNameLaw,
  type ListNameLawField,
  type ListNameLawProps,
} from './list-name'

/**
 * The law for the name of a MultiSelect's list (`design/components/multi-select.md`,
 * FormField integration), which every web shell's test calls with a mount of its
 * own: the field's own name, read as `list-name.ts` reads it. Each case also
 * reads the field's own name, which the list's equals.
 */

/** The props the law mounts a MultiSelect with. A prop the law leaves out is not passed. */
export type MultiSelectListLawProps = ListNameLawProps

/** The FormField the law puts a MultiSelect in. */
export type MultiSelectListLawField = ListNameLawField

export type MultiSelectListLaw = ListNameLaw

const FIELD = '[data-member="multi-select"] input:not([type="hidden"])'

const OPTIONS = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'grace', label: 'Grace Hopper' },
]

/** The open list of the MultiSelect mounted last. */
async function list(): Promise<HTMLElement> {
  return vi.waitFor(
    () => {
      const element = [...document.querySelectorAll<HTMLElement>('[role="listbox"]')].at(-1)
      if (element === undefined) throw new Error('the MultiSelect drew no open list')
      return element
    },
    { timeout: 2000, interval: 25 },
  )
}

export function multiSelectListLaw(law: MultiSelectListLaw): void {
  listNameLaw({ member: 'MultiSelect', field: FIELD, readsField: true, focusesList: false }, law)

  /*
   * The field drives its list by `aria-activedescendant`, so the list and its options are in the
   * accessibility tree while it is open, however it opened (`list-reach.ts`).
   */
  describe(`${law.shell} MultiSelect — the open list is in the accessibility tree`, () => {
    beforeAll(installTestTheme)

    it('keeps a list open from the first render in reach', async () => {
      await law.mount({ options: OPTIONS, defaultOpen: true, 'aria-label': 'Reviewers' })
      const element = await list()
      await vi.waitFor(() => expectInReach(element), { timeout: 2000, interval: 25 })
    })

    it('keeps a list the reader opens by typing in reach', async () => {
      await law.mount({ options: OPTIONS, 'aria-label': 'Reviewers' })
      const field = [...document.querySelectorAll<HTMLElement>(FIELD)].at(-1)
      if (field === undefined) throw new Error('the MultiSelect drew no field')
      await userEvent.click(field)
      await userEvent.keyboard('a')
      const element = await list()
      await vi.waitFor(() => expectInReach(element), { timeout: 2000, interval: 25 })
    })
  })
}
