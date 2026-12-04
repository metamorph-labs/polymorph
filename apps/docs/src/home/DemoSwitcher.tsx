import { Badge, Card, Inline, Link, Select, Stack, Text } from '@polymorph/react-ui'
import { useState } from 'react'

import { DemoFrame } from '../harness/DemoFrame'
import { DEMOS } from './demos'

/**
 * The demo applications behind one dropdown: a choice for each app, named by what the product is
 * for, and under it the app, what a person does in it, and the system and palette it wears.
 * Every app is built from the same members, so they differ only by what each app's theme
 * decides.
 *
 * Where the site was built with its demos (`pnpm site`), the app runs in the card, over its
 * picture, and a link opens it at full size. Where it was not (a development server, the app's
 * build alone), the card shows the picture.
 *
 * The choices say the kind of product, because a reader looks for the one closest to their own,
 * and a demo's made-up name tells them nothing. One app shows at a time, so the page keeps its
 * length however many apps there are.
 */

const OPTIONS = DEMOS.map((demo) => ({ value: demo.app, label: demo.kind }))

/** Whether the demos are served beside the site, at `/demos/<app>/`. */
const BUILT = (import.meta.env.VITE_DEMOS as string | undefined) === 'built'

export function DemoSwitcher() {
  const [app, setApp] = useState(DEMOS[0]?.app)
  const demo = DEMOS.find((entry) => entry.app === app)
  if (!demo) return null
  const address = BUILT ? `/demos/${demo.app}/` : null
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
      <Card
        as="article"
        media={
          // Keyed by the app, so a choice starts again from that app's picture.
          <DemoFrame
            key={demo.app}
            name={demo.name}
            src={address}
            image={demo.image}
            alt={demo.alt}
          />
        }
      >
        <Inline gap={4} justify="between" align="center" wrap>
          <Stack gap={1}>
            <Text>
              <strong>{demo.kind}</strong>
            </Text>
            <Text tone="secondary">{demo.purpose}</Text>
          </Stack>
          <Inline gap={4} align="center" wrap>
            <Inline gap={2}>
              <Badge variant="outline">{demo.system}</Badge>
              <Badge variant="outline">{demo.palette}</Badge>
            </Inline>
            {address === null ? null : (
              <Link href={address} external variant="button" buttonVariant="outline">
                {`Open ${demo.name}`}
              </Link>
            )}
          </Inline>
        </Inline>
      </Card>
    </Stack>
  )
}
