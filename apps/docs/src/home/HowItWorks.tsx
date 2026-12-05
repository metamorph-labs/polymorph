import { CodeBlock, Grid, Heading, Stack, Text } from '@polymorph/react-ui'
import type { ReactNode } from 'react'

/**
 * How the system works, in three steps a reader takes in order: define a look, have it applied,
 * have the result checked. The third step shows a fault the checker really writes, because a
 * reader believes a check they can see.
 */

/**
 * What the checker says of a component the vocabulary does not have. Three short lines, so the
 * words fit a third of the page without a sideways scroll.
 */
const FAULT = 'no component called `Modal`\ndid you mean `Dialog`,\n`Drawer` or `Popover`?'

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
        <Step title="1. Define your look">
          <Text tone="secondary">
            Polymorph lifts design into a few higher-level decisions, like geometry, depth, density,
            type, contrast and motion. Pick a ready-made look or set them yourself. You never touch
            hundreds of token values.
          </Text>
        </Step>
        <Step title="2. Polymorph applies it everywhere">
          <Text tone="secondary">
            Those decisions become every colour, size, shadow and animation, in light and dark.
            Every component and page picks them up, on web and mobile. Change a decision and every
            screen follows, with nothing to restyle.
          </Text>
        </Step>
        <Step title="3. Polymorph checks the result">
          <Text tone="secondary">
            Your look is checked for readable contrast and touch sizes before you use it. Your code
            is checked as it’s written, so a made-up component or a hand-picked colour fails
            straight away. Finished screens are checked in a real browser, at phone and desktop
            sizes.
          </Text>
          <CodeBlock label="What the checker says">{FAULT}</CodeBlock>
        </Step>
      </Grid>
      <Text>
        <strong>What can be checked, fails when it’s wrong.</strong>
      </Text>
    </Stack>
  )
}
