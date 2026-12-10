import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import {
  createAgentBridge,
  type AgentSnapshotMember,
  type AgentStep,
} from '@polymorph/engine/agent'

import { tabStops } from './disabled'
import type { MountAdapter } from './run'

/**
 * The law for a member inside a `<form>` (`docs/consuming.md`, Forms): a member that holds a
 * value does what a native control does when its form is reset and when a `<fieldset>` around it
 * is disabled. Every web shell's `src/form.test` calls it with its mount adapter.
 *
 * A reset puts back the value the member was drawn with, in what an agent reads and in what the
 * form posts. Inside a disabled fieldset the member says it is disabled, holds no tab stop and
 * offers an agent no action, and it takes all three back when the fieldset is enabled again.
 *
 * A required field leaves a native submit to the page. `required` on a FormField, a Checkbox or a
 * Switch draws the marker and writes `aria-required`; it writes no native `required`, so the
 * browser stops no submit and shows no message of its own, and the page or its server validates
 * and gives the field its `error`.
 *
 * The law changes a value through the agent bridge, because each member's agent fence already
 * states one action that sets its value as a person's gesture does. PasswordInput and OTPInput
 * hold a secret and declare no action, so the law types into them.
 */

/** One member as the law mounts and changes it. */
interface FormField {
  /** The member. */
  readonly member: string
  /** The first words of the states fixture entry to mount: enabled, and not controlled. */
  readonly state: string
  /** The state an agent reads the value from. Without it, the law reads the field's own text. */
  readonly reads?: string
  /**
   * The step that changes the value. `pick` chooses the first option an agent may choose that
   * is not chosen already; `picks` does so for an action that takes several.
   */
  readonly step?: { action: string; value?: unknown; pick?: true; picks?: true; among?: string }
  /** Text typed into the member's field, for a member that declares no action. */
  readonly types?: string
  /** The member takes no `name`, so the law does not read what it posts. */
  readonly unnamed?: true
  /** The handler that hears a change of the value: `onChange` when absent. */
  readonly hears?: string
  /** Props the law gives the entry, and the words the law's title adds for them. */
  readonly drawn?: { readonly title: string; readonly props: Readonly<Record<string, string>> }
}

