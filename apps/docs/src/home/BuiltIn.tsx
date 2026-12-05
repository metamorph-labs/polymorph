import { Card, Grid, List, Stack, Text } from '@polymorph/react-ui'
import { COUNTS, DESIGNED_SYSTEMS } from 'virtual:polymorph-docs/counts'

/**
 * The two halves of one promise: the parts are built already, and how they look is the reader's
 * to decide. The first card says what is in the box, the second how a look is changed and what
 * happens when a screen needs something the box does not hold.
 */
export function BuiltIn() {
  return (
    <Grid columns={2} gap={5}>
      <Card
        title="Everything’s already built"
        headingLevel={3}
        href="/components"
        label="Browse the components"
      >
        <Stack gap={3}>
          <Text tone="secondary">
            {`${COUNTS.components} components, and whole pages made from them, so a short request is enough to get a good screen.`}
          </Text>
          <List label="What is built in">
            <List.Item title="Buttons, forms, menus, dialogs and date pickers" />
            <List.Item title="Data tables, charts and a rich text editor" />
            <List.Item title="A chat thread, a command menu and file upload" />
            <List.Item title="Whole pages: a list, a dashboard, settings, sign-in" />
          </List>
        </Stack>
      </Card>
      <Card
        title="The look is yours"
        headingLevel={3}
        href="/guides/theming"
        label="How theming works"
      >
        <Stack gap={3}>
          <Text tone="secondary">
            {`Start from one of ${DESIGNED_SYSTEMS.length} ready-made looks and ${COUNTS.palettes} colour palettes, or write your own. Nothing about a component’s look is fixed.`}
          </Text>
          <List label="How you make it yours">
            <List.Item title="Your theme is two small files: shape and feel, and colour" />
            <List.Item title="Bring your brand colour, and light and dark are worked out" />
            <List.Item title="Adjust one screen without breaking the rest" />
            <List.Item title="Add your own components, held to the same checks" />
          </List>
        </Stack>
      </Card>
    </Grid>
  )
}
