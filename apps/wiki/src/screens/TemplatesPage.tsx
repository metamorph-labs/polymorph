import { Accordion, Badge, Card, Inline, Link, ListPage, Stack, Text } from '@polymorph/react-ui'

import { paths } from '../router'
import { useWiki } from '../state/store'
import { TEMPLATES } from '../words'

/** The templates a page can start from: what each is for, and the headings it starts with. */
export function TemplatesPage() {
  const { state } = useWiki()
  return (
    <ListPage
      title={TEMPLATES.title}
      description={TEMPLATES.description}
      actions={
        <Link href={paths.create()} variant="button" buttonVariant="soft">
          {TEMPLATES.blank}
        </Link>
      }
      body="bare"
      emptyState={{ title: TEMPLATES.title }}
    >
      <Card>
        <Accordion
          type="single"
          collapsible
          defaultValue={state.templates[0]?.id ?? ''}
          items={state.templates.map((template) => ({
            value: template.id,
            label: template.name,
            content: (
              <Stack gap={4}>
                <Text>{template.summary}</Text>
                <Stack gap={2}>
                  <Text size="sm" tone="secondary">
                    {TEMPLATES.startsWith}
                  </Text>
                  <Inline gap={2} wrap>
                    {template.outline.map((heading) => (
                      <Badge key={heading} variant="outline">
                        {heading}
                      </Badge>
                    ))}
                  </Inline>
                </Stack>
                <Inline>
                  <Link href={paths.create({ template: template.id })} variant="button">
                    {TEMPLATES.use}
                  </Link>
                </Inline>
              </Stack>
            ),
          }))}
        />
      </Card>
    </ListPage>
  )
}
