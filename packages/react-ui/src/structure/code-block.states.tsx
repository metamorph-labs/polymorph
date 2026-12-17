import { type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/code-block.module.css'
import { CodeBlock } from './CodeBlock'

/**
 * States fixture, from `design/components/code-block.md`'s States table.
 *
 * The second entry's line is wider than any test viewport, so `data-overflowing`
 * is a real measurement. Its absence on the first entry is the opposite case.
 * The capped, filling, titled and bounded entries hold more lines than their
 * cap or their box, so they overflow down at every width. The filling, titled
 * and bounded entries' roots are the harness and the frames, not the `<pre>`,
 * so the browser test reads their blocks.
 */

/** A few lines with a comment, keywords, a string, a number, a call and punctuation. */
const TYPESCRIPT = `// Greets one person.
export function greet(name: string): string {
  return \`Hello, \${name}\`.repeat(1)
}`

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

const WIDE_LINE =
  'polymorph add button dialog drawer command popover menu tabs tooltip toast alert card ' +
  'accordion badge avatar separator kbd spinner progress stepper skeleton table data-table ' +
  'filter-bar pagination stat settings-row breadcrumbs page-header empty-state'

export const states: ComponentStates = {
  component: 'CodeBlock',

  entries: [
    {
      name: 'command',
      render: () => (
        <CodeBlock>{`pnpm install
pnpm dev
pnpm proof`}</CodeBlock>
      ),
      expect: { 'data-overflowing': null },
    },
    {
      name: 'wide line — scrolls in itself, never the page',
      render: () => <CodeBlock>{WIDE_LINE}</CodeBlock>,
      expect: { 'data-overflowing': '', tabindex: '0', role: 'region' },
    },
    {
      name: 'copyable — the corner control, named "Copy"',
      render: () => <CodeBlock copyable>pnpm add @polymorph/react-ui</CodeBlock>,
    },
    {
      name: 'highlighted — TypeScript in the code colours',
      render: () => (
        <CodeBlock language="ts" copyable>
          {TYPESCRIPT}
        </CodeBlock>
      ),
    },
    {
      name: 'wrapped — a long line wraps inside the block',
      render: () => <CodeBlock wrap>{PROMPT}</CodeBlock>,
      expect: { 'data-wrap': '', 'data-overflowing': null },
    },
    {
      name: 'capped — scrolls down past four lines',
      render: () => <CodeBlock maxLines={4}>{LINES}</CodeBlock>,
      expect: { 'data-max-lines': '4', 'data-overflowing': '', tabindex: '0', role: 'region' },
    },
    {
      name: 'filling — fills the box it is given and scrolls',
      // The harness is a box of a set height, which the block fills.
      render: () => (
        <div className={styles.harness}>
          <CodeBlock fill>{LINES}</CodeBlock>
        </div>
      ),
    },
    {
      name: 'titled — the header with the title and the copy control',
      render: () => (
        <CodeBlock title="Setup prompt" copyable wrap maxLines={6}>
          {SETUP}
        </CodeBlock>
      ),
    },
    {
      name: 'bounded and copyable — the copy control in a header, clear of the scrollbar',
      render: () => (
        <CodeBlock copyable maxLines={4}>
          {LINES}
        </CodeBlock>
      ),
    },
  ],

  // The copied state styles nothing: its feedback is the glyph's swap, which the
  // member starts, and the polite region's words. The browser test presses it.
  requiredSelectors: [],
}
