import {
  cond,
  describeMember,
  each,
  el,
  flag,
  identity,
  lit,
  member,
  run,
  slot,
  text,
  when,
  type Node,
} from '../dsl'

const WIDE_LINE =
  'polymorph add button dialog drawer command popover menu tabs tooltip toast alert card ' +
  'accordion badge avatar separator kbd spinner progress stepper skeleton table data-table ' +
  'filter-bar pagination stat settings-row breadcrumbs page-header empty-state'

/** Twelve short lines, more than any cap or box an entry gives them. */
const LINES = Array.from({ length: 12 }, (_, index) => `step ${index + 1}: pnpm proof`).join('\n')

/** One paragraph of prose, longer than any test viewport is wide. */
const PROMPT =
  'You are helping me set up a new project with the polymorph CLI. Explain each command before ' +
  'you run it, keep the theme the project already has, and stop to ask before you change a file ' +
  'outside the app directory.'

/** A prompt of ten lines, more than the titled entry's cap of six. */
const SETUP = [
  'Set up a new project with the polymorph CLI.',
  '1. Create the app with `polymorph init`.',
  '2. Choose the system and the palette.',
  '3. Add the members the first screen needs.',
  '4. Write the first screen as a spec.',
  '5. Validate it and fix what the rules report.',
  '6. Render it at a phone width and a desktop width.',
  '7. Read the layout faults beside the pictures.',
  '8. Fix them in the composition, not in CSS.',
  'Explain each step before you run it.',
].join('\n')

/** A few lines with a comment, keywords, a string, a number, a call and punctuation. */
const TYPESCRIPT =
  '// Greets one person.\nexport function greet(name: string): string {\n  return `Hello, ${name}`.repeat(1)\n}'

/**
 * The code: its runs, each of a kind in a span the code convention colours,
 * once the language's grammar has arrived; until then, and with no language,
 * the slot as the caller wrote it.
 */
const code: Node = el('code', {}, [
  cond(
    'runs !== undefined',
    [
      each(
        'runs ?? []',
        'run',
        'index',
        [
          cond(
            'run.kind !== undefined',
            [el('span', { attrs: { 'data-token': 'run.kind' } }, [text('run.text')])],
            [text('run.text')],
          ),
        ],
        'index',
      ),
    ],
    [slot()],
  ),
])

/**
 * The block: its own scroll container, a tab stop and a named region only
 * while it overflows, sideways or down.
 */
const block: Node = el(
  'pre',
  {
    class: ['block'],
    ref: 'block',
    attrs: {
      'data-overflowing': flag('overflowing'),
      'data-copyable': flag('corner'),
      'data-wrap': flag('wrap'),
      'data-max-lines': 'lines',
      'data-fill': flag('filled'),
      tabindex: when('overflowing', '0'),
      role: when('overflowing', lit('region')),
      'aria-label': when('overflowing', 'named'),
      ...identity('CodeBlock'),
    },
    // Data, not a decision: the number of lines the caller caps the block at.
    geometry: { '--pm-code-block-lines': 'lines === undefined ? undefined : String(lines)' },
  },
  [code],
)

/**
 * CodeBlock (`design/components/code-block.md`): a block of code, verbatim,
 * scrolling inside itself. It is measured on mount, when its box resizes, and
 * when its code changes, because a longer command in a box of the same size
 * changes no size an observer reports.
 *
 * `copyable` wraps the block with the corner control, which writes the slot's
 * text to the clipboard and confirms a successful write for the feedback time
 * CopyButton uses, in `copiedLabel`'s words. A page with no clipboard and a
 * refused write leave a plain copy control (`copyText`).
 *
 * `wrap` wraps long lines, `maxLines` caps the block's height in lines and
 * `fill` fills the height its parent gives it; the cap holds when a caller
 * gives both. `title` draws a frame with a header above the block, outside
 * its scroll: the title, and, when `copyable`, a CopyButton that shows its
 * words in place of the corner control. A copyable block bounded by
 * `maxLines` or `fill` draws the header too, with the CopyButton alone,
 * because its vertical scrollbar runs through the corner. A filling block with
 * no header has a wrapper that gives it its height. The region is named by
 * `label`, else by the title, else 'Code block'.
 *
 * `language` draws the code in the theme's code colours once the engine has
 * fetched its grammar (`@polymorph/engine/syntax`). The loaded language starts
 * empty, so a server render and the first render in the browser draw the same
 * plain code; a grammar that arrives for a language the block no longer names
 * is not applied.
 */
