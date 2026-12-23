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
      ? `It’s added to “${project.manifest.name}”. You can undo it.`
      : 'It opens in a new project.'
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) session.declineLink()
      }}
      title={offer.kind === 'theme' ? 'Add this look?' : 'Add this screen?'}
      description={`The link has ${offer.arrives}. ${into}`}
      confirmLabel={offer.kind === 'theme' ? 'Add the look' : 'Add the screen'}
      cancelLabel="Cancel"
      onConfirm={() => void session.acceptLink()}
    />
  )
}
