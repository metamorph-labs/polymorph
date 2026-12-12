'use client'

import type { ReactNode } from 'react'

import { VOCABULARY } from '@polymorph/screen/vocabulary'

import { selectionFor, vocabularyFor } from './members'
import { useScreenDrawing, type ScreenViewProps } from './view'

/**
 * A screen a model wrote, drawn with the host's members in the host's theme.
 *
 * ```tsx
 * import * as members from '@polymorph/react-ui'
 * import { ScreenView } from '@polymorph/react/screen'
 *
 * <ScreenView
 *   text={answer}
 *   streaming={!done}
 *   members={members}
 *   data={{ tickets }}
 *   onAction={({ name, args, values }) => agent.send({ name, args, values })}
 * />
 * ```
 *
 * It draws any member map: the vocabulary's whole index, a vendored copy, a
 * map of the host's own, or one `createScreenMembers` made. A map that names
 * no vocabulary is read against the complete one, which this module imports,
 * so an application that draws with `ScreenView` ships the complete
 * vocabulary's metadata. `SelectiveScreenView` is the same view without it.
 * The two are in files of their own, so a bundler leaves out the one an
 * application does not import.
 */
export function ScreenView(props: ScreenViewProps): ReactNode {
  const selection = selectionFor(props.members)
  const vocabulary =
    props.vocabulary ?? selection?.vocabulary ?? vocabularyFor(props.members) ?? VOCABULARY
  return useScreenDrawing(props, vocabulary, selection?.names)
}
