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

/** The block: its own scroll container, a tab stop and a named region only while it overflows. */
const block: Node = el(
  'pre',
  {
    class: ['block'],
    ref: 'block',
    attrs: {
      'data-overflowing': flag('overflowing'),
      'data-copyable': flag('copyable'),
      tabindex: when('overflowing', '0'),
      role: when('overflowing', lit('region')),
      'aria-label': when('overflowing', 'label'),
      ...identity('CodeBlock'),
    },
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
    label: lit('Code block'),
    copyable: 'false',
    copyLabel: lit('Copy'),
    copiedLabel: lit('Copied'),
  },
  state: {
    overflowing: 'false',
    copied: 'false',
    copies: '0',
    loaded: 'undefined as string | undefined',
  },
  derived: {
    runs: 'loaded !== undefined && loaded === language ? codeTokens(slotText(slots.default), language) : undefined',
    copy: "() => void copyText(slotText(slots.default), 'CodeBlock').then((written) => { if (written) { copied = true; copies += 1 } })",
  },
  effects: [
    {
      // `copyable` draws the block in another branch, a new element to observe.
      watch: 'copyable',
      resize: ['block'],
      mutation: ['block'],
      run: 'overflowing = block !== null && block.scrollWidth > block.clientWidth',
    },
    { watch: 'copies', mount: false, delay: '2000', run: 'copied = false' },
    // The `codeblock.glyph` binding: the corner Button's glyph swaps between copy and confirm
    // (`swapContent`). Its glyph is the Button's first part, a slot.
    {
      watch: '[copied, copyable]',
      run: "swapContent(corner?.querySelector('button > span'), copied)",
    },
    {
      watch: 'language',
      // The language asked for is held, so a grammar that arrives after the language changed is not applied.
      run: '((asked) => void loadCodeLanguage(asked).then((ready) => { loaded = ready && asked === language ? asked : loaded }))(language)',
    },
  ],
  template: cond(
    'copyable',
    [
      // The wrapper exists only when copyable, so a plain block's root is the `<pre>`.
      el('div', { class: ['copyable'], attrs: { 'data-state': when('copied', lit('copied')) } }, [
        block,
        el('div', { class: ['control'], ref: 'corner' }, [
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
  ],
})
