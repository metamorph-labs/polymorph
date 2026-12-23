import { Button, Card, EmptyState, Grid, Heading, Stack } from '@polymorph/react-ui'

import { useProjectState } from '../state/context'
import { RecentProjects } from './OpenDialog'

/**
 * What Studio shows while no project is open: a way to start one, a way to open one, and the
 * projects this browser keeps a copy of, the most recent first. A person here for the first time
 * has none, and is told in their place what the work in Studio is, in the order it goes.
 */
export interface StartViewProps {
  onNew: () => void
  onOpen: () => void
}

const STEPS = [
  {
    title: '1. Set your style',
    description: 'Pick colours, type, corners and spacing.',
  },
  {
    title: '2. Build screens',
    description: 'Drag in components. They already match your style.',
  },
  {
    title: '3. Share',
    description: 'Play it, collect comments, hand off the code.',
  },
]

export function StartView({ onNew, onOpen }: StartViewProps) {
  const { recent } = useProjectState()
  const last = recent[0]
  return (
    <Stack gap={4} p={6} align="center">
      <EmptyState
        icon="droplet"
        headingLevel={2}
        title={last === undefined ? 'Design your product' : 'Welcome back'}
        description={
          last === undefined ? 'No account needed. Your work stays on your computer.' : undefined
        }
        action={<Button variant="solid" label="New project" onClick={onNew} />}
        secondaryAction={<Button variant="outline" tone="neutral" label="Open" onClick={onOpen} />}
      />
      {last === undefined ? (
        <Grid columns={3} gap={4}>
          {STEPS.map((step) => (
            <Card
              key={step.title}
              title={step.title}
              description={step.description}
              headingLevel={3}
              size="sm"
            />
          ))}
        </Grid>
      ) : (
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
