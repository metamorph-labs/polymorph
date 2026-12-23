import {
  blockFile,
  blockReach,
  nearCopies,
  placeBlock,
  type Block,
  type NearCopy,
  type Project,
} from '@polymorph/project'
import {
  Alert,
  Button,
  Dialog,
  FormField,
  Input,
  List,
  Stack,
  Text,
  Textarea,
} from '@polymorph/react-ui'
import { useEffect, useMemo, useState, type FormEvent } from 'react'

import { DragSource } from '../../harness/studio/DragSource'
import { REGISTRY } from '../../registry'
import { carryBlock, firstSpotAfter } from '../drag/carry'
import { cancelDrop, finishDrop } from '../drag/finish'
import { lastInput, watchInput } from '../drag/input'
import { startKeyCarry } from '../drag/keys'
import { startPointerDrag } from '../drag/pointer'
import { slotDragStore } from '../drag/store'
import type { StudioSlotProps } from '../shell/slots'
import { faultWords, listWords, reachWords, screenWords, selectionOnScreen } from './words'

/**
 * The project's blocks: the parts a designer saved once and places on any screen. Picking a block
 * places it just after the selection, on the screen the selection is on, and selects it. A block
 * is also dragged onto the screen or the layers, and chosen with Enter or Space it is picked up
 * there to be moved by keys (`drag/keys.ts`). Each
 * block says where it is placed, and can be renamed, or deleted while nothing places it. A block
 * that is copied elsewhere with other words is a sign that it wants options: the list says so, and
 * copies a request for a member with those options to give a developer or an agent.
 */

/** The request for a member that a block copied with other words calls for. */
export function memberRequest(block: Block, copies: readonly NearCopy[]): string {
  const differs = [...new Set(copies.flatMap((copy) => copy.differs))]
  const purpose = block.purpose === undefined ? '' : ` It is for this: ${block.purpose}`
  return (
    `Please add a member for the block “${block.name}” (${blockFile(block)}).${purpose} ` +
    `It is copied in ${copies.length === 1 ? 'one other place' : `${copies.length} other places`} ` +
    `that differ from it only in their text: ${listWords(differs)}. Give the member options ` +
    'for that text, so each place sets its own words and nothing is copied.'
  )
}

/** The blocks in the project's order. */
const blocksOf = (project: Project): Block[] =>
  project.manifest.blocks.flatMap((id) => {
    const block = project.blocks[id]
    return block === undefined ? [] : [block]
  })

