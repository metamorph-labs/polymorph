import stylelint from 'stylelint'
import { describe, expect, it } from 'vitest'

import plugins, { RULE_NAMES } from './index.js'

/**
 * The vocabulary rules for a state drawn where the device or the palette is
 * not the one a recipe is designed on: a hover that a touch screen keeps after
 * the finger lifts, and a state that forced colours (a Windows contrast theme)
 * erase. Each test lints one rule on its own, at a recipe's path, so a report
 * from another rule cannot satisfy it.
 */

const FILENAME = 'packages/recipes/src/controls/probe.module.css'

async function lint(css: string, rules: Record<string, unknown>, fix = false) {
  const result = await stylelint.lint({
    code: css,
    codeFilename: FILENAME,
    config: { plugins, rules },
    fix,
  })
  return {
    code: result.code ?? css,
    warnings: (result.results[0]?.warnings ?? []).map((warning) => ({
      line: warning.line,
      text: warning.text.replace(/\s*\(polymorph\/[a-z-]+\)$/, ''),
    })),
  }
}

describe('guarded-hover', () => {
  const rules = { [RULE_NAMES.guardedHover]: true }

  it('reports a hover outside the guard, at any depth', async () => {
    const css = [
      '.a:hover {\n  color: var(--pm-text-primary);\n}',
      '@container style(--pm-axis-depth: flat) {\n  .b:not(:disabled):hover {\n    color: var(--pm-text-primary);\n  }\n}',
      '.c:has(> .d:hover) {\n  color: var(--pm-text-primary);\n}',
    ].join('\n\n')
    const { warnings } = await lint(css, rules)
    expect(warnings.map((warning) => warning.line)).toEqual([1, 6, 11])
    expect(warnings[0]?.text).toBe(
      'Unexpected ".a:hover" outside `@media (hover: hover)`: a touch screen keeps it after a ' +
        'tap. Move the rule inside the guard where it stands; `:active` stays outside.',
    )
  })

  it('accepts a hover inside the guard, and a press outside it', async () => {
    const css =
      '@media (hover: hover) {\n  @container style(--pm-axis-depth: flat) {\n    .a:hover {\n' +
      '      color: var(--pm-text-primary);\n    }\n  }\n}\n\n' +
      '.a:active {\n  color: var(--pm-text-primary);\n}\n'
    expect((await lint(css, rules)).warnings).toEqual([])
  })

  it('takes no other query as the guard', async () => {
    // `any-hover` matches a phone with a stylus as well, and a list of queries
    // matches where any one does, so neither limits hover to a device that hovers.
    const css =
      '@media (any-hover: hover) {\n  .a:hover {\n    color: var(--pm-text-primary);\n  }\n}\n\n' +
      '@media (hover: hover), (pointer: coarse) {\n  .b:hover {\n    color: var(--pm-text-primary);\n  }\n}\n'
    expect((await lint(css, rules)).warnings.map((warning) => warning.line)).toEqual([2, 8])
  })

  it('moves a rule into the guard where it stands, leaving the press outside', async () => {
    const css = [
      '.a {\n  color: var(--pm-text-secondary);\n}',
      '.a:hover,\n.a:active {\n  color: var(--pm-text-primary);\n}',
      '.b {\n  color: var(--pm-text-secondary);\n}',
    ].join('\n\n')
    const { code, warnings } = await lint(css, rules, true)
    expect(warnings).toEqual([])
    const order = [...code.matchAll(/(\.[ab](?::hover|:active)?) \{|@media \(hover: hover\)/g)].map(
      (match) => match[1] ?? '@media',
    )
    expect(order).toEqual(['.a', '.a:active', '@media', '.a:hover', '.b'])
  })

  it('joins adjacent hover rules into one guard', async () => {
    const css =
      '.a:hover {\n  color: var(--pm-text-primary);\n}\n\n.b:hover {\n  color: var(--pm-text-primary);\n}\n'
    const { code } = await lint(css, rules, true)
    expect(code.match(/@media/g)).toHaveLength(1)
    expect((await lint(code, rules)).warnings).toEqual([])
  })
})

describe('forced-colors-states', () => {
  const rules = { [RULE_NAMES.forcedColorsStates]: true }
  const lines = async (css: string) =>
    (await lint(css, rules)).warnings.map((warning) => warning.line)

  it('reports a state drawn in colour, background or shadow alone', async () => {
    const css = [
      '.item[data-highlighted] {\n  color: var(--pm-accent-text);\n  background: var(--pm-accent-subtle);\n}',
      '.segment[data-state="checked"] {\n  box-shadow: var(--pm-shadow-seat);\n}',
      '.link[aria-current="page"] {\n  color: var(--pm-selection-text);\n}',
      '.box:has(input:checked) {\n  border-color: var(--pm-accent-bg);\n}',
    ].join('\n\n')
    const { warnings } = await lint(css, rules)
    expect(warnings.map((warning) => warning.line)).toEqual([1, 6, 10, 14])
    expect(warnings[0]?.text).toBe(
      'Unexpected ".item[data-highlighted]": forced colours erase its state\'s paint. ' +
        'Compose conventions/forced.module.css on `.item`, or restate it in a `forced-colors` ' +
        'block.',
    )
  })

  it('reports a shape an ancestor’s state fills, and leaves a colour it only tints', async () => {
    const css =
      '.track[data-state="on"] .thumb {\n  background: var(--pm-accent-contrast);\n}\n\n' +
      '.item[data-highlighted] .hint {\n  color: inherit;\n}\n'
    expect(await lines(css)).toEqual([1])
  })

  it('leaves a value the attribute takes at rest, and a negation', async () => {
    const css = [
      '.toggle[aria-pressed] {\n  background: var(--pm-bg-subtle);\n}',
      '.option[aria-selected="false"] {\n  background: var(--pm-bg-subtle);\n}',
      '.segment:not([data-state="checked"]) {\n  color: var(--pm-text-secondary);\n}',
      '.trigger[data-state="open"] {\n  border-color: var(--pm-accent-bg);\n}',
    ].join('\n\n')
    expect(await lines(css)).toEqual([])
  })

  it('takes the convention composed on the part as the answer, after other compositions', async () => {
    const css =
      ".item {\n  composes: highlighted from '../conventions/forced.module.css';\n}\n\n" +
      '.item[data-highlighted] {\n  background: var(--pm-accent-subtle);\n}\n\n' +
      ".link {\n  composes: focusRing from '../conventions/focus.module.css';\n" +
      "  composes: current from '../conventions/forced.module.css';\n}\n\n" +
      '.link[aria-current="page"] {\n  color: var(--pm-selection-text);\n}\n'
    expect(await lines(css)).toEqual([])
  })

  it('takes the state restated under forced colours as the answer', async () => {
    const css =
      '.tab[aria-selected="true"] {\n  color: var(--pm-text-primary);\n}\n\n' +
      '@media (forced-colors: active) {\n  .tab:is([aria-selected="true"]) {\n    color: Highlight;\n  }\n}\n'
    expect(await lines(css)).toEqual([])
  })

  it('takes the same state drawn by a shape forced colours keep as the answer', async () => {
    const css =
      '.thumb[data-state="on"] {\n  background: var(--pm-accent-contrast);\n}\n\n' +
      '.thumb[data-state="on"] {\n  translate: var(--pm-space-4) 0;\n}\n'
    expect(await lines(css)).toEqual([])
  })

  it('ignores what draws nothing: a custom property, the cursor, a removed outline', async () => {
    const css =
      '.navItem[data-current] {\n  --pm-focus-mark: currentcolor;\n  cursor: default;\n  outline: none;\n}\n'
    expect(await lines(css)).toEqual([])
  })
})

describe('both reports', () => {
  it('fit in 200 characters with the longest selector a report quotes', async () => {
    // As long as the longest class a recipe names.
    const part = 'drawerNavigation'
    const css =
      `.${part}[data-current][data-interactive]:not([data-disabled]):hover {\n` +
      '  background: var(--pm-selection-bg-hover);\n}\n'
    const { warnings } = await lint(css, {
      [RULE_NAMES.guardedHover]: true,
      [RULE_NAMES.forcedColorsStates]: true,
    })
    expect(warnings).toHaveLength(2)
    for (const warning of warnings) expect(warning.text.length).toBeLessThan(200)
  })
})

describe('token-values-only and the system colours', () => {
  const rules = { [RULE_NAMES.tokenValuesOnly]: true }

  it('reports a system colour outside forced colours', async () => {
    const { warnings } = await lint('.a {\n  color: Highlight;\n  background: canvas;\n}\n', rules)
    expect(warnings.map((warning) => warning.line)).toEqual([2, 3])
    expect(warnings[0]?.text).toBe(
      'Unexpected raw value "Highlight" in "color". Outside forced colours, read a colour role. ' +
        'Inside `@media (forced-colors: active)` a system colour is the answer.',
    )
  })

  it('accepts a system colour inside forced colours, and nothing else raw there', async () => {
    const css =
      '@media (forced-colors: active) {\n  .a {\n    color: HighlightText;\n' +
      '    background-color: Highlight;\n    border-color: #000;\n  }\n}\n'
    const { warnings } = await lint(css, rules)
    expect(warnings.map((warning) => warning.line)).toEqual([5])
  })

  it('reads `background` and `menu` as the words they are elsewhere', async () => {
    const css =
      '.a {\n  transition: background var(--pm-motion-duration-control);\n  font: menu;\n}\n'
    expect((await lint(css, rules)).warnings).toEqual([])
  })
})
