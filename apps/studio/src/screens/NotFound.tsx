import { AuthPage, Badge, Link, Stack } from '@polymorph/react-ui'

import { paths } from '../router'
import { SHELL } from '../words'

/** What an address that names nothing shows: a status page outside the shell, with two ways on. */
export function NotFound() {
  const words = SHELL.notFound
  return (
    <AuthPage
      brand={
        <Badge variant="solid" tone="accent">
          {SHELL.product}
        </Badge>
      }
      title={words.title}
      description={words.body}
    >
      <Stack gap={3}>
        <Link href={paths.home} variant="button" buttonVariant="solid">
          {words.action}
        </Link>
        <Link href={paths.library()} variant="button" buttonVariant="outline">
          {words.library}
        </Link>
      </Stack>
    </AuthPage>
  )
}
