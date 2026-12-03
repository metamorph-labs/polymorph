import { Link, PageHeader, Stack } from '@polymorph/react-ui'

import { paths } from '../router'
import { WORDS } from '../words'

export interface NotFoundProps {
  title?: string
  body?: string
  /** Where the page's one link goes, and what it says. */
  action?: { href: string; label: string }
}

/**
 * What an address that names nothing shows: what happened, and one way on. The title is the
 * page's first heading, so the screen has one like every other.
 */
export function NotFound({
  title = WORDS.shell.notFoundTitle,
  body = WORDS.shell.notFoundBody,
  action = { href: paths.myWork, label: WORDS.shell.notFoundAction },
}: NotFoundProps) {
  return (
    <Stack p={6}>
      <PageHeader
        title={title}
        description={body}
        actions={
          <Link href={action.href} variant="button" buttonVariant="soft">
            {action.label}
          </Link>
        }
      />
    </Stack>
  )
}
