import {
  cond,
  describeMember,
  each,
  el,
  flag,
  fx,
  identity,
  js,
  lit,
  member,
  run,
  text,
  type Node,
} from '../dsl'

/** Three reactions, the first the person's own. */
const MESSAGE = [
  { emoji: '👍', count: 3, reacted: true },
  { emoji: '🎉', count: 1 },
  { emoji: '👀', count: 2 },
]

/** The same, with who reacted, for the pills' tips. */
const NAMED = [
  { emoji: '👍', count: 3, reacted: true, names: ['You', 'Ana Ruiz', 'Ben Okafor'] },
  { emoji: '🎉', count: 7, names: ['Ana Ruiz', 'Chen Wei'] },
]

/** Many reactions, with counts of one to four digits, which wrap at a phone's width. */
const MANY = [
  { emoji: '👍', count: 1204, reacted: true },
  { emoji: '❤️', count: 128 },
  { emoji: '😂', count: 42 },
  { emoji: '🎉', count: 12, reacted: true },
  { emoji: '😮', count: 9 },
  { emoji: '😢', count: 3 },
  { emoji: '🙏', count: 2 },
  { emoji: '👀', count: 1 },
  { emoji: '🚀', count: 1 },
  { emoji: '💯', count: 1 },
]

/** German words, with the picker's. */
const GERMAN = js(
  "({ categories: 'Emoji-Kategorien', smileys: 'Smileys und Emotionen', people: 'Menschen und Körper', animals: 'Tiere und Natur', food: 'Essen und Trinken', travel: 'Reisen und Orte', activities: 'Aktivitäten', objects: 'Objekte', symbols: 'Symbole und Flaggen', reaction: (emoji: string, count: number, reacted: boolean) => reacted ? `${count} ${count === 1 ? 'Person hat' : 'Personen haben'} mit ${emoji} reagiert, auch du` : `${count} ${count === 1 ? 'Person hat' : 'Personen haben'} mit ${emoji} reagiert`, names: (names: readonly string[], count: number) => count > names.length ? `${names.join(', ')} und ${count - names.length} weitere` : names.join(', '), add: 'Reaktion hinzufügen' })",
)

const noop = js('() => undefined')

/** A pill's face: the emoji and its count, which the pill's name says in a sentence. */
const face: Node[] = [
  el('span', { class: ['emoji'] }, [text('pill.emoji')]),
  el('span', { class: ['count'] }, [text('pill.count')]),
]

/** A pill that takes a press: a toggle button named by its sentence. */
const button: Node = el(
  'button',
  {
    part: 'pill',
    class: ['pill'],
    attrs: {
      type: lit('button'),
      'aria-pressed': 'pill.reacted',
      'aria-label': 'pill.name',
      disabled: 'disabled',
      'data-reacted': flag('pill.reacted'),
      'data-reactions-part': lit('pill'),
    },
    on: { click: run("emit('toggle', pill.emoji)") },
  },
  face,
)

/**
 * Reactions (`design/components/reactions.md`): the row of reactions under a
 * message or a comment, and the button that adds one.
 *
 * The pills and their sentences come from the engine's `reactionPills`. Each
 * pill is the member's own toggle button, which reports its emoji; the app
 * keeps the counts. The add button is a Button that opens an EmojiPicker in a
 * Popover the member holds open; a choice closes it and reports the emoji
 * unless the person already reacted with it (`reactionAdds`). No machine fits:
 * the pills are plain toggle buttons. Without a `toggle` listener the row is
 * shown: each pill is an image named by its sentence, and there is no add
 * button.
 */
