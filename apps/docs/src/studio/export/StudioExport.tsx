import { REGISTRY } from '../../registry'
import { useProjectState, useSession, useView } from '../state/context'
import { editedPairing } from '../state/pairing'
import { ExportDialog } from './ExportDialog'

/** The export dialog joined to Studio's session: it exports the pairing the design panel edits. */
export function StudioExport({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const session = useSession()
  const { project } = useProjectState()
  const view = useView()
  if (project === null) return null
  return (
    <ExportDialog
      open={open}
      onOpenChange={onOpenChange}
      project={project}
      pairing={editedPairing(project, view.pairing)}
      registry={REGISTRY}
      download={(name, file) => session.downloadFile(name, file)}
      folder={session.folder()}
    />
  )
}
