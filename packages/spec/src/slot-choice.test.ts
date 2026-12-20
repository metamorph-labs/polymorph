import { resolve } from 'node:path'

import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { loadRegistry, type Registry } from '@polymorph/registry'
import { compile } from 'svelte/compiler'
import { describe, expect, it } from 'vitest'

import { emitScreen } from './emit'
import { readNativePackage } from './native-package'
import { validateSpec } from './lawful'
import { SPEC_ID, type ScreenSpec, type SpecValue } from './schema'

/**
 * A slot whose one value is a `$when` is absent while no answer draws, on every emitter. A member
 * reads a slot as given whatever it renders, so a slot that is always passed and draws nothing
 * runs the member's "slot given" branch: AuthPage draws an empty description paragraph and a
 * back row, Card an empty media part. Each emitter writes the slot as a choice between the
 * answers' content and nothing: `undefined` in TSX, a `<template v-if>` per answer in Vue, a
 * snippet or `undefined` in Svelte, `nil` in Swift and `null` in Kotlin.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = loadRegistry(ROOT)

/** Where an emitted screen would live in this repository, for its Prettier config. */
const filepath = (extension: string) =>
  resolve(ROOT, `apps/workbench/src/relay/choice.view.${extension}`)

/** AuthPage's description chosen by a union's case, and its back action by a boolean. */
const root: SpecValue = {
  component: 'AuthPage',
  props: {
    title: 'Sign in',
    onSubmit: { $: 'onSubmit' },
    description: { $when: 'step', cases: { phone: 'Use your phone.' } },
    backAction: [
      {
        $when: 'returning',
        cases: {
          true: { component: 'Button', props: { label: 'Back', onClick: { $: 'onBack' } } },
        },
      },
    ],
  },
  children: [{ component: 'Button', props: { label: 'Continue', type: 'submit' } }],
}

const probe = (platform?: 'ios' | 'android'): ScreenSpec => ({
  spec: SPEC_ID,
  name: platform === 'ios' ? 'ChoiceView' : platform === 'android' ? 'ChoiceScreen' : 'Choice',
  purpose: 'A probe.',
  ...(platform === undefined ? {} : { platform }),
  inputs: [
    { name: 'step', type: "'phone' | 'code'" },
    { name: 'returning', type: 'boolean' },
    { name: 'onBack', type: '() => void' },
    { name: 'onSubmit', type: '() => void' },
  ],
  root: root as ScreenSpec['root'],
})

/** Cards in a list, each with a picture only when its item has one. */
const list: ScreenSpec = {
  spec: SPEC_ID,
  name: 'Cards',
  purpose: 'A probe.',
  types: { './cards': ['Item'] },
  inputs: [{ name: 'items', type: 'Item[]' }],
  root: {
    component: 'Stack',
    children: [
      {
        $each: 'items',
        as: 'item',
        key: 'id',
        element: {
          component: 'Card',
          props: {
            title: { $: 'item.title' },
            media: {
              $when: 'item.pictured',
              cases: {
                true: { component: 'Image', props: { src: { $: 'item.src' }, alt: '' } },
              },
            },
          },
          children: [{ component: 'Text', children: [{ $: 'item.title' }] }],
        },
      },
    ],
  },
}

