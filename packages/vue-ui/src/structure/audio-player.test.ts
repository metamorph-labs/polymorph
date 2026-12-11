import { h, nextTick, shallowReactive } from 'vue'

import { audioPlayerLaw } from '@polymorph/conformance/audio-player'

import { mount } from '../mount'
import AudioPlayer from './AudioPlayer.vue'

/**
 * What an AudioPlayer does with a real recording, in the Vue shell
 * (`design/components/audio-player.md`, Behaviour), as
 * `@polymorph/conformance/audio-player` states it for every web shell.
 */
audioPlayerLaw({
  shell: 'Vue',
  async mount(props) {
    const held = shallowReactive({ ...props })
    await mount(() => h(AudioPlayer, { ...held }))
    return {
      set(next) {
        Object.assign(held, next)
        return nextTick()
      },
    }
  },
})
