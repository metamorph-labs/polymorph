import { AuthPage, Link, Stack } from '@polymorph/react-ui'

import { Brand } from '../parts/Brand'
import { paths } from '../router'
import { SITE } from '../words/site'

/** What an address that names nothing shows: a status page outside the frame, with two ways on. */
export function NotFound() {
  const words = SITE.notFound
  return (
    <AuthPage brand={<Brand href={paths.home} />} title={words.title} description={words.body}>
      <Stack gap={3}>
        <Link href={paths.home} variant="button" buttonVariant="solid">
          {words.home}
        </Link>
        <Link href={paths.help()} variant="button" buttonVariant="outline" tone="neutral">
          {words.help}
        </Link>
      </Stack>
    </AuthPage>
  )
}
