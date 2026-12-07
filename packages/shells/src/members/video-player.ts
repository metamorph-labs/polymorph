import { describeMember, el, identity, text } from '../dsl'

/**
 * VideoPlayer (`design/components/video-player.md`): DECIDE: the spec's opening sentence.
 *
 * DECIDE: the template. It renders the DOM the React member renders, part for
 * part and class for class, because every framework's member is held to the
 * React member's markup, states and contract (`docs/shells.md`). This stub
 * matches the stub component. When every framework map marks VideoPlayer absent,
 * delete this file: a member is native in a framework exactly when it has a
 * description.
 */
export default describeMember({
  member: 'VideoPlayer',
  dir: 'structure',
  recipe: 'structure/video-player',
  template: el('div', { class: ['root'], attrs: { ...identity('VideoPlayer') } }, [text('label')]),
  // DECIDE: one entry per entry of the React states fixture, by the same name.
  states: [{ name: 'default', props: { label: 'VideoPlayer' } }],
})
