import { h } from 'vue'

import { emojiPickerLaw } from '@polymorph/conformance/emoji-picker'

import { mount } from '../mount'
import EmojiPicker from './EmojiPicker.vue'

/**
 * What an EmojiPicker is, and what a press and a key do, in the Vue shell
 * (`design/components/emoji-picker.md`), as `@polymorph/conformance/emoji-picker`
 * states it for every web shell.
 */
emojiPickerLaw({
  shell: 'Vue',
  mount: (props) => mount(() => h(EmojiPicker, props)),
})
