import { describe, expect, it, vi } from 'vitest'

import { mountComponent } from '../mount'
import { Combobox } from '../controls/Combobox'

/**
 * A member's context in the Angular foundation (`@polymorph/angular`, `conventions/member.ts`): a
 * member that is destroyed emits nothing. Angular removes an output's listeners as it destroys
 * the member and warns of an emit after that (NG0953), and a timer, a microtask or a machine's
 * exit can still call back. Combobox reports its blur in a timer.
 */
describe('Angular member context — a destroyed member', () => {
  it('emits nothing from a timer that comes after it is destroyed', async () => {
    const { host, ref, unmount } = await mountComponent(Combobox, {
      'aria-label': 'Fruit',
      options: [{ value: 'apple', label: 'Apple' }],
    })
    const heard = vi.fn()
    ;(ref.instance as Combobox).onBlur.subscribe(heard)
    const input = host.querySelector('input') as HTMLInputElement
    input.focus()
    input.blur()
    const warn = vi.spyOn(console, 'warn')
    unmount()
    await new Promise<void>((settle) => setTimeout(settle, 10))
    const said = warn.mock.calls.map((call) => call.map(String).join(' '))
    warn.mockRestore()
    expect(said.filter((words) => words.includes('NG0953'))).toEqual([])
    expect(heard).not.toHaveBeenCalled()
  })
})
