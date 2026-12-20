import { Button, EmptyState, Heading, Stack } from '@polymorph/react-ui'

import { useProjectState } from '../state/context'
import { RecentProjects } from './OpenDialog'

/**
 * What Studio shows while no project is open: a way to start one, a way to open one, and the
 * projects this browser keeps a copy of, the most recent first.
 */
export interface StartViewProps {
  onNew: () => void
  onOpen: () => void
}

export function StartView({ onNew, onOpen }: StartViewProps) {
  const { recent } = useProjectState()
  const last = recent[0]
  return (
    <Stack gap={6} p={6} align="center">
      <EmptyState
        icon="droplet"
        headingLevel={2}
        title={last === undefined ? 'Make your own design system' : 'Welcome back'}
        description={
          last === undefined
            ? 'Start a project, give your product a name and set its look. Every screen you design follows the system you set.'
            : 'Pick up where you left off, or start something new.'
        }
        action={<Button variant="solid" label="New project" onClick={onNew} />}
        secondaryAction={<Button variant="outline" tone="neutral" label="Open" onClick={onOpen} />}
      />
      {last === undefined ? null : (
        <Stack gap={3}>
          <Heading level={2} size="md">
            Your projects
          </Heading>
          <RecentProjects />
        </Stack>
      )}
    </Stack>
  )
}
