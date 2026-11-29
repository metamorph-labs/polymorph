import { Link, PageHeader, Stack } from '@polymorph/react-ui'

import { paths, useNavigate } from '../router'
import { EXTRA } from '../words'

export interface NotFoundProps {
  title?: string
  body?: string
}

/**
 * What an address that names nothing shows: what happened, and the way to Explore. The title is
 * the page's first heading, so the screen has one like every other.
 */
export function NotFound({
  title = EXTRA.shell.notFoundTitle,
  body = EXTRA.shell.notFoundBody,
}: NotFoundProps) {
  const navigate = useNavigate()
  return (
    <Stack p={6}>
      <PageHeader
        title={title}
        description={body}
        actions={
          <Link href={paths.explore} variant="button" buttonVariant="soft" onNavigate={navigate}>
            {EXTRA.shell.notFoundAction}
          </Link>
        }
      />
    </Stack>
  )
}
