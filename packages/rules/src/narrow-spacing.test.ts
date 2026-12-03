import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * The narrow-spacing law: region spacing has a narrow form (`docs/layout.md`, "Narrow
 * spacing").
 *
 * A member's large spacing between regions steps down one space step in a container narrower
 * than `40rem`. Each recipe states its narrow value itself, under a condition that holds only
 * below a width, because only the recipe knows which of its spacing is region spacing and which
 * is a size. This law holds every recipe to it: a rule whose padding, margin or gap reads
 * `--pm-space-6`, `--pm-space-7`, `--pm-space-8` or `--pm-inset-surface`, or that declares a
 * custom property as one of them, has a counterpart. The counterpart is a rule with the same
 * selector that declares the same property with another value, inside an `@container` or
 * `@media` block that holds below a width. Without one, the rule is listed in `LEFT` with the
 * reason its spacing stays at every width.
 *
 * Steps 5 and under stay at every width, and steps 9 and 10 are measures, so neither is read.
 * A custom property declared as a `calc()` of steps is a size (a topbar's height, a column's
 * width) and is not read either. A rule already inside a narrowing block is a narrow form and
 * is not read.
 */

const ROOT = process.cwd()

/** The vocabulary's stylesheets, walked on disk so a new recipe is read before it is committed. */
const CORPUS = ['packages/recipes/src', 'packages/react-ui/src', 'packages/react/src']

const RECIPES = 'packages/recipes/src/'

const CONTROL_SIZE =
  'A control’s own padding at its `lg` size: room inside the control, not between regions.'
const CLOSE_ROOM =
  'Room kept at the end of the line for the close control placed over it, which is the same size at every width.'
const FROM_A_SIZE =
  'Derived from a size the member draws (an avatar, a step’s marker, a log line’s mark), which stays at every width.'
const MARKERS = 'The column a list’s markers are drawn in, which a list needs at every width.'
const FIXTURE =
  'A states fixture’s box, built from tokens because the CSS laws read every file in the package.'
const BALANCED_TITLE =
  'Narrows the illustrated layout’s balanced title to a measure; it is the title’s line, not room between regions.'

/** The rules whose large spacing stays at every width, with the reason, by file under `RECIPES`. */
const LEFT: readonly {
  reason: string
  rules: readonly (readonly [file: string, selector: string, property: string])[]
}[] = [
  {
    reason: CONTROL_SIZE,
    rules: [
      ['controls/button.module.css', ".button[data-size='lg']", 'padding-inline'],
      ['controls/combobox.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/date-picker.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/date-range-picker.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/duration-input.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/input.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/month-input.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/multi-select.module.css', ".field[data-size='lg']", 'padding-inline-end'],
      [
        'controls/multi-select.module.css',
        ".field[data-size='lg']:not(:has(.chip))",
        'padding-inline-start',
      ],
      ['controls/number-input.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/select.module.css', ".trigger[data-size='lg']", 'padding-inline'],
      [
        'controls/tag-input.module.css',
        ".container[data-size='lg']:not(:has(.chip))",
        'padding-inline-start',
      ],
      ['controls/time-input.module.css', ".field[data-size='lg']", 'padding-inline'],
      ['controls/tree-select.module.css', ".trigger[data-size='lg']", 'padding-inline'],
    ],
  },
  {
    reason: CLOSE_ROOM,
    rules: [
      ['overlays/dialog.module.css', '.title', 'padding-inline-end'],
      ['overlays/toast.module.css', '.toast', 'padding-inline-end'],
      ['overlays/tour.module.css', '.title', 'padding-inline-end'],
    ],
  },
  {
    reason: FROM_A_SIZE,
    rules: [
      ['structure/avatar.module.css', '.group .avatar:not(:first-child)', 'margin-inline-start'],
      [
        'structure/avatar.module.css',
        ".group .avatar[data-size='sm']:not(:first-child)",
        'margin-inline-start',
      ],
      [
        'structure/avatar.module.css',
        ".group .avatar[data-size='lg']:not(:first-child)",
        'margin-inline-start',
      ],
      ['structure/comment-thread.module.css', '.replies', 'padding-inline-start'],
      ['structure/log-view.module.css', '.end', 'padding-inline-start'],
      ['structure/stepper.module.css', '.connector', 'margin-block-start'],
      [
        'structure/stepper.module.css',
        ".root[data-orientation='vertical'] .connector",
        'margin-inline-start',
      ],
      ['structure/timeline.module.css', ".mark[data-mark='dot']", 'margin-block-start'],
    ],
  },
  { reason: MARKERS, rules: [['ai/markdown.module.css', '.list', 'padding-inline-start']] },
  {
    reason: FIXTURE,
    rules: [
      ['structure/table-of-contents.module.css', '.harness', 'gap'],
      ['structure/table-of-contents.module.css', '.harnessNarrow', 'gap'],
    ],
  },
  {
    reason: BALANCED_TITLE,
    rules: [['archetypes/auth-page.module.css', '.illustrated .title', 'padding-inline']],
  },
]

const left = new Set(
  LEFT.flatMap(({ rules }) =>
    rules.map(([file, selector, property]) => `${RECIPES}${file}|${selector}|${property}`),
  ),
)

function stylesheets(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(resolve(ROOT, dir), { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) out.push(...stylesheets(path))
    else if (entry.name.endsWith('.css')) out.push(path)
  }
  return out
}

interface Declaration {
  property: string
  value: string
  line: number
}

interface Rule {
  /** The rule's selectors, split at the commas outside brackets. */
  selectors: string[]
  /** The preludes of the at-rules around it, outermost first. */
  within: string[]
  declarations: Declaration[]
}

/** Splits at a separator outside parentheses and brackets. */
function splitTop(text: string, separator: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '(' || ch === '[') depth++
    else if (ch === ')' || ch === ']') depth--
    else if (ch === separator && depth === 0) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

/**
 * The style rules of a stylesheet, with the at-rules around each. Comments are blanked first:
 * text about a token is not a use of it, and a line number still points at the right line.
 * Keyframes are left out, because a frame's selector is a time, not an element.
 */
function rulesIn(source: string): Rule[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
  const rules: Rule[] = []
  const stack: { prelude: string; body: number; nested: boolean }[] = []
  let start = 0
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    if (ch === '{') {
      const outer = stack.at(-1)
      if (outer) outer.nested = true
      const prelude = css.slice(start, i).trim().replace(/\s+/g, ' ')
      stack.push({ prelude, body: i + 1, nested: false })
      start = i + 1
    } else if (ch === '}') {
      const frame = stack.pop()
      start = i + 1
      if (!frame || frame.nested || frame.prelude.startsWith('@')) continue
      const within = stack.map((outer) => outer.prelude)
      if (within.some((prelude) => prelude.startsWith('@keyframes'))) continue
      const declarations: Declaration[] = []
      let offset = frame.body
      for (const part of splitTop(css.slice(frame.body, i), ';')) {
        const colon = part.indexOf(':')
        if (colon !== -1) {
          declarations.push({
            property: part.slice(0, colon).trim(),
            value: part
              .slice(colon + 1)
              .trim()
              .replace(/\s+/g, ' '),
            line: css.slice(0, offset + Math.max(part.search(/\S/), 0)).split('\n').length,
          })
        }
        offset += part.length + 1
      }
      const selectors = splitTop(frame.prelude, ',').map((selector) => selector.trim())
      rules.push({ selectors, within, declarations })
    } else if (ch === ';' && (stack.length === 0 || stack.at(-1)?.prelude.startsWith('@'))) {
      start = i + 1
    }
  }
  return rules
}

