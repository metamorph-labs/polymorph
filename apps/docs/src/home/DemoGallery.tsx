import { Badge, Card, Grid, Image, Inline, Stack, Text } from '@polymorph/react-ui'

import { DEMOS } from './demos'

/**
 * The demo applications, one card each: a picture of the app's first screen, what the product is,
 * and the system and palette it wears. Every app is built from the same members, so the pictures
 * differ only by what each app's theme decides.
 */
export function DemoGallery() {
  return (
    <Grid columns={2} gap={5}>
      {DEMOS.map((demo) => (
        <Card
          key={demo.app}
          as="article"
          title={demo.name}
          headingLevel={3}
          description={demo.kind}
          media={<Image src={demo.image} alt={demo.alt} aspectRatio={16 / 10} loading="lazy" />}
        >
          <Stack gap={3}>
            <Text tone="secondary">{demo.purpose}</Text>
            <Inline gap={2} wrap>
              <Badge variant="outline">{demo.system}</Badge>
              <Badge variant="outline">{demo.palette}</Badge>
            </Inline>
          </Stack>
        </Card>
      ))}
    </Grid>
  )
}
