import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'

import { buildRegistry } from '../../../registry/src/build'
import { unionParts, vueBinding } from '../../../registry/src/frameworks'
import { RULE_CLIMB } from '../ladder'
import { verifyCode, verifyCss, type Diagnostic } from '../verify'
import {
  alternativesIn,
  answersIn,
  sentencesOf,
  type Answer,
  type AnswerProp,
} from './alternatives'
import { ANGULAR_HOST_PARTS } from './angular'
import { MEMBER_LOOKS } from './layout'

/**
 * Every answer a red rule gives names something that exists.
 *
 * A report names what to write instead of what it found, and an agent writes
 * it. An answer that names a prop its member lacks, a value the prop does not
 * take, or a rung above the one that solves the need, makes the agent write
 * the next mistake. The answers are code spans a program reads back
 * (`answersIn` in `alternatives.ts`), so this holds each one to the registry
 * the vocabulary is built into:
 *
 *  - the member, or the part, is in the vocabulary, and ships in the framework
 *    the report is about;
 *  - each prop written on it is one the member declares, written as that
 *    framework's template writes it (`:gap` and `@click` in Vue, `[gap]` and
 *    `(click)` in Angular), and a node prop is never written as a binding;
 *  - each value written is one the prop's type takes, a patch's keys and steps
 *    included;
 *  - a prop named alone is a prop of the members the sentence names, or of the
 *    member the report is about;
 *  - a `patch` is never offered for what the member takes as its own prop,
 *    because rung 1 then solves it, and the rung a sentence states after an
 *    answer is that answer's rung;
 *  - a fix that writes code writes the report's first answer.
 *
 * Where a need has a member that makes it, a table below holds the answer to
 * that member: an alignment is not a type size, and a centring margin is not
 * a gap of 0.
 *
 * It reads the answers two ways. The reports a corpus of code makes, in every
 * framework the rules read, are checked whole. Every code span written in the
 * rules' own sources is checked too, so an answer no corpus entry reaches
 * still names a member, a prop and a value that exist.
 */

const ROOT = resolve(import.meta.dirname, '../../../..')
const registry = buildRegistry(ROOT)

type Framework = 'react' | 'vue' | 'svelte' | 'solid' | 'angular'

interface Owner {
  /** The member or part, as the React vocabulary names it. */
  name: string
  props: Map<string, string>
  /** Whether it ships in each framework. */
  ships: (framework: Framework) => boolean
}

/** Every member, part and ladder primitive, by name: `Table.Row`, `Bespoke`. */
const OWNERS = new Map<string, Owner>()
for (const component of registry.components) {
  const ships = (framework: Framework) => component.frameworks[framework]?.status === 'native'
  OWNERS.set(component.name, {
    name: component.name,
    props: new Map(
      component.props
        .filter(({ name }) => !name.includes('.'))
        .map(({ name, type }) => [name, type]),
    ),
    ships,
  })
  for (const part of component.parts) {
    const name = `${component.name}.${part.name}`
    OWNERS.set(name, {
      name,
      props: new Map(part.props.map((prop) => [prop.name, prop.type])),
      ships,
    })
  }
}
for (const primitive of registry.exceptions.primitives) {
  OWNERS.set(primitive.name, {
    name: primitive.name,
    props: new Map(primitive.props.map(({ name, type }) => [name, type])),
    ships: (framework) => primitive.frameworks[framework]?.status === 'native',
  })
}

/** A part as an Angular class names it, `TableRow`, to the part, `Table.Row`. */
const JOINED = new Map([...OWNERS.keys()].map((name) => [name.replace('.', ''), name]))

/** The fields of each named data type a prop takes: a patch's keys, a column's fields. */
const DATA_TYPES = new Map(
  registry.dataTypes.map((type) => [
    type.name,
    new Map(type.fields.map((field) => [field.name, field.type])),
  ]),
)

const ownerOf = (member: string): Owner | undefined =>
  OWNERS.get(member) ?? OWNERS.get(JOINED.get(member) ?? '')

