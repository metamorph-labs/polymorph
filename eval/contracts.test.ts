import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'
import { jsonSchema } from '@polymorph/registry/shape'
import { emitCheckedScreen, validateSpec } from '@polymorph/spec'
import { describe, expect, it } from 'vitest'

import { runtimeCard } from '../packages/screen/src/card'
import { SCREEN_SHAPE } from '../packages/spec/src/schema'

/**
 * What the spec lane tells a model about the format (`contracts/spec.md`),
 * held to the format.
 *
 * The contract is written by hand and kept short, because every line of it is
 * in every prompt of the lane. Two checks keep it true as the format changes:
 *
 * - It names every form a value takes, and every field each form is written
 *   with, as the format's schema (`SCREEN_SHAPE`) declares them. A form the
 *   reference documents and the contract leaves out is a form the eval cannot
 *   measure.
 * - The forms it writes as examples, put together into one spec with the
 *   inputs their bindings name, are lawful: the check and the red rules
 *   accept them. A contract that shows a form the check refuses teaches a
 *   fault.
 *
 * The run-time lane sends the run-time card (`runtimeCard`) in place of the
 * contract, because a screen drawn at run time takes neither `$each` nor
 * `$when`: the card teaches neither, and says so.
 */

const ROOT = resolve(import.meta.dirname, '..')
const registry = loadRegistry(ROOT)
const contract = readFileSync(resolve(ROOT, 'eval/contracts/spec.md'), 'utf8')

interface ObjectSchema {
  properties?: Record<string, unknown>
  anyOf?: { $ref?: string }[]
}

const schema = jsonSchema(SCREEN_SHAPE) as { $defs: Record<string, ObjectSchema> }

/**
 * What a design project adds to a screen: a placed block and an asset among the forms, and an
 * element's lasting id and states among its fields. A design project writes them, a screen is
 * lowered to the forms below before it is emitted or drawn, and no brief gives a model a block or
 * an asset to name, so the contract leaves them out.
 */
const PROJECT_FORMS = new Set(['Block', 'Asset'])
const PROJECT_FIELDS = new Set(['id', 'states'])

/**
 * The forms a value takes, by the name the schema gives each, with every field
 * it is written with. An element's `exception` is left out: the prompt carries
 * the schema beside the contract, and no brief asks for a declared exception.
 */
const FORMS = (schema.$defs['Value']?.anyOf ?? [])
  .flatMap((option) => (option.$ref === undefined ? [] : [option.$ref.split('/').at(-1) ?? '']))
  .filter((name) => !PROJECT_FORMS.has(name))
  .map((name) => ({
    name,
    fields: Object.keys(schema.$defs[name]?.properties ?? {}).filter(
      (field) => !(name === 'Element' && (field === 'exception' || PROJECT_FIELDS.has(field))),
    ),
  }))

/** The objects the contract writes in code, each with `…` standing for what goes there. */
const examples = [...contract.matchAll(/`(\{ "\$[^`]*\})`/g)].map((match) => match[1] as string)

/** The example of a form, as a value: `{ … }` an empty object, and a bare `…` the element given. */
function example(prefix: string, element: unknown): Record<string, unknown> {
  const text = examples.find((written) => written.startsWith(`{ "${prefix}"`))
  if (text === undefined) throw new Error(`the contract writes no \`${prefix}\` example`)
  const filled = text.replace(/\{ … \}/g, '{}').replace(/…/g, JSON.stringify(element))
  return JSON.parse(filled) as Record<string, unknown>
}

describe('the spec contract', () => {
  it('names every form a value takes, with every field it is written with', () => {
    expect(FORMS.map((form) => form.name).sort()).toEqual(
      ['Binding', 'Each', 'Element', 'ObjectValue', 'When'].sort(),
    )
    for (const form of FORMS) {
      for (const field of form.fields) {
        expect(contract, `${form.name}.${field}`).toMatch(
          new RegExp(`["\`]${field.replace(/\$/g, '\\$')}["\`]`),
        )
      }
    }
  })

  it('never says the format has no condition or no loop, as the run-time card does', () => {
    expect(contract).not.toMatch(/\bno (condition|loop)\b/i)
    const card = runtimeCard()
    expect(card).toMatch(/There is no condition and no loop/)
    expect(card).not.toContain('$each')
    expect(card).not.toContain('$when')
  })

  it('writes examples that are lawful together, with the inputs their bindings name', async () => {
    const values = examples.map(
      (written) =>
        JSON.parse(written.replace(/\{ … \}/g, '{}').replace(/…/g, 'null')) as Record<
          string,
          unknown
        >,
    )
    const named = values.find((value) => typeof value['$'] === 'string' && !('with' in value))
    const withAction = values.find((value) => Array.isArray(value['with']))
    if (named === undefined || withAction === undefined) {
      throw new Error('the contract writes no plain binding, or no action called with an item')
    }
    const each = example('$each', {})
    const when = example('$when', { component: 'Text', children: ['A case'] })
    const item = each['as'] as string

    // The item's fields are the ones the examples read: the key, and the paths `with` passes.
    const passed = (withAction['with'] as string[]).map((path) => path.slice(item.length + 1))
    const fields = [...new Set([each['key'] as string, ...passed])]
    const cases = Object.keys(when['cases'] as object)
    const spec = {
      spec: 'polymorph-screen/1',
      name: 'Contract',
      purpose: 'The forms the spec contract teaches, together.',
      inputs: [
        {
          name: each['$each'] as string,
          type: `{ ${fields.map((field) => `${field}: string`).join('; ')} }[]`,
        },
        { name: withAction['$'] as string, type: '(id: string) => void' },
        { name: when['$when'] as string, type: cases.map((name) => `'${name}'`).join(' | ') },
        { name: named['$'] as string, type: 'string' },
      ],
      root: {
        component: 'Stack',
        children: [
          { component: 'Text', children: [named] },
          {
            ...each,
            element: {
              component: 'Button',
              props: { label: 'Open', variant: 'outline', tone: 'neutral', onClick: withAction },
            },
          },
          when,
        ],
      },
    }
    const checked = validateSpec(registry, spec)
    expect(checked.ok ? [] : checked.faults).toEqual([])
    // The check above has read the document as a spec, so it is one.
    const emitted = await emitCheckedScreen(
      spec as unknown as Parameters<typeof emitCheckedScreen>[0],
      { registry },
    )
    expect(emitted.fatal).toBeNull()
    expect(emitted.violations).toEqual([])
  })
})