/** An `@container` or `@media` block that holds only below a width. */
const NARROWING = /^@(?:container|media)\b.*\bwidth\s*<=?/

const SPACING =
  /^(?:(?:padding|margin)(?:-(?:block|inline)(?:-(?:start|end))?|-(?:top|right|bottom|left))?|(?:row-|column-)?gap)$/

/** A read of a large step or of the surface inset (not its narrow companion). */
const LARGE = /var\(\s*--pm-(?:space-[678]|inset-surface)\s*[,)]/

/** A custom property that names a large step or the surface inset, for spacing to read. */
const ALIAS = /^var\(\s*--pm-(?:space-[678]|inset-surface)\s*\)$/

const narrowing = (rule: Rule) => rule.within.some((prelude) => NARROWING.test(prelude))

function isRegionSpacing({ property, value }: Declaration): boolean {
  if (SPACING.test(property)) return LARGE.test(value)
  return property.startsWith('--pm-') && ALIAS.test(value)
}

interface Finding {
  key: string
  message: string
}

/** Every large spacing a stylesheet states at every width, with no narrow counterpart. */
function unanswered(file: string, source: string): Finding[] {
  const rules = rulesIn(source)
  const narrow = rules.filter(narrowing)
  return rules
    .filter((rule) => !narrowing(rule))
    .flatMap((rule) =>
      rule.declarations.filter(isRegionSpacing).flatMap((declaration) =>
        rule.selectors
          .filter(
            (selector) =>
              !narrow.some(
                (other) =>
                  other.selectors.includes(selector) &&
                  other.declarations.some(
                    ({ property, value }) =>
                      property === declaration.property && value !== declaration.value,
                  ),
              ),
          )
          .map((selector) => ({
            key: `${file}|${selector}|${declaration.property}`,
            message:
              `${file}:${declaration.line} ${selector} { ${declaration.property}: ` +
              `${declaration.value} } has no narrow form and no reason to stay`,
          })),
      ),
    )
}

