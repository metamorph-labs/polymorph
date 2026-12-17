import { cond, describeMember, el, flag, identity, lit, member, run, text, when } from '../dsl'

const VALUE = 'pnpm add @polymorph/react-ui'

/**
 * CopyButton (`design/components/copy-button.md`): a Button preset that writes
 * a value to the clipboard and confirms it. Zag's clipboard machine is not
 * used: it shows its copied state whether or not the write succeeded, and the
 * confirmation must follow a successful write only. The write is the engine's
 * `copyText`, which ends a page with no clipboard (not a secure context) and a
 * refused write the same way: nothing throws, nothing changes, and a warning
 * names the reason in development.
 *
 * The confirmation reverts after the feedback time, the same two seconds as
 * CodeBlock's; a copy during the confirmation restarts the wait, because each
 * successful write counts once and the timer follows the count.
 *
 * `showLabel` draws the label as words after the glyph, and `copiedLabel` in
 * their place while the confirmation shows: both in one cell, the inactive one
 * hidden by the recipe, so the button keeps one width.
 */
export default describeMember({
  member: 'CopyButton',
  dir: 'controls',
  recipe: 'controls/copy-button',
  defaults: { size: lit('md'), disabled: 'false', showLabel: 'false' },
  state: { copied: 'false', copies: '0' },
  derived: {
    copy: "() => void copyText(value, 'CopyButton').then((written) => { if (written) { copied = true; copies += 1 } })",
  },
  effects: [
    { watch: 'copies', mount: false, delay: '2000', run: 'copied = false' },
    // Without `showLabel` the glyph is the only thing drawn, so the label shows as a name tip on
    // hover and keyboard focus, as on an icon-only Button (`nameTip`). Not while the confirmation
    // shows: a tip that named the copy beside the confirming glyph would say two things at once.
    {
      watch: '[disabled, copied, showLabel, label]',
      run: 'nameTip(control, disabled || copied || showLabel ? undefined : label, styles.tip)',
      release: 'ran()',
    },
  ],
  template: [
    el(
      'button',
      {
        class: ['button'],
        ref: 'control',
        attrs: {
          type: lit('button'),
          disabled: 'disabled',
          // The name never changes; the confirmation is announced by the status below.
          'aria-label': 'label',
          // An outside label, as a SettingsRow's, describes the button and never renames it.
          'aria-describedby':
            "[ariaLabelledby, ariaDescribedby].filter(Boolean).join(' ') || undefined",
          'data-variant': lit('ghost'),
          'data-tone': lit('neutral'),
          'data-size': 'size',
          'data-disabled': flag('disabled'),
          'data-icon-only': when('!showLabel', lit('')),
          'data-state': when('copied', lit('copied')),
          ...identity('CopyButton'),
        },
        on: { click: run('copy()') },
      },
      [
        // Both glyphs stay mounted in one cell, so the confirmation fades out.
        el('span', { class: ['glyphs'], attrs: { 'aria-hidden': lit('true') } }, [
          el('span', { class: ['copyGlyph'] }, [
            member('Icon', { name: lit('copy'), size: 'size' }),
          ]),
          el('span', { class: ['confirmGlyph'] }, [
            member('Icon', { name: lit('confirm'), size: 'size' }),
          ]),
        ]),
        // The words, drawn for the eye: the label names the button in the same words.
        cond('showLabel', [
          el('span', { class: ['words'], attrs: { 'aria-hidden': lit('true') } }, [
            el('span', { class: ['restWords'] }, [text('label')]),
            el('span', { class: ['copiedWords'] }, [text('copiedLabel')]),
          ]),
        ]),
      ],
    ),
    // Rendered empty from the start, so the region exists before its first announcement.
    el('span', { class: ['status'], attrs: { role: lit('status') } }, [
      text("copied ? copiedLabel : ''"),
    ]),
  ],
  states: [
    {
      name: 'rest',
      props: { value: VALUE, label: 'Copy install command', copiedLabel: 'Copied' },
      expect: { 'aria-label': 'Copy install command', 'data-state': null },
    },
    {
      name: 'sm',
      props: { value: VALUE, label: 'Copy install command', copiedLabel: 'Copied', size: 'sm' },
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'disabled',
      props: { value: VALUE, label: 'Copy install command', copiedLabel: 'Copied', disabled: true },
      expect: { 'data-disabled': '' },
    },
    {
      name: 'labelled — the words beside the glyph',
      props: {
        value: 'Set up a new project with the polymorph CLI and explain each step.',
        label: 'Copy prompt',
        copiedLabel: 'Copied',
        showLabel: true,
      },
      expect: { 'aria-label': 'Copy prompt', 'data-icon-only': null },
    },
  ],
})
