/**
 * Which fields hold a secret, so no renderer writes their value to an attribute.
 *
 * React copies a controlled `<input value>` and a `defaultValue` into the `value` attribute, and
 * a form's reset leaves a field at the value its attribute holds. A value in an attribute is in
 * the document's markup, which session-replay tools, error reports and copies of the page's HTML
 * record; those tools mask a password field's value but not an attribute's. A member that draws
 * such a field writes its value through the field's `value` property alone
 * (`design/components/input.md`, `otp-input.md`, `password-input.md`), and the form convention
 * keeps a reset from writing it there (`followForm`).
 */

/**
 * The `autocomplete` tokens that name a secret: a password, a one-time code, and a payment
 * card's number and security code.
 */
export const SECRET_AUTOCOMPLETE: readonly string[] = [
  'current-password',
  'new-password',
  'one-time-code',
  'cc-number',
  'cc-csc',
]

/**
 * Whether a field of this `type` and `autocomplete` holds a secret: a password field, masked,
 * or a field whose `autocomplete` names one of `SECRET_AUTOCOMPLETE`, which a revealed password
 * keeps. A token may follow a section or an address (`billing cc-number`).
 */
export function secretField(
  type: string | null | undefined,
  autocomplete: string | null | undefined,
): boolean {
  if (type === 'password') return true
  return (autocomplete ?? '')
    .toLowerCase()
    .split(/\s+/)
    .some((token) => SECRET_AUTOCOMPLETE.includes(token))
}

/**
 * Whether an element is a field that holds a secret, read from its attributes. The attribute is
 * read, because Firefox's `autocomplete` property is empty for a password token on a text field.
 */
export function holdsSecret(field: Element): boolean {
  return (
    field.localName === 'input' &&
    secretField((field as HTMLInputElement).type, field.getAttribute('autocomplete'))
  )
}

/**
 * Shows `text` in a field through its `value` property, which no attribute mirrors. An element
 * that is not an input or a textarea, or none, is left alone, so a renderer's ref typed as any
 * element can be passed.
 */
export function writeSecret(field: Element | null | undefined, text: string): void {
  if (!field || (field.localName !== 'input' && field.localName !== 'textarea')) return
  const control = field as HTMLInputElement
  if (control.value !== text) control.value = text
}
