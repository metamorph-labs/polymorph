import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { FRAMEWORK_FOUNDATION, FRAMEWORK_VOCABULARY } from '@polymorph/registry/frameworks'
import { describe, expect, it } from 'vitest'

import { checkCode, CODE_CHECKS, CODE_LAWS, NOT_MEMBERS, type CodeOptions } from './code'

/**
 * Code checked against the registry (`checkCode`).
 *
 * The red rules pass code that names a member the vocabulary lacks, a prop a
 * member does not take or a value a prop does not hold. Each file below is
 * written to break the vocabulary in the same seven ways, once per framework,
 * and the check must report each with the near answer, in the words a spec's
 * fault uses. The other half of the law is what it leaves alone: a check that
 * reports an application's own component, a spread or an accessibility
 * attribute would be switched off, so each of those is held to no fault.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)

/** Each fault as `line:column rule message`, in the order the file reads. */
function said(source: string, options: CodeOptions = {}): string[] {
  const { faults, fatal } = checkCode(registry, source, {
    filename: 'apps/probe/src/Probe.tsx',
    ...options,
  })
  expect(fatal).toBeNull()
  return [...faults]
    .sort((a, b) => a.line - b.line || a.column - b.column)
    .map(({ line, column, rule, message }) => `${line}:${column} ${rule} ${message}`)
}

/** The faults' words, without their places: the same in every framework. */
const words = (lines: readonly string[]): string[] =>
  lines.map((line) => line.replace(/^\d+:\d+ /, ''))

/** What each framework's probe must be told, in the order its file writes the faults. */
const SEVEN = [
  'registry/value `Stack` prop `gap` wants `0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10`, got 12',
  'registry/prop `Stack` has no prop `padding` — did you mean `p`?',
  'registry/value `Heading` prop `level` wants `2 | 3 | 4`, got 1',
  'registry/value `Button` prop `variant` wants `"solid" | "soft" | "outline" | "ghost"`, got "primary" — did you mean `"solid"`?',
  'registry/value `Button` has no `solid` × `neutral` cell — solid takes accent, danger; outline, ghost take neutral',
  'registry/value `Badge` prop `tone` wants `"info" | "warning" | "success" | "accent" | "danger" | "neutral"`, got "red" — did you mean `"danger"`?',
  'registry/member no component called `Modal` — did you mean `Dialog`, `Drawer`, `Popover`?',
]

const REACT = `import { Badge, Button, Heading, Modal, Stack } from '@polymorph/react-ui'

export function Probe({ go }: { go: () => void }) {
  return (
    <Stack gap={12} padding={4}>
      <Heading level={1}>Keys</Heading>
      <Button variant="primary" label="Go" onClick={go} />
      <Button variant="solid" tone="neutral" label="Go" onClick={go} />
      <Badge tone="red">New</Badge>
      <Modal title="Keys" />
    </Stack>
  )
}
`

