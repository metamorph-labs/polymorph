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
    title: '1. Set the look',
    description:
      'Your colours, type, corners and spacing, chosen once. They become your own design system.',
  },
  {
    title: '2. Build the screens',
    description:
      'Drag in buttons, forms, tables and charts. Each one already follows your system, so screens stay consistent.',
  },
  {
    title: '3. Share and hand off',
    description:
      'Click through the screens as a user would, collect comments, and give developers the finished code.',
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
        title={last === undefined ? 'Design screens that follow your system' : 'Welcome back'}
        description={
          last === undefined
            ? 'Start with sample screens or an empty project. No account needed: your work stays on your computer.'
            : 'Pick up where you left off, or start something new.'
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