/** An elision the author fills in: `…`, `{…}`, `"…"`. */
const elided = (value: string): boolean => /^[\s{}'"…]*$/.test(value) || value.includes('…')

/** The top-level entries of an object literal's text, `{ p: 5, radius: 'sm' }`. */
function entriesOf(text: string): [string, string][] | null {
  const inner = /^\{([\s\S]*)\}$/.exec(text.trim())?.[1]
  if (inner === undefined) return null
  const entries: [string, string][] = []
  let depth = 0
  let start = 0
  const pieces: string[] = []
  for (let at = 0; at < inner.length; at += 1) {
    const char = inner[at] as string
    if ('{[('.includes(char)) depth += 1
    else if ('}])'.includes(char)) depth -= 1
    else if (char === ',' && depth === 0) {
      pieces.push(inner.slice(start, at))
      start = at + 1
    }
  }
  pieces.push(inner.slice(start))
  for (const piece of pieces.map((entry) => entry.trim()).filter(Boolean)) {
    const entry = /^(\w+)\s*:\s*([\s\S]+)$/.exec(piece)
    if (entry === null) {
      if (elided(piece)) continue
      return null
    }
    entries.push([entry[1] as string, (entry[2] as string).trim()])
  }
  return entries
}

/**
 * Why `type` does not take the value written, or `null` when it does. A string
 * is text; an expression is read as a number, a boolean, a quoted string, a
 * union of literals or an object, and any other expression (a handler, a
 * variable) is the author's.
 */
function valueFault(type: string, value: string | null, expression: boolean): string | null {
  const parts = unionParts(type)
  const takes = (literal: string, kind: 'string' | 'number' | 'boolean') =>
    parts.includes(kind === 'string' ? JSON.stringify(literal) : literal) ||
    parts.includes(kind) ||
    (kind === 'string' && parts.some((part) => /^`|ReactNode|^string\b/.test(part)))
  if (value === null) return takes('true', 'boolean') ? null : `is no boolean (${type})`
  if (elided(value)) return null
  if (!expression) return takes(value, 'string') ? null : `does not take "${value}" (${type})`
  const text = value.trim()
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    return takes(text, 'number') ? null : `does not take ${text} (${type})`
  }
  if (text === 'true' || text === 'false') {
    return takes(text, 'boolean') ? null : `does not take ${text} (${type})`
  }
  // A union of literals, as a patch's type writes the steps a tie leaves: `'sm' | 'md'`.
  if (/^(['"])[^'"]*\1(\s*\|\s*(['"])[^'"]*\3)+$/.test(text)) {
    for (const literal of text.split('|')) {
      const fault = valueFault(type, literal.trim(), true)
      if (fault !== null) return fault
    }
    return null
  }
  const quoted = /^(['"])([^'"]*)\1$/.exec(text)
  if (quoted) {
    return takes(quoted[2] as string, 'string') ? null : `does not take ${text} (${type})`
  }
  if (text.startsWith('{')) {
    const shape = parts.map((part) => DATA_TYPES.get(part.replace(/<.*$/, ''))).find(Boolean)
    if (shape === undefined) return null
    const entries = entriesOf(text)
    if (entries === null) return null
    for (const [key, entry] of entries) {
      const field = shape.get(key)
      if (field === undefined) return `has no key ${key} (${type})`
      const fault = valueFault(field, entry, true)
      if (fault !== null) return `key ${key} ${fault}`
    }
  }
  return null
}

/** Why a prop written on `owner` is not one it takes, as written, or `null`. */
function propFault(owner: Owner, prop: AnswerProp, framework: Framework): string | null {
  const type = owner.props.get(prop.name)
  if (type === undefined) return `<${owner.name}> has no prop ${prop.name}`
  const binding = vueBinding({ name: prop.name, type })
  // Vue and Angular write a node prop as a slot and an event prop as a listener.
  if (framework === 'vue' || framework === 'angular') {
    if (binding.kind === 'slot' || binding.kind === 'scoped-slot') {
      return `<${owner.name}>'s ${prop.name} is a slot in ${framework}, not a binding`
    }
  }
  if (binding.kind === 'event') return null
  const fault = valueFault(type, prop.value, prop.expression)
  return fault === null ? null : `<${owner.name}> ${prop.name} ${fault}`
}

/** The members a sentence names that a prop named alone in it may be written on. */
const NAMED_OWNERS = (answers: readonly Answer[]): Owner[] =>
  answers
    .filter((answer) => answer.member !== undefined)
    .map((answer) => ownerOf(answer.member as string))
    .filter(
      (owner): owner is Owner =>
        owner !== undefined && !/^(Bespoke|ThirdParty|DensityScope|ToneScope)$/.test(owner.name),
    )

/** The member a report is about, named bare in its first sentence: `on <Text>`, `<pm-card>`. */
function reportedOwner(message: string): Owner | undefined {
  const head = sentencesOf(message)[0]?.replace(/`[^`]*`/g, '') ?? ''
  const tag = /<([A-Z][\w.]*|pm-[a-z][a-z0-9-]*)[\s>]/.exec(head)?.[1]
  if (tag === undefined) return undefined
  const name = tag.startsWith('pm-')
    ? tag
        .slice(3)
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('')
    : tag
  return ownerOf(name)
}

const PATCHED = new Set(['Stack', 'Inline', 'Grid', 'Card'])

/** Every fault in one report's answers. */
function faultsIn(message: string, rule: string, framework: Framework | 'css'): string[] {
  const faults: string[] = []
  const answers = answersIn(message)
  const written = framework === 'css' ? 'react' : framework
  for (const answer of answers) {
    if (answer.member === undefined) continue
    const owner = ownerOf(answer.member)
    if (owner === undefined) {
      faults.push(`\`${answer.span}\`: no member ${answer.member}`)
      continue
    }
    if (!owner.ships(written))
      faults.push(`\`${answer.span}\`: ${owner.name} is absent in ${written}`)
    for (const prop of answer.props) {
      const fault = propFault(owner, prop, written)
      if (fault !== null) faults.push(`\`${answer.span}\`: ${fault}`)
    }
    // A patch re-assigns what the member does not take itself; what it takes is rung 1.
    const patch = answer.props.find((prop) => prop.name === 'patch')
    if (patch?.value && PATCHED.has(owner.name)) {
      for (const [key] of entriesOf(patch.value) ?? []) {
        if (owner.props.has(key)) {
          faults.push(
            `\`${answer.span}\`: ${key} is <${owner.name}>'s own prop (rung 1), not a patch`,
          )
        }
      }
    }
  }
  // A prop named alone belongs to the members its sentence names, or to the member reported.
  for (const answer of answers) {
    if (answer.member !== undefined || answer.props.length === 0) continue
    const [prop] = answer.props as [AnswerProp]
    const near = NAMED_OWNERS(answers.filter((other) => other.sentence === answer.sentence))
    const reported = reportedOwner(message)
    const owners = near.length > 0 ? near : reported !== undefined ? [reported] : []
    if (owners.length > 0) {
      for (const owner of owners) {
        const fault = propFault(owner, prop, written)
        if (fault !== null) faults.push(`\`${answer.span}\`: ${fault}`)
      }
    } else if (![...OWNERS.values()].some((owner) => propFault(owner, prop, written) === null)) {
      faults.push(`\`${answer.span}\`: no member takes ${prop.name} as written`)
    }
  }
  // A rung stated after an answer is that answer's rung. A promotion names no answer.
  const climb = RULE_CLIMB[rule] ?? []
  if (climb.length > 0) {
    for (const sentence of sentencesOf(message)) {
      for (const stated of sentence.matchAll(/\(rung (\d)\)/g)) {
        const rung = Number(stated[1])
        if (rung === 5) continue
        const before = alternativesIn(sentence.slice(0, stated.index), climb).filter(
          (alternative) => alternative.member !== undefined || alternative.prop !== undefined,
        )
        const last = before[before.length - 1]
        if (last !== undefined && last.rung !== rung) {
          faults.push(`"${sentence}" states rung ${rung} after an answer on rung ${last.rung}`)
        }
      }
    }
  }
  return faults.map((fault) => `${rule} (${framework}): ${fault}\n    ${message}`)
}

