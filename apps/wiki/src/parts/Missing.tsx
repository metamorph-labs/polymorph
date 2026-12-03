import { DetailPage, Link, Stack, Text } from '@polymorph/react-ui'

export interface MissingProps {
  title: string
  body: string
  /** Where the one way on goes, and what it is called. */
  href: string
  action: string
}

/** What a page inside the shell shows when its address names no record: what happened and one way on. */
export function Missing({ title, body, href, action }: MissingProps) {
  return (
    <DetailPage title={title}>
      <Stack gap={5} align="start">
        <Text tone="secondary">{body}</Text>
        <Link href={href} variant="button" buttonVariant="soft">
          {action}
        </Link>
      </Stack>
    </DetailPage>
  )
}