describe('code that breaks the vocabulary', () => {
  it('is told each fault in React, with the near answer', () => {
    expect(said(REACT)).toEqual([
      '5:12 ' + SEVEN[0],
      '5:21 ' + SEVEN[1],
      '6:16 ' + SEVEN[2],
      '7:15 ' + SEVEN[3],
      '8:31 ' + SEVEN[4],
      '9:14 ' + SEVEN[5],
      '10:7 ' + SEVEN[6],
    ])
  })

  it('is told each fault in Solid', () => {
    const solid = REACT.replace('@polymorph/react-ui', '@polymorph/solid-ui')
    expect(said(solid, { framework: 'solid' })).toEqual(said(REACT))
  })

  it('is told each fault in a Vue template, with its events read as `on` props', () => {
    const vue = `<script setup lang="ts">
import { Badge, Button, Heading, Modal, Stack } from '@polymorph/vue-ui'
const go = () => {}
</script>

<template>
  <Stack :gap="12" padding="4">
    <Heading :level="1">Keys</Heading>
    <Button variant="primary" label="Go" @click="go" />
    <Button variant="solid" tone="neutral" label="Go" @click="go" />
    <Badge tone="red">New</Badge>
    <Modal title="Keys" />
    <Button label="Go" @open-change="go" />
  </Stack>
</template>
`
    expect(words(said(vue, { framework: 'vue', filename: 'apps/probe/src/Probe.vue' }))).toEqual([
      ...SEVEN,
      'registry/prop `Button` has no prop `onOpenChange`',
    ])
  })

  it('is told each fault in a Svelte component, its shorthand attribute read as the prop', () => {
    const svelte = `<script lang="ts">
  import { Badge, Button, Heading, Modal, Stack } from '@polymorph/svelte-ui'
  let label = 'Go'
</script>

<Stack gap={12} padding={4}>
  <Heading level={1}>Keys</Heading>
  <Button variant="primary" {label} />
  <Button variant="solid" tone="neutral" label="Go" />
  <Badge tone="red">New</Badge>
  <Modal title="Keys" />
</Stack>
`
    expect(
      words(said(svelte, { framework: 'svelte', filename: 'apps/probe/src/Probe.svelte' })),
    ).toEqual(SEVEN)
  })

  it('is told each fault in an Angular template, its members found by their selectors', () => {
    const angular = `import { Component } from '@angular/core'
import { Badge, Button, Heading, Stack } from '@polymorph/angular-ui'

@Component({
  selector: 'app-probe',
  imports: [Badge, Button, Heading, Stack],
  template: \`
    <pm-stack [gap]="12" padding="4">
      <pm-heading [level]="1">Keys</pm-heading>
      <pm-button variant="primary" label="Go" (click)="go()" />
      <pm-button variant="solid" tone="neutral" label="Go" (click)="go()" />
      <pm-badge tone="red">New</pm-badge>
      <pm-button label="Go" (openChange)="go()" />
    </pm-stack>
  \`,
})
export class Probe {
  go() {}
}
`
    // A selector no member has (\`pm-modal\`) is not reported: only a name a
    // vocabulary package exports is known to be the vocabulary's.
    expect(
      words(said(angular, { framework: 'angular', filename: 'apps/probe/src/probe.component.ts' })),
    ).toEqual([...SEVEN.slice(0, 6), 'registry/prop `Button` has no prop `onOpenChange`'])
  })

  it('answers a margin with the parent’s gap, as no member takes one', () => {
    const source = `import { Button, Stack } from '@polymorph/react-ui'
export const Probe = ({ go }: { go: () => void }) => (
  <Stack gap={2}>
    <Button label="Go" onClick={go} marginTop={4} />
  </Stack>
)
`
    expect(words(said(source))).toEqual([
      'registry/prop `Button` has no prop `marginTop` — a member sets no space around itself: the space between members is the `gap` of the `Stack`, `Inline` or `Grid` that holds them',
    ])
  })

  it('reports a required prop left out, and content where a member takes none', () => {
    const source = `import { Button, Separator } from '@polymorph/react-ui'
export const Probe = ({ go }: { go: () => void }) => (
  <>
    <Button onClick={go} />
    <Separator>Or</Separator>
  </>
)
`
    expect(words(said(source))).toEqual([
      'registry/required `Button` is missing its required prop `label`',
      'registry/required `Separator` takes no children',
    ])
  })

  it('reads a part as its member gives it, and names the parts a member has', () => {
    const source = `import { List } from '@polymorph/react-ui'
export const Probe = () => (
  <List label="Steps">
    <List.Item title="One" />
    <List.Row title="Two" />
  </List>
)
`
    expect(words(said(source))).toEqual([
      'registry/member no component called `List.Row` — `List`’s parts are `List.Item`',
    ])
  })

  it('reads a fragment with no imports by the member names it writes', () => {
    const fragment = `<Stack padding={4}>
  <Modal title="Keys" />
  <Button label="Go" variant="primary" />
</Stack>
`
    // `Modal` is not reported: with no import, only a name the vocabulary has
    // is read as a member.
    expect(words(said(fragment))).toEqual([SEVEN[1], SEVEN[3]])
  })

  it('reads a vendored member from its file in its tier, and a vocabulary module the caller names', () => {
    const vendored = `import { Badge } from '../structure/Badge'
export const Probe = () => <Badge tone="red">New</Badge>
`
    expect(words(said(vendored))).toEqual([SEVEN[5]])
    const named = `import { Badge } from '~/ui'
export const Probe = () => <Badge tone="red">New</Badge>
`
    expect(said(named)).toEqual([])
    expect(words(said(named, { vocabulary: '~/ui' }))).toEqual([SEVEN[5]])
  })
})

