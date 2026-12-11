import { Card, Grid, Heading, Stack, Text } from '@polymorph/react-ui'

/**
 * How the system works, in three steps a reader takes in order: define the design system, have it
 * applied, have the result checked. The third says plainly that the checks are a machine's, which
 * is what sets the system apart from a written guide.
 *
 * Each card draws its step as a Heading rather than a Card title, because a Card title in a
 * section card is the small overline, and these three steps are what the section is about.
 *
 * Each step is a card, so a heading that takes a second line in a narrow column moves only its
 * own words. The cards of a row are one height, and the grid folds them to two columns and then
 * to one as the page narrows.
 */
export function HowItWorks() {
  return (
    <Grid columns={3} gap={5}>
      <Card>
        <Stack gap={3}>
          <Heading level={3}>Define your design system</Heading>
          <Text tone="secondary">
            Polymorph lifts design into a few higher-level decisions, like geometry, depth, density,
            type, contrast and motion. Set them yourself, or start from a ready-made look and change
            it. You never touch hundreds of token values.
          </Text>
        </Stack>
      </Card>
      <Card>
        <Stack gap={3}>
          <Heading level={3}>Polymorph applies it everywhere</Heading>
          <Text tone="secondary">
            Those decisions become every colour, size, shadow and animation, in light and dark.
            Every component and page picks them up, on web and mobile. Change a decision and every
            screen follows, with nothing to restyle.
          </Text>
        </Stack>
      </Card>
      <Card>
        <Stack gap={3}>
          <Heading level={3}>Enforces the design system</Heading>
          <Text tone="secondary">
            A machine enforces this design system, so it isn’t a guide people try to follow. Code
            that invents a component or hand-picks a colour fails the lint rules, in React, Vue,
            Svelte, Solid, Angular, SwiftUI and Compose. Your agent can draw a screen in a real
            browser and get its layout faults back.
          </Text>
        </Stack>
      </Card>
    </Grid>
  )
}
