import { Link, PageHeader, Stack } from '@polymorph/react-ui'

import { paths } from '../router'
import { SHELL } from '../words'

export interface NotFoundProps {
  title?: string
  body?: string
  /** Where the way out leads, and what it says. The overview when not given. */
  href?: string
  action?: string
}

/**
 * What an address that names nothing shows: what happened, and the way out. The title is the
 * page's first heading, so the screen has one like every other.
 */
export function NotFound({
  title = SHELL.notFound.title,
  body = SHELL.notFound.body,
  href = paths.overview,
  action = SHELL.notFound.action,
}: NotFoundProps) {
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