describe('code the check leaves alone', () => {
  it('reports nothing of a component the application owns or another library gives', () => {
    const source = `import { Stack } from '@polymorph/react-ui'
import { ScreenView } from '@polymorph/react/screen'
import { Modal } from 'some-library'
import { SettingsPage } from './screens/SettingsPage'
import { Badge as OwnBadge } from '../widgets/Badge'

function Panel({ padding }: { padding: number }) {
  return <Stack gap={padding} />
}

export const Probe = () => (
  <Stack gap={4}>
    <Modal size="huge" />
    <SettingsPage padding={4} />
    <ScreenView document={{}} />
    <OwnBadge tone="red" />
    <Panel padding={4} />
  </Stack>
)
`
    expect(said(source)).toEqual([])
  })

  it('reports nothing of a prop no member declares, a spread, a computed value or a generic', () => {
    const source = `import { Button, Select, Stack, Text } from '@polymorph/react-ui'

export function Probe(props: { go: () => void; space: 2; pick: string | null }) {
  const rest = { label: 'Go' }
  return (
    <Stack gap={props.space} aria-label="Probe" data-region="probe" key="probe" patch={{ reason: 'probe' }}>
      <Button {...rest} />
      <Button label="Go" onClick={props.go} className="wide" style={{}} />
      <Select<string> aria-label="Pick" options={[]} value={props.pick} onChange={props.go} />
      <Text tone={props.pick === null ? 'secondary' : 'primary'}>{\`Hi\`}</Text>
    </Stack>
  )
}
`
    expect(said(source)).toEqual([])
  })

  it('reports nothing of a component a function receives, a pair behind a spread or `bind:this`', () => {
    const source = `import { Image, Stack } from '@polymorph/react-ui'

export function Row({ Icon, parts }: { Icon: (props: { size: number }) => null; parts: ((props: { wide: boolean }) => null)[] }) {
  const rest = { height: 20 }
  return (
    <Stack>
      <Icon size={16} />
      {parts.map((Card) => (
        <Card wide />
      ))}
      <Image src="/a.png" alt="" width={200} {...rest} />
    </Stack>
  )
}
`
    expect(said(source)).toEqual([])

    const svelte = `<script lang="ts">
  import { Input } from '@polymorph/svelte-ui'
  let field = $state<unknown>(null)
</script>

<Input bind:this={field} aria-label="Name" />
`
    expect(said(svelte, { framework: 'svelte', filename: 'apps/probe/src/Probe.svelte' })).toEqual(
      [],
    )
  })

  it('reports nothing of a name a vocabulary or foundation package exports that is not a member', () => {
    const source = `import { PageTransitions, Toaster } from '@polymorph/react-ui'
import { BrandMark } from '@polymorph/react'
export const Probe = () => (
  <PageTransitions>
    <Toaster />
    <BrandMark name="github" />
  </PageTransitions>
)
`
    expect(said(source)).toEqual([])
  })

  it('reports an icon name a brand could not declare, and leaves one it could alone', () => {
    const source = `import { Button, Icon, Stack } from '@polymorph/react-ui'
export const Probe = ({ go }: { go: () => void }) => (
  <Stack gap={2}>
    <Icon name="damson" label="Damson" />
    <Button icon="damson" label="Damson" onClick={go} />
    <Button icon="arrowLeft" label="Back" onClick={go} />
  </Stack>
)
`
    // A brand's icon declaration adds names in lower kebab case, and the
    // check does not read the project's declaration.
    expect(words(said(source))).toEqual([
      'registry/value `arrowLeft` is not an icon role — the set is closed, did you mean `back`?',
    ])
  })

  it('says why it cannot read a file, and reports nothing in it', () => {
    const { faults, fatal } = checkCode(registry, 'export const Probe = () => <Stack', {
      filename: 'apps/probe/src/Probe.tsx',
    })
    expect(faults).toEqual([])
    expect(fatal).not.toBeNull()
  })
})

