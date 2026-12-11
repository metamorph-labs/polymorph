import { userEvent } from 'vitest/browser'
import { describe, expect, it } from 'vitest'

import { holdsSecret } from '@polymorph/engine'
import { readAgent } from '@polymorph/registry/agent'
import { specOfMember } from '@polymorph/registry/behaviour'

import type { MountAdapter } from './run'

/**
 * The law that no secret is written to the document's markup (`design/components/input.md`,
 * `otp-input.md`, `password-input.md`): over every entry of every states fixture a shell ships,
 * a field that holds a secret never has its value in the document's `outerHTML`, as drawn, after
 * a person types into it, and after its form resets.
 *
 * A field holds a secret when it is a password field, when its `autocomplete` names a password, a
 * one-time code or a card number (`holdsSecret` in `@polymorph/engine`), and when it is a field of
 * a member whose spec's agent fence marks a state `secret`. The specs are read, so a new secret
 * member is held from the commit that declares its fence, with no list to add it to.
 *
 * React copies a controlled `<input value>` and a `defaultValue` into the `value` attribute, and
 * a form's reset can write a field's value as its default. Session-replay tools, error reports
 * and saved copies of a page record the markup, and they mask a password field's value but not
 * an attribute's. A contract statement reads one member in one state, and this is a rule about
 * every field in every state, so it is a law over the fixtures (`docs/conformance.md`).
 *
 * Each entry is mounted inside a `<form>` through the shell's own adapter. The attributes a page's
 * author writes on a `poly-*` element are left out of the markup the law reads. A drawn value of six
 * characters or more is looked for as it is: a shorter one, such as a partial code, can occur in
 * the markup by chance. A typed value is the law's probe, cut to what the field keeps, and it is
 * looked for beyond the times it occurred before it was typed. `conformanceLaw` calls it for every
 * generated shell, and the React shell's law calls it beside its contract statements.
 */

/** What the law types: letters and digits, so a field that keeps digits alone keeps some. */
export const SECRET_PROBE = 'Qz9071538246'

/** The shortest drawn value the law looks for in the markup. */
const DRAWN_LEAST = 6

/** The shortest value a typed field must keep, so the law knows typing reached it. */
const TYPED_LEAST = 4

/** A states fixture as the law reads it: the member and its entries' names. */
export interface SecretLawGallery {
  readonly component: string
  readonly entries: readonly { readonly name: string }[]
}

export interface SecretLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
  /** Every states fixture the shell ships (its `galleries.ts`). */
  readonly galleries: readonly SecretLawGallery[]
  /** The specs, by path, as `conformanceLaw` takes them. */
  readonly specs: Readonly<Record<string, string>>
}

/** Whether a member's spec has an agent fence that marks a state `secret`. */
export function keepsSecret(member: string, specs: Readonly<Record<string, string>>): boolean {
  const spec = specOfMember(member, specs)
  if (spec === undefined) return false
  const { statements } = readAgent(specs[spec] as string, spec)
  return statements.some((statement) => statement.kind === 'state' && statement.secret)
}

/** How many times `value` occurs in `text`. */
export function occurrences(text: string, value: string): number {
  if (value === '') return 0
  let count = 0
  for (let at = text.indexOf(value); at !== -1; at = text.indexOf(value, at + value.length)) {
    count += 1
  }
  return count
}

/** An element's opening tag as the serialiser writes it, which quotes every value with `"`. */
const ELEMENT_TAG = /<(poly-[a-z0-9-]+)(?:\s+[^\s=>]+(?:="[^"]*")?)*\s*>/g

/**
 * The document's markup, with the attributes of each `poly-*` element left out: a page's author
 * writes those (`<poly-otp-input default-value>`), and the member draws inside the element.
 */
export const markup = (): string =>
  document.documentElement.outerHTML.replace(ELEMENT_TAG, (_, name: string) => `<${name}>`)

/** Where `value` last occurs in `text`, as the markup around it, so a fault shows what wrote it. */
function around(text: string, value: string): string {
  const at = text.lastIndexOf(value)
  const start = Math.max(text.lastIndexOf('<', at), at - 80)
  const close = text.indexOf('>', at + value.length)
  const end = close === -1 ? at + value.length : Math.min(close + 1, at + value.length + 80)
  return text.slice(start, end).replace(/\s+/g, ' ')
}

/** The fields in the document that hold a secret: every field of a secret member, else by kind. */
export function secretFields(
  member: boolean,
  root: ParentNode = document.body,
): (HTMLInputElement | HTMLTextAreaElement)[] {
  return [
    ...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
  ].filter((field) => member || holdsSecret(field))
}

/** A field as a fault names it. */
function named(field: Element): string {
  const shown = ['type', 'autocomplete', 'name', 'aria-label']
    .filter((attribute) => field.hasAttribute(attribute))
    .map((attribute) => `${attribute}="${field.getAttribute(attribute) ?? ''}"`)
  return `<${[field.localName, ...shown].join(' ')}>`
}

/** Whether a person can type into the field. */
const typable = (field: HTMLInputElement | HTMLTextAreaElement): boolean =>
  !field.disabled && !field.readOnly && (field as HTMLInputElement).type !== 'hidden'

/** Empties a field as a person's deletion does, so its framework hears the change. */
function empty(field: HTMLInputElement | HTMLTextAreaElement): void {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(field) as object,
    'value',
  )?.set
  setter?.call(field, '')
  field.dispatchEvent(
    new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }),
  )
}

