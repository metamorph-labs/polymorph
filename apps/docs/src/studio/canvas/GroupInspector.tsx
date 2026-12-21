import { Button, FormField, Heading, Inline, Input, List, Stack, Text } from '@polymorph/react-ui'
import { saveGroupPdf } from '../pictures/store'
import { useState } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { removeFromCanvas, renameGroup, ungroupFrames } from './arrange'
import { arrange } from './run'
import { frameName } from './words'

/**
 * The inspector of a group on the canvas: its name, its frames, each of which a press selects,
 * and taking it apart or off the canvas. Lining its frames up is the section after it.
 */
export function GroupInspector({ group: id, ...slot }: StudioSlotProps & { group: string }) {
  const { project, writable, setView } = slot
  const group = project.canvas.groups.find((each) => each.id === id)
  // The name being typed, while it differs from the group's.
  const [draft, setDraft] = useState<{ group: string; text: string } | null>(null)
  if (group === undefined) return null
  const typed = draft !== null && draft.group === group.id ? draft.text : null
  const frames = group.frames.flatMap((frame) => {
    const found = project.canvas.frames.find((each) => each.id === frame)
    return found === undefined ? [] : [found]
  })

  return (
    <Stack gap={5}>
      <Stack gap={1}>
        <Heading level={3} size="md">
          {group.name}
        </Heading>
        <Text size="sm" tone="secondary">
          A group moves as one. Select a frame in it to change that frame.
        </Text>
      </Stack>
      <FormField
        label="Name"
        required
        {...(typed?.trim() === '' ? { error: 'A group has a name.' } : {})}
      >
        <Input
          size="sm"
          value={typed ?? group.name}
          disabled={!writable}
          onChange={(text) => {
            setDraft({ group: group.id, text })
            const change = renameGroup(project, group.id, text)
            if (change.ok) arrange(slot, change, { quiet: true, tag: `group:${group.id}:name` })
          }}
          onBlur={() => setDraft(null)}
        />
      </FormField>
      <List label={`Frames in ${group.name}`}>
        {frames.map((frame) => (
          <List.Item
            key={frame.id}
            title={frameName(project, frame)}
            onSelect={() => setView({ canvasSelection: [frame.id] })}
          />
        ))}
      </List>
      <Inline gap={2} wrap>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label="Ungroup"
          disabled={!writable}
          onClick={() => arrange(slot, ungroupFrames(project, [group.id]))}
        />
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label="Save as PDF…"
          onClick={() => saveGroupPdf(project, group.id)}
        />
        <Button
          variant="ghost"
          tone="danger"
          size="sm"
          icon="remove"
          label="Take off the canvas"
          disabled={!writable}
          onClick={() => arrange(slot, removeFromCanvas(project, [group.id]))}
        />
      </Inline>
    </Stack>
  )
}
