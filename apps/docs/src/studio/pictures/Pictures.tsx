import { lazy, Suspense } from 'react'

import type { PictureDialogProps } from './PictureDialog'
import { usePictureRequest } from './store'

/** The dialog's module, loaded the first time a picture is asked for. */
const Dialog = lazy(() =>
  import('./PictureDialog').then((module) => ({ default: module.PictureDialog })),
)

/**
 * Where the picture dialog opens: the page draws this once. It draws nothing until a picture is
 * asked for (`store.ts`), and loads the dialog then, so the page does not carry it before.
 */
export function Pictures(props: PictureDialogProps) {
  const request = usePictureRequest()
  if (request === null) return null
  return (
    <Suspense fallback={null}>
      <Dialog {...props} />
    </Suspense>
  )
}
