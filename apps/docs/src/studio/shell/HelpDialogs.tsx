import { DescriptionList, Dialog, Stack, Text } from '@polymorph/react-ui'

import { modifier } from './keys'

/** What each browser does with a project, as the Help menu's "Browser support" says it. */
export function BrowserSupportDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Browser support"
      description="Studio works in every current browser. Where your project is kept depends on which one you use."
    >
      <Stack gap={4}>
        <DescriptionList
          items={[
            {
              term: 'Chrome and Edge',
              detail:
                'Your project lives in a folder you pick. Studio saves to it as you work, and notices when something else changes it.',
            },
            {
              term: 'Firefox and Safari',
              detail:
                'Your project is one file (.polymorph). Save downloads it, and Open opens it again.',
            },
            {
              term: 'Every browser',
              detail:
                'Studio keeps a copy in this browser a moment after each change, so a closed tab loses nothing. Save to a folder or a file to keep your work beyond this browser.',
            },
          ]}
        />
        <Text size="sm" tone="secondary">
          A project open in two tabs is changed in one of them. The other shows it read-only, and
          can take over once the first lets it go.
        </Text>
      </Stack>
    </Dialog>
  )
}

/** The keys Studio answers to, as the Help menu's "Keyboard keys" lists them. */
export function KeysDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const mod = modifier()
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard keys">
      <DescriptionList
        items={[
          { term: 'Undo', detail: `${mod}Z` },
          { term: 'Redo', detail: `${mod}Shift+Z` },
          { term: 'Save', detail: `${mod}S` },
          { term: 'Select more on the screen', detail: 'Shift and click' },
          { term: 'Edit text where it is', detail: 'Double-click, or Enter' },
          { term: 'Remove what is selected', detail: 'Delete' },
          { term: 'Duplicate it', detail: `${mod}D` },
          {
            term: 'Move it up or down in its place',
            detail: 'Option or Alt with an up or down arrow',
          },
          { term: 'Select what holds it', detail: 'Escape' },
          { term: 'Move around the canvas', detail: 'Arrow keys' },
          { term: 'Zoom in and out', detail: 'Plus and minus; zero for 100%' },
        ]}
      />
    </Dialog>
  )
}
