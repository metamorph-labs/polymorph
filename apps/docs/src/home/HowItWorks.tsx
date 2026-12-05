import { Grid, Heading, Stack, Text } from '@polymorph/react-ui'
import type { ReactNode } from 'react'

/**
 * How the system works, in three steps a reader takes in order: define a look, have it applied,
 * have the result checked. The third says plainly that the checks are a machine's, which is what
 * sets the system apart from a written guide.
 */

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack gap={3}>
      <Heading level={3}>{title}</Heading>
      {children}
    </Stack>
  )
}

export function HowItWorks() {
  return (
    <Stack gap={7}>
      <Grid columns={3} gap={7} align="start">
        <Step title="Define your look">
          <Text tone="secondary">
            Polymorph lifts design into a few higher-level decisions, like geometry, depth, density,
            type, contrast and motion. Pick a ready-made look or set them yourself. You never touch
            hundreds of token values.
          </Text>
        </Step>
        <Step title="Polymorph applies it everywhere">
          <Text tone="secondary">
            Those decisions become every colour, size, shadow and animation, in light and dark.
            Every component and page picks them up, on web and mobile. Change a decision and every
            screen follows, with nothing to restyle.
          </Text>
        </Step>
        <Step title="Enforces the design system">
          <Text tone="secondary">
            This is a design system a machine enforces, not a guide people try to follow. Your look
            is checked for readable contrast and touch sizes before you use it. Code that invents a
            component or hand-picks a colour fails as it’s written. Finished screens are checked in
            a real browser, at phone and desktop sizes.
          </Text>
        </Step>
      </Grid>
      <Text>
        <strong>What can be checked, fails when it’s wrong.</strong>
      </Text>
    </Stack>
  )
}