export default describeMember({
  member: 'CodeBlock',
  dir: 'structure',
  recipe: 'structure/code-block',
  defaults: {
    copyable: 'false',
    copyLabel: lit('Copy'),
    copiedLabel: lit('Copied'),
    wrap: 'false',
  },
  state: {
    overflowing: 'false',
    copied: 'false',
    copies: '0',
    loaded: 'undefined as string | undefined',
  },
  derived: {
    lines:
      'maxLines !== undefined && Number.isFinite(maxLines) && maxLines >= 1 ? Math.floor(maxLines) : undefined',
    filled: 'lines === undefined && fill === true',
    titled: "title !== undefined && title !== ''",
    // A bounded block scrolls down, and its vertical scrollbar runs through the corner, so its
    // copy control goes in the header, as a titled block's does.
    headed: 'titled || (copyable && (lines !== undefined || filled))',
    corner: 'copyable && !headed',
    named: "label ?? (titled ? title : 'Code block')",
    source: 'slotText(slots.default)',
    runs: 'loaded !== undefined && loaded === language ? codeTokens(source, language) : undefined',
    copy: "() => void copyText(source, 'CodeBlock').then((written) => { if (written) { copied = true; copies += 1 } })",
  },
  effects: [
    {
      // Another form draws the block in another branch, a new element to observe, and wrapping
      // or a cap changes what overflows. A block cut by less than a pixel down does not overflow.
      watch: '[corner, headed, wrap, lines, filled]',
      resize: ['block'],
      mutation: ['block'],
      run: 'overflowing = block !== null && (block.scrollWidth > block.clientWidth || block.scrollHeight > block.clientHeight + 1)',
    },
    { watch: 'copies', mount: false, delay: '2000', run: 'copied = false' },
    // The `codeblock.glyph` binding: the corner Button's glyph swaps between copy and confirm
    // (`swapContent`). Its glyph is the Button's first part, a slot.
    {
      watch: '[copied, corner]',
      run: "swapContent(control?.querySelector('button > span'), copied)",
    },
    {
      watch: 'language',
      // The language asked for is held, so a grammar that arrives after the language changed is not applied.
      run: '((asked) => void loadCodeLanguage(asked).then((ready) => { loaded = ready && asked === language ? asked : loaded }))(language)',
    },
  ],
  template: cond(
    'headed',
    [
      // The frame draws the surface around the header and the block, so the header stays put
      // while the code scrolls. A headed block's copy control shows its words, and CopyButton
      // announces the confirmation itself. A bounded block with no title draws the header for
      // its copy control alone.
      el('div', { class: ['framed'], attrs: { 'data-fill': flag('filled') } }, [
        el('div', { class: ['header'] }, [
          cond('titled', [el('span', { class: ['title'] }, [text('title')])]),
          cond('copyable', [
            member('CopyButton', {
              value: 'source',
              label: 'copyLabel',
              copiedLabel: 'copiedLabel',
              size: lit('sm'),
              showLabel: 'true',
            }),
          ]),
        ]),
        block,
      ]),
    ],
    'corner',
    [
      // The wrapper exists only for the corner control, so a plain block's root is the `<pre>`.
      el('div', { class: ['copyable'], attrs: { 'data-state': when('copied', lit('copied')) } }, [
        block,
        el('div', { class: ['control'], ref: 'control' }, [
          member(
            'Button',
            {
              variant: lit('ghost'),
              tone: lit('neutral'),
              size: lit('sm'),
              iconOnly: 'true',
              icon: "copied ? 'confirm' : 'copy'",
              label: 'copyLabel',
            },
            { on: { click: run('copy()') } },
          ),
        ]),
        // Polite, because a copy never justifies an interruption.
        el('span', { class: ['reader'], attrs: { 'aria-live': lit('polite') } }, [
          text("copied ? copiedLabel : ''"),
        ]),
      ]),
    ],
    'filled',
    [
      // A filling block's wrapper takes the height its parent gives and holds the two-line floor.
      // The block takes its height from it and its width from its code.
      el('div', { class: ['filling'] }, [block]),
    ],
    [block],
  ),
  states: [
    {
      name: 'command',
      slots: { default: ['pnpm install\npnpm dev\npnpm proof'] },
      expect: { 'data-overflowing': null },
    },
    {
      name: 'wide line — scrolls in itself, never the page',
      slots: { default: [WIDE_LINE] },
      expect: { 'data-overflowing': '', tabindex: '0', role: 'region' },
    },
    {
      name: 'copyable — the corner control, named "Copy"',
      props: { copyable: true },
      slots: { default: ['pnpm add @polymorph/react-ui'] },
    },
    {
      name: 'highlighted — TypeScript in the code colours',
      props: { language: 'ts', copyable: true },
      slots: { default: [TYPESCRIPT] },
    },
    {
      name: 'wrapped — a long line wraps inside the block',
      props: { wrap: true },
      slots: { default: [PROMPT] },
      expect: { 'data-wrap': '', 'data-overflowing': null },
    },
    {
      name: 'capped — scrolls down past four lines',
      props: { maxLines: 4 },
      slots: { default: [LINES] },
      expect: { 'data-max-lines': '4', 'data-overflowing': '', tabindex: '0', role: 'region' },
    },
    {
      name: 'filling — fills the box it is given and scrolls',
      // The harness is a box of a set height, which the block fills.
      many: {
        within: { element: 'div', class: ['harness'] },
        each: [{ props: { fill: true }, slots: { default: [LINES] } }],
      },
    },
    {
      name: 'titled — the header with the title and the copy control',
      props: { title: 'Setup prompt', copyable: true, wrap: true, maxLines: 6 },
      slots: { default: [SETUP] },
    },
    {
      name: 'bounded and copyable — the copy control in a header, clear of the scrollbar',
      props: { copyable: true, maxLines: 4 },
      slots: { default: [LINES] },
    },
  ],
})
