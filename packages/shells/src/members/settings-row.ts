import { cond, describeMember, el, fx, identity, member, slot, text } from '../dsl'

const THEMES = [
  { value: 'pastel', label: 'pastel' },
  { value: 'terminal', label: 'terminal' },
]

const row = (label: string, control: ReturnType<typeof fx>, description?: string) => ({
  props: { label, ...(description === undefined ? {} : { description }) },
  slots: { control: [control] },
})

/**
 * SettingsRow (`design/components/settings-row.md`): a label and a
 * description beside one control, and `SettingsRow.Group`, a titled card of
 * rows. The label is a span, not a `<label>`, because a Switch or a Select is
 * not always labelable: the row hands its control `aria-labelledby` (and
 * `aria-describedby` when it has a description), as React's `cloneElement`
 * does, so every row uses one mechanism.
 *
 * The Group's props are the registry's, listed under SettingsRow as
 * `Group.title` and `Group.children`.
 */
export default describeMember({
  member: 'SettingsRow',
  dir: 'structure',
  recipe: 'structure/settings-row',
  uses: ['SettingsRowGroupProps'],
  types: {
    SettingsGroupProps: 'SettingsRowGroupProps',
  },
  derived: { labelId: '`${uid}-label`', descriptionId: '`${uid}-description`' },
  template: el('div', { class: ['row'], attrs: { ...identity('SettingsRow') } }, [
    el('div', { class: ['text'] }, [
      el('span', { class: ['label'], attrs: { id: 'labelId' } }, [text('label')]),
      cond('description !== undefined', [
        el('span', { class: ['description'], attrs: { id: 'descriptionId' } }, [
          text('description'),
        ]),
      ]),
    ]),
    el('div', { class: ['control'] }, [
      slot('control', {
        pass: {
          'aria-labelledby': 'labelId',
          'aria-describedby': 'description === undefined ? undefined : descriptionId',
        },
      }),
    ]),
  ]),
  parts: [
    {
      name: 'Group',
      public: true,
      purpose: 'a titled card of settings rows',
      // A real `h2`: the settings page's outline sets the level, and a styled span
      // would leave the page with one heading and unlabelled boxes.
      template: el('section', { class: ['group'] }, [
        el('h2', { class: ['groupTitle'] }, [text('title')]),
        member('Card', {}, { slots: { default: [el('div', { class: ['rows'] }, [slot()])] } }),
      ]),
    },
  ],
  states: [
    {
      name: 'a group of three, one control each',
      many: {
        within: { member: 'SettingsRowGroup', props: { title: 'Notifications' } },
        each: [
          row(
            'Daily digest',
            fx('Switch', { defaultChecked: true }),
            'One summary each morning instead of a notification per reply.',
          ),
          row(
            'Theme',
            fx('Select', { options: THEMES, defaultValue: 'pastel' }),
            'Palette, type and shape, as one decision.',
          ),
          row(
            'Export your data',
            fx('Button', {
              variant: 'outline',
              tone: 'neutral',
              size: 'sm',
              label: 'Request export',
            }),
            'A zip of every ticket you can see, emailed to you.',
          ),
        ],
      },
    },
    {
      // A control that shows its own words keeps them as its name, and the row's label describes
      // it; an icon-only Button shows none, so the row's label names it.
      name: 'controls that show their own words, and an icon-only Button',
      many: {
        within: { member: 'SettingsRowGroup', props: { title: 'Account' } },
        each: [
          row(
            'Signed in as Ada Lovelace',
            fx('Button', { variant: 'outline', tone: 'neutral', size: 'sm', label: 'Sign out' }),
          ),
          row(
            'Billing',
            fx(
              'Link',
              {
                variant: 'button',
                buttonVariant: 'outline',
                tone: 'neutral',
                size: 'sm',
                href: '#billing',
              },
              { default: ['Manage billing'] },
            ),
            'Invoices and the card on file.',
          ),
          row('Weekly summary', fx('Checkbox', { label: 'Email it to me' })),
          row('Desktop alerts', fx('Switch', { label: 'While I am away' })),
          row(
            'Display name',
            fx('Button', {
              variant: 'ghost',
              tone: 'neutral',
              size: 'sm',
              iconOnly: true,
              icon: 'edit',
              label: 'Edit',
            }),
          ),
        ],
      },
    },
    {
      // A Button preset carries a required name of its own, drawn or shown in its name tip, and
      // keeps it; the row's label describes it.
      name: 'Button presets, which keep their own names',
      many: {
        within: { member: 'SettingsRowGroup', props: { title: 'Account' } },
        each: [
          row(
            'Connected accounts',
            fx('ProviderButton', { provider: 'google', size: 'sm', label: 'Connect Google' }),
            'Sign in without a password.',
          ),
          row(
            'Your data',
            fx('SplitButton', {
              variant: 'outline',
              tone: 'neutral',
              size: 'sm',
              label: 'Export as CSV',
              menuLabel: 'More export formats',
              entries: [{ label: 'Export as JSON', onSelect: { js: '() => {}' } }],
            }),
            'A file of every ticket you can see.',
          ),
          row(
            'Workspace ID',
            fx('CopyButton', {
              size: 'sm',
              value: 'ws_4f9a2c',
              label: 'Copy workspace ID',
              copiedLabel: 'Copied',
            }),
          ),
          row(
            'Profile picture',
            fx('AvatarButton', { size: 'sm', name: 'Ada Lovelace', label: 'Change picture' }),
          ),
        ],
      },
    },
    {
      name: 'a row that needs no explanation',
      many: {
        within: { member: 'SettingsRowGroup', props: { title: 'Appearance' } },
        each: [row('Reduce motion', fx('Switch'))],
      },
    },
    {
      name: 'two groups, which is what a settings page looks like',
      many: {
        within: { member: 'Stack', props: { gap: 6 } },
        each: [],
        also: [
          fx(
            'SettingsRowGroup',
            { title: 'Notifications' },
            {
              default: [
                fx(
                  'SettingsRow',
                  { label: 'Daily digest' },
                  { control: [fx('Switch', { defaultChecked: true })] },
                ),
                fx('SettingsRow', { label: 'Mentions' }, { control: [fx('Switch')] }),
              ],
            },
          ),
          fx(
            'SettingsRowGroup',
            { title: 'Appearance' },
            {
              default: [
                fx(
                  'SettingsRow',
                  { label: 'Theme', description: 'Applies everywhere, immediately.' },
                  { control: [fx('Select', { options: THEMES, defaultValue: 'terminal' })] },
                ),
              ],
            },
          ),
        ],
      },
    },
  ],
})
