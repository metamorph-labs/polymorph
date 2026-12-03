import { toast } from '@polymorph/react-ui'

import type { Page } from '../data/types'
import { descendants, isLive } from '../logic/tree'
import { accountOf, useWiki } from '../state/store'
import { PAGE } from '../words'

/**
 * What a person does to a page from more than one screen: star it, follow it, archive it and put
 * it back. Archiving says what it did and offers Undo, which puts the pages back as they were.
 */
export function usePageActs() {
  const { state, dispatch, now } = useWiki()
  const account = accountOf(state)

  const undoable = (title: string) => {
    const snapshot = { pages: state.pages, threads: state.threads, accounts: state.accounts }
    toast({
      title,
      durationMs: 8000,
      action: {
        label: PAGE.toasts.undo,
        onClick: () => {
          dispatch({ type: 'put', snapshot })
          toast({ title: PAGE.toasts.undone, durationMs: 3000 })
        },
      },
    })
  }

  return {
    isStarred: (page: Page) => account.starred.includes(page.id),
    isFollowed: (page: Page) => account.following.includes(page.id),
    star(page: Page) {
      const on = !account.starred.includes(page.id)
      dispatch({ type: 'star', pageId: page.id })
      toast({ title: on ? PAGE.toasts.starred : PAGE.toasts.unstarred, durationMs: 3000 })
    },
    follow(page: Page) {
      const on = !account.following.includes(page.id)
      dispatch({ type: 'follow', pageId: page.id })
      toast({ title: on ? PAGE.toasts.followed : PAGE.toasts.unfollowed, durationMs: 3000 })
    },
    archive(page: Page) {
      const under = descendants(state.pages, page.id).filter((id) => {
        const held = state.pages.find((other) => other.id === id)
        return held !== undefined && isLive(held)
      }).length
      undoable(
        under === 0
          ? PAGE.toasts.archived(page.title)
          : PAGE.toasts.archivedWith(page.title, under),
      )
      dispatch({ type: 'archive', pageId: page.id, at: now() })
    },
    unarchive(page: Page) {
      dispatch({ type: 'unarchive', pageId: page.id })
      toast.success(PAGE.toasts.restored(page.title), { durationMs: 4000 })
    },
    undoable,
  }
}
