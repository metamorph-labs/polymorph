import { toast } from '@polymorph/react-ui'

import type { Drill } from '../logic/reports'
import { navigate, paths } from '../router'
import type { AppState } from '../state/state'
import { useApp } from '../state/store'
import { COMMON } from '../words'

/** Opens Accounts narrowed to the accounts behind a mark. */
export function useDrill(): (drill: Drill) => void {
  const { dispatch } = useApp()
  return (drill) => {
    dispatch({ type: 'drill', drill })
    navigate(paths.accounts)
  }
}

/**
 * Says what was done and offers to undo it. Undo puts the named slices of the state back as they
 * were before the change.
 */
export function useUndo(): (said: string, before: Partial<AppState>) => void {
  const { dispatch } = useApp()
  return (said, before) => {
    const id = toast({
      title: said,
      tone: 'success',
      durationMs: 8000,
      action: {
        label: COMMON.undo,
        onClick: () => {
          dispatch({ type: 'restore', patch: before })
          toast.dismiss(id)
        },
      },
    })
  }
}

/** Saves a text as a file the browser downloads. */
export function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
