import { describeMember, el, fx, identity, slot } from '../dsl'

/**
 * AutoHeight (`design/components/auto-height.md`): a wrapper that eases from its old height to
 * its new one when its content changes for a reason the product names in `when`.
 *
 * The measuring and the animation are the engine's `followHeight`, which the effect calls after
 * the update that changed `when`, and once on mount, where it records `when` and moves nothing.
 */
export default describeMember({
  member: 'AutoHeight',
  dir: 'layout',
  recipe: 'layout/auto-height',
  template: el('div', { class: ['root'], ref: 'root', attrs: { ...identity('AutoHeight') } }, [
    slot(),
  ]),
  effects: [{ watch: 'when', run: 'followHeight(root, when)', release: 'ran()' }],
  states: [
    {
      name: 'at rest — the content at its natural height',
      props: { when: 'summary' },
      slots: {
        default: [
          fx('Text', {}, {
            default: [
              'Three tickets are waiting for a reply. The oldest arrived yesterday afternoon.',
            ],
          }),
        ],
      },
    },
    {
      name: 'a field and its error — the error is the reason',
      props: { when: 'invalid' },
      slots: {
        default: [
          fx(
            'FormField',
            { label: 'Work email', error: 'Enter a work email address.' },
            { default: [fx('Input', { defaultValue: 'marta@' })] },
          ),
        ],
      },
    },
  ],
})
