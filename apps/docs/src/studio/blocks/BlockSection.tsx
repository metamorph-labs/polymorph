import {
  blockReach,
  detachPlacement,
  isBlockAddress,
  readAddress,
  type Project,
} from '@polymorph/project'
import { Alert, Button, Heading, Inline, Stack, Text } from '@polymorph/react-ui'
import { useCallback, useState } from 'react'

import type { Inspected, InspectorSectionProps } from '../inspector/sections'
import { useSaveBlockKeys } from './commands'
import { SaveBlockDialog } from './SaveBlockDialog'
import { faultWords, placementOf, reachWords } from './words'

/**
 * The inspector's section for blocks. For elements of the screen, Save as block. For a placed
 * block: the block's name, where it is placed, and Detach, which turns this placement into plain
 * elements of the screen and leaves the block and its other placements as they are. When the
 * selection is an element inside a placed block, the section says before any change that the
 * change reaches every place the block is placed.
 */

/** The block the selection is part of: a placement, or an element inside one. */
function selectedBlock(project: Project, selection: readonly string[]) {
  const [id] = selection
  if (selection.length !== 1 || id === undefined) return null
  const placed = placementOf(project, id)
  if (placed === null) return null
  if (!isBlockAddress(id)) return { ...placed, outer: placed.block, inside: false }
  // An element inside a block is changed in the block that holds it, the innermost one; Detach
  // acts on the placement on the screen, the outermost one.
  const read = readAddress(project, placed.screen.id, id)
  if (Array.isArray(read)) return null
  return { ...placed, outer: placed.block, block: read.block, inside: true }
}

/**
 * Whether the section shows: elements of the screen are selected, or one placement, or one element
 * inside a placed block.
 */
export function showsBlockSection(selection: Inspected, project: Project): boolean {
  if (selectedBlock(project, selection.ids) !== null) return true
  return selection.ids.length > 0 && !selection.ids.some(isBlockAddress)
}

export function BlockSection(props: InspectorSectionProps) {
  const { project, writable, dispatch, setView, selection } = props
  const [refusal, setRefusal] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const ask = useCallback(() => setSaving(true), [])
  useSaveBlockKeys(ask)
  const selected = selectedBlock(project, selection.ids)
  const question = <SaveBlockDialog {...props} open={saving} onOpenChange={setSaving} />
  if (selected === null) {
    if (selection.ids.length === 0 || selection.ids.some(isBlockAddress)) return null
    return (
      <Stack gap={3}>
        <Heading level={4} size="md">
          Block
        </Heading>
        <Text size="sm" tone="secondary">
          Save what is selected as a block to place it on any screen. A change to a block reaches
          every place it is placed.
        </Text>
        <Inline gap={2}>
          <Button
            variant="outline"
            tone="neutral"
            size="sm"
            label="Save as block"
            disabled={!writable}
            onClick={ask}
          />
        </Inline>
        {question}
      </Stack>
    )
  }
  const block = project.blocks[selected.block]
  if (block === undefined) return null
  const reach = blockReach(project, block.id)
  const others = reach.count - 1
  const outerName = project.blocks[selected.outer]?.name ?? block.name

  function detach() {
    if (selected === null) return
    setRefusal(null)
    const detached = detachPlacement(project, selected.screen.id, selected.placement)
    if (!detached.ok) {
      setRefusal(faultWords(detached.faults))
      return
    }
    const result = dispatch(detached.ops, { label: `Detach “${outerName}”` })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    setView({ selection: [detached.element] })
  }

  return (
    <Stack gap={3}>
      <Heading level={4} size="md">
        {`Block: ${block.name}`}
      </Heading>
      <Text size="sm" tone="secondary">
        {reachWords(reach)}
      </Text>
      {selected.inside && others > 0 ? (
        <Alert tone="info" title="A change here changes the block">
          {`It reaches every place “${block.name}” is placed: ${
            others === 1 ? 'one other place' : `${others} other places`
          } as well as this one. To change only this place, detach it first.`}
        </Alert>
      ) : null}
      <Inline gap={2}>
        <Button
          variant="outline"
          tone="neutral"
          size="sm"
          label={selected.inside ? `Detach “${outerName}”` : 'Detach'}
          disabled={!writable}
          onClick={detach}
        />
      </Inline>
      <Text size="sm" tone="secondary">
        Detach turns this place into plain elements you can change on their own. The block and its
        other places stay as they are.
      </Text>
      {refusal === null ? null : (
        <Alert
          tone="warning"
          title="This block can’t be detached"
          onDismiss={() => setRefusal(null)}
        >
          {refusal}
        </Alert>
      )}
      {question}
    </Stack>
  )
}
