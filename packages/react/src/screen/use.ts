'use client'

import { VOCABULARY } from '@polymorph/screen/vocabulary'

import { useScreenWithVocabulary, type ScreenSource } from './view'

/**
 * A screen kept for a component's life. `ScreenView` uses the selective
 * vocabulary attached to its member map; this lower-level hook keeps the
 * complete vocabulary as its backwards-compatible default.
 */
export function useScreen(source: ScreenSource) {
  return useScreenWithVocabulary(source, source.vocabulary ?? VOCABULARY)
}
