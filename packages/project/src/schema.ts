import { jsonSchema as shapeSchema, type JsonSchema, type Shape } from '@polymorph/registry/shape'

import {
  ASSETS_FILE_SHAPE,
  BLOCK_SHAPE,
  CANVAS_SHAPE,
  COMMENTS_FILE_SHAPE,
  MANIFEST_SHAPE,
} from './shape'

/**
 * The project format's published JSON Schemas, one for each document a project folder holds
 * beside its screens, systems and palettes: the manifest, a block, the asset list, the canvas and
 * the comments. They come from the same shapes the checker validates against (`shape.ts`), so a
 * document the published schema accepts is one whose shape the checker accepts.
 *
 * A screen is published as the screen spec's schema, and a system and a palette as the theme's.
 * `pnpm project:schema` writes these to `packages/project/schema/`, which the package publishes.
 */

/** The folder the schemas are written to, from the repository's root. */
export const SCHEMA_DIR = 'packages/project/schema'

/** Each published document's schema file, and the shape it is written from. */
export const SCHEMA_DOCUMENTS: Readonly<Record<string, { title: string; shape: Shape }>> = {
  'project.schema.json': {
    title: 'A Polymorph project’s manifest, `project.json`',
    shape: MANIFEST_SHAPE,
  },
  'block.schema.json': {
    title: 'A Polymorph project’s block, `blocks/<name>.json`',
    shape: BLOCK_SHAPE,
  },
  'assets.schema.json': {
    title: 'A Polymorph project’s asset list, `assets/assets.json`',
    shape: ASSETS_FILE_SHAPE,
  },
  'canvas.schema.json': {
    title: 'A Polymorph project’s canvas, `canvas.json`',
    shape: CANVAS_SHAPE,
  },
  'comments.schema.json': {
    title: 'A Polymorph project’s comments, `comments.json`',
    shape: COMMENTS_FILE_SHAPE,
  },
}

/** The published schema of each document, by its file name. */
export function jsonSchema(): Record<string, JsonSchema> {
  return Object.fromEntries(
    Object.entries(SCHEMA_DOCUMENTS).map(([file, { title, shape }]) => [
      file,
      {
        $schema: 'https://json-schema.org/draft/2020-12/schema',
        $comment:
          'Written by `pnpm project:schema` from packages/project/src/shape.ts. Do not edit.',
        title,
        ...shapeSchema(shape),
      },
    ]),
  )
}

/** Each schema file's text, as `pnpm project:schema` writes it: two-space JSON, a final newline. */
export function schemaFiles(): Map<string, string> {
  return new Map(
    Object.entries(jsonSchema()).map(([file, schema]) => [
      file,
      `${JSON.stringify(schema, null, 2)}\n`,
    ]),
  )
}
