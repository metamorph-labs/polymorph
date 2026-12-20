import {
  Badge,
  EmptyState,
  Inline,
  PageHeader,
  Toolbar,
  type ToolbarItem,
} from '@polymorph/react-ui'
import { useEffect } from 'react'

import { loadSystemFonts } from '../fonts'
import { Canvas } from '../harness/studio/Canvas'
import { OverlayPanel } from '../harness/studio/OverlayPanel'
import { StudioLayout } from '../harness/studio/StudioLayout'
import { useMeta } from '../meta'
import { DEFAULT_SYSTEM, findSystem } from '../themes'

/**
 * Studio: where a designer makes their product's own design system and designs its screens with
 * it, in the browser (`docs/studio.md`). The page is reached at `/studio` and is a chunk of its
 * own, so no other page of the site loads it (`pages.ts`).
 *
 * The page is composed from members. What no member can be, the canvas, the panel that floats
 * over it and the frame that holds them, is in `src/harness/studio/`, whose README names each
 * piece and the rules it keeps.
 */

/**
 * The pairing Studio's own interface wears: the site's default system with that system's own
 * palette, whatever look the site has been switched to. A project's screens wear the project's
 * system, never this one.
 */
export const STUDIO_PAIRING = {
  system: DEFAULT_SYSTEM,
  palette: findSystem(DEFAULT_SYSTEM).defaultPalette,
}

/** Opens nothing yet: the project commands are shown, and disabled, until projects exist. */
const nothing = () => {}

/** The commands on a whole project, in the order a design tool's File menu lists them. */
const PROJECT_COMMANDS: ToolbarItem[] = [
  { id: 'new', label: 'New', disabled: true, onSelect: nothing },
  { id: 'open', label: 'Open', disabled: true, onSelect: nothing },
  { id: 'save', label: 'Save', disabled: true, onSelect: nothing },
]

export function StudioPage() {
  useMeta({
    title: 'Studio',
    description:
      'Make your product’s own design system and design its screens with it, right in your browser. Every screen follows the system you set.',
  })

  // The fonts of the system the page wears. The site loads the fonts of the system on `<html>`,
  // and this one is drawn in a scope of its own.
  useEffect(() => {
    loadSystemFonts(STUDIO_PAIRING.system)
  }, [])

  return (
    <StudioLayout
      pairing={STUDIO_PAIRING}
      bar={
        <Inline justify="between" align="baseline" gap={4} wrap>
          <Inline gap={3} align="baseline">
            <PageHeader title="Studio" />
            <Badge tone="accent">Beta</Badge>
          </Inline>
          <Toolbar label="Project" items={PROJECT_COMMANDS} />
        </Inline>
      }
    >
      <Canvas
        label="Screens"
        description="Drag the canvas, scroll or use the arrow keys to move around. Scroll with Control or Command held, or press plus and minus, to zoom. Press zero to return to 100%."
        zoomLabel="Zoom"
      />
      <OverlayPanel
        title="Design"
        collapseLabel="Hide the design panel"
        expandLabel="Show the design panel"
        resizeLabel="Resize the design panel"
      >
        <EmptyState
          icon="droplet"
          headingLevel={3}
          title="No project open yet"
          description="This panel will hold your design system: its colours, type, corners and spacing, with the simple choices first. Every screen on the canvas follows what you set here."
        />
      </OverlayPanel>
    </StudioLayout>
  )
}
