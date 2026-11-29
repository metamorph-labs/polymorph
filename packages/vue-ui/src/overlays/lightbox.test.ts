import { userEvent } from 'vitest/browser'
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'

import { lightboxLaw, type LightboxLawProps } from '@polymorph/conformance/lightbox'

import { mount } from '../mount'
import Image from '../structure/Image.vue'
import Lightbox from './Lightbox.vue'

/**
 * How a Lightbox moves, where focus is at its ends, how it fits a picture and
 * where focus goes when it closes, in the Vue shell
 * (`design/components/lightbox.md`), as `@polymorph/conformance/lightbox`
 * states them for every web shell.
 */
lightboxLaw({
  shell: 'Vue',
  async mount({ props, defaultIndex, onIndexChange, onOpenChange }) {
    const held = reactive<LightboxLawProps>({ ...props })
    await mount(() =>
      h(Lightbox, {
        defaultOpen: true,
        label: 'Photographs',
        defaultIndex,
        images: held.images,
        index: held.index,
        onIndexChange,
        onOpenChange,
      }),
    )
    return {
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})

/** A picture of one colour, with its own size. */
const PICTURE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#2f4a6b"/></svg>',
  )

describe('Lightbox — an Image as its trigger', () => {
  it('opens from the picture, a button named by its alt', async () => {
    await mount(() =>
      h(
        Lightbox,
        { label: 'Attachment preview', images: [{ src: PICTURE, alt: 'The receipt' }] },
        { trigger: () => [h(Image, { src: PICTURE, alt: 'The receipt, small', aspectRatio: 1 })] },
      ),
    )
    const picture = [...document.querySelectorAll<HTMLElement>('button')].find(
      (button) => button.querySelector('img')?.getAttribute('alt') === 'The receipt, small',
    )
    expect(picture, 'the picture is a button').toBeTruthy()
    await userEvent.click(picture as HTMLElement)
    await vi.waitFor(() =>
      expect(document.querySelector('[data-member="lightbox"][role="dialog"]')).not.toBeNull(),
    )
  })
})