describe('a slot whose one value is a `$when`', () => {
  it('is a lawful spec on every platform, so the emissions below are of a lawful screen', () => {
    expect(validateSpec(registry, probe()).faults).toEqual([])
    expect(validateSpec(registry, list).faults).toEqual([])
  })

  it('is `undefined` in TSX while no answer draws, never `null`, which a member reads as given', async () => {
    for (const framework of ['react', 'solid'] as const) {
      const tsx = await emitScreen(probe(), { framework, registry, filepath: filepath('tsx') })
      const read = framework === 'solid' ? 'props.' : ''
      expect(tsx).toContain(`description={${read}step === 'phone' ? 'Use your phone.' : undefined}`)
      expect(tsx).toMatch(
        new RegExp(
          `backAction=\\{\\s*${read.replace('.', '\\.')}returning \\? <Button[^]*?/> : undefined\\s*\\}`,
        ),
      )
      expect(tsx).not.toContain(': null')
      const cards = await emitScreen(list, { framework, registry, filepath: filepath('tsx') })
      expect(cards).toMatch(
        /media=\{\s*item\.pictured \? (?:\(\s*)?<Image[^]*?\/>(?:\s*\))? : undefined\s*\}/,
      )
    }
  })

  it('is a `<template v-if>` in Vue, so the member’s `$slots` lacks it while no answer draws', async () => {
    const vue = await emitScreen(probe(), { framework: 'vue', registry, filepath: filepath('vue') })
    expect(vue).toContain(`<template v-if="props.step === 'phone'" #description>`)
    expect(vue).toContain('<template v-if="props.returning" #backAction>')
    expect(vue).not.toMatch(/<template #(?:description|backAction)>/)
    const { descriptor } = parse(vue, { filename: 'Choice.vue' })
    const script = compileScript(descriptor, { id: 'choice' })
    const template = compileTemplate({
      source: descriptor.template?.content ?? '',
      filename: 'Choice.vue',
      id: 'choice',
      compilerOptions: { bindingMetadata: script.bindings, expressionPlugins: ['typescript'] },
    })
    expect(template.errors).toEqual([])
    // A slot under `v-if` is a dynamic slot, passed through `createSlots` only while it holds.
    expect(template.code).toContain('_createSlots')
  })

  it('is a snippet or `undefined` in Svelte, declared where the item it reads is in scope', async () => {
    const svelte = await emitScreen(probe(), {
      framework: 'svelte',
      registry,
      filepath: filepath('svelte'),
    })
    expect(svelte).toContain("description={step === 'phone' ? descriptionSnippet : undefined}")
    expect(svelte).toContain('backAction={returning ? backActionSnippet : undefined}')
    const cards = await emitScreen(list, {
      framework: 'svelte',
      registry,
      filepath: filepath('svelte'),
    })
    // Declared in the list's block, before the Card, where `item` is in scope.
    expect(cards).toMatch(/\{#each items as item \(item\.id\)\s*\}\{#snippet mediaSnippet\(\)/)
    expect(cards).toContain('media={item.pictured ? mediaSnippet : undefined}')
    for (const [code, id] of [
      [svelte, 'Choice'],
      [cards, 'Cards'],
    ] as const) {
      const out = compile(code, { filename: `${id}.svelte`, generate: 'client' })
      expect(out.warnings.map((warning) => warning.code)).toEqual([])
    }
  })

  it('is the answer’s view or `nil` in Swift, and no empty view', async () => {
    const swift = await emitScreen(probe('ios'), { native: readNativePackage(ROOT, 'ios') })
    expect(swift).toMatch(
      /backAction: model\.returning\n +\? AnyView\(PMButton\(props: \.init\(label: "Back", onClick: actions\.onBack\)\)\)\n +: nil,/,
    )
    expect(swift).toMatch(
      /description: model\.step == \.phone\n +\? AnyView\(Text\(verbatim: "Use your phone\."\)\)\n +: nil,/,
    )
    expect(swift).not.toContain('EmptyView()')
  })

  it('is the answer’s lambda or `null` in Kotlin, and no empty lambda', async () => {
    const kotlin = await emitScreen(probe('android'), {
      native: readNativePackage(ROOT, 'android'),
    })
    expect(kotlin).toMatch(
      /backAction = if \(model\.returning\) \{\n +\{ PMButton\(label = "Back", onClick = actions::onBack\) \}\n +\} else \{\n +null\n +\},/,
    )
    expect(kotlin).toMatch(
      /description = if \(model\.step == ChoiceModel\.Step\.Phone\) \{\n +\{ Text\("Use your phone\."\) \}\n +\} else \{\n +null\n +\},/,
    )
    expect(kotlin).not.toContain('else -> {}')
  })

  it('passes children that are such a choice by their label in Kotlin, where a trailing lambda is a block', async () => {
    const spec = probe('android')
    const page = spec.root as { children?: SpecValue[] }
    page.children = [
      {
        $when: 'returning',
        cases: { true: { component: 'Button', props: { label: 'Continue', type: 'submit' } } },
      },
    ]
    const kotlin = await emitScreen(spec, { native: readNativePackage(ROOT, 'android') })
    expect(kotlin).toMatch(/\n +children = if \(model\.returning\) \{\n/)
    expect(kotlin).not.toMatch(/\) if \(/)
  })
})