/* -------------------------------------------------------------------------- */
/* The corpus                                                                 */
/* -------------------------------------------------------------------------- */

/** Declarations a style is written with, one need each, as CSS text. */
const STYLES = [
  'padding: 16px',
  'padding: 8px 12px',
  'padding-top: 8px',
  'gap: 8px',
  'margin: 0 auto',
  'margin-top: 8px',
  'margin: 0',
  'font-weight: 600',
  'font-size: 24px',
  'font-size: 13px',
  'line-height: 1.5',
  'letter-spacing: 0.02em',
  'color: #333',
  'background: #fff',
  'text-align: center',
  'white-space: nowrap; overflow: hidden; text-overflow: ellipsis',
  'flex: 1',
  'flex-grow: 1',
  'max-width: 640px',
  'width: 320px',
  'width: 100%',
  'height: 300px',
  'position: sticky; top: 0',
  'position: absolute',
  'overflow: auto; height: 300px',
  'display: grid; grid-template-columns: 200px 1fr',
  'display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; align-items: center',
  'display: flex; gap: 8px; align-items: center; justify-content: space-between',
  'display: flex; flex-direction: column; gap: 12px; align-items: center',
  'display: flex; align-items: baseline',
  'flex-wrap: wrap',
  'border-radius: 6px',
  'border: 1px solid #ddd',
  'box-shadow: 0 1px 2px black',
  'opacity: 0.5',
  'transition: opacity 200ms',
  'cursor: pointer',
  'z-index: 2',
]

/** Utility classes, one need each. */
const CLASSES = [
  'p-4',
  'px-4 py-2',
  'gap-2',
  'mt-2',
  'mx-auto',
  'flex items-center justify-between gap-2',
  'flex flex-col items-center gap-3',
  'grid grid-cols-3 gap-4',
  'text-sm text-gray-500',
  'text-lg',
  'font-bold',
  'text-center',
  'rounded-lg',
  'border',
  'shadow',
  'w-full',
  'max-w-prose',
  'flex-1',
  'truncate',
  'sticky top-0',
  'overflow-auto',
  'bg-white',
  'text-red-500',
  'btn',
  'badge badge-success',
  'keys-card',
]

