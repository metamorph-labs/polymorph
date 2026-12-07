import { emojiPickerLaw } from '@polymorph/conformance/emoji-picker'

import { mountComponent } from '../mount'
import { EmojiPicker } from './EmojiPicker'

/**
 * What an EmojiPicker is, and what a press and a key do, in the Angular shell
 * (`design/components/emoji-picker.md`), as `@polymorph/conformance/emoji-picker`
 * states it for every web shell.
 */
emojiPickerLaw({
  shell: 'Angular',
  async mount({ onSelect, ...inputs }) {
    // A prop the law leaves out is an input the test does not set. The handler listens to the
    // `(select)` output, as an application's binding does.
    const { ref } = await mountComponent(EmojiPicker, { ...inputs })
    if (onSelect !== undefined) (ref.instance as EmojiPicker).onSelect.subscribe(onSelect)
  },
})
