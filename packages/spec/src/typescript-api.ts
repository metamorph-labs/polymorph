import type ts from 'typescript'

/**
 * TypeScript's compiler API, as the emitters take it.
 *
 * The Angular, SwiftUI and Compose emitters read an input's type with the compiler's parser. They
 * take the API as an argument instead of importing it, so the same emitters run in a page, which
 * loads TypeScript only when a screen has inputs to read. The node entry (`emit.ts`) passes the
 * package it imports.
 */
export type TypeScript = typeof ts

/** The API, or a fault that names the caller's mistake when a screen with inputs was given none. */
export function given(api: TypeScript | null): TypeScript {
  if (api === null) {
    throw new Error(
      'This screen has inputs, and their types are read with TypeScript’s parser, which the ' +
        'emitter was not given.',
    )
  }
  return api
}
