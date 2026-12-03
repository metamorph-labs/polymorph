import { useState } from 'react'

import { Button, Dialog, FormField, Select, Stack, Text, TreeSelect } from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { treeItems } from '../logic/tree'
import { pageOf, spaceOf, useWiki } from '../state/store'
import { MOVE } from '../words'
import { usePageActs } from './acts'

export interface MoveDialogProps {
  page: Page
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Where a page goes: a space, and a page of that space to sit under or the top of it. The page
 * itself and everything under it cannot be picked. Everything under the page moves with it.
 */
export function MoveDialog({ page, open, onOpenChange }: MoveDialogProps) {
  const { state, dispatch } = useWiki()
  const { undoable } = usePageActs()
  const [spaceId, setSpaceId] = useState(page.spaceId)
  const [parentId, setParentId] = useState<string | null>(page.parentId)
  const same = spaceId === page.spaceId && parentId === page.parentId

  const confirm = () => {
    const where = parentId === null ? spaceOf(state, spaceId)?.name : pageOf(state, parentId)?.title
    undoable(MOVE.done(page.title, where ?? ''))
    dispatch({ type: 'move', pageId: page.id, spaceId, parentId })
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={MOVE.title(page.title)}
      description={MOVE.description}
      closeLabel={MOVE.cancel}
      footer={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={MOVE.cancel}
            onClick={() => onOpenChange(false)}
          />
          <Button label={MOVE.confirm} disabled={same} onClick={confirm} />
        </>
      }
    >
      <Stack gap={5}>
        <FormField label={MOVE.space}>
          <Select
            options={state.spaces.map((space) => ({ value: space.id, label: space.name }))}
            value={spaceId}
            onChange={(next) => {
              if (next === null) return
              setSpaceId(next)
              setParentId(null)
            }}
          />
        </FormField>
        <FormField label={MOVE.parent} description={MOVE.parentHelp}>
          <TreeSelect
            label={MOVE.parent}
            items={treeItems(state.pages, spaceId, { without: page.id })}
            value={parentId}
            emptyOption={MOVE.top}
            placeholder={MOVE.top}
            onChange={setParentId}
          />
        </FormField>
        {same ? (
          <Text size="sm" tone="secondary">
            {MOVE.same}
          </Text>
        ) : null}
      </Stack>
    </Dialog>
  )
}
