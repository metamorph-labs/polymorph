import { Badge, Card, Image, Inline, Stack, Tabs, Text } from '@polymorph/react-ui'

import { DEMOS } from './demos'

/**
 * The demo applications behind one row of tabs: a tab for each app, and under it a picture of
 * the app, what the product is, and the system and palette it wears. Every app is built from the
 * same members, so the pictures differ only by what each app's theme decides.
 *
 * One app shows at a time, so the page keeps its length however many apps there are.
 */
export function DemoSwitcher() {
  return (
    <Tabs
      tabs={DEMOS.map((demo) => ({ value: demo.app, label: demo.name }))}
      defaultValue={DEMOS[0]?.app}
    >
      {DEMOS.map((demo) => (
        <Tabs.Content key={demo.app} value={demo.app}>
          <Card
            as="article"
            media={<Image src={demo.image} alt={demo.alt} aspectRatio={16 / 10} />}
          >
            <Inline gap={4} justify="between" align="center" wrap>
              <Stack gap={1}>
                <Text>
                  <strong>{demo.name}</strong>
                  {` · ${demo.kind}`}
                </Text>
                <Text tone="secondary">{demo.purpose}</Text>
              </Stack>
              <Inline gap={2}>
                <Badge variant="outline">{demo.system}</Badge>
                <Badge variant="outline">{demo.palette}</Badge>
              </Inline>
            </Inline>
          </Card>
        </Tabs.Content>
      ))}
    </Tabs>
  )
}
