import { Button, Dialog, Heading, Inline, List, Stack, Text } from '@polymorph/react-ui'
import { useEffect } from 'react'

import type { SavedProject } from '../storage/autosave'
import { useProjectState, useSession } from '../state/context'

/**
 * Open: a folder, where the browser can write one; a project file, everywhere; or a project this
 * browser keeps a copy of, reopened from its folder or restored from the copy.
 */

/** When a copy was last saved, in the person's own words for a date and time. */
export function savedWhen(savedAt: string | undefined): string | undefined {
  if (savedAt === undefined) return undefined
  const date = new Date(savedAt)
  if (Number.isNaN(date.getTime())) return undefined
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    date,
  )
}

/** Where a remembered project is kept, and when the browser last saved it. */
function whereAndWhen(saved: SavedProject): string {
  const where =
    saved.folder === undefined
      ? 'Kept in this browser only'
      : `“${saved.name}”, in the folder ${saved.folder.name}`
  const when = savedWhen(saved.savedAt)
  return when === undefined ? where : `${where}. Saved ${when}`
}

/** The words a remembered project is offered with. */
export const reopenLabel = (saved: SavedProject): string =>
  saved.folder === undefined
    ? `Restore ${saved.name === '' ? 'your project' : saved.name}`
    : `Reopen ${saved.folder.name}`

/** The projects this browser keeps a copy of, each a press away from opening again. */
export function RecentProjects({ onOpened }: { onOpened?: () => void }) {
  const session = useSession()
  const { recent } = useProjectState()
  if (recent.length === 0) return null
  return (
    <List label="Projects in this browser">
      {recent.map((saved) => (
        <List.Item
          key={saved.key}
          title={reopenLabel(saved)}
          description={whereAndWhen(saved)}
          onSelect={() =>
            void session.reopen(saved).then((opened) => {
              if (opened) onOpened?.()
            })
          }
        />
      ))}
    </List>
  )
}

export interface OpenDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function OpenDialog({ open, onOpenChange }: OpenDialogProps) {
  const session = useSession()
  const { recent } = useProjectState()
  const folders = session.capabilities.keeps === 'folder'

  useEffect(() => {
    if (open) void session.refreshRecent()
  }, [open, session])

  const done = (opened: boolean) => {
    if (opened) onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Open a project"
      description={
        folders
          ? 'Open the folder your project lives in, or a project file someone sent you.'
          : 'Open a project file (.polymorph) you downloaded or someone sent you.'
      }
    >
      <Stack gap={5}>
        <Inline gap={3} wrap>
          {folders ? (
            <Button
              variant="solid"
              icon="folder"
              label="Open a folder"
              onClick={() => void session.openFolder().then(done)}
            />
          ) : null}
          {/* The main way in where the browser cannot open a folder. */}
          <Button
            {...(folders ? ({ variant: 'outline', tone: 'neutral' } as const) : {})}
            icon="upload"
            label="Open a project file"
            onClick={() => void session.openFile().then(done)}
          />
        </Inline>
        {recent.length === 0 ? null : (
          <Stack gap={3}>
            <Heading level={3} size="md">
              In this browser
            </Heading>
            <Text size="sm" tone="secondary">
              Studio keeps a copy of each project you work on here, so you can pick up where you
              left off.
            </Text>
            <RecentProjects onOpened={() => onOpenChange(false)} />
          </Stack>
        )}
      </Stack>
    </Dialog>
  )
}