export default describeMember({
  member: 'Reactions',
  dir: 'controls',
  recipe: 'controls/reactions',
  types: {
    // One reaction: an emoji, how many reacted with it, and whether the person did.
    Reaction: '{ emoji: string; count: number; reacted?: boolean; names?: readonly string[] }',
    // The words the row writes itself, with the picker's. Pass every key or none.
    ReactionsMessages:
      'EmojiPickerMessages & { reaction: (emoji: string, count: number, reacted: boolean) => string; names: (names: readonly string[], count: number) => string; add: string }',
  },
  uses: ['EmojiPickerMessages'],
  defaults: { disabled: 'false' },
  // Whether the add button's picker is open.
  state: { open: 'false' },
  derived: {
    pills: 'reactionPills(reactions, messages)',
    words: 'reactionsWords(messages)',
    interactive: 'listening.toggle === true',
    // A choice closes the picker, and adds a reaction and never takes one away.
    chosen:
      "(emoji: string) => ((open = false), reactionAdds(reactions, emoji) && emit('toggle', emoji))",
  },
  // The picker's Popover is a part of this member: it reads the holder this member lends it,
  // registers nothing, and hands back its panel.
  lends: true,
  // The spec's `agent` fence. The row registers its own handle and withholds what it draws: the
  // add Button, and the picker's Popover and EmojiPicker, whose panel portals out of the row. An
  // agent toggles an emoji as a pill's press or a choice in the picker does.
  agent: {
    on: 'root',
    state: {
      reactions:
        'pills.map((pill) => ({ emoji: pill.emoji, count: pill.count, reacted: pill.reacted }))',
      disabled: 'disabled',
    },
    actions: {
      toggle: {
        argument: 'text',
        run: `(() => {
          checkAgentReaction(reactions, value, listening.toggle === true)
          emit('toggle', value)
        })()`,
      },
    },
    withholds: '[root, borrowed.element?.()]',
  },
  template: cond('pills.length > 0 || interactive', [
    el(
      'div',
      {
        part: 'root',
        ref: 'root',
        class: ['root'],
        attrs: {
          role: lit('group'),
          'aria-label': 'label',
          'data-disabled': flag('disabled'),
          ...identity('Reactions'),
        },
      },
      [
        each('pills', 'pill', 'pill.emoji', [
          cond(
            '!interactive',
            [
              // Shown: one image named by the sentence, as a shown Rating is.
              el(
                'span',
                {
                  part: 'pill',
                  class: ['pill'],
                  attrs: {
                    role: lit('img'),
                    'aria-label': 'pill.name',
                    'data-reacted': flag('pill.reacted'),
                    'data-reactions-part': lit('pill'),
                  },
                },
                face,
              ),
            ],
            // A disabled control takes no focus, so a tip on it could never be read.
            'pill.tip !== undefined && !disabled',
            [member('Tooltip', { content: "pill.tip ?? ''" }, { slots: { default: [button] } })],
            [button],
          ),
        ]),
        cond('interactive', [
          member(
            'Popover',
            { label: 'words.add', open: 'open' },
            {
              on: { openChange: run('open = $event') },
              slots: {
                trigger: [
                  member('Button', {
                    variant: lit('ghost'),
                    tone: lit('neutral'),
                    size: lit('sm'),
                    iconOnly: 'true',
                    icon: lit('add'),
                    label: 'words.add',
                    disabled: 'disabled',
                  }),
                ],
                default: [
                  member(
                    'EmojiPicker',
                    { label: 'words.add', messages: 'messages' },
                    { on: { select: run('chosen($event)') } },
                  ),
                ],
              },
            },
          ),
        ]),
      ],
    ),
  ]),
  states: [
    {
      name: "a message's reactions — the first the reader's own",
      props: { label: 'Reactions', reactions: MESSAGE, onToggle: noop },
      expect: { role: 'group' },
    },
    {
      name: 'who reacted — names in a tip',
      props: { label: 'Reactions', reactions: NAMED, onToggle: noop },
    },
    {
      name: 'many — the row wraps',
      props: { label: 'Reactions', reactions: MANY, onToggle: noop },
    },
    {
      name: 'none yet — the add button alone',
      props: { label: 'Reactions', reactions: [], onToggle: noop },
    },
    {
      name: 'read-only — shown, with no way to react',
      props: { label: 'Reactions', reactions: MESSAGE },
    },
    {
      name: 'disabled',
      props: { label: 'Reactions', reactions: MESSAGE, onToggle: noop, disabled: true },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'under a comment',
      many: {
        within: { member: 'CommentThread', props: { label: 'Comments' } },
        each: [],
        also: [
          fx(
            'CommentThreadComment',
            { author: 'Ana Ruiz' },
            {
              time: ['2 hours ago'],
              default: [
                fx('Text', {}, { default: ['The release notes are ready for a last read.'] }),
                fx('Reactions', { label: 'Reactions', reactions: MESSAGE, onToggle: noop }),
              ],
            },
          ),
        ],
      },
    },
    {
      name: 'messages — the words in German',
      props: { label: 'Reaktionen', reactions: MESSAGE, onToggle: noop, messages: GERMAN },
    },
    {
      name: 'nothing to show — read-only and empty',
      props: { label: 'Reactions', reactions: [] },
      rendersNothing: true,
    },
  ],
})