/** Plain elements a style or a class is written on. */
const ELEMENTS = ['div', 'p', 'span', 'h1', 'h2', 'a', 'ul', 'label', 'section', 'body']

/** Members a style or a class is written on. */
const MEMBERS = [
  'Stack',
  'Inline',
  'Grid',
  'Card',
  'Text',
  'Heading',
  'Button',
  'Badge',
  'Link',
  'Input',
  'Alert',
  'Avatar',
  'PageHeader',
  'Separator',
  'Icon',
]

const kebab = (name: string) =>
  name
    .replace(/\./g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()

const camel = (property: string) =>
  property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

/** CSS text as a style object's source: `{ padding: '16px' }`. */
const styleObject = (css: string) =>
  `{ ${css
    .split(';')
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .map((declaration) => {
      const [property, ...value] = declaration.split(':')
      return `${camel((property as string).trim())}: '${value.join(':').trim()}'`
    })
    .join(', ')} }`

/** Each length a style writes, as its own property in an object no style reads whole. */
const lengths = STYLES.flatMap((css) =>
  css.split(';').map((declaration) => {
    const [property, ...value] = declaration.split(':')
    return `${camel((property as string).trim())}: '${value.join(':').trim()}'`
  }),
)

const fixture = (name: string) =>
  readFileSync(resolve(ROOT, 'packages/rules/fixtures', name), 'utf8')

/** The same needs, written in each framework's syntax. */
const CORPUS: Record<Framework, { filename: string; code: string[] }> = {
  react: {
    filename: 'apps/relay/src/Inbox.tsx',
    code: [
      fixture('app-violations.tsx'),
      `import { ${MEMBERS.join(', ')}, Table } from '@polymorph/react-ui'\nexport const A = () => <>${[
        ...ELEMENTS.flatMap((element) => [
          ...STYLES.map((css) => `<${element} style={${styleObject(css)}} />`),
          ...CLASSES.map((classes) => `<${element} className="${classes}" />`),
        ]),
        ...MEMBERS.flatMap((member) => [
          ...STYLES.map((css) => `<${member} style={${styleObject(css)}} />`),
          ...CLASSES.map((classes) => `<${member} className="${classes}" />`),
        ]),
        `<${'Table.Row'} style={{ padding: '8px' }} />`,
      ].join('')}</>`,
      `const s = [${lengths.map((entry) => `{ ${entry} }`).join(', ')}]`,
      `export const A = () => <><input type="search" /><input type="email" /><input type="password" /><input type="checkbox" /><input type="radio" /><input type="date" /><input type="datetime-local" /><input type="time" /><input type="color" /><input type="file" /><input type="range" /><input type="submit" /><input type="reset" /><input type="hidden" /><input type="month" /><input type={kind} /><select multiple /><select>${'<option>x</option>'.repeat(12)}</select><select><option>a</option></select><option>x</option><textarea value={v} onChange={(e) => setV(e.target.value)} /><a href="/x" onClick={track}>x</a><tr onClick={open} /><div onClick={open} /><button onClick={close}><Icon name="close" /></button><button type="button" onClick={save}>Save</button></>`,
      `import { Rocket, Trash2, RotateCw } from 'lucide-react'\nexport const A = () => <><Rocket /><Trash2 size={20} /><RotateCw /><svg aria-label="Close" /></>`,
      `import { motion, AnimatePresence } from 'framer-motion'\nexport const A = () => <><motion.div animate={{ opacity: 1 }} /><motion.div animate={{ height: 0 }} /><motion.button whileTap={{ scale: 0.9 }} /></>`,
      `import { BarChart, LineChart, PieChart } from 'recharts'\nimport { ResponsivePie } from '@nivo/pie'\nimport { scaleLinear } from 'd3-scale'`,
      `import { Card, Button, Hero, PageHeader, ListPage } from '@polymorph/react-ui'\nexport const A = () => <><Hero title="a" /><PageHeader title="b" /><ListPage title="c" /><Card><Button label="a" /><Button tone="danger" label="b" /><Button icon="add" trailingIcon="user" label="c" /><Button trailingIcon="delete" label="d" /></Card></>`,
      `import { ThirdParty } from '@polymorph/react-ui'\nimport 'leaflet/dist/leaflet.css'\nimport 'normalize.css'\nexport const A = () => <><ThirdParty reason="map" /><ThirdParty library="made-up" reason="map" /></>`,
      `import './Inbox.module.css'`,
    ],
  },
  vue: {
    filename: 'apps/relay/src/Inbox.vue',
    code: [
      fixture('vue/app-violations.vue'),
      `<script setup lang="ts">\nimport { ${MEMBERS.join(', ')}, Table } from '@polymorph/vue-ui'\nconst s = [${lengths.map((entry) => `{ ${entry} }`).join(', ')}]\n</script>\n\n<template>\n  <div>${[
        ...ELEMENTS.filter((element) => element !== 'body').flatMap((element) => [
          ...STYLES.map((css) => `<${element} style="${css}" />`),
          ...STYLES.map((css) => `<${element} :style="${styleObject(css).replace(/'/g, "'")}" />`),
          ...CLASSES.map((classes) => `<${element} class="${classes}" />`),
        ]),
        ...MEMBERS.flatMap((member) => [
          ...STYLES.map((css) => `<${member} style="${css}" />`),
          ...CLASSES.map((classes) => `<${member} class="${classes}" />`),
        ]),
        '<input type="search" /><input type="month" /><select multiple /><option>x</option><textarea /><a href="/x" @click="track">x</a><tr @click="open" /><div @click="open" />',
      ].join('')}</div>\n</template>\n`,
    ],
  },
  svelte: {
    filename: 'apps/relay/src/Inbox.svelte',
    code: [
      fixture('svelte/app-violations.svelte'),
      `<script lang="ts">\nimport { ${MEMBERS.join(', ')}, Table } from '@polymorph/svelte-ui'\nconst s = [${lengths.map((entry) => `{ ${entry} }`).join(', ')}]\n</script>\n\n${[
        ...ELEMENTS.filter((element) => element !== 'body').flatMap((element) => [
          ...STYLES.map((css) => `<${element} style="${css}"></${element}>`),
          ...CLASSES.map((classes) => `<${element} class="${classes}"></${element}>`),
        ]),
        ...MEMBERS.flatMap((member) => [
          ...STYLES.map((css) => `<${member} style="${css}" />`),
          ...CLASSES.map((classes) => `<${member} class="${classes}" />`),
        ]),
        '<input type="search" /><select multiple></select><option>x</option><textarea></textarea><a href="/x" onclick={track}>x</a><tr onclick={open}></tr><div onclick={open}></div>',
      ].join('')}\n`,
    ],
  },
  solid: {
    filename: 'apps/relay/src/Inbox.tsx',
    code: [
      fixture('solid/app-violations.tsx'),
      `import { ${MEMBERS.join(', ')}, Table } from '@polymorph/solid-ui'\nexport const A = () => <>${[
        ...ELEMENTS.flatMap((element) => [
          ...STYLES.map((css) => `<${element} style="${css}" />`),
          ...CLASSES.map((classes) => `<${element} class="${classes}" />`),
        ]),
        ...MEMBERS.flatMap((member) => [
          ...STYLES.map((css) => `<${member} style={${styleObject(css)}} />`),
          ...CLASSES.map((classes) => `<${member} class="${classes}" />`),
        ]),
        '<div onclick={open} /><li on:click={open} /><button type="button" onClick={save}>Save</button><textarea value={note()} />',
      ].join('')}</>`,
    ],
  },
  angular: {
    filename: 'apps/relay/src/inbox.component.ts',
    code: [
      fixture('angular/app-violations.component.ts'),
      `import { Component } from '@angular/core'\n@Component({\n  selector: 'app-inbox',\n  template: \`${[
        ...ELEMENTS.filter((element) => element !== 'body').flatMap((element) => [
          ...STYLES.map((css) => `<${element} style="${css}"></${element}>`),
          ...CLASSES.map((classes) => `<${element} class="${classes}"></${element}>`),
        ]),
        ...MEMBERS.flatMap((member) => [
          ...STYLES.map((css) => `<pm-${kebab(member)} style="${css}"></pm-${kebab(member)}>`),
          ...CLASSES.map(
            (classes) => `<pm-${kebab(member)} class="${classes}"></pm-${kebab(member)}>`,
          ),
        ]),
        `<table><tr pmTableRow style="padding: 8px"></tr><tr (click)="open()"></tr></table>`,
        `<input type="search" /><input type="month" /><select multiple></select><option>x</option><textarea></textarea><a href="/x" (click)="track()">x</a><div (click)="open()"></div><pm-stack gap="12px"></pm-stack>`,
      ].join('')}\`,\n})\nexport class Inbox {}\n`,
    ],
  },
}

