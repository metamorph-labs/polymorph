import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for text that arrives whole in OTPInput (`design/components/otp-input.md`, API): a
 * paste, a drop, and the code a keyboard's suggestion or autofill writes. Its digits, cut at the
 * length, replace the code and fill the cells from the first, whatever the cells held and
 * whatever words and punctuation are around the digits. `onComplete` follows `onChange` once,
 * when the code becomes full.
 *
 * A contract statement cannot state it: no statement carries text in an event. So the law
 * mounts the member's fixture entries through the shell's own adapter, with spies in its
 * handlers, and sends each way text arrives. A paste is a real `paste` event with clipboard
 * data. An insertion the browser performs is `document.execCommand('insertText')`, which fires
 * `beforeinput` and `input` and inserts the text as the browser's own editing does. A keyboard's
 * suggestion or autofill is the value the browser writes, with an `input` event of type
 * `insertReplacementText`. `conformanceLaw` calls it for every generated shell, and the React
 * shell's law calls it beside its contract statements.
 */

const EMPTY = 'empty — six cells, no placeholder dots'
const PARTIAL = 'partial — the code so far, the caret riding the tail'
const FULL = 'full — read-complete'

/** Dispatches a real `paste` event with real clipboard data, as a person's paste does. */
function paste(target: HTMLElement, text: string): void {
  const data = new DataTransfer()
  data.setData('text/plain', text)
  const event = new ClipboardEvent('paste', {
    bubbles: true,
    cancelable: true,
    clipboardData: data,
  })
  // An engine may give a script's paste event a clipboard of its own that reads empty, so the
  // event carries the law's wherever it does not read the text back (PhoneInput's law does the
  // same).
  if (event.clipboardData?.getData('text/plain') !== text) {
    Object.defineProperty(event, 'clipboardData', { value: data })
  }
  target.dispatchEvent(event)
}

/** The value a browser writes for a suggestion or autofill, and the event it sends with it. */
function replace(target: HTMLInputElement, text: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(target, text)
  target.dispatchEvent(
    new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: text }),
  )
}

export function otpPasteLaw(shell: string, adapter: MountAdapter): void {
  describe(`OTPInput takes a code that arrives whole, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
    })

    async function field(state: string) {
      const change = vi.fn()
      const complete = vi.fn()
      mounted = await adapter.mount('OTPInput', {
        state,
        overrides: { onChange: change, onComplete: complete },
      })
      const input = mounted.root.querySelector('input') as HTMLInputElement
      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
      return { input, change, complete }
    }

    const settled = (input: HTMLInputElement, code: string) =>
      vi.waitFor(() => expect(input.value).toBe(code))

    it('fills the cells from a pasted sentence, and completes once', async () => {
      const { input, change, complete } = await field(EMPTY)
      paste(input, 'Your code is 123-456.')
      await settled(input, '123456')
      expect(change.mock.calls).toEqual([['123456']])
      expect(complete.mock.calls).toEqual([['123456']])
    })

    it('cuts a pasted run of digits at the length', async () => {
      const { input, change } = await field(EMPTY)
      paste(input, '1234567890')
      await settled(input, '123456')
      expect(change.mock.calls).toEqual([['123456']])
    })

    it('replaces the digits a field holds with a pasted code', async () => {
      const { input, change, complete } = await field(PARTIAL)
      paste(input, '987 654')
      await settled(input, '987654')
      expect(change.mock.calls).toEqual([['987654']])
      expect(complete.mock.calls).toEqual([['987654']])
    })

    it('replaces a full code with a pasted one, and does not complete again', async () => {
      const { input, change, complete } = await field(FULL)
      paste(input, '111 222')
      await settled(input, '111222')
      expect(change.mock.calls).toEqual([['111222']])
      expect(complete).not.toHaveBeenCalled()
    })

    it('takes text the browser inserts whole, words and punctuation and all', async () => {
      const { input, change, complete } = await field(EMPTY)
      document.execCommand('insertText', false, 'Code: 123-456')
      await settled(input, '123456')
      expect(change.mock.calls.at(-1)).toEqual(['123456'])
      expect(complete.mock.calls).toEqual([['123456']])
    })

    it('replaces the digits a field holds with a code the browser inserts whole', async () => {
      const { input, change, complete } = await field(PARTIAL)
      document.execCommand('insertText', false, '987654')
      await settled(input, '987654')
      expect(change.mock.calls).toEqual([['987654']])
      expect(complete.mock.calls).toEqual([['987654']])
    })

    it('takes the code a suggestion or autofill writes', async () => {
      const { input, change, complete } = await field(PARTIAL)
      replace(input, '42987654')
      await settled(input, '987654')
      expect(change.mock.calls).toEqual([['987654']])
      expect(complete.mock.calls).toEqual([['987654']])
    })

    it('adds one typed digit at the end', async () => {
      const { input, change, complete } = await field(PARTIAL)
      document.execCommand('insertText', false, '7')
      await settled(input, '427')
      expect(change.mock.calls).toEqual([['427']])
      expect(complete).not.toHaveBeenCalled()
    })
  })
}
