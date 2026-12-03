import { Button, EmptyState, ListPage } from '@polymorph/react-ui'

import { useApp } from '../state/store'
import { SHELL } from '../words'

/**
 * What every page shows when the workspace did not load: what happened, that nothing was lost,
 * and the way to try again. Settings makes a load fail, so the state can be seen.
 */
export function LoadFailed() {
  const { dispatch } = useApp()
  const words = SHELL.failed
  return (
    <ListPage
      title={words.page}
      empty
      emptyState={{
        icon: 'error',
        title: words.title,
        description: words.body,
        action: (
          <Button
            icon="refresh"
            label={words.retry}
            onClick={() => dispatch({ type: 'reload', fail: false })}
          />
        ),
      }}
    >
      <EmptyState title={words.title} />
    </ListPage>
  )
}
