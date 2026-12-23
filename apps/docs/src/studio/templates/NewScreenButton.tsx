import { Button } from '@polymorph/react-ui'
import { useState } from 'react'

import type { StudioSlotProps } from '../shell/slots'
import { NewScreenDialog } from './NewScreenDialog'

/**
 * "New screen", and the dialog it opens (`NewScreenDialog`): a small outline button beside the
 * screen's switch, or the main action of an empty state (`main`). In a row with no room for its
 * words it is its icon (`iconOnly`), with the words as its name.
 */
export function NewScreenButton({
  main = false,
  iconOnly = false,
  ...slot
}: StudioSlotProps & { main?: boolean; iconOnly?: boolean }) {
  const [open, setOpen] = useState(false)
  const props = {
    icon: 'add',
    label: 'New screen',
    disabled: !slot.writable,
    onClick: () => setOpen(true),
  } as const
  return (
    <>
      {main ? (
        <Button variant="solid" {...props} />
      ) : iconOnly ? (
        <Button variant="ghost" tone="neutral" size="sm" iconOnly {...props} />
      ) : (
        <Button variant="outline" tone="neutral" size="sm" {...props} />
      )}
      {open ? <NewScreenDialog {...slot} open onOpenChange={setOpen} /> : null}
    </>
  )
}
