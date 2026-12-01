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

/** The ways `Intl` writes a currency, which NumberInput's `currencyDisplay` picks from. */
const DISPLAYS = ['symbol', 'narrowSymbol', 'code', 'name'] as const

/** A number for each plural form a currency's name takes in any locale, written whole and not. */
const PLURAL_SAMPLES = [0, 1, 2, 3, 5, 11, 21, 100, 1000000, 0.5, 1.5]

/** Every way of writing a currency in a locale, and the ways the field's own format writes it. */
interface CurrencyMarks {
  /** Every mark, the longest first, so a mark inside a longer one ("$" in "US$") is not matched. */
  readonly every: RegExp
  readonly own: ReadonlySet<string>
}

const MARKS = new Map<string, CurrencyMarks | null>()

/** The marks `display` writes for `currency` in `locale`: the symbol, the code, or each plural name. */
function written(locale: string, currency: string, display: string): string[] {
  // No fraction digits are required, so a whole sample takes the singular name ("1 Canadian
  // dollar") where the currency's own digits would write the plural ("1.00 Canadian dollars").
  const format = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: display as Intl.NumberFormatOptions['currencyDisplay'],
    minimumFractionDigits: 0,
  })
  return PLURAL_SAMPLES.flatMap((sample) =>
    format
      .formatToParts(sample)
      .filter((part) => part.type === 'currency')
      .map((part) => part.value.trim()),
  ).filter((mark) => mark !== '')
}

function marksOf(locale: string, options?: Intl.NumberFormatOptions): CurrencyMarks | null {
  const currency = options?.style === 'currency' ? options.currency : undefined
  if (currency === undefined) return null
  const display = options?.currencyDisplay ?? 'symbol'
  const key = `${locale}\u0000${currency}\u0000${display}`
  if (MARKS.has(key)) return MARKS.get(key) ?? null
  const own = new Set(written(locale, currency, display))
  const every = [...new Set(DISPLAYS.flatMap((each) => written(locale, currency, each)))]
  const marks: CurrencyMarks | null = every.some((mark) => !own.has(mark))
    ? {
        every: new RegExp(
          every
            .sort((a, b) => b.length - a.length)
            .map(escape)
            .join('|'),
          'gu',
        ),
        own,
      }
    : null
  MARKS.set(key, marks)
  return marks
}

/**
 * Text typed or inserted into a NumberInput whose format is a currency, with every way the
 * field's locale writes that currency other than the field's own taken out
 * (`design/components/number-input.md`, The text). A figure copied from a surface that writes the
 * currency another way, its symbol, narrow symbol, ISO code or name, then reads as the number:
 * "CAD 1,234.50" in an American field that writes "$1,234.50" leaves "1,234.50". The field's own
 * marks stay, because the field's parser reads them. Text for a field that is not a currency, and
 * text with no other mark, is returned as it is.
 */
export function withoutOtherCurrency(
  text: string,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  const marks = marksOf(locale, options)
  if (marks === null) return text
  let removed = false
  const kept = text.replace(marks.every, (mark) => {
    if (marks.own.has(mark)) return mark
    removed = true
    return ''
  })
  return removed ? kept.trim() : text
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
