import { RelativeTime, Text } from '@polymorph/react-ui'

/** How long ago something happened, in the quiet text a list row ends with. */
export function When({ at }: { at: string }) {
  return (
    <Text size="sm" tone="secondary">
      <RelativeTime value={at} format="narrow" />
    </Text>
  )
}