/** Application stylesheets, one need each, and the vocabulary's own. */
const STYLESHEETS = [
  fixture('app-css-violations.css'),
  ':root {\n  font-size: 81.25%;\n  --pm-accent-bg: red;\n  --pm-space-2: 1px;\n  --pm-control-height-md: 1px;\n  --pm-radius-sm: 0;\n  --pm-shadow-raised: none;\n}\n',
  '[data-mode="dark"] .a,\n[data-density="compact"] .b,\n[data-tone="inverse"] .c,\n[data-palette="petrol"] .d,\n[data-member="button"] .e,\n[data-member] .f {\n  color: red;\n}\n',
  '[data-member="dialog"][data-state="open"] .x {\n  animation: pop 200ms;\n}\n.hero {\n  transition: opacity 200ms;\n}\n',
]

interface Report {
  diagnostic: Diagnostic
  framework: Framework | 'css'
  code: string
}

const REPORTS: Report[] = []

beforeAll(async () => {
  for (const [framework, { filename, code }] of Object.entries(CORPUS) as [
    Framework,
    { filename: string; code: string[] },
  ][]) {
    for (const source of code) {
      const result = verifyCode(source, {
        filename,
        ...(framework === 'solid' || framework === 'angular' ? { framework } : {}),
      })
      expect(result.fatal, source.slice(0, 200)).toBeNull()
      for (const diagnostic of result.diagnostics)
        REPORTS.push({ diagnostic, framework, code: source })
    }
  }
  for (const sheet of STYLESHEETS) {
    for (const diagnostic of (await verifyCss(sheet)).diagnostics) {
      REPORTS.push({ diagnostic, framework: 'css', code: sheet })
    }
  }
})

