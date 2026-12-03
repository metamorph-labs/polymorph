import { EmptyState, Link, ListPage } from '@polymorph/react-ui'

import { PRODUCT } from '../words'

export interface MissingProps {
  title: string
  body: string
  href: string
  action: string
}

/** What a page shows when the thing its address names is gone: what happened, and one way on. */
export function Missing({ title, body, href, action }: MissingProps) {
  return (
    <ListPage
      title={PRODUCT}
      empty
      emptyState={{
        icon: 'search',
        title,
        description: body,
        action: (
          <Link href={href} variant="button">
            {action}
          </Link>
        ),
      }}
    >
      <EmptyState title={title} />
    </ListPage>
  )
}