/** One frame, after which a member that draws its fields once it has mounted has drawn them. */
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))

/** Lets a change finish: the frameworks write in a microtask, a task or a frame after it. */
const settled = () =>
  new Promise<void>((done) => setTimeout(() => requestAnimationFrame(() => done()), 30))

/** The drawn values, of the length the law looks for, that the markup holds. */
function drawnLeaks(drawn: readonly string[], moment: string): string[] {
  const text = markup()
  return drawn
    .filter((value) => value.length >= DRAWN_LEAST && text.includes(value))
    .map(
      (value) => `${moment}: the drawn value "${value}" is in the markup: ${around(text, value)}`,
    )
}

/**
 * Mounts one entry, types into each secret field, resets its form, and returns each time a
 * secret reached the markup. An empty list is the law holding.
 */
export async function secretLeaks(
  adapter: MountAdapter,
  member: string,
  state: string,
  keeps: boolean,
): Promise<string[]> {
  const form = document.createElement('form')
  document.body.append(form)
  const mounted = await adapter.mount(member, { state, within: form })
  const faults: string[] = []
  try {
    await frame()
    const fields = secretFields(keeps)
    if (fields.length === 0) return []
    await settled()
    const drawn = fields.map((field) => field.value)
    faults.push(...drawnLeaks(drawn, 'drawn'))

    const before = markup()
    const typed: string[] = []
    for (const field of fields.filter(typable)) {
      empty(field)
      // Focused here and typed by the keyboard: a locator would address the field by its id,
      // which a fixture can repeat on the element around it.
      field.focus()
      await userEvent.keyboard(SECRET_PROBE)
      const kept = field.value
      if (kept.length < TYPED_LEAST) {
        faults.push(`${named(field)} kept "${kept}" of "${SECRET_PROBE}"; the law typed nothing`)
        continue
      }
      typed.push(kept)
    }
    await settled()
    const after = markup()
    for (const value of typed) {
      if (occurrences(after, value) > occurrences(before, value)) {
        faults.push(`typed: "${value}" is in the markup: ${around(after, value)}`)
      }
    }

    const forms = new Set(fields.map((field) => field.form).filter((owner) => owner !== null))
    for (const owner of forms) owner.reset()
    await settled()
    const reset = markup()
    for (const value of typed) {
      if (occurrences(reset, value) > occurrences(before, value)) {
        faults.push(`reset: the typed "${value}" is in the markup: ${around(reset, value)}`)
      }
    }
    faults.push(...drawnLeaks(drawn, 'reset'))
    return faults
  } finally {
    mounted.unmount()
    form.remove()
  }
}

/** Runs the law for one shell. Call it once, at the top level of a test file. */
export function secretLaw({ shell, adapter, galleries, specs }: SecretLaw): void {
  describe(`no secret in the markup — every fixture entry, the ${shell} shell`, () => {
    it('reads the secret members from the specs', () => {
      // The two members whose fences mark the value secret today; a third is held as it lands.
      const keeping = galleries.filter((gallery) => keepsSecret(gallery.component, specs))
      expect(keeping.map((gallery) => gallery.component)).toEqual(
        expect.arrayContaining(['OTPInput', 'PasswordInput']),
      )
    })

    for (const gallery of galleries) {
      it(gallery.component, { timeout: 120_000 }, async () => {
        const keeps = keepsSecret(gallery.component, specs)
        const faults: string[] = []
        for (const entry of gallery.entries) {
          const found = await secretLeaks(adapter, gallery.component, entry.name, keeps)
          faults.push(...found.map((fault) => `${entry.name}: ${fault}`))
        }
        expect(faults).toEqual([])
      })
    }
  })

  describe(`the secret check detects faults, in the ${shell} shell`, () => {
    it('finds a secret field by its type, its autocomplete, or its member', () => {
      const host = document.createElement('div')
      host.innerHTML =
        '<input type="password"><input autocomplete="one-time-code">' +
        '<input autocomplete="billing cc-number"><input autocomplete="email"><textarea></textarea>'
      document.body.append(host)
      try {
        expect(secretFields(false, host).map(named)).toEqual([
          '<input type="password">',
          '<input autocomplete="one-time-code">',
          '<input autocomplete="billing cc-number">',
        ])
        expect(secretFields(true, host)).toHaveLength(5)
      } finally {
        host.remove()
      }
    })

    it('finds a value an attribute holds, and not one only the property holds', () => {
      const host = document.createElement('div')
      const copied = document.createElement('input')
      copied.type = 'password'
      copied.setAttribute('value', 'attribute-secret')
      const held = document.createElement('input')
      held.type = 'password'
      held.value = 'property-secret'
      host.append(copied, held)
      document.body.append(host)
      try {
        expect(drawnLeaks([copied.value, held.value], 'drawn')).toEqual([
          'drawn: the drawn value "attribute-secret" is in the markup: ' +
            '<input type="password" value="attribute-secret">',
        ])
      } finally {
        host.remove()
      }
    })
  })
}