describe('a fault as a report', () => {
  it('is placed at the attribute it is about, and offers the near answer as an alternative', () => {
    const { faults } = checkCode(registry, REACT, { filename: 'apps/probe/src/Probe.tsx' })
    const padding = faults.find(({ rule }) => rule === CODE_CHECKS.prop)
    expect(padding).toMatchObject({
      line: 5,
      column: 21,
      endLine: 5,
      fix: null,
      severity: 'error',
      alternatives: [{ member: 'Stack', prop: 'p', rung: 1 }],
    })
    const modal = faults.find(({ rule }) => rule === CODE_CHECKS.member)
    expect(modal?.alternatives.map(({ member }) => member)).toEqual(['Dialog', 'Drawer', 'Popover'])
  })

  it('names a rule each law describes, climbing rungs the ladder has', () => {
    const rungs = new Set(registry.exceptions.ladder.map(({ rung }) => rung))
    expect(CODE_LAWS.map(({ name }) => name).sort()).toEqual(Object.values(CODE_CHECKS).sort())
    for (const law of CODE_LAWS) {
      expect(law.summary).not.toBe('')
      expect(law.climb.every((rung) => rungs.has(rung))).toBe(true)
    }
  })
})

describe('the names that are not members', () => {
  /** The capitalised values a package's index exports: what a file can write as an element. */
  function exported(name: string): string[] {
    const index = readFileSync(
      resolve(ROOT, `packages/${name.replace(/^@polymorph\//, '')}/src/index.ts`),
      'utf8',
    )
    const listed = [...index.matchAll(/export\s*\{([^}]*)\}/g)].flatMap(([, names = '']) =>
      names
        .split(',')
        .map((entry) => entry.trim())
        .filter((entry) => entry !== '' && !entry.startsWith('type '))
        .map((entry) => entry.split(/\s+as\s+/).pop() as string),
    )
    const declared = [
      ...index.matchAll(/export\s+(?:function|const|class)\s+([A-Za-z_$][\w$]*)/g),
    ].map(([, declaredName = '']) => declaredName)
    return [...listed, ...declared].filter((entry) => /^[A-Z][a-z]/.test(entry))
  }

  const PACKAGES = (['react', 'vue', 'svelte', 'solid'] as const).flatMap((framework) => [
    FRAMEWORK_VOCABULARY[framework],
    FRAMEWORK_FOUNDATION[framework],
  ])
  const known = new Set([
    ...registry.components.flatMap(({ name, exports }) => [
      name,
      ...exports.map((entry) => entry.name),
    ]),
    ...registry.exceptions.primitives.map(({ name }) => name),
  ])

  it('lists every component a package exports that the registry does not hold', () => {
    const unlisted = PACKAGES.flatMap((name) =>
      exported(name)
        .filter((entry) => !known.has(entry) && !NOT_MEMBERS.has(entry))
        .map((entry) => `${name} ${entry}`),
    )
    expect(unlisted).toEqual([])
  })

  it('lists only names a package exports and the registry does not hold', () => {
    const all = new Set(PACKAGES.flatMap(exported))
    expect([...NOT_MEMBERS].filter((name) => !all.has(name) || known.has(name))).toEqual([])
  })
})
