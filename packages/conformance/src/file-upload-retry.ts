import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter } from './run'

/**
 * The law for which failed rows of a FileUpload offer a retry
 * (`design/components/file-upload.md`, `files` and `onRetry`), which every web
 * shell's FileUpload test calls with its own adapter. A contract statement
 * reads a part of the member and cannot tell one row's Buttons from
 * another's, so the law reads each row of two states fixture entries.
 */

const RETRIED = 'error with retry'
const MIXED = 'a refusal not retried — beside a dropped upload that is retried'

export interface FileUploadRetryLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

/** The names of the Buttons a row draws, in order: an icon-only Button's label, or its text. */
const buttons = (row: Element) =>
  [...row.querySelectorAll('button')].map(
    (button) => button.getAttribute('aria-label') ?? button.textContent?.trim() ?? '',
  )

export function fileUploadRetryLaw({ shell, adapter }: FileUploadRetryLaw): void {
  describe(`${shell} FileUpload — which failed rows offer a retry`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined
    afterEach(() => {
      unmount?.()
      unmount = undefined
    })

    async function rows(state: string) {
      const mounted = await adapter.mount('FileUpload', { state })
      unmount = mounted.unmount
      const found = [...mounted.root.querySelectorAll('[data-status="error"]')]
      expect(found.length, `the entry "${state}" draws its failed rows`).toBeGreaterThan(0)
      return found
    }

    it('offers a retry on a failed row by default', async () => {
      const [row] = await rows(RETRIED)
      expect(buttons(row as Element)).toEqual(['Retry', 'Remove customer-export.csv'])
    })

    it('offers none on a row whose `retryable` is false, and keeps its remove', async () => {
      const [refused, dropped] = await rows(MIXED)
      expect(refused?.textContent).toContain('customer-export.csv')
      expect(buttons(refused as Element)).toEqual(['Remove customer-export.csv'])
      expect(dropped?.textContent).toContain('site-photo.jpg')
      expect(buttons(dropped as Element)).toEqual(['Retry', 'Remove site-photo.jpg'])
    })
  })
}
