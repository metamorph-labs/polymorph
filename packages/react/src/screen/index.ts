/**
 * `@polymorph/react/screen`: a screen a model writes, drawn in React at run
 * time.
 *
 * An agent inside a product writes a `polymorph-screen/1` document, and the
 * host draws it at once with its own members, in its own theme, as the
 * document streams in. What the person does with it reaches the host as data:
 * `{ name, args, values }` for each action. Everything a document may do is
 * decided by the run-time core every renderer shares (`@polymorph/screen`);
 * this entry turns what the core resolves into React.
 *
 * It is a subpath of its own, so an application that imports the foundation's
 * root loads none of it. The foundation knows no member: the host passes the
 * components it draws with (`import * as members from '@polymorph/react-ui'`,
 * or a map `createScreenMembers` makes from the selective exports of
 * `@polymorph/react-ui/screen`).
 *
 *  - `ScreenView`: draws a document, or a model's answer as text while it
 *    streams, with any member map, against the complete vocabulary.
 *  - `SelectiveScreenView`: the same view for a map `createScreenMembers`
 *    made. It ships the metadata of the members that map names and no others.
 *  - `useScreen` and `ScreenDrawing`: the two halves of `ScreenView`, for a host
 *    that reads the screen's values or draws it in a place of its own.
 *  - `componentFor`: the component a name resolves to among the host's members.
 */

export { ScreenDrawing } from './draw'
export type { DrawOptions, FaultCause, ScreenDrawingProps } from './draw'

export { componentFor, createScreenMembers, defineScreenMember } from './members'
export type {
  MemberComponent,
  ScreenMemberDefinition,
  ScreenMembers,
  ScreenMemberSelection,
} from './members'

export { SelectiveScreenView } from './view'
export { ScreenView } from './view-full'
export { useScreen } from './use'
export type { ScreenSource, ScreenViewProps } from './view'

export { parsePartial } from '@polymorph/screen/partial'
export type { PartialDocument } from '@polymorph/screen/partial'
export type { Drawn, Screen, ScreenAction, ScreenFault, ScreenNode } from '@polymorph/screen/walk'