export function BlocksList(slot: StudioSlotProps) {
  const { project, writable, dispatch, view, setView } = slot
  const store = slotDragStore(slot)
  useEffect(watchInput, [])
  const [renaming, setRenaming] = useState<Block | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const blocks = blocksOf(project)
  // A block copied with other words, by block: read once for each change of the project.
  const near = useMemo(
    () =>
      new Map(
        blocksOf(project).map((block) => [block.id, nearCopies(project, block.id, REGISTRY)]),
      ),
    [project],
  )
  const target = selectionOnScreen(project, view)

  function place(block: Block) {
    setRefusal(null)
    if (target === null) return
    if (lastInput() === 'keys') {
      const picked = carryBlock(slot, block.id)
      if (!picked.ok) return setRefusal(picked.reason)
      const screen = project.screens[picked.carry.screen]
      if (screen === undefined) return
      startKeyCarry(
        store,
        picked.carry,
        slot,
        firstSpotAfter(screen, picked.carry.readings, view.selection),
      )
      return
    }
    const after = target.ids[target.ids.length - 1]
    const placed = placeBlock(project, block.id, {
      screen: target.screen.id,
      ...(after === undefined ? {} : { after }),
    })
    if (!placed.ok) {
      setRefusal(faultWords(placed.faults))
      return
    }
    const result = dispatch(placed.ops, { label: `Place “${block.name}”` })
    if (!result.ok) {
      setRefusal(faultWords(result.faults))
      return
    }
    setView({ screen: target.screen.id, selection: [placed.placement] })
  }

  async function copyRequest(block: Block, copies: readonly NearCopy[]) {
    try {
      await navigator.clipboard.writeText(memberRequest(block, copies))
      setCopied(block.id)
    } catch {
      setRefusal('Studio could not reach your clipboard. Allow it for this page and try again.')
    }
  }

  if (blocks.length === 0) {
    return (
      <Text size="sm" tone="secondary">
        Select elements on a screen and save them as a block. A block is drawn the same wherever you
        place it, and a change to it reaches every place.
      </Text>
    )
  }

  return (
    <Stack gap={3}>
      <DragSource
        keys={blocks.map((block) => block.id)}
        enabled={writable}
        onDragStart={(id, event) => {
          setRefusal(null)
          const picked = carryBlock(slot, id)
          if (!picked.ok) return setRefusal(picked.reason)
          startPointerDrag(
            store,
            picked.carry,
            {
              pointerId: event.pointerId,
              clientX: event.clientX,
              clientY: event.clientY,
              target: event.target,
            },
            {
              onDrop: (carry) => finishDrop(slot, store, carry),
              onCancel: (carry) => cancelDrop(store, carry),
            },
          )
        }}
      >
        <List label="Blocks">
          {blocks.map((block) => {
            const reach = blockReach(project, block.id)
            return (
              <List.Item
                key={block.id}
                title={block.name}
                description={reachWords(reach)}
                {...(writable && target !== null ? { onSelect: () => place(block) } : {})}
                trailingActions={[
                  {
                    id: 'place',
                    label:
                      target === null
                        ? 'Place on a screen'
                        : `Place on “${screenWords(target.screen)}”`,
                    icon: 'add',
                    disabled: !writable || target === null,
                    onSelect: () => place(block),
                  },
                  {
                    id: 'rename',
                    label: 'Rename',
                    icon: 'edit',
                    disabled: !writable,
                    onSelect: () => setRenaming(block),
                  },
                  // A block nothing places, on a screen or in another block, can go.
                  ...(reach.count === 0 && reach.blocks.length === 0
                    ? [
                        {
                          id: 'delete',
                          label: 'Delete',
                          icon: 'delete' as const,
                          tone: 'danger' as const,
                          disabled: !writable,
                          onSelect: () => {
                            dispatch([{ type: 'block.remove', id: block.id }], {
                              label: `Delete the block “${block.name}”`,
                            })
                          },
                        },
                      ]
                    : []),
                ]}
                actionsLabel={(title) => `Actions for ${title}`}
              />
            )
          })}
        </List>
      </DragSource>

      {refusal === null ? null : (
        <Alert tone="warning" title="That block can’t go there" onDismiss={() => setRefusal(null)}>
          {refusal}
        </Alert>
      )}

      {blocks.map((block) => {
        const copies = near.get(block.id) ?? []
        if (copies.length === 0) return null
        const differs = [...new Set(copies.flatMap((copy) => copy.differs))]
        return (
          <Alert
            key={block.id}
            tone="info"
            title={`“${block.name}” is copied with other words`}
            action={
              <Button
                variant="ghost"
                size="sm"
                icon="copy"
                label={copied === block.id ? 'Copied' : 'Copy the request'}
                onClick={() => void copyRequest(block, copies)}
              />
            }
          >
            {`This block differs only in its text (${listWords(differs)}) in ${
              copies.length === 1 ? 'one other place' : `${copies.length} other places`
            }: a developer could make it a component with these options.`}
          </Alert>
        )
      })}

      {renaming === null ? null : (
        <RenameBlockDialog
          block={renaming}
          project={project}
          onClose={() => setRenaming(null)}
          onRename={(name, purpose) => {
            const result = dispatch(
              [
                {
                  type: 'block.set',
                  id: renaming.id,
                  name,
                  purpose: purpose === '' ? null : purpose,
                },
              ],
              { label: `Rename the block “${renaming.name}”` },
            )
            return result.ok ? null : faultWords(result.faults)
          }}
        />
      )}
    </Stack>
  )
}

interface RenameBlockDialogProps {
  block: Block
  project: Project
  onClose: () => void
  /** Renames the block; the reason it cannot, or `null` once it is renamed. */
  onRename: (name: string, purpose: string) => string | null
}

/** The block's name and what it is for. */
function RenameBlockDialog({ block, project, onClose, onRename }: RenameBlockDialogProps) {
  const [name, setName] = useState(block.name)
  const [purpose, setPurpose] = useState(block.purpose ?? '')
  const [error, setError] = useState<string | undefined>()

  function save() {
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Give the block a name.')
      return
    }
    const taken = Object.values(project.blocks).some(
      (other) => other.id !== block.id && blockFile(other) === blockFile({ name: trimmed }),
    )
    if (taken) {
      setError('Another block has this name.')
      return
    }
    const refused = onRename(trimmed, purpose.trim())
    if (refused === null) onClose()
    else setError(refused)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={`Rename “${block.name}”`}
      footer={
        <>
          <Button variant="outline" tone="neutral" label="Cancel" onClick={onClose} />
          <Button variant="solid" label="Rename" onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        {/* A form, so Enter in the field does what the button does. */}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            save()
          }}
        >
          <FormField label="Name" required error={error}>
            <Input
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(value) => {
                setName(value)
                setError(undefined)
              }}
            />
          </FormField>
        </form>
        <FormField label="What it is for" description="Helps you and others pick the right block.">
          <Textarea value={purpose} rows={2} maxLength={200} onChange={setPurpose} />
        </FormField>
      </Stack>
    </Dialog>
  )
}
