import { Card, Grid, Text } from '@polymorph/react-ui'

/**
 * How the system works, in three steps a reader takes in order: define a look, have it applied,
 * have the result checked. The third says plainly that the checks are a machine's, which is what
 * sets the system apart from a written guide.
 *
 * Each step is a card, so a heading that takes a second line in a narrow column moves only its
 * own words. The cards of a row are one height, and the grid folds them to two columns and then
 * to one as the page narrows.
 */
export function HowItWorks() {
  return (
    <Grid columns={3} gap={5}>
      <Card title="Define your look" headingLevel={3}>
        <Text tone="secondary">
          Polymorph lifts design into a few higher-level decisions, like geometry, depth, density,
          type, contrast and motion. Pick a ready-made look or set them yourself. You never touch
          hundreds of token values.
        </Text>
      </Card>
      <Card title="Polymorph applies it everywhere" headingLevel={3}>
        <Text tone="secondary">
          Those decisions become every colour, size, shadow and animation, in light and dark. Every
          component and page picks them up, on web and mobile. Change a decision and every screen
          follows, with nothing to restyle.
        </Text>
      </Card>
      <Card title="Enforces the design system" headingLevel={3}>
        <Text tone="secondary">
          This is a design system a machine enforces, not a guide people try to follow. Your look is
          checked for readable contrast and touch sizes before you use it. Code that invents a
          component or hand-picks a colour fails as it’s written. Finished screens are checked in a
          real browser, at phone and desktop sizes.
        </Text>
      </Card>
    </Grid>
  )
}
