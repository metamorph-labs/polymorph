import { emojiPickerLaw } from '@polymorph/conformance/emoji-picker'

import { render } from '../mount'
import EmojiPicker from './EmojiPicker.svelte'

/**
 * What an EmojiPicker is, and what a press and a key do, in the Svelte shell
 * (`design/components/emoji-picker.md`), as `@polymorph/conformance/emoji-picker`
 * states it for every web shell.
 */
emojiPickerLaw({
  shell: 'Svelte',
  mount: (props) => render(EmojiPicker, props),
})