export const FORM_FIELDS: readonly FormField[] = [
  { member: 'Input', state: 'rest md', reads: 'value', step: { action: 'fill', value: 'Ada' } },
  { member: 'Textarea', state: 'rest', reads: 'value', step: { action: 'fill', value: 'Ada' } },
  { member: 'PasswordInput', state: 'rest', types: 'opensesame' },
  // A password is never written to an attribute, so the browser's reset would empty a field
  // drawn with one.
  {
    member: 'PasswordInput',
    state: 'rest',
    types: 'more',
    drawn: { title: 'drawn with a password', props: { defaultValue: 'opensesame' } },
  },
  { member: 'SearchInput', state: 'empty', reads: 'value', step: { action: 'fill', value: 'Ada' } },
  { member: 'NumberInput', state: 'rest md', reads: 'value', step: { action: 'set', value: 7 } },
  {
    member: 'PhoneInput',
    state: 'empty',
    reads: 'value',
    step: { action: 'set', value: '+14155550100' },
  },
  { member: 'OTPInput', state: 'empty', types: '12' },
  { member: 'TagInput', state: 'empty', reads: 'value', step: { action: 'add', value: 'alpha' } },
  {
    member: 'ColorInput',
    state: 'rest',
    reads: 'value',
    step: { action: 'set', value: '#ff0000' },
  },
  {
    member: 'Checkbox',
    state: 'unchecked',
    reads: 'checked',
    step: { action: 'check' },
    hears: 'onCheckedChange',
  },
  {
    member: 'Switch',
    state: 'off',
    reads: 'checked',
    step: { action: 'check' },
    hears: 'onCheckedChange',
  },
  {
    member: 'CheckboxGroup',
    state: 'none checked',
    reads: 'value',
    step: { action: 'choose', picks: true },
  },
  {
    member: 'RadioGroup',
    // A group of one choice reports a chosen value, so a reset to nothing chosen reports nothing.
    state: 'one chosen',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'Select',
    state: 'closed rest',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'MultiSelect',
    state: 'empty',
    reads: 'value',
    step: { action: 'choose', picks: true },
  },
  {
    member: 'Combobox',
    state: 'closed rest',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'TreeSelect',
    state: 'empty, with a placeholder',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'Listbox',
    state: 'one choice — an option chosen',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'TransferList',
    state: 'nothing chosen',
    reads: 'value',
    step: { action: 'add', picks: true, among: 'available' },
  },
  {
    member: 'DatePicker',
    state: 'empty',
    reads: 'value',
    step: { action: 'set', value: '2026-07-15' },
  },
  {
    member: 'MonthInput',
    state: 'empty',
    reads: 'value',
    step: { action: 'set', value: '2026-07' },
  },
  {
    member: 'TimeInput',
    state: 'empty',
    reads: 'value',
    step: { action: 'set', value: '09:30:00' },
  },
  { member: 'DurationInput', state: 'empty', reads: 'value', step: { action: 'set', value: 120 } },
  {
    member: 'Rating',
    state: 'nothing chosen yet',
    reads: 'value',
    step: { action: 'set', value: 3 },
  },
  {
    member: 'RichTextInput',
    state: 'empty',
    reads: 'value',
    step: { action: 'fill', value: 'Ada' },
  },
  { member: 'PromptInput', state: 'empty', reads: 'value', step: { action: 'fill', value: 'Ada' } },
  { member: 'Slider', state: 'rest', reads: 'value', step: { action: 'set', value: 80 } },
  {
    member: 'DateRangePicker',
    state: 'empty',
    reads: 'value',
    step: { action: 'set', value: '2026-07-01/2026-07-05' },
  },
  {
    member: 'SegmentedControl',
    state: 'three options',
    reads: 'value',
    step: { action: 'choose', pick: true },
  },
  {
    member: 'ToggleGroup',
    state: 'none pressed',
    reads: 'value',
    step: { action: 'choose', picks: true },
  },
  {
    member: 'ChoiceCard',
    state: 'single 3-up',
    reads: 'value',
    step: { action: 'choose', picks: true },
  },
  { member: 'SignaturePad', state: 'signed', reads: 'signed', step: { action: 'clear' } },
  { member: 'FileUpload', state: 'idle' },
]

/** The name the law gives each member, and reads from what the form posts. */
const NAME = 'field'

export interface FormLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  readonly adapter: MountAdapter
  /** The shell's states fixtures, for the full name of the entry a field starts from. */
  readonly galleries: readonly {
    readonly component: string
    readonly entries: readonly { readonly name: string }[]
  }[]
}

/** A member in a form of the law's own, with a fieldset between the two. */
interface Placed {
  readonly form: HTMLFormElement
  readonly fieldset: HTMLFieldSetElement
  readonly host: HTMLElement
  /** The form's reset button. */
  readonly button: HTMLButtonElement
  /** The spy in the member's change handler. */
  readonly heard: ReturnType<typeof vi.fn>
  read(): AgentSnapshotMember
  act(step: AgentStep): Promise<void>
  posted(): string[]
  leave(): void
}

