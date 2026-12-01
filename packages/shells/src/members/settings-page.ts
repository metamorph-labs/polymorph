import { describeMember, el, fx, identity, js, slot } from '../dsl'
import { pageHeader } from '../page'

const THEMES = [
  { value: 'pastel', label: 'pastel' },
  { value: 'terminal', label: 'terminal' },
]

/**
 * SettingsPage (`design/archetypes/settings-page.md`): a page header over the
 * app's `SettingsRow.Group`s. The page owns the `h1` (PageHeader's) and the
 * spacing between groups; the groups are its children.
 */
export default describeMember({
  member: 'SettingsPage',
  dir: 'archetypes',
  recipe: 'archetypes/settings-page',
  template: el('div', { class: ['page'], attrs: { ...identity('SettingsPage') } }, [
    // The way back when the caller handles `back`.
    pageHeader({ actions: false }),
    slot(),
  ]),
  states: [
    {
      name: 'two groups, which is what a settings screen looks like',
      props: {
        title: 'Settings',
        description: 'Appearance applies to every screen the moment it changes.',
      },
      slots: {
        default: [
          fx(
            'SettingsRowGroup',
            { title: 'Appearance' },
            {
              default: [
                fx(
                  'SettingsRow',
                  { label: 'Theme', description: 'Palette, type and shape, as one decision.' },
                  { control: [fx('Select', { options: THEMES, defaultValue: 'pastel' })] },
                ),
                fx('SettingsRow', { label: 'Reduce motion' }, { control: [fx('Switch')] }),
              ],
            },
          ),
          fx(
            'SettingsRowGroup',
            { title: 'Notifications' },
            {
              default: [
                fx(
                  'SettingsRow',
                  {
                    label: 'Daily digest',
                    description: 'One summary each morning instead of a notification per reply.',
                  },
                  { control: [fx('Switch', { defaultChecked: true })] },
                ),
              ],
            },
          ),
        ],
      },
    },
    {
      name: 'a header with no description',
      props: { title: 'Settings' },
      slots: {
        default: [
          fx(
            'SettingsRowGroup',
            { title: 'Appearance' },
            {
              default: [fx('SettingsRow', { label: 'Reduce motion' }, { control: [fx('Switch')] })],
            },
          ),
        ],
      },
    },
    {
      name: 'one group, the least a settings screen can be',
      props: { title: 'Account' },
      slots: {
        default: [
          fx(
            'SettingsRowGroup',
            { title: 'Security' },
            {
              default: [
                fx(
                  'SettingsRow',
                  {
                    label: 'Two-factor authentication',
                    description: 'Required for everyone on your plan.',
                  },
                  { control: [fx('Switch', { defaultChecked: true, disabled: true })] },
                ),
              ],
            },
          ),
        ],
      },
    },
    {
      name: 'a way back — the back above the title, before the h1',
      props: { title: 'Notifications', backLabel: 'Back to settings', onBack: js('() => {}') },
      slots: {
        default: [
          fx(
            'SettingsRowGroup',
            { title: 'Email' },
            {
              default: [
                fx(
                  'SettingsRow',
                  { label: 'Daily digest' },
                  { control: [fx('Switch', { defaultChecked: true })] },
                ),
              ],
            },
          ),
        ],
      },
    },
  ],
})
