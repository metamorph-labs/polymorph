import { Button, Menu } from '@polymorph/react-ui'

import { ZOOM_MAX, ZOOM_MIN, zoomPercent } from '../../harness/studio/view'
import { chordText } from '../shell/keys'

export interface ZoomControlsProps {
  /** The canvas's zoom, where 1 is a screen at its own size. */
  zoom: number
  /** Zooms in (1) or out (-1) by one step, round the middle of what is in view. */
  onStep: (direction: 1 | -1) => void
  /** Shows the screens at their own size. */
  onFull: () => void
  /** Shows every frame. */
  onAll: () => void
  /** Shows what is selected; absent while nothing is. */
  onSelection?: () => void
}

/**
 * The canvas's zoom, for a pointer: out, how far it is zoomed, in. The percentage opens the zooms
 * a designer asks for by name, each with the key that does the same (`CanvasArea.tsx`).
 */
export function ZoomControls({ zoom, onStep, onFull, onAll, onSelection }: ZoomControlsProps) {
  const percent = `${String(zoomPercent(zoom))}%`
  return (
    <>
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        icon="remove"
        iconOnly
        label="Zoom out"
        disabled={zoom <= ZOOM_MIN}
        onClick={() => onStep(-1)}
      />
      <Menu
        align="end"
        trigger={
          <Button
            variant="ghost"
            tone="neutral"
            size="sm"
            label={percent}
            aria-label={`Zoom, ${percent}`}
          />
        }
        items={[
          {
            label: 'Show every screen',
            kbd: chordText({ key: '1', shift: true }),
            onSelect: onAll,
          },
          {
            label: 'Show the selection',
            kbd: chordText({ key: '2', shift: true }),
            disabled: onSelection === undefined,
            onSelect: () => onSelection?.(),
          },
          { label: 'Actual size, 100%', kbd: '0', onSelect: onFull },
        ]}
      />
      <Button
        variant="ghost"
        tone="neutral"
        size="sm"
        icon="add"
        iconOnly
        label="Zoom in"
        disabled={zoom >= ZOOM_MAX}
        onClick={() => onStep(1)}
      />
    </>
  )
}
