import { getByRole } from '@testing-library/dom'
import { userEvent } from 'vitest/browser'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

/**
 * The law for a PhoneInput inside a FormField (`design/components/phone-input.md`, FormField
 * integration), which every web shell's PhoneInput test calls with a mount of its own. The
 * field's label targets the national number, a real `<input>`, with `for`, so a press on the
 * label puts focus in it, and the label names the member's group and its number.
 */

/** The props the law mounts the PhoneInput with. */
export interface PhoneInputFieldLawProps {
  readonly defaultCountry: string
  readonly locale: string
}

export interface PhoneInputFieldLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** Mounts one FormField with this label around one PhoneInput with these props. */
  mountInField(label: string, props: PhoneInputFieldLawProps): Promise<unknown>
}

const LABEL = 'Mobile'

export function phoneInputFieldLaw(law: PhoneInputFieldLaw): void {
  describe(`a PhoneInput inside a FormField in ${law.shell}`, () => {
    beforeAll(installTestTheme)

    async function mounted() {
      await law.mountInField(LABEL, { defaultCountry: 'GB', locale: 'en-GB' })
      const field = await vi.waitFor(() => {
        const found = document.querySelector<HTMLElement>('[data-member="form-field"]')
        expect(found, 'no FormField is drawn').not.toBeNull()
        return found as HTMLElement
      })
      const label = field.querySelector('label')
      const number = field.querySelector<HTMLInputElement>(
        '[data-member="phone-input"] input[type="tel"]',
      )
      if (label === null) throw new Error('the FormField draws no label')
      if (number === null) throw new Error('the PhoneInput has no number field')
      return { field, label, number }
    }

    it('targets the number field with the label’s for', async () => {
      const { label, number } = await mounted()
      expect(number.id, 'the number field has no id').not.toBe('')
      expect(label.htmlFor).toBe(number.id)
      expect(label.control).toBe(number)
    })

    it('puts focus in the number field on a press on the label', async () => {
      const { label, number } = await mounted()
      await userEvent.click(label)
      expect(document.activeElement).toBe(number)
    })

    it('names the group and the number field with the label', async () => {
      const { field, number } = await mounted()
      expect(getByRole(field, 'group', { name: LABEL })).toBeTruthy()
      expect(getByRole(field, 'textbox', { name: LABEL })).toBe(number)
    })
  })
}
