import type { Project } from '@polymorph/project'
import {
  Alert,
  Badge,
  Button,
  Heading,
  Inline,
  Kbd,
  List,
  Separator,
  Stack,
  Switch,
  Text,
} from '@polymorph/react-ui'
import { prefersReducedMotion } from '@polymorph/react/motion'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { ScreenFrame, type FrameRequest } from '../../harness/studio/ScreenFrame'
import type { FrameRect, FrameViews } from '../../screen/protocol'
import {
  pairingOf,
  pairingSheet,
  screenAssets,
  screenBlocks,
  systemFonts,
} from '../preview/request'
import { screenTitle } from '../screen/names'
import { elementOf, elementWords, placeWords } from './flows'
import { Hotspots } from '../../harness/studio/Hotspots'
import { PlayerSurface } from '../../harness/studio/PlayerSurface'
import { PlayStage, type StageChange } from '../../harness/studio/PlayStage'
import { screenMotion, type ScreenMotion } from './motion'
import {
  firstStep,
  leadsOf,
  nextStep,
  type Lead,
  type PlayLook,
  type PlayStart,
  type PlayStep,
} from './play'

/**
 * Play: the project's screens as a person will use them, over the whole page. The screen is drawn
 * live at its width, in its system, and its controls work: a person types into its fields and
 * opens its menus. A press on an element that has an arrow opens the screen the arrow goes to, in
 * the state it names, with the system's own motion for the change; a press on anything else does
 * what the element does on its own. Back returns to the screen before, Start again to the first,
 * and Close or Escape ends the play.
 *
 * Beside the screen, a list says where the screen leads, and each entry follows its arrow: that
 * is the way by keyboard and with a reader. While focus is on the player (not inside the screen),
 * Backspace goes back, R starts again, H shows where a press leads and Escape closes. Each screen
 * that opens is said.
 *
 * Each screen is drawn as the frame on the canvas the arrow runs to, with that frame's width,
 * light or dark, direction and look, and as the screen before was when no frame of it is on the
 * canvas.
 */

/** How long a screen waits for its frame to say it has drawn before it arrives anyway, in ms. */
const ARRIVE_AT_THE_LATEST = 5000

export interface PrototypePlayerProps {
  project: Project
  start: PlayStart
  /** How a screen with no frame on the canvas is drawn at first. */
  look: PlayLook
  /** The system and palette Studio's interface wears. */
  pairing: { system: string; palette: string }
  onClose: () => void
  /** The address of the screen page. */
  src?: string
  /**
   * The views every screen is seen through (`views/views.ts`). With reduced motion on, a screen
   * changes as it does for a person who asks for less motion.
   */
  views?: FrameViews
}

/** A width in words, as the device it is: "Phone", or "1100 wide". */
function widthWords(width: number): string {
  if (width === 390) return 'Phone, 390 wide'
  if (width === 834) return 'Tablet, 834 wide'
  if (width === 1280) return 'Desktop, 1280 wide'
  return `${String(width)} wide`
}

/** A change that is under way: the steps it leads to, and how it moves. */
interface Going {
  id: number
  steps: PlayStep[]
  travel: number
  motion: ScreenMotion
  /** The screen it opens, in words, which is said once it is drawn. */
  place: string
}

