import { Card, Grid, Heading, PageHeader, Stack, Text } from '@polymorph/react-ui'

import { GUIDE_GROUPS, guidePath, guidesInGroup } from '../guides'
import { DocsLayout } from '../harness/DocsLayout'
import { useMeta } from '../meta'
import { ENTRY_PAGES, GuideNav, LIVE_PAGES } from '../shell/GuideNav'

/**
 * The guides index: every guide in `docs/`, in the groups `guides.ts` puts
 * them in, each a linked Card with the guide's title and a line on what it
 * covers. The groups run in the order a newcomer reads them.
 *
 * It is drawn in the reference pages' layout (`DocsLayout`), with every guide listed down the
 * start where there is room.
 */
export function GuidesPage() {
  useMeta({
    title: 'Guides',
    description:
      'Everything written down about Polymorph, from your first install to how it all gets tested.',
  })
  return (
    <DocsLayout navLabel="Guides" nav={<GuideNav />}>
      <Stack gap={8}>
        <PageHeader
          title="Guides"
          description="Everything we’ve written down about Polymorph, from your first install to how it all gets tested. If you’re new, start with the first group."
        />
        {GUIDE_GROUPS.map((group) => (
          <Stack key={group.id} as="section" gap={4}>
            <Stack gap={1}>
              <Heading>{group.title}</Heading>
              <Text tone="secondary">{group.description}</Text>
            </Stack>
            <Grid columns={3} gap={4}>
              {group.id === GUIDE_GROUPS[0]?.id
                ? ENTRY_PAGES.map((page) => (
                    <Card key={page.path} href={page.path} label={page.title}>
                      <Stack gap={2}>
                        <Heading level={3}>{page.title}</Heading>
                        <Text size="sm" tone="secondary">
                          {page.description}
                        </Text>
                      </Stack>
                    </Card>
                  ))
                : null}
              {guidesInGroup(group.id).map((guide) => (
                // Card's `title` draws the overline recipe, which reads as a
                // label. A guide's title is what the reader scans for, so it is
                // a Heading inside the card.
                <Card key={guide.slug} href={guidePath(guide.slug)} label={guide.title}>
                  <Stack gap={2}>
                    <Heading level={3}>{guide.title}</Heading>
                    <Text size="sm" tone="secondary">
                      {guide.description}
                    </Text>
                  </Stack>
                </Card>
              ))}
            </Grid>
          </Stack>
        ))}
        <Stack as="section" gap={4}>
          <Stack gap={1}>
            <Heading>See the system live</Heading>
            <Text tone="secondary">
              Pages that show Polymorph itself, so you can look before you read.
            </Text>
          </Stack>
          <Grid columns={4} gap={4}>
            {LIVE_PAGES.map((entry) => (
              <Card key={entry.path} href={entry.path} label={entry.title}>
                <Stack gap={2}>
                  <Heading level={3}>{entry.title}</Heading>
                  <Text size="sm" tone="secondary">
                    {entry.description}
                  </Text>
                </Stack>
              </Card>
            ))}
          </Grid>
        </Stack>
      </Stack>
    </DocsLayout>
  )
}