describe('every answer a report gives', () => {
  it('is read from a corpus of reports in every framework', () => {
    for (const framework of ['react', 'vue', 'svelte', 'solid', 'angular', 'css'] as const) {
      expect(
        REPORTS.filter((report) => report.framework === framework).length,
        framework,
      ).toBeGreaterThan(framework === 'css' ? 10 : 100)
    }
  })

  it('names members, props and values the registry has, on the rung that solves it', () => {
    const faults = new Set<string>()
    for (const { diagnostic, framework } of REPORTS) {
      for (const fault of faultsIn(diagnostic.message, diagnostic.rule, framework))
        faults.add(fault)
    }
    expect([...faults]).toEqual([])
  })

  it('is written in the syntax of the file it is about', () => {
    const faults: string[] = []
    for (const { diagnostic, framework } of REPORTS) {
      const template = framework === 'vue' || framework === 'angular'
      for (const { span } of answersIn(diagnostic.message)) {
        const wrong =
          // A template binds a value with `:name` or `[name]`, never with JSX's braces.
          (template && /(?<![\w.:@-])[A-Za-z][\w-]*=\{/.test(span)) ||
          // An Angular template names a member by its selector.
          (framework === 'angular' && /^<[A-Z]/.test(span)) ||
          // JSX writes neither template's bindings.
          (!template && /(?:^|\s)(?::[a-z]|\[[a-z]|\([a-z]|@[a-z])[\w-]*\]?\)?=/.test(span))
        if (wrong) faults.push(`${framework}: \`${span}\` in ${diagnostic.message}`)
      }
    }
    expect(faults).toEqual([])
  })

  it('is what the fix writes, where the rule has one', () => {
    // A fix that writes code writes the report's first answer: the element it
    // leaves, read from the fixed source around the edit, holds the member and
    // every prop the answer names.
    const faults: string[] = []
    let checked = 0
    for (const { diagnostic, code } of REPORTS) {
      const fix = diagnostic.fix
      if (fix === null || fix.text === '') continue
      const fixed = code.slice(0, fix.range[0]) + fix.text + code.slice(fix.range[1])
      // The edit, widened to the tags it touches.
      const from = fix.text.includes('<') ? fix.range[0] : fixed.lastIndexOf('<', fix.range[0])
      const to = fixed.indexOf('>', fix.range[0] + fix.text.length) + 1
      const edit = fixed.slice(Math.max(from, 0), to > 0 ? to : undefined)
      const [answer] = answersIn(diagnostic.message)
      if (answer === undefined) {
        faults.push(`no answer beside a fix: ${diagnostic.message}`)
        continue
      }
      checked += 1
      // The element the answer names, as the fix leaves it.
      const at = answer.member === undefined ? 0 : edit.lastIndexOf(`<${answer.member}`)
      if (at < 0) {
        faults.push(`the fix writes ${edit}, the report \`${answer.span}\``)
        continue
      }
      const close = /(?<!=)>/.exec(edit.slice(at))
      const written =
        answer.member === undefined || close === null
          ? edit.slice(at)
          : edit.slice(at, at + close.index + 1)
      for (const prop of answer.props) {
        const value = prop.value === null || elided(prop.value) ? '' : prop.value
        if (
          !written.includes(`${prop.name}${value === '' ? '' : '='}`) ||
          !written.includes(value)
        ) {
          faults.push(`the fix writes ${written}, the report \`${answer.span}\``)
        }
      }
    }
    expect(checked).toBeGreaterThan(5)
    expect(faults).toEqual([])
  })
})

/* -------------------------------------------------------------------------- */
/* Every span the rules' sources write                                        */
/* -------------------------------------------------------------------------- */

/**
 * The text each string the sources write holds, a hole for each expression:
 * a string, a template and a `+` chain of them read as one, so a span split
 * across two strings is read whole.
 */
function writtenStrings(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const fold = (node: ts.Node): string | null => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
    if (ts.isTemplateExpression(node)) {
      return node.head.text + node.templateSpans.map((span) => `…${span.literal.text}`).join('')
    }
    if (ts.isParenthesizedExpression(node)) return fold(node.expression)
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = fold(node.left)
      const right = fold(node.right)
      if (left === null && right === null) return null
      return `${left ?? '…'}${right ?? '…'}`
    }
    return null
  }
  const visit = (node: ts.Node): void => {
    const folded = fold(node)
    if (folded !== null) {
      found.push(folded)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const SOURCES = [
  ...readdirSync(resolve(ROOT, 'packages/rules/src/rules'))
    .filter((file) => /\.ts$/.test(file) && !file.endsWith('.test.ts'))
    .map((file) => resolve(ROOT, 'packages/rules/src/rules', file)),
  ...readdirSync(resolve(ROOT, 'packages/rules/src/stylelint'))
    .filter((file) => /\.js$/.test(file))
    .map((file) => resolve(ROOT, 'packages/rules/src/stylelint', file)),
]

describe('every span the rules write', () => {
  it('names a member, a prop and a value the registry has', () => {
    const faults: string[] = []
    let read = 0
    for (const file of SOURCES) {
      for (const text of writtenStrings(file)) {
        for (const answer of answersIn(text)) {
          read += 1
          if (answer.member === undefined || answer.member.includes('…')) continue
          const owner = ownerOf(answer.member)
          if (owner === undefined) {
            faults.push(`${file}: \`${answer.span}\` names no member`)
            continue
          }
          for (const prop of answer.props) {
            if (prop.name.includes('…')) continue
            const fault = propFault(owner, prop, 'react')
            if (fault !== null) faults.push(`${file}: \`${answer.span}\`: ${fault}`)
          }
        }
      }
    }
    expect(read).toBeGreaterThan(50)
    expect(faults).toEqual([])
  })
})

describe('the law', () => {
  it('fails an answer that names a prop the member lacks, in every spelling', () => {
    for (const [answer, framework] of [
      ['`<Text variant="strong">`', 'react'],
      ['`<Text :weight="600">`', 'vue'],
      ['`<pm-text [weight]="600">`', 'angular'],
      ['`<Stack patch={{ p: 5 }}>`', 'react'],
      ['`<Stack :gap="13">`', 'vue'],
      ['`<pm-heading [level]="1">`', 'angular'],
      ['`<Table.Row interactiv>`', 'react'],
      ['`<tr pmTableRow [interactiv]="true">`', 'angular'],
      ['`<Button (press)="save()">`', 'angular'],
      ['`<Card :leading="…">`', 'vue'],
    ] as const) {
      expect(
        faultsIn(
          `Unexpected \`style\` on <div>. Use ${answer} (rung 1).`,
          'polymorph/no-raw-styles',
          framework,
        ),
        answer,
      ).not.toEqual([])
    }
  })

  it('passes the same answers written lawfully', () => {
    for (const [answer, framework] of [
      ['`<Text size="sm" tone="secondary">`', 'react'],
      ['`<Text :lines="1">`', 'vue'],
      ['`<pm-heading [level]="2">`', 'angular'],
      ['`<Stack p={5}>`', 'react'],
      ['`<tr pmTableRow [interactive]="true">`', 'angular'],
      ['`<Button (click)="save()">`', 'angular'],
      ["`<Card patch={{ p: 3, radius: 'sm' }}>` (rung 3)", 'react'],
    ] as const) {
      const rung = answer.endsWith(')') ? '' : ' (rung 1)'
      expect(
        faultsIn(
          `Unexpected \`style\` on <div>. Use ${answer}${rung}.`,
          'polymorph/no-raw-styles',
          framework,
        ),
        answer,
      ).toEqual([])
    }
  })

  it("names the props each member's look is, and only those", () => {
    for (const [member, span] of Object.entries(MEMBER_LOOKS)) {
      const [answer] = answersIn(span)
      expect(answer?.member, span).toBe(member)
      expect(
        faultsIn(`Its look is ${span} (rung 1).`, 'polymorph/no-raw-styles', 'react'),
        span,
      ).toEqual([])
    }
  })
})

/**
 * The need a declaration states, and what its answer names. The registry law
 * holds a name to what exists; these hold the answer to the need it answers:
 * an alignment is not a type size, a centring margin is not a gap of 0.
 */
describe('every need is answered by what makes it', () => {
  const advice = (code: string) =>
    verifyCode(
      `import { Stack, Inline, Grid, Text } from '@polymorph/react-ui'\nexport const A = () => ${code}`,
      { filename: 'apps/relay/src/Inbox.tsx' },
    )
      .diagnostics.filter((diagnostic) => diagnostic.rule === 'polymorph/no-raw-styles')
      .map((diagnostic) => diagnostic.message)
      .join('\n')

  it.each([
    ['<Stack style={{ padding: 16 }} />', '`<Stack p={5}>` (rung 1)', 'patch'],
    [
      '<Inline className="gap-2 items-baseline" />',
      '`<Inline gap={3} align="baseline">` (rung 1)',
      'patch',
    ],
    ["<Grid style={{ alignItems: 'center' }} />", '`<Grid align="center">`', 'patch'],
    ['<Text style={{ fontWeight: 600 }} />', '`<strong>` inside `<Text>`', 'variant'],
    ['<Text className="text-sm" />', '`<Text size="…" tone="…" lines={…}>`', 'variant'],
    ["<p style={{ textAlign: 'center' }} />", '`<Stack align="center">`', 'size='],
    ['<div className="text-center" />', '`<Stack align="center">`', 'size='],
    ["<div style={{ margin: '0 auto' }} />", '`<Stack align="center">`', 'gap={0}'],
    ['<div className="mx-auto" />', '`<Stack align="center">`', 'gap='],
    ['<div style={{ margin: 0 }} />', 'a margin of 0 can go', 'gap={0}'],
    ['<div style={{ marginTop: 8 }} />', '`<Stack gap={3}>`', 'Bespoke'],
    ['<div style={{ flex: 1 }} />', '`<Inline justify="between">`', 'Bespoke'],
    ['<div className="flex-1" />', '`<Inline justify="between">`', 'Compose'],
    ["<div style={{ position: 'sticky', top: 0 }} />", '`<DetailPage stickyAside>`', 'Bespoke'],
    ["<div style={{ overflow: 'auto' }} />", '`<ScrollArea label="…">`', 'has no member prop'],
    [
      '<div style={{ maxWidth: 640 }} />',
      '`<AppShell contentLayout="page">`',
      'has no member prop',
    ],
    ['<div className="truncate" />', '`<Text lines={1}>`', 'Compose'],
    ['<div style={{ WebkitLineClamp: 2 }} />', '`<Text lines={2}>`', 'Bespoke'],
    [
      "<div style={{ display: 'grid', gridTemplateColumns: '200px 1fr' }} />",
      'equal tracks',
      'p={',
    ],
    [
      "<div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }} />",
      '`<Grid columns={3}>`',
      'Bespoke',
    ],
    ["<div style={{ lineHeight: '24px' }} />", 'part of the type step', 'fixed size'],
    [
      "<div style={{ position: 'absolute', left: 4 }} />",
      '`left` have no member prop',
      'has no member prop',
    ],
    ['<span className="text-sm text-gray-500" />', 'the enclosing `<Text>`', 'Heading'],
    ["<h1 style={{ fontSize: '24px' }} />", '`<Heading level={2}>`', 'level={3}'],
  ])('%s', (code, named, refused) => {
    const message = advice(code)
    expect(message).toContain(named)
    expect(message).not.toContain(refused)
  })

  it('answers a grid track, an offset and a type length by what they are', () => {
    const lengths = advice(
      "<></>\nconst s = [{ gridTemplateColumns: '200px 1fr' }, { top: '8px' }, { letterSpacing: '1px' }]",
    )
    expect(lengths).toContain('`grid-template-columns`: `<Grid columns={…}>` draws equal tracks')
    expect(lengths).toContain('`top` has no member prop')
    expect(lengths).toContain('`letter-spacing` is part of the type step')
    expect(lengths).not.toContain('write `gap={…}`')
  })
})

describe('the Angular parts drawn on an element of their own', () => {
  it('are the parts the Angular vocabulary declares as an element with an attribute', () => {
    const selectors = new Set<string>()
    const visit = (directory: string): void => {
      for (const name of readdirSync(directory)) {
        const path = resolve(directory, name)
        if (statSync(path).isDirectory()) visit(path)
        else if (name.endsWith('.ts')) {
          for (const match of readFileSync(path, 'utf8').matchAll(
            /selector: '([a-z]+)\[pm([A-Z]\w*)\]'/g,
          )) {
            selectors.add(`${match[1]} ${match[2]}`)
          }
        }
      }
    }
    visit(resolve(ROOT, 'packages/angular-ui/src'))
    // Each part of the vocabulary drawn on an element is in the table, with its element.
    const parts = [...selectors].filter((selector) => {
      const joined = selector.split(' ')[1] as string
      return JOINED.has(joined) && (JOINED.get(joined) as string).includes('.')
    })
    expect(
      Object.entries(ANGULAR_HOST_PARTS)
        .map(([part, host]) => `${host} ${part.replace('.', '')}`)
        .sort(),
    ).toEqual(parts.sort())
  })
})
