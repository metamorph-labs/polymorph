import type { KeyCommand } from '../shell/commands'
import type { StudioSlotProps } from '../shell/slots'
import { savePictures } from './store'

/**
 * The key that saves pictures of what is selected on the canvas: Shift with Command or Control
 * and E, the key design tools export with. One frame is saved as a PNG and several as a PDF.
 *
 * `selectedFrames` reads the frames selected on the canvas, which the page holds; a selected group
 * gives its frames.
 */
export function pictureKeys(
  selectedFrames: (slot: StudioSlotProps) => readonly string[],
): KeyCommand {
  return {
    id: 'pictures',
    run(keys, _target, slot) {
      if (!(keys.metaKey || keys.ctrlKey) || !keys.shiftKey || keys.altKey) return false
      if (keys.key.toLowerCase() !== 'e') return false
      return savePictures(slot.project, selectedFrames(slot))
    },
  }
}
