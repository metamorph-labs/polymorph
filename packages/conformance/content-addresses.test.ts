import { resolve } from 'node:path'

import { buildRegistry } from '@polymorph/registry'
import { ADDRESS_KEYS, ADDRESSES_FROM_TEXT } from '@polymorph/registry/runtime-members'
import { describe, expect, it } from 'vitest'

import { APP_ADDRESSES, CONTENT_ADDRESSES, CONTENT_PROPS, CONTENT_TYPES } from './src/address-props'

/**
 * The lists of addresses (`src/address-props.ts`) held to the registry. Every prop, part prop and
 * data type field the run-time screen treats as an address is sorted into exactly one list, so a
 * new one fails here until it is sorted. Every member prop that takes a value holding a content
 * address is one the law in `src/content-addresses.ts` draws in every web renderer.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const registry = buildRegistry(ROOT)

const members = [...registry.components, ...registry.exceptions.primitives]
const props = [
  ...members.flatMap((member) => [
    ...member.props.map((prop) => ({ ...prop, where: `${member.name}.${prop.name}` })),
    ...('parts' in member ? member.parts : []).flatMap((part) =>
      part.props.map((prop) => ({ ...prop, where: `${member.name}.${part.name}.${prop.name}` })),
    ),
  ]),
  ...registry.dataTypes.flatMap((type) =>
    type.fields.map((field) => ({ ...field, where: `${type.name}.${field.name}` })),
  ),
]

describe('every address is sorted by who writes it', () => {
  const addresses = props
    .filter((prop) => ADDRESS_KEYS.has(prop.name.split('.').at(-1) ?? ''))
    .map(({ where }) => where)

  it('finds the addresses where the vocabulary has them', () => {
    expect(addresses.length).toBeGreaterThan(20)
    expect(addresses).toContain('CitationSource.href')
    expect(addresses).toContain('CommentThread.Comment.avatar')
  })

  it('puts each address in exactly one list', () => {
    for (const where of addresses) {
      const sorted = Number(where in CONTENT_ADDRESSES) + Number(where in APP_ADDRESSES)
      expect(sorted, `${where} is in ${sorted} lists: add it to one in address-props.ts`).toBe(1)
    }
  })

  it('lists only addresses the vocabulary has', () => {
    for (const where of [...Object.keys(CONTENT_ADDRESSES), ...Object.keys(APP_ADDRESSES)]) {
      expect(addresses, where).toContain(where)
    }
  })
})

describe('every prop that carries a content address is drawn by the law', () => {
  const names = new RegExp(`\\b(?:${CONTENT_TYPES.join('|')})\\b`)
  const owners = Object.keys(CONTENT_ADDRESSES).map((where) => where.split('.')[0] ?? '')

  it('names a type for each content address, as its owner or the document that holds it', () => {
    const types = new Set(registry.dataTypes.map((type) => type.name))
    for (const type of CONTENT_TYPES) expect(types.has(type), type).toBe(true)
    // A document's links are marks, which the document holds: a mark is never a prop.
    expect(owners.sort()).toEqual(['CitationSource', 'RichTextMark'])
  })

  it('is every prop that takes a content type, and the text of every member that parses Markdown', () => {
    const carried = members.flatMap((member) =>
      member.props
        .filter((prop) => names.test(prop.type) && !prop.type.includes('=>'))
        .map((prop) => `${member.name}.${prop.name}`),
    )
    const written = [...ADDRESSES_FROM_TEXT].map((member) => `${member}.children`)
    expect([...carried, ...written].sort()).toEqual([...CONTENT_PROPS].sort())
  })
})
