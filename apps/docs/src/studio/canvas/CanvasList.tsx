import { Button, Heading, List, Stack, Text } from '@polymorph/react-ui'

import { DEVICES } from '../../harness/studio/ScreenFrame'
import { screenTitle } from '../screen/names'
import type { StudioSlotProps } from '../shell/slots'
import { addFrame } from './arrange'
import { frameEveryScreen, unframed } from './framing'
import { bounds, frameBox } from './geometry'
import { arrange, sayOnCanvas, showOnCanvas } from './run'
import { liveCanvasSelection, selectedFrames } from './selection'
import { canvasSpace } from './space'
import { count } from './words'

/**
 * The design panel's view of the canvas: the project's screens and the canvas's groups. A press on
 * one selects its frames and brings them into view. A screen with no frame on the canvas offers to
 * add one.
 */
export function CanvasList(slot: StudioSlotProps) {
  const { project, writable, setView } = slot
  const { frames, groups } = project.canvas
  const selection = liveCanvasSelection(project, slot.view.canvasSelection)
  const shown = new Set(selectedFrames(project, selection).map((frame) => frame.id))
  const leftOff = unframed(project)

  const pick = (ids: string[], words: string, framesShown: string[]) => {
    setView({ canvasSelection: ids })
    showOnCanvas(slot, frames.filter((frame) => framesShown.includes(frame.id)).map(frameBox))
    sayOnCanvas(slot, `${words}, selected.`)
  }

  const addFor = (screen: string) => {
    const space = canvasSpace(project)
    const box = bounds(frames.map(frameBox))
    const at = box === null ? { x: 0, y: 0 } : { x: box.x + box.width + space.gap, y: box.y }
    const change = addFrame(project, screen, at, space)
    arrange(slot, change)
  }

  return (
    <Stack gap={5}>
      <Stack gap={2}>
        <Heading level={3} size="md">
          Screens
        </Heading>
        {project.manifest.screens.length === 0 ? (
          <Text size="sm" tone="secondary">
            Each screen you add shows here and on the canvas.
          </Text>
        ) : (
          <List label="Screens">
            {project.manifest.screens.flatMap((id) => {
              const screen = project.screens[id]
              if (screen === undefined) return []
              const own = frames.filter((frame) => frame.screen === id)
              const title = screenTitle(screen.name)
              const ids = own.map((frame) => frame.id)
              return [
                <List.Item
                  key={id}
                  title={title}
                  // One frame is the usual case, so only what differs is said.
                  {...(own.length === 1
                    ? {}
                    : {
                        description:
                          own.length === 0 ? 'Not on the canvas' : count(own.length, 'frame'),
                      })}
                  current={ids.length > 0 && ids.every((frame) => shown.has(frame))}
                  {...(own.length === 0
                    ? {
                        trailing: (
                          <Button
                            variant="ghost"
                            tone="neutral"
                            size="sm"
                            icon="add"
                            iconOnly
                            label={`Put “${title}” on the canvas`}
                            disabled={!writable}
                            onClick={() => addFor(id)}
                          />
                        ),
                      }
                    : {
                        onSelect: () =>
                          pick(
                            ids,
                            own.length === 1 ? title : `${count(own.length, 'frame')} of ${title}`,
                            ids,
                          ),
                      })}
                />,
              ]
            })}
          </List>
        )}
        {leftOff.length > 1 && writable ? (
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label={`Put ${count(leftOff.length, 'screen')} on the canvas`}
            onClick={() => {
              const found = frameEveryScreen(project, DEVICES.desktop, canvasSpace(project))
              if (found === null) return
              const change = { ok: true as const, ...found }
              arrange(slot, change)
            }}
          />
        ) : null}
      </Stack>
      {groups.length === 0 ? null : (
        <Stack gap={2}>
          <Heading level={3} size="md">
            Groups
          </Heading>
          <List label="Groups">
            {groups.map((group) => (
              <List.Item
                key={group.id}
                title={group.name}
                description={count(group.frames.length, 'screen')}
                current={selection.length === 1 && selection[0] === group.id}
                onSelect={() => pick([group.id], `The group ${group.name}`, group.frames)}
              />
            ))}
          </List>
        </Stack>
      )}
    </Stack>
  )
}
