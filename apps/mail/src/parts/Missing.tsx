import { Link, PageHeader, Stack } from '@polymorph/react-ui'

export interface MissingProps {
  title: string
  body: string
  /** Where the one way on goes, and what it is called. */
  href: string
  action: string
}

/** What a page shows when its address names nothing: what happened and one way on. */
export function Missing({ title, body, href, action }: MissingProps) {
  return (
    <Stack p={6}>
      <PageHeader
        title={title}
        description={body}
        actions={
          <Link href={href} variant="button" buttonVariant="soft">
            {action}
          </Link>
        }
      />
    </Stack>
  )
}
