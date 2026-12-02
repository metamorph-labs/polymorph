import { queryAllByRole } from '@testing-library/dom'
import { afterEach, describe, expect, it } from 'vitest'

import { harness } from './harness'
import type { MountAdapter, Mounted } from './run'

/**
 * The law for how SettingsRow names its control (`design/components/settings-row.md`, A11y). A
 * control that shows no words of its own (a Switch or a Checkbox without a label, an icon-only
 * Button) is named by the row's label. A Select shows its value, not a name, so the row names it
 * too. A control that shows its own words (a Button's label, a Link's text, the label a Checkbox
 * or a Switch draws beside itself) keeps them as its name, because a name that leaves out the
 * words a person sees breaks WCAG 2.5.3, and the row's label describes it. A Button preset
 * (ProviderButton, SplitButton, CopyButton, AvatarButton) keeps its required `label` as its name,
 * drawn or shown in its name tip, and the row's label describes it too. The row's description
 * describes every control.
 *
 * A contract statement can say where a name comes from, but not what describes a part, so the
 * law mounts the member's fixture entries through the shell's own adapter and reads each
 * control's name and description as DOM Testing Library computes them. `conformanceLaw` calls it
 * for every generated shell, and the React shell's law calls it beside its contract statements.
 */

const THREE = 'a group of three, one control each'
const OWN_WORDS = 'controls that show their own words, and an icon-only Button'
const PRESETS = 'Button presets, which keep their own names'

interface Read {
  readonly name: string
  readonly description: string
}

/** Every element of `role` the entry drew and assistive technology reads, named and described. */
function controls(root: HTMLElement, role: string): Read[] {
  const names = new Map<Element, string>()
  const descriptions = new Map<Element, string>()
  const found = queryAllByRole(root, role, {
    name: (name, element) => {
      names.set(element, name)
      return true
    },
    description: (description, element) => {
      descriptions.set(element, description)
      return true
    },
  })
  return found.map((element) => ({
    name: names.get(element) ?? '',
    description: descriptions.get(element) ?? '',
  }))
}

/** The one element of `role` named `name`, with every element of that role in the message. */
function control(root: HTMLElement, role: string, name: string): Read {
  const all = controls(root, role)
  const named = all.filter((read) => read.name === name)
  expect(named, `the ${role}s are ${JSON.stringify(all)}`).toHaveLength(1)
  return named[0] as Read
}

export function settingsRowNamesLaw(shell: string, adapter: MountAdapter): void {
  describe(`SettingsRow names its control, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    async function mount(state: string): Promise<HTMLElement> {
      mounted?.unmount()
      mounted = await adapter.mount('SettingsRow', { state })
      const root = mounted.root
      // A generated member may draw its control a frame after the row.
      await harness.waitFor(() => {
        if (controls(root, 'button').length === 0) throw new Error('no control is drawn yet')
      }, 2000)
      return root
    }

    it('names a control that shows no name of its own by the row, and describes it by the row’s description', async () => {
      const root = await mount(THREE)
      expect(control(root, 'switch', 'Daily digest').description).toBe(
        'One summary each morning instead of a notification per reply.',
      )
      expect(control(root, 'combobox', 'Theme').description).toBe(
        'Palette, type and shape, as one decision.',
      )
    })

    it('keeps a Button’s own words as its name, and describes it by the row’s label and description', async () => {
      const root = await mount(THREE)
      expect(control(root, 'button', 'Request export').description).toBe(
        'Export your data A zip of every ticket you can see, emailed to you.',
      )
      const own = await mount(OWN_WORDS)
      expect(control(own, 'button', 'Sign out').description).toBe('Signed in as Ada Lovelace')
    })

    it('names an icon-only Button by the row’s label', async () => {
      const root = await mount(OWN_WORDS)
      expect(control(root, 'button', 'Display name').name).toBe('Display name')
    })

    it('keeps the words of a Link drawn as a button as its name, and describes it by the row', async () => {
      const root = await mount(OWN_WORDS)
      expect(control(root, 'link', 'Manage billing').description).toBe(
        'Billing Invoices and the card on file.',
      )
    })

    it('keeps the label a Checkbox or a Switch draws as its name, and describes it by the row', async () => {
      const root = await mount(OWN_WORDS)
      expect(control(root, 'checkbox', 'Email it to me').description).toBe('Weekly summary')
      expect(control(root, 'switch', 'While I am away').description).toBe('Desktop alerts')
    })

    it('keeps a Button preset’s label as its name, and describes it by the row', async () => {
      const root = await mount(PRESETS)
      expect(control(root, 'button', 'Connect Google').description).toBe(
        'Connected accounts Sign in without a password.',
      )
      expect(control(root, 'button', 'Copy workspace ID').description).toBe('Workspace ID')
      expect(control(root, 'button', 'Change picture').description).toBe('Profile picture')
    })

    it('describes a SplitButton’s primary half by the row, and leaves its chevron its own name', async () => {
      const root = await mount(PRESETS)
      expect(control(root, 'button', 'Export as CSV').description).toBe(
        'Your data A file of every ticket you can see.',
      )
      expect(control(root, 'button', 'More export formats').description).toBe('')
    })
  })
}
