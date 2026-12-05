import type { CodeTokenKind } from '@polymorph/theme'

/**
 * A run of highlighted code: its text, and the kind it is drawn as. A run with
 * no kind is drawn as the code's own text colour, `text.primary`.
 */
export interface CodeToken {
  text: string
  kind?: CodeTokenKind
}
