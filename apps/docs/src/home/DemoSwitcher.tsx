import { Badge, Card, Image, Inline, Select, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { DEMOS } from './demos'

/**
 * The demo applications behind one dropdown: a choice for each app, named by what the product is
 * for, and under it a picture of the app, what a person does in it, and the system and palette
 * it wears. Every app is built from the same members, so the pictures differ only by what each
 * app's theme decides.
 *
 * The choices say the kind of product, because a reader looks for the one closest to their own,
 * and a demo's made-up name tells them nothing. One app shows at a time, so the page keeps its
 * length however many apps there are.
 */

const OPTIONS = DEMOS.map((demo) => ({ value: demo.app, label: demo.kind }))

export function DemoSwitcher() {
  const [app, setApp] = useState(DEMOS[0]?.app)
  const demo = DEMOS.find((entry) => entry.app === app)
  if (!demo) return null
  return (
    <Stack gap={4}>
      <Inline>
        <Select
          aria-label="Kind of app"
          options={OPTIONS}
          value={demo.app}
          onChange={(next) => {
            if (next !== null) setApp(next)
          }}
        />
      </Inline>
      <Card as="article" media={<Image src={demo.image} alt={demo.alt} aspectRatio={16 / 10} />}>
        <Inline gap={4} justify="between" align="center" wrap>
          <Stack gap={1}>
            <Text>
              <strong>{demo.kind}</strong>
            </Text>
            <Text tone="secondary">{demo.purpose}</Text>
          </Stack>
          <Inline gap={2}>
            <Badge variant="outline">{demo.system}</Badge>
            <Badge variant="outline">{demo.palette}</Badge>
          </Inline>
        </Inline>
      </Card>
    </Stack>
  )
}
