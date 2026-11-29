import { EmptyState, Link, Stack } from '@polymorph/react-ui'

import { paths, useNavigate } from '../router'
import { EXTRA } from '../words'

export interface NotFoundProps {
  title?: string
  body?: string
}

/** What an address that names nothing shows: what happened, and the way to Explore. */
export function NotFound({
  title = EXTRA.shell.notFoundTitle,
  body = EXTRA.shell.notFoundBody,
}: NotFoundProps) {
  const navigate = useNavigate()
  return (
    <Stack p={6}>
      <EmptyState
        icon="search"
        title={title}
        description={body}
        action={
          <Link href={paths.explore} variant="button" buttonVariant="soft" onNavigate={navigate}>
            {EXTRA.shell.notFoundAction}
          </Link>
        }
      />
    </Stack>
  )
}