const read = (file: string) => readFileSync(resolve(ROOT, file), 'utf8')

describe('region spacing has a narrow form, or a reason to stay', () => {
  const files = CORPUS.flatMap(stylesheets).sort()
  const findings = files.flatMap((file) => unanswered(file, read(file)))

  it('reads the vocabulary and the large spacing in it, so a pass is meaningful', () => {
    expect(files.length).toBeGreaterThan(100)
    const stated = files.flatMap((file) =>
      rulesIn(read(file)).flatMap((rule) => rule.declarations.filter(isRegionSpacing)),
    )
    expect(stated.length).toBeGreaterThan(60)
  })

  it('holds in every recipe', () => {
    expect(findings.filter(({ key }) => !left.has(key)).map(({ message }) => message)).toEqual([])
  })

  it('lists no rule that has a narrow form or no large spacing', () => {
    const found = new Set(findings.map(({ key }) => key))
    expect([...left].filter((key) => !found.has(key))).toEqual([])
  })

  it('gives each reason as a sentence', () => {
    for (const { reason } of LEFT) expect(reason).toMatch(/^[A-Z].*\.$/)
  })
})

describe('the narrow-spacing law reports what it should (seeded)', () => {
  const report = (css: string) => unanswered('probe.module.css', css).map(({ key }) => key)

  it('reports a large gap with no narrow form', () => {
    expect(report('.list {\n  gap: var(--pm-space-6);\n}\n')).toEqual([
      'probe.module.css|.list|gap',
    ])
  })

  it('accepts one with a narrow form under a container or a media query', () => {
    const base = '.list { padding: var(--pm-space-7) var(--pm-space-5); }'
    const narrow = '.list { padding: var(--pm-space-6) var(--pm-space-5); }'
    expect(report(`${base}\n@container (width < 40rem) { ${narrow} }`)).toEqual([])
    expect(report(`${base}\n@media (width <= 680px) { ${narrow} }`)).toEqual([])
  })

  it('reports a narrow form that keeps the same value, or holds above a width', () => {
    const base = '.list { gap: var(--pm-space-6); }'
    expect(report(`${base} @container (width < 40rem) { ${base} }`)).toHaveLength(1)
    const wide = '.list { gap: var(--pm-space-5); }'
    expect(report(`${base} @container (width >= 40rem) { ${wide} }`)).toHaveLength(1)
    expect(report(`${base} @container style(--pm-axis-depth: glass) { ${wide} }`)).toHaveLength(1)
  })

  it('reads the surface inset and a custom property that names a large step', () => {
    expect(report('.card { padding: var(--pm-inset-surface); }')).toHaveLength(1)
    expect(report('.page { --pm-content-gutter: var(--pm-space-6); }')).toHaveLength(1)
  })

  it('leaves the small steps, the measures, the companion and a size in a custom property', () => {
    expect(
      report(
        [
          '.a { gap: var(--pm-space-5); padding: var(--pm-space-9); }',
          '.b { padding: var(--pm-inset-surface-narrow); }',
          '.c { --pm-shell-height: calc(var(--pm-space-7) + var(--pm-space-6)); }',
          '.d { inline-size: var(--pm-space-8); }',
          '@keyframes rise { from { margin-block-start: var(--pm-space-8); } }',
        ].join('\n'),
      ),
    ).toEqual([])
  })

  it('matches each selector of a list on its own', () => {
    const css =
      '.a, .b { gap: var(--pm-space-6); }\n@container (width < 40rem) { .a { gap: var(--pm-space-5); } }'
    expect(report(css)).toEqual(['probe.module.css|.b|gap'])
  })
})
