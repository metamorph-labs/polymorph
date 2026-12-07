import { cond, describeMember, each, el, identity, js, lit, run, text } from '../dsl'

/** A product's short list: one group, so no row of categories. */
const QUICK = [
  {
    id: 'quick',
    label: 'Quick reactions',
    emojis: ['👍', '❤️', '😂', '🎉', '😮', '😢', '🙏', '👀'],
  },
]

/** A product's own groups. */
const GROUPS = [
  { id: 'status', label: 'Status', emojis: ['✅', '🚧', '⏳', '❌', '🔥', '🚀'] },
  {
    id: 'feelings',
    label: 'Feelings',
    emojis: ['👍', '👎', '❤️', '😂', '😮', '😢', '🙏', '👀', '💯'],
  },
]

/** German words. */
const GERMAN = {
  categories: 'Emoji-Kategorien',
  smileys: 'Smileys und Emotionen',
  people: 'Menschen und Körper',
  animals: 'Tiere und Natur',
  food: 'Essen und Trinken',
  travel: 'Reisen und Orte',
  activities: 'Aktivitäten',
  objects: 'Objekte',
  symbols: 'Symbole und Flaggen',
}

const noop = js('() => undefined')

/**
 * EmojiPicker (`design/components/emoji-picker.md`): a grid of emoji in
 * categories, for answering with one.
 *
 * The categories come from the engine's `emojiPickerModel`: the built-in
 * table named by `messages`, or the caller's. A row of tabs shows one
 * category at a time, and the grid draws it in rows of eight. The keys come
 * from `roveEmojiTabs` and `roveEmojiGrid`, which move focus by the
 * document's direction and report where it went. No machine fits: Zag's tabs
 * draw panels the picker does not have, and no Zag machine is a grid of
 * buttons. The member holds the category shown and the grid's tab stop.
 */
export default describeMember({
  member: 'EmojiPicker',
  dir: 'controls',
  recipe: 'controls/emoji-picker',
  types: {
    // One group of emoji the picker offers: a stable id, its name, and its emoji in order.
    EmojiCategory: '{ id: string; label: string; emojis: readonly string[] }',
    // The words the picker writes itself. Pass every key or none.
    EmojiPickerMessages:
      '{ categories: string; smileys: string; people: string; animals: string; food: string; travel: string; activities: string; objects: string; symbols: string }',
  },
  // The category shown, and the emoji of its grid that is the grid's one tab stop.
  state: { shown: '0', stop: '0' },
  derived: {
    model: 'emojiPickerModel(categories, messages)',
    words: 'emojiPickerWords(messages)',
    at: 'Math.min(shown, Math.max(0, model.length - 1))',
    tabbed: 'model.length > 1',
    title: "model[at]?.label ?? ''",
    rows: 'emojiRows(model[at]?.emojis ?? [])',
    tabStop: 'Math.min(stop, Math.max(0, (model[at]?.emojis.length ?? 0) - 1))',
    panelId: "uid + '-panel'",
    titleId: "uid + '-title'",
    tabId: "(index: number) => uid + '-tab-' + index",
    // A tab shows its category and the grid starts again from its first emoji.
    choose: '(index: number) => ((shown = index), (stop = 0))',
    moveStop: '(index: number) => (stop = index)',
    // A press keeps the emoji as the tab stop and reports it.
    pick: "(emoji: string, index: number) => ((stop = index), emit('select', emoji))",
  },
  // The spec's `agent` fence. An agent chooses an emoji as a press on it does, and only one the
  // picker offers.
  agent: {
    on: 'root',
    state: { category: 'title' },
    actions: {
      choose: {
        argument: 'text',
        run: `(() => {
          if (!offersEmoji(categories, value)) {
            throw new Error(\`"\${value}" is not an emoji the picker offers.\`)
          }
          emit('select', value)
        })()`,
      },
    },
  },
  template: cond('model.length > 0', [
    el(
      'div',
      {
        part: 'root',
        ref: 'root',
        class: ['root'],
        attrs: { role: lit('group'), 'aria-label': 'label', ...identity('EmojiPicker') },
      },
      [
        cond('tabbed', [
          el(
            'div',
            {
              part: 'tabs',
              class: ['tabs'],
              attrs: {
                role: lit('tablist'),
                'aria-label': 'words.categories',
                'data-emoji-picker-part': lit('tabs'),
              },
            },
            [
              each(
                'model',
                'category',
                'category.id',
                [
                  el(
                    'button',
                    {
                      part: 'tab',
                      class: ['tab'],
                      attrs: {
                        id: 'tabId(index)',
                        type: lit('button'),
                        role: lit('tab'),
                        'aria-selected': 'index === at',
                        'aria-controls': 'panelId',
                        'aria-label': 'category.label',
                        tabindex: 'index === at ? 0 : -1',
                        'data-emoji-picker-part': lit('tab'),
                      },
                      on: {
                        click: run('choose(index)'),
                        keydown: run('roveEmojiTabs($event, choose)'),
                      },
                    },
                    [text('category.glyph')],
                  ),
                ],
                'index',
              ),
            ],
          ),
        ]),
        el(
          'div',
          {
            part: 'panel',
            class: ['panel'],
            attrs: {
              id: 'panelId',
              role: "tabbed ? 'tabpanel' : undefined",
              'aria-labelledby': 'tabbed ? tabId(at) : undefined',
            },
          },
          [
            el(
              'div',
              {
                part: 'title',
                class: ['title'],
                attrs: { id: 'titleId', 'data-emoji-picker-part': lit('title') },
              },
              [text('title')],
            ),
            el(
              'div',
              {
                part: 'grid',
                class: ['grid'],
                attrs: {
                  role: lit('grid'),
                  'aria-labelledby': 'titleId',
                  'data-emoji-picker-part': lit('grid'),
                },
              },
              [
                each('rows', 'row', 'row.key', [
                  el('div', { part: 'row', class: ['row'], attrs: { role: lit('row') } }, [
                    each(
                      'row.emojis',
                      'emoji',
                      'emoji',
                      [
                        el(
                          'span',
                          { part: 'cell', class: ['cell'], attrs: { role: lit('gridcell') } },
                          [
                            el(
                              'button',
                              {
                                part: 'emoji',
                                class: ['emoji'],
                                attrs: {
                                  type: lit('button'),
                                  tabindex: 'row.key + column === tabStop ? 0 : -1',
                                  'data-emoji-picker-part': lit('emoji'),
                                },
                                on: {
                                  click: run('pick(emoji, row.key + column)'),
                                  keydown: run('roveEmojiGrid($event, moveStop)'),
                                },
                              },
                              [text('emoji')],
                            ),
                          ],
                        ),
                      ],
                      'column',
                    ),
                  ]),
                ]),
              ],
            ),
          ],
        ),
      ],
    ),
  ]),
  states: [
    {
      name: 'every emoji — the built-in table in eight categories',
      props: { label: 'Choose an emoji', onSelect: noop },
      expect: { role: 'group' },
    },
    {
      name: "a product's short list — one group, no categories",
      props: { label: 'Choose a reaction', categories: QUICK, onSelect: noop },
    },
    {
      name: "a product's own groups",
      props: { label: 'Choose a status', categories: GROUPS, onSelect: noop },
    },
    {
      name: 'messages — the words in German',
      props: { label: 'Emoji auswählen', messages: GERMAN, onSelect: noop },
    },
    {
      name: 'empty — no emoji to offer',
      props: { label: 'Choose an emoji', categories: [], onSelect: noop },
      rendersNothing: true,
    },
  ],
})
