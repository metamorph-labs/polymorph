import { afterEach, describe, expect, it } from 'vitest'

import { holdsSecret, SECRET_AUTOCOMPLETE, secretField, writeSecret } from './secret'

/**
 * Which fields hold a secret, and the write of a secret through the property (`secret.ts`). The
 * secret law (`@polymorph/conformance/secret`) reads every member's fields with `holdsSecret`.
 */

afterEach(() => {
  document.body.replaceChildren()
})

describe('secretField', () => {
  it('holds a password field, masked', () => {
    expect(secretField('password', undefined)).toBe(true)
  })

  it('holds a field whose autocomplete names a password, a one-time code or a card', () => {
    for (const token of SECRET_AUTOCOMPLETE) expect(secretField('text', token)).toBe(true)
  })

  it('reads a token after a section or an address, in any case', () => {
    expect(secretField('text', 'section-pay billing cc-number')).toBe(true)
    expect(secretField('text', 'One-Time-Code')).toBe(true)
  })

  it('does not hold a field whose autocomplete names something else, or nothing', () => {
    expect(secretField('text', undefined)).toBe(false)
    expect(secretField('email', 'email')).toBe(false)
    expect(secretField('text', 'cc-name')).toBe(false)
    expect(secretField(null, null)).toBe(false)
  })
})

describe('holdsSecret', () => {
  it('reads an input’s type and its autocomplete attribute', () => {
    document.body.innerHTML =
      '<input id="a" type="password"><input id="b" autocomplete="one-time-code">' +
      '<input id="c" type="text" autocomplete="new-password"><input id="d" type="email">' +
      '<textarea id="e" autocomplete="one-time-code"></textarea>'
    const held = ['a', 'b', 'c', 'd', 'e'].map((id) =>
      holdsSecret(document.getElementById(id) as Element),
    )
    expect(held).toEqual([true, true, true, false, false])
  })
})

describe('writeSecret', () => {
  it('writes the value property and no attribute', () => {
    const input = document.createElement('input')
    input.type = 'password'
    document.body.append(input)
    writeSecret(input, 'hunter2')
    expect(input.value).toBe('hunter2')
    expect(input.getAttribute('value')).toBeNull()
    expect(document.body.innerHTML).not.toContain('hunter2')
  })

  it('leaves a field that already shows the text as it is, with its caret', () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.value = 'hunter2'
    input.setSelectionRange(2, 2)
    writeSecret(input, 'hunter2')
    expect(input.selectionStart).toBe(2)
  })

  it('leaves an element that is not a field, and none, alone', () => {
    const span = document.createElement('span')
    writeSecret(span, 'hunter2')
    writeSecret(null, 'hunter2')
    writeSecret(undefined, 'hunter2')
    expect(span.outerHTML).toBe('<span></span>')
  })
})
