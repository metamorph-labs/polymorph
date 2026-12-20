import { ConfirmDialog } from '@polymorph/react-ui'

import { useProjectState, useSession } from '../state/context'

/**
 * The question a link asks before Studio takes in what it carries: it names the theme or the
 * screen, and where it will go. A yes adds it as one step, which undo takes back.
 */
export function LinkDialog() {
  const session = useSession()
  const { offer, project, writable } = useProjectState()
  if (offer === null) return null
  const into =
    project !== null && writable
      ? `Studio adds it to “${project.manifest.name}” as one step you can undo.`
      : 'Studio starts a new project with it.'
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) session.declineLink()
      }}
      title={
        offer.kind === 'theme' ? 'Add the look from this link?' : 'Add the screen from this link?'
      }
      description={`This link brings ${offer.arrives}. ${into}`}
      confirmLabel={offer.kind === 'theme' ? 'Add the look' : 'Add the screen'}
      cancelLabel="Not now"
      onConfirm={() => void session.acceptLink()}
    />
  )
}
