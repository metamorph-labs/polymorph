import { emojiPickerLaw } from '@polymorph/conformance/emoji-picker'

import { mountElement } from '../mount'
import './EmojiPicker'

/**
 * What an EmojiPicker is, and what a press and a key do, as
 * `@polymorph/conformance/emoji-picker` states it for every shell
 * (`design/components/emoji-picker.md`).
 */
emojiPickerLaw({
  shell: 'Elements',
  mount: (props) => mountElement('poly-emoji-picker', props),
})