/** Runs the law for one shell. Call it once, at the top level of the shell's `src/form.test`. */
export function formLaw({ shell, adapter, galleries }: FormLaw): void {
  const entryOf = (field: FormField): string => {
    const entries = galleries.find((gallery) => gallery.component === field.member)?.entries ?? []
    // The entry of that name, or the one whose name goes on past those words at a word boundary.
    const entry = entries.find(
      (candidate) =>
        candidate.name === field.state ||
        (candidate.name.startsWith(field.state) &&
          /^\W/.test(candidate.name.slice(field.state.length))),
    )
    if (entry === undefined) throw new Error(`form: ${field.member} has no entry "${field.state}"`)
    return entry.name
  }

  const place = async (field: FormField): Promise<Placed> => {
    // The member is drawn inside the form, as on a page: a machine that follows its form's reset
    // finds the form when the member mounts.
    const form = document.createElement('form')
    const fieldset = document.createElement('fieldset')
    // The button a person resets the form with. It sits outside the fieldset, so it stays enabled.
    const button = document.createElement('button')
    button.type = 'reset'
    button.textContent = 'Reset'
    form.append(fieldset, button)
    document.body.append(form)
    const heard = vi.fn()
    const mounted = await adapter.mount(field.member, {
      state: entryOf(field),
      overrides: {
        ...field.drawn?.props,
        ...(field.unnamed ? {} : { name: NAME }),
        [field.hears ?? 'onChange']: heard,
      },
      within: fieldset,
    })
    const bridge = createAgentBridge({})
    const read = (): AgentSnapshotMember => {
      const member = bridge
        .snapshot()
        .members.find((candidate) => candidate.member === field.member)
      if (member === undefined) throw new Error(`form: no ${field.member} is registered`)
      return member
    }
    await vi.waitFor(() => read())
    return {
      form,
      fieldset,
      host: mounted.root,
      button,
      heard,
      read,
      act: async (step) => {
        const { results } = await bridge.act([{ ...step, id: read().id }])
        const failed = results.find((result) => !result.ok)
        if (failed !== undefined)
          throw new Error(`form: ${field.member} ${step.action} failed: ${JSON.stringify(failed)}`)
      },
      posted: () => new FormData(form).getAll(NAME).map(String),
      leave: () => {
        bridge.dispose()
        mounted.unmount()
        form.remove()
      },
    }
  }

  /** The step that changes the member's value, with its option chosen from what an agent reads. */
  const stepOf = (field: FormField, member: AgentSnapshotMember): AgentStep => {
    const step = field.step
    if (step === undefined) throw new Error(`form: ${field.member} has no step`)
    if (step.pick !== true && step.picks !== true) return { action: step.action, value: step.value }
    const choices = (member.state[step.among ?? 'options'] ?? []) as {
      id: string
      disabled?: boolean
    }[]
    const held = member.state[field.reads ?? 'value']
    const free = choices.find(
      (choice) =>
        choice.disabled !== true &&
        choice.id !== '' &&
        (Array.isArray(held) ? !held.includes(choice.id) : held !== choice.id),
    )
    if (free === undefined) throw new Error(`form: ${field.member} offers no free option`)
    return { action: step.action, value: step.picks === true ? [free.id] : free.id }
  }

  /** The member's value: the state an agent reads, or the text of its own fields. */
  const valueOf = (field: FormField, placed: Placed): unknown =>
    field.reads === undefined
      ? [...placed.host.querySelectorAll<HTMLInputElement>('input:not([type="hidden"])')]
          .map((input) => input.value)
          .join('')
      : placed.read().state[field.reads]

  const change = async (field: FormField, placed: Placed): Promise<void> => {
    if (field.types !== undefined) {
      const input = placed.host.querySelector<HTMLInputElement>('input:not([type="hidden"])')
      if (input === null) throw new Error(`form: ${field.member} has no field to type in`)
      await userEvent.type(input, field.types)
      return
    }
    await placed.act(stepOf(field, placed.read()))
  }

  describe(`a form's reset puts back the value a member was drawn with — the ${shell} shell`, () => {
    for (const field of FORM_FIELDS) {
      if (field.step === undefined && field.types === undefined) continue
      const title =
        field.drawn === undefined ? field.member : `${field.member}, ${field.drawn.title}`
      it(title, { timeout: 60_000 }, async () => {
        const placed = await place(field)
        try {
          const first = valueOf(field, placed)
          const firstPosted = placed.posted()
          // A press and a script reach the browser's own reset in different orders: the browser
          // runs microtasks before it resets the controls for a press, and after for a script.
          const resets = [() => userEvent.click(placed.button), () => placed.form.reset()]
          // A field drawn with a value keeps it through a reset that changes nothing, and
          // reports nothing.
          if (field.drawn !== undefined) {
            for (const reset of resets) {
              await reset()
              await new Promise((settle) => setTimeout(settle, 50))
              expect(valueOf(field, placed)).toEqual(first)
              if (!field.unnamed) expect(placed.posted()).toEqual(firstPosted)
              expect(placed.heard).not.toHaveBeenCalled()
            }
          }
          for (const reset of resets) {
            await change(field, placed)
            await vi.waitFor(() => expect(valueOf(field, placed)).not.toEqual(first))
            placed.heard.mockClear()
            await reset()
            await vi.waitFor(() => expect(valueOf(field, placed)).toEqual(first))
            if (!field.unnamed) await vi.waitFor(() => expect(placed.posted()).toEqual(firstPosted))
            // The caller hears the reset as one change: a member and the machine or the member
            // it draws do not each report it.
            expect(placed.heard).toHaveBeenCalledTimes(1)
            // The fields show the first value once the browser and the framework have both
            // written, and it stays.
            await new Promise((settle) => setTimeout(settle, 50))
            expect(valueOf(field, placed)).toEqual(first)
            if (!field.unnamed) expect(placed.posted()).toEqual(firstPosted)
          }
        } finally {
          placed.leave()
        }
      })
    }
  })

  describe(`a member in a disabled fieldset is disabled — the ${shell} shell`, () => {
    for (const field of FORM_FIELDS) {
      if (field.drawn !== undefined) continue
      it(field.member, { timeout: 60_000 }, async () => {
        const placed = await place(field)
        try {
          expect(placed.read().state.disabled).toBe(false)
          placed.fieldset.disabled = true
          await vi.waitFor(() => {
            expect(placed.read().state.disabled).toBe(true)
            expect(placed.read().actions).toEqual([])
            expect(tabStops(placed.host)).toEqual([])
          })
          if (!field.unnamed) expect(placed.posted()).toEqual([])
          placed.fieldset.disabled = false
          await vi.waitFor(() => {
            expect(placed.read().state.disabled).toBe(false)
            expect(tabStops(placed.host)).not.toEqual([])
          })
        } finally {
          placed.leave()
        }
      })
    }
  })
  /** The fixture entries that show a required field, by member and the entry's first words. */
  const REQUIRED: readonly (readonly [string, string])[] = [
    ['FormField', 'required'],
    ['Checkbox', 'required'],
    ['Switch', 'required'],
  ]

  /**
   * The members a FormField tells that they are required, through `aria-required`. The law gives
   * each one the attribute as the field would, on the entry its other cases start from.
   */
  const TOLD_REQUIRED = new Set([
    'Input',
    'Textarea',
    'PasswordInput',
    'NumberInput',
    'PhoneInput',
    'OTPInput',
    'TagInput',
    'ColorInput',
    'CheckboxGroup',
    'RadioGroup',
    'Select',
    'MultiSelect',
    'Combobox',
    'TreeSelect',
    'Listbox',
    'TransferList',
    'DurationInput',
    'Rating',
    'RichTextInput',
    'Slider',
    'ChoiceCard',
  ])

  describe(`a required field leaves a native submit to the page — the ${shell} shell`, () => {
    const cases = [
      ...REQUIRED.map(([member, state]) => ({ member, state, told: false })),
      ...FORM_FIELDS.filter(
        (field) => field.drawn === undefined && TOLD_REQUIRED.has(field.member),
      ).map((field) => ({
        member: field.member,
        state: field.state,
        told: true,
      })),
    ]
    for (const { member, state, told } of cases) {
      it(told ? `${member}, told by its field` : member, { timeout: 60_000 }, async () => {
        const form = document.createElement('form')
        document.body.append(form)
        const mounted = await adapter.mount(member, {
          state: entryOf({ member, state }),
          ...(told ? { overrides: { 'aria-required': true } } : {}),
          within: form,
        })
        const submitted: Event[] = []
        form.addEventListener('submit', (event) => {
          event.preventDefault()
          submitted.push(event)
        })
        try {
          // A group takes no `aria-required`, so CheckboxGroup mirrors it as `data-required`. An
          // entry that draws its member in a FormField of its own takes the requirement from
          // that field, which is not required, so only the native attribute is read there.
          const fielded = mounted.root.querySelector('[data-member="form-field"]') !== null
          if (!told || !fielded) {
            await vi.waitFor(() =>
              expect(
                mounted.root.querySelector('[aria-required="true"], [data-required]'),
              ).not.toBeNull(),
            )
          }
          // A native control with `required` is what the browser validates. An element's own
          // `required` attribute is the page's markup for the prop.
          expect(mounted.root.querySelector(':is(input, select, textarea)[required]')).toBeNull()
          expect(form.checkValidity()).toBe(true)
          form.requestSubmit()
          expect(submitted).toHaveLength(1)
        } finally {
          mounted.unmount()
          form.remove()
        }
      })
    }
  })
}
