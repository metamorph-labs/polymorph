/**
 * Whether text typed or inserted into NumberInput reads as one whole figure in the field's
 * locale (`design/components/number-input.md`, The text). Every framework's NumberInput asks it
 * before it commits, so a figure written another locale's way is refused, not read as another
 * number: in American English `1.234,50` would otherwise read as 1.2345.
 *
 * A figure is digits, the locale's group separator only between digits and never after the
 * decimal point, and one decimal point at most, with a sign and the symbols the field's format
 * writes (a currency, a percent sign) before or after it. A locale that groups with a space takes
 * any of the spaces a keyboard or a paste writes as its group separator. Empty text is no figure:
 * the field commits it as `null` itself.
 */

/** The spaces a keyboard or a paste writes where a locale groups digits with a space. */
const SPACES = '    '

const escape = (character: string) => character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The locale's group separator and decimal point, as its own formatter writes them. */
function separators(locale: string, options?: Intl.NumberFormatOptions) {
  const parts = new Intl.NumberFormat(locale, { ...options, useGrouping: true }).formatToParts(
    -1234567.5,
  )
  return {
    group: parts.find((part) => part.type === 'group')?.value ?? ',',
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
  }
}

export function readsAsFigure(
  text: string,
  locale: string,
  options?: Intl.NumberFormatOptions,
): boolean {
  const { group, decimal } = separators(locale, options)
  const spaced = SPACES.includes(group)
  const groupMark = spaced ? `[${SPACES}]` : escape(group)
  const point = escape(decimal)
  // The symbols around the figure: a currency, a percent sign, a sign, and spaces beside them.
  const core = text
    .trim()
    .replace(new RegExp(`^[^\\p{Nd}${point}]*`, 'u'), '')
    .replace(/[^\p{Nd}]*$/u, (tail) => (tail.startsWith(decimal) ? decimal : ''))
  if (!/\p{Nd}/u.test(core)) return false
  return new RegExp(`^(?:\\p{Nd}+(?:${groupMark}\\p{Nd}+)*)?(?:${point}\\p{Nd}*)?$`, 'u').test(core)
}
