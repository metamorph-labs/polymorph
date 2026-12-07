import { describeMember, el, identity, text } from '../dsl'

/**
 * EmojiPicker (`design/components/emoji-picker.md`): DECIDE: the spec's opening sentence.
 *
 * DECIDE: the template. It renders the DOM the React member renders, part for
 * part and class for class, because every framework's member is held to the
 * React member's markup, states and contract (`docs/shells.md`). This stub
 * matches the stub component. When every framework map marks EmojiPicker absent,
 * delete this file: a member is native in a framework exactly when it has a
 * description.
 */
export default describeMember({
  member: 'EmojiPicker',
  dir: 'controls',
  recipe: 'controls/emoji-picker',
  template: el('div', { class: ['root'], attrs: { ...identity('EmojiPicker') } }, [text('label')]),
  // DECIDE: one entry per entry of the React states fixture, by the same name.
  states: [{ name: 'default', props: { label: 'EmojiPicker' } }],
})
