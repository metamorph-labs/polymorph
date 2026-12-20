import { PreviewStage } from '../../harness/studio/PreviewStage'
import type { StudioSlotProps } from '../shell/slots'
import { ScreenPreview, type PreviewView } from './ScreenPreview'

/** The named device nearest a width the view holds, for a preview that draws named devices. */
function namedDevice(device: StudioSlotProps['view']['device']): PreviewView['device'] {
  if (typeof device !== 'number') return device
  if (device < 600) return 'phone'
  return device < 1100 ? 'tablet' : 'desktop'
}

/**
 * The preview joined to Studio's view store: the screen, its state, the device, the mode and the
 * direction are the view's, so looking at another screen is no change to save or to undo.
 */
export function StudioPreview({ project, view, setView }: StudioSlotProps) {
  const shown: PreviewView = {
    screen: view.screen,
    state: view.state,
    device: namedDevice(view.device),
    mode: view.mode,
    dir: view.dir,
  }
  return (
    <PreviewStage startPanel={view.panels.design} endPanel={view.panels.history}>
      <ScreenPreview project={project} view={shown} onViewChange={(next) => setView(next)} />
    </PreviewStage>
  )
}
