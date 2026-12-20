import type { StudioSlotProps } from '../shell/slots'
import { editedPairing } from '../state/pairing'
import { AssetsPanel } from '../assets/AssetsPanel'
import { DesignPanel } from './DesignPanel'

/** The design panel joined to Studio's stores: the body of the page's design slot. */
export function StudioDesign(props: StudioSlotProps) {
  const { project, dispatch, view, setView } = props
  return (
    <DesignPanel
      project={project}
      pairing={editedPairing(project, view.pairing)}
      dispatch={(ops, options) => dispatch([...ops], options)}
      onPairingChange={(pairing) => setView({ pairing })}
      brand={<AssetsPanel {...props} />}
    />
  )
}
