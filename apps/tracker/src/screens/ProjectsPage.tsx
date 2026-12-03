import {
  Avatar,
  Badge,
  Card,
  Grid,
  Heading,
  Inline,
  ListPage,
  Progress,
  Skeleton,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { isOpen } from '../logic/issues'
import { paths } from '../router'
import { useApp, useLoaded } from '../state/store'
import { WORDS } from '../words'

/** Every project as a card: what it is, who leads it, and how much of it is done. */
export function ProjectsPage() {
  const { data, state, person } = useApp()
  const words = WORDS.projects
  const loaded = useLoaded('projects')

  return (
    <ListPage
      title={words.title}
      description={words.description}
      body="bare"
      emptyState={{ icon: 'folder', title: words.none }}
    >
      <Grid columns={3} gap={5}>
        {data.projects.map((project) => {
          const issues = state.issues.filter(
            (issue) => issue.projectId === project.id && issue.status !== 'cancelled',
          )
          const open = issues.filter(isOpen).length
          const done = issues.length - open
          const lead = person(project.leadId)
          return (
            <Card
              key={project.id}
              href={paths.project(project.id)}
              label={words.cardLabel(project.name)}
            >
              {loaded ? (
                <Stack gap={4}>
                  <Stack gap={1}>
                    <Inline gap={3} justify="between" align="center">
                      <Heading level={2} size="md">
                        {project.name}
                      </Heading>
                      <Badge variant="outline">{project.key}</Badge>
                    </Inline>
                    {lead === undefined ? null : (
                      <Text size="sm" tone="secondary">
                        {words.lead(lead.name)}
                      </Text>
                    )}
                  </Stack>
                  <Text size="sm" lines={3}>
                    {project.summary}
                  </Text>
                  {issues.length === 0 ? (
                    <Text size="sm" tone="secondary">
                      {words.none}
                    </Text>
                  ) : (
                    <Stack gap={2}>
                      <Progress
                        label={words.progress(project.name)}
                        value={Math.round((done / issues.length) * 100)}
                        size="sm"
                      />
                      <Text size="sm" tone="secondary">
                        {`${words.open(open)} · ${words.done(done)}`}
                      </Text>
                    </Stack>
                  )}
                  <Avatar.Group label={words.members(project.name)} max={5}>
                    {project.memberIds.map((id) => (
                      <Avatar key={id} name={person(id)?.name ?? id} size="sm" />
                    ))}
                  </Avatar.Group>
                </Stack>
              ) : (
                <Stack gap={3}>
                  <Skeleton shape="text" width="half" />
                  <Skeleton shape="text" width="full" />
                  <Skeleton shape="text" width="threeQuarters" />
                </Stack>
              )}
            </Card>
          )
        })}
      </Grid>
    </ListPage>
  )
}
