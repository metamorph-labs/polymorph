import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ROOT } from './project.fixture'
import { jsonSchema, SCHEMA_DIR, schemaFiles } from './schema'

/**
 * The project format's published JSON Schemas: written from the shapes the checker reads, so an
 * editor that reads them and the checker agree on what a file may hold.
 */

describe('the published schemas', () => {
  it('are what `pnpm project:schema` writes from the shapes now, and nothing else is in their folder', () => {
    const dir = resolve(ROOT, SCHEMA_DIR)
    const files = schemaFiles()
    expect(readdirSync(dir).sort()).toEqual([...files.keys()].sort())
    for (const [name, text] of files) {
      expect(
        readFileSync(resolve(dir, name), 'utf8'),
        `${name} is stale: run \`pnpm project:schema\``,
      ).toBe(text)
    }
  })

  it('name the draft they follow, what writes them and the fields each document requires', () => {
    const schemas = jsonSchema()
    for (const schema of Object.values(schemas)) {
      expect(schema['$schema']).toBe('https://json-schema.org/draft/2020-12/schema')
      expect(schema['$comment']).toMatch(/^Written by `pnpm project:schema`/)
    }
    expect(schemas['project.schema.json']?.['required']).toEqual([
      'format',
      'polymorph',
      'name',
      'main',
      'screens',
      'blocks',
    ])
    expect(schemas['canvas.schema.json']?.['required']).toEqual([
      'frames',
      'groups',
      'arrows',
      'notes',
    ])
    expect(schemas['comments.schema.json']?.['required']).toEqual(['threads'])
    expect(schemas['assets.schema.json']?.['required']).toEqual(['assets'])
    expect(schemas['block.schema.json']?.['required']).toEqual(['id', 'name', 'root'])
  })
})