export function PrototypePlayer({
  project,
  start,
  look,
  pairing,
  onClose,
  src,
  views,
}: PrototypePlayerProps) {
  const [steps, setSteps] = useState<PlayStep[]>(() => {
    const first = firstStep(project, start, look)
    return first === null ? [] : [first]
  })
  const [change, setChange] = useState<StageChange | null>(null)
  const [layout, setLayout] = useState<Record<string, FrameRect> | null>(null)
  const [hints, setHints] = useState(false)
  const [said, setSaid] = useState('')
  const going = useRef<Going | null>(null)
  const waiting = useRef<{ next: PlayStep[]; forward: boolean } | null>(null)
  // The change whose next screen is waiting to be drawn.
  const arriving = useRef<Going | null>(null)
  const count = useRef(0)

  const step = steps[steps.length - 1]
  const screen = step === undefined ? undefined : project.screens[step.screen]
  const wearing =
    screen === undefined ? project.manifest.main : (step?.theme ?? pairingOf(project, screen))
  const system = project.systems[wearing.system]
  const sheet = useMemo(
    () => pairingSheet(project.systems, project.palettes, wearing),
    [project.systems, project.palettes, wearing],
  )
  const fonts = useMemo(
    () => (system === undefined ? [] : systemFonts(project.assets, project.files, system)),
    [project.assets, project.files, system],
  )
  const blocks = useMemo(
    () => (screen === undefined ? {} : screenBlocks(project.blocks, screen)),
    [project.blocks, screen],
  )
  const assets = useMemo(
    () => (screen === undefined ? {} : screenAssets(project.files, screen, blocks)),
    [project.files, screen, blocks],
  )
  const request = useMemo<FrameRequest | null>(
    () =>
      step === undefined || screen === undefined || !('css' in sheet)
        ? null
        : {
            screen: screen as unknown as Record<string, unknown>,
            blocks,
            assets,
            pairing: wearing,
            themeCSS: sheet.css,
            fonts,
            mode: step.mode,
            dir: step.dir,
            ...(step.state === undefined ? {} : { state: step.state }),
            ...(views === undefined ? {} : { views }),
          },
    [step, screen, sheet, blocks, assets, wearing, fonts, views],
  )

  const place =
    step === undefined
      ? ''
      : placeWords(project, {
          screen: step.screen,
          ...(step.state === undefined ? {} : { state: step.state }),
        })
  const leads = step === undefined ? [] : leadsOf(project, step)
  // The screen to say once it is drawn: the first, then each that opens.
  const toSay = useRef<string | null>(place)

  /** Starts a change to `next`, going forward or back. A change under way finishes first. */
  function go(next: PlayStep[], forward: boolean) {
    const target = next[next.length - 1]
    if (target === undefined) return
    // A press while a screen changes is kept, the last one only, and acted on once it has arrived.
    if (going.current !== null || arriving.current !== null) {
      waiting.current = { next, forward }
      return
    }
    waiting.current = null
    const targetScreen = project.screens[target.screen]
    if (targetScreen === undefined) return
    const motion = screenMotion(
      project,
      target.theme ?? pairingOf(project, targetScreen),
      views?.reducedMotion === true || prefersReducedMotion(),
    )
    // Forward travels toward the start of the line of reading, as a page does when the next one
    // comes in from its end.
    const sign = (forward ? 1 : -1) * (target.dir === 'rtl' ? -1 : 1)
    count.current += 1
    const change: Going = {
      id: count.current,
      steps: next,
      travel: sign * motion.distance,
      motion,
      place: placeWords(project, {
        screen: target.screen,
        ...(target.state === undefined ? {} : { state: target.state }),
      }),
    }
    going.current = change
    setChange({ id: change.id, phase: 'leave', travel: change.travel, half: motion.exit })
  }

  function follow(lead: Lead) {
    if (step === undefined) return
    go([...steps, nextStep(project, step, lead.arrow.to)], true)
  }
  const back = () => {
    if (steps.length > 1) go(steps.slice(0, -1), false)
  }
  const restart = () => {
    if (steps.length > 1) go(steps.slice(0, 1), false)
  }

  /** The screen on show has left: the next is drawn, and arrives once it has been. */
  function onLeft(id: number) {
    const change = going.current
    if (change === null || change.id !== id) return
    going.current = null
    arriving.current = change
    toSay.current = change.place
    setLayout(null)
    setSteps(change.steps)
    // A frame that never says it has drawn would leave Play deaf to every press after this one,
    // so the screen arrives after a while whatever the frame says.
    window.setTimeout(() => {
      if (arriving.current === change) onDrawn()
    }, ARRIVE_AT_THE_LATEST)
  }

  function arrive() {
    const change = arriving.current
    if (change === null) return
    arriving.current = null
    setChange({ id: change.id, phase: 'enter', travel: change.travel, half: change.motion.enter })
    const pressed = waiting.current
    if (pressed !== null) queueMicrotask(() => go(pressed.next, pressed.forward))
  }

  function onDrawn() {
    arrive()
    if (toSay.current !== null) {
      setSaid(`Now showing ${toSay.current}`)
      toSay.current = null
    }
  }

  // A screen that cannot be drawn arrives at once, with what is wrong in its place.
  useEffect(() => {
    if (request === null) arrive()
  })

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return
    const target = event.target
    if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable]'))
      return
    const key = event.key.toLowerCase()
    if (key === 'backspace') back()
    else if (key === 'r') restart()
    else if (key === 'h') setHints((shown) => !shown)
    else return
    event.preventDefault()
  }

  const spots = leads.flatMap((lead) => {
    const rect = layout?.[lead.element]
    return rect === undefined ? [] : [{ id: lead.element, rect }]
  })
  const byElement = new Map(leads.map((lead) => [lead.element, lead]))

  const stateName =
    screen === undefined || step?.state === undefined || (screen.states?.length ?? 0) < 2
      ? null
      : (screen.states?.find((each) => each.id === step.state)?.name ?? null)

  const bar = (
    <Inline justify="between" align="center" gap={4} wrap>
      <Inline gap={3} align="center">
        <Badge tone="info" variant="soft">
          Play
        </Badge>
        <Heading level={2} size="md">
          {screen === undefined ? 'Nothing to play' : screenTitle(screen.name)}
        </Heading>
        {stateName === null ? null : (
          <Text size="sm" tone="secondary">
            {stateName}
          </Text>
        )}
      </Inline>
      <Inline gap={3} align="center" wrap>
        <Switch label="Show where you can go" checked={hints} onCheckedChange={setHints} />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          icon="back"
          label="Back"
          disabled={steps.length < 2}
          onClick={back}
        />
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="refresh"
          label="Start again"
          disabled={steps.length < 2}
          onClick={restart}
        />
        <Button
          variant="ghost"
          tone="neutral"
          size="sm"
          icon="close"
          label="Close"
          onClick={onClose}
        />
      </Inline>
    </Inline>
  )

  const aside = (
    <Stack gap={5}>
      <Stack gap={3}>
        <Heading level={3} size="md">
          Where this screen leads
        </Heading>
        {leads.length === 0 ? (
          <Text size="sm" tone="secondary">
            Nothing on this screen leads anywhere yet. Select a button or a link in Studio and
            choose where it goes under “When pressed”.
          </Text>
        ) : (
          <List label="Where this screen leads">
            {leads.map((lead) => {
              const element = screen === undefined ? undefined : elementOf(screen, lead.element)
              return (
                <List.Item
                  key={lead.element}
                  title={element === undefined ? 'An element' : elementWords(element)}
                  description={`Opens ${placeWords(project, lead.arrow.to)}`}
                  onSelect={() => follow(lead)}
                />
              )
            })}
          </List>
        )}
      </Stack>
      <Separator />
      <Stack gap={3}>
        <Heading level={3} size="md">
          Keys
        </Heading>
        <Stack gap={2}>
          <Inline gap={2} align="center">
            <Kbd>Backspace</Kbd>
            <Text size="sm">Back</Text>
          </Inline>
          <Inline gap={2} align="center">
            <Kbd>R</Kbd>
            <Text size="sm">Start again</Text>
          </Inline>
          <Inline gap={2} align="center">
            <Kbd>H</Kbd>
            <Text size="sm">Show where you can go</Text>
          </Inline>
          <Inline gap={2} align="center">
            <Kbd>Esc</Kbd>
            <Text size="sm">Close</Text>
          </Inline>
          <Text size="sm" tone="secondary">
            These work while the player has focus. Inside the screen, keys go to the screen.
          </Text>
        </Stack>
      </Stack>
    </Stack>
  )

  return (
    <PlayerSurface
      pairing={pairing}
      label="Play"
      bar={bar}
      aside={aside}
      said={said}
      onClose={onClose}
      onKeyDown={onKeyDown}
    >
      {step === undefined || screen === undefined ? (
        <Alert tone="warning" title="There is nothing to play">
          The screen this play started from is no longer in the project.
        </Alert>
      ) : (
        <PlayStage change={change} onLeft={onLeft}>
          {request === null ? (
            <Alert tone="danger" title={`${screenTitle(screen.name)} can’t be drawn`}>
              {'fault' in sheet ? sheet.fault : 'Its look could not be made.'}
            </Alert>
          ) : (
            <ScreenFrame
              request={request}
              device={step.width}
              height="page"
              title={`${place}, in Play`}
              label={widthWords(step.width)}
              {...(src === undefined ? {} : { src })}
              onDrawn={onDrawn}
              onLayout={(drawn) => {
                setLayout(drawn.layout)
                // Its layout is a report that the screen is drawn.
                onDrawn()
              }}
              onRefused={arrive}
              overlay={({ scale }) => (
                <Hotspots
                  scale={scale}
                  spots={spots}
                  shown={hints}
                  onPress={(id) => {
                    const lead = byElement.get(id)
                    if (lead !== undefined) follow(lead)
                  }}
                />
              )}
            />
          )}
        </PlayStage>
      )}
    </PlayerSurface>
  )
}
