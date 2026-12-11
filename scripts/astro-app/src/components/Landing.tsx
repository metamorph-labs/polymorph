import { Accordion, Badge, Button, Card, Hero, Inline, Stack, Text } from '@polymorph/react-ui'

/**
 * The page's static part. The page renders it with no client directive, so it is the server's
 * HTML and loads no script: the Hero and its actions, a Card, and an Accordion whose closed
 * answers stay in the markup (`keepMounted`) for a reader that runs no script.
 */
export function Landing() {
  return (
    <Stack gap={6}>
      <Hero
        title="Plan the week"
        lede="Everything the team owes, in one place, with the next step beside it."
        actions={
          <>
            <Button variant="solid" tone="accent" label="Start" />
            <Button variant="ghost" tone="neutral" label="Read more" />
          </>
        }
      />
      <Card title="Summary">
        <Stack gap={3}>
          <Text>Three orders wait for review.</Text>
          <Inline gap={2}>
            <Badge tone="warning">Due today</Badge>
            <Badge>Four this week</Badge>
          </Inline>
        </Stack>
      </Card>
      <Accordion
        keepMounted
        items={[
          {
            value: 'delivery',
            label: 'When will my order arrive?',
            content: 'Two to four working days.',
          },
          {
            value: 'returns',
            label: 'How do returns work?',
            content: 'Thirty days, no reason needed.',
          },
        ]}
      />
    </Stack>
  )
}
