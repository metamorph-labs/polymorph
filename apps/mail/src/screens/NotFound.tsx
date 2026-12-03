import { Missing } from '../parts/Missing'
import { paths } from '../router'
import { SHELL } from '../words'

/** What an address that names nothing shows: what happened, and the way to the inbox. */
export function NotFound() {
  return (
    <Missing
      title={SHELL.notFound.title}
      body={SHELL.notFound.body}
      href={paths.inbox}
      action={SHELL.notFound.action}
    />
  )
}
