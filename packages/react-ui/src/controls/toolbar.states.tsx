import { type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/controls/toolbar.module.css'
import { Toolbar, type ToolbarItem } from './Toolbar'

/**
 * States fixture, from `design/components/toolbar.md`'s States table.
 *
 * The overflowing entry puts the row in a box narrower than its commands, as
 * Menubar's long row does, because the fixture is the consumer that sizes it.
 * The right-to-left row is what every entry becomes in a right-to-left
 * document, which no prop reaches: the member's test renders it.
 */

const noop = () => {}

const TICKET: ToolbarItem[] = [
  { id: 'reply', label: 'Reply', onSelect: noop },
  { id: 'assign', label: 'Assign', onSelect: noop },
  { kind: 'separator' },
  { id: 'archive', label: 'Archive', icon: 'archive', onSelect: noop },
  { id: 'pin', label: 'Pin', icon: 'pinned', onSelect: noop },
  { id: 'delete', label: 'Delete', icon: 'delete', tone: 'danger', onSelect: noop },
]

const FORMATTING: ToolbarItem[] = [
  { id: 'bold', label: 'Bold', icon: 'bold', pressed: true, onSelect: noop },
  { id: 'italic', label: 'Italic', icon: 'italic', pressed: false, onSelect: noop },
  { id: 'strike', label: 'Strikethrough', icon: 'strikethrough', pressed: false, onSelect: noop },
  { kind: 'separator' },
  { id: 'bullets', label: 'Bulleted list', icon: 'list-bulleted', pressed: false, onSelect: noop },
  { id: 'numbers', label: 'Numbered list', icon: 'list-numbered', pressed: false, onSelect: noop },
  { id: 'quote', label: 'Quote', icon: 'quote', pressed: false, onSelect: noop },
  { kind: 'separator' },
  { id: 'link', label: 'Link', icon: 'link', onSelect: noop },
  { id: 'comment', label: 'Comment', icon: 'comment', onSelect: noop },
]

const HISTORY: ToolbarItem[] = [
  { id: 'undo', label: 'Undo', icon: 'undo', disabled: true, onSelect: noop },
  { id: 'redo', label: 'Redo', icon: 'redo', onSelect: noop },
  { kind: 'separator' },
  { id: 'bold', label: 'Bold', icon: 'bold', pressed: false, onSelect: noop },
  { id: 'italic', label: 'Italic', icon: 'italic', pressed: false, onSelect: noop },
]

export const states: ComponentStates = {
  component: 'Toolbar',

  entries: [
    {
      name: 'commands — words and icons, a separator between two groups',
      render: () => <Toolbar label="Ticket" items={TICKET} />,
      expect: { role: 'toolbar', 'data-size': 'md' },
    },
    {
      name: 'toggles — pressed and not pressed',
      render: () => <Toolbar label="Formatting" items={FORMATTING} />,
    },
    {
      name: 'a disabled command — passed over by the keys',
      render: () => <Toolbar label="Formatting" items={HISTORY} />,
    },
    {
      name: 'sm',
      render: () => <Toolbar label="Formatting" items={FORMATTING} size="sm" />,
      expect: { 'data-size': 'sm' },
    },
    {
      // The box is the container, as the fixture is the consumer that sizes it.
      name: 'overflowing — the commands that do not fit are in the more menu',
      render: () => (
        <div className={styles.harness}>
          <Toolbar label="Formatting" items={FORMATTING} />
        </div>
      ),
    },
  ],

  /*
   * An item that does not fit is marked by the member's measure of its
   * container, which no prop reaches. Hover, focus and pressed are Button's.
   */
  requiredSelectors: ['[data-overflowed]'],
}
